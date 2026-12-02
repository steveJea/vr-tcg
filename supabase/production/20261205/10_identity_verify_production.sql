-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/identity_verify_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 다날 휴대폰 본인인증(포트원 V2) DI 기반 검증 기록. 운영 ONLY. 형님이 운영 SQL Editor 에서 직접 실행 (자동 실행 안 함).
-- 저장: DI 의 HMAC 해시(Edge Function 이 비밀 pepper 로 계산), 1회용 identityVerificationId 상태, 실패 코드.
-- 저장 안 함: CI, DI 원문, 이름, 생년월일, 전화번호.
-- 추가만 하는 SQL (idempotent). 기능 플래그를 켜지 않음. 선행: age_19plus_production.sql(11/20 운영 실행됨) (profiles.age_verified 컬럼).
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.profiles') is null then
    raise exception 'STOP: profiles required';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified') then
    raise exception 'STOP: run age_19plus_production.sql first (profiles.age_verified)';
  end if;
end $guard$;

-- 1회용 본인인증 요청 (서버가 발급, 계정에 묶음)
create table if not exists public.identity_verifications (
  id text primary key check (id ~ '^identity-verification-[0-9a-f-]{36}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'verified', 'failed')),
  nonce_hash text not null check (nonce_hash ~ '^[0-9a-f]{64}$'),
  fail_code text check (fail_code is null or fail_code ~ '^[a-z ]{3,48}$'),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default clock_timestamp() + interval '10 minutes',
  completed_at timestamptz
);
create index if not exists identity_verifications_user_created_idx on public.identity_verifications (user_id, created_at desc);

-- 계정별 인증 결과 (DI HMAC 해시만, 한 사람 = 한 계정)
create table if not exists public.identity_verified_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  di_hmac text not null unique check (di_hmac ~ '^[0-9a-f]{64}$'),
  verification_id text not null references public.identity_verifications(id),
  verified_at timestamptz not null default clock_timestamp()
);

-- 접근통제: 쓰기는 service_role RPC 만. 사용자는 자기 상태만 읽고, 해시 컬럼은 못 읽음.
alter table public.identity_verifications enable row level security;
alter table public.identity_verified_users enable row level security;
revoke all on public.identity_verifications from public, anon, authenticated;
revoke all on public.identity_verified_users from public, anon, authenticated;
grant select (id, status, fail_code, created_at, expires_at, completed_at) on public.identity_verifications to authenticated;
grant select (user_id, verified_at) on public.identity_verified_users to authenticated;
drop policy if exists identity_verifications_own_read on public.identity_verifications;
create policy identity_verifications_own_read on public.identity_verifications for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists identity_verified_users_own_read on public.identity_verified_users;
create policy identity_verified_users_own_read on public.identity_verified_users for select to authenticated using (user_id = (select auth.uid()));

-- prepare: 1회용 ID 등록 + 시도 횟수 제한 (10분 5회, 하루 20회)
create or replace function public.identity_verify_prepare(p_uid uuid, p_vid text, p_nonce_hash text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'invalid verify';
  end if;
  if p_uid is null or p_vid is null or p_nonce_hash is null or p_vid !~ '^identity-verification-[0-9a-f-]{36}$' or p_nonce_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid verify';
  end if;
  if not exists (select 1 from public.profiles where id = p_uid) then raise exception 'profile required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('idv-user:' || p_uid::text, 0));
  if (select count(*) from public.identity_verifications where user_id = p_uid and created_at > clock_timestamp() - interval '10 minutes') >= 5
     or (select count(*) from public.identity_verifications where user_id = p_uid and created_at > clock_timestamp() - interval '1 day') >= 20 then
    raise exception 'rate limited';
  end if;
  insert into public.identity_verifications (id, user_id, nonce_hash) values (p_vid, p_uid, p_nonce_hash);
  return jsonb_build_object('ok', true);
end $$;

-- claim: 본인 계정의 pending 이고 만료 전인 ID 만 1회 잠금. 이미 쓴 ID 는 거부(재사용 금지).
create or replace function public.identity_verify_claim(p_uid uuid, p_vid text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare r public.identity_verifications;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'invalid verify';
  end if;
  select * into r from public.identity_verifications where id = p_vid for update;
  if not found or r.user_id is distinct from p_uid then raise exception 'verification not found'; end if;
  if r.status <> 'pending' then raise exception 'verification reused'; end if;
  if r.expires_at < clock_timestamp() then raise exception 'verification expired'; end if;
  update public.identity_verifications set status = 'claimed' where id = p_vid;
  return jsonb_build_object('ok', true, 'nonce_hash', r.nonce_hash);
end $$;

-- finish: 결과 기록. 성공이면 DI 해시로 1인 1계정 확인 후 profiles.age_verified = true.
create or replace function public.identity_verify_finish(p_uid uuid, p_vid text, p_ok boolean, p_fail_code text, p_di_hmac text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare r public.identity_verifications; other uuid; mine public.identity_verified_users; again boolean;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'invalid verify';
  end if;
  select * into r from public.identity_verifications where id = p_vid for update;
  if not found or r.user_id is distinct from p_uid then raise exception 'verification not found'; end if;
  if r.status <> 'claimed' then raise exception 'verification reused'; end if;
  if not coalesce(p_ok, false) then
    update public.identity_verifications set status = 'failed', fail_code = left(coalesce(p_fail_code, 'verification failed'), 48), completed_at = clock_timestamp() where id = p_vid;
    return jsonb_build_object('ok', false);
  end if;
  if r.expires_at < clock_timestamp() then raise exception 'verification expired'; end if;
  if p_di_hmac is null or p_di_hmac !~ '^[0-9a-f]{64}$' then raise exception 'invalid verify'; end if;
  perform pg_advisory_xact_lock(hashtextextended('idv-user:' || p_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('idv-di:' || p_di_hmac, 0));
  select user_id into other from public.identity_verified_users where di_hmac = p_di_hmac and user_id is distinct from p_uid;
  -- raise 는 이 트랜잭션을 되돌리므로 ID 는 'claimed' 로 남아 다시 쓸 수 없다.
  if other is not null then raise exception 'identity already used'; end if;
  select * into mine from public.identity_verified_users where user_id = p_uid;
  again := found;
  if again and mine.di_hmac is distinct from p_di_hmac then
    raise exception 'identity mismatch';
  end if;
  insert into public.identity_verified_users (user_id, di_hmac, verification_id) values (p_uid, p_di_hmac, p_vid)
    on conflict (user_id) do update set verification_id = excluded.verification_id, verified_at = clock_timestamp();
  update public.identity_verifications set status = 'verified', completed_at = clock_timestamp() where id = p_vid;
  update public.profiles set age_verified = true, age_verified_at = clock_timestamp() where id = p_uid;
  return jsonb_build_object('ok', true, 'verified', true, 'idempotent', again);
end $$;

revoke all on function public.identity_verify_prepare(uuid, text, text) from public, anon, authenticated;
revoke all on function public.identity_verify_claim(uuid, text) from public, anon, authenticated;
revoke all on function public.identity_verify_finish(uuid, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.identity_verify_prepare(uuid, text, text) to service_role;
grant execute on function public.identity_verify_claim(uuid, text) to service_role;
grant execute on function public.identity_verify_finish(uuid, text, boolean, text, text) to service_role;

notify pgrst, 'reload schema';
commit;
select 'identity_verify production installed (DI HMAC only, flag unchanged)' as result;
