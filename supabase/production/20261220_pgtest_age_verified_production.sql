-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 토스페이먼츠 PG 심사용 테스트 계정(pgtest@violenceroyale.com)에 관리자 권한으로 성인인증 완료(age_verified=true) 표시.
--   · 본인인증 기록(identity_verified_users)은 만들지 않으며, 부여 내역은 public.review_age_grants 에 남김.
--   · maintenance.allow_emails 에도 추가해 점검 잠금 시에도 PG 심사 담당자 접속 가능.
--   · 여러 번 실행해도 결과 동일(idempotent).
begin;
do $grant$
declare
  v_email text := 'pgtest@violenceroyale.com';
  n int;
  uid uuid;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified') then
    raise exception 'STOP: profiles.age_verified missing';
  end if;

  select count(*) into n from auth.users where lower(email) = v_email;
  if n <> 1 then
    raise exception 'STOP: 계정을 찾을 수 없거나 여러 개예요 (%, %개). Supabase Auth에 먼저 생성해 주세요', v_email, n;
  end if;
  select id into uid from auth.users where lower(email) = v_email;

  insert into public.profiles (id, age_verified, age_verified_at)
  values (uid, true, clock_timestamp())
  on conflict (id) do update
    set age_verified = true,
        age_verified_at = coalesce(public.profiles.age_verified_at, clock_timestamp());

  create table if not exists public.review_age_grants (
    user_id uuid primary key references auth.users(id) on delete cascade,
    granted_at timestamptz not null default clock_timestamp(),
    reason text not null default 'pg review account (admin SQL, 2026-12-20)'
  );
  alter table public.review_age_grants enable row level security;
  revoke all on public.review_age_grants from public, anon, authenticated;

  insert into public.review_age_grants (user_id, reason)
  values (uid, 'tosspayments pg review account (admin SQL, 2026-12-20)')
  on conflict (user_id) do update set reason = excluded.reason;

  if to_regclass('public.maintenance') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'maintenance' and column_name = 'allow_emails') then
    update public.maintenance
       set allow_emails = (select array_agg(distinct x order by x) from unnest(coalesce(allow_emails, '{}'::text[]) || array[v_email]) x),
           updated_at = clock_timestamp()
     where id = 1;
  end if;
end $grant$;
commit;

-- 확인: pgtest@violenceroyale.com, age_verified=true
select u.email, p.age_verified, p.age_verified_at, g.reason
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.review_age_grants g on g.user_id = p.id
 where lower(u.email) = 'pgtest@violenceroyale.com';
