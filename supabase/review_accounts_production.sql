-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 게임물관리위원회(등급분류 심사) 위원용 로그인 계정 3개 만들기 (js/review-login.js 의 아이디·비밀번호 로그인용).
--   · 계정: auth.users + auth.identities(이메일 방식), 이메일 인증 완료 상태. 비밀번호는 bcrypt 해시로만 넣는다(평문 없음).
--   · 11_review_accounts_age_verified_production.sql 과 같은 부여: 성인인증 완료 표시(public.review_age_grants 에 기록) +
--     곧 오픈 잠금 허용 이메일(maintenance.allow_emails) 추가. 되돌리기: review_accounts_revoke_production.sql
--   · 이 파일은 빈칸 틀입니다. 실제 값이 들어간 파일은 형님 전달용으로 따로 있어요(저장소에 올리지 않음).
-- 사용법: 값이 채워진 파일 전체를 운영 SQL Editor 에 붙여 한 번 실행. 여러 번 실행해도 결과는 같음(비밀번호 해시는 같은 값으로 갱신).
begin;
do $review$
declare
  v_emails text[] := array['REPLACE_EMAIL_1', 'REPLACE_EMAIL_2', 'REPLACE_EMAIL_3'];
  v_hashes text[] := array['REPLACE_HASH_1', 'REPLACE_HASH_2', 'REPLACE_HASH_3'];
  i int; e text; h text; uid uuid; v_norm text[] := '{}'; c text;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified') then
    raise exception 'STOP: profiles.age_verified 가 없어요 (age_19plus_production.sql 먼저)';
  end if;
  if to_regclass('public.maintenance') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'maintenance' and column_name = 'allow_emails') then
    raise exception 'STOP: maintenance(allow_emails) 가 없어요';
  end if;
  if cardinality(v_emails) <> 3 or cardinality(v_hashes) <> 3 then raise exception 'STOP: 이메일과 해시는 각각 정확히 3개'; end if;
  for i in 1..3 loop
    e := lower(btrim(v_emails[i])); h := btrim(v_hashes[i]);
    if e like 'replace_%' or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'STOP: 이메일 칸이 비어 있거나 모양이 달라요 (%번)', i; end if;
    if h like 'REPLACE_%' or h !~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$' then raise exception 'STOP: 해시 칸이 비어 있거나 모양이 달라요 (%번)', i; end if;
    if e = any(v_norm) then raise exception 'STOP: 같은 이메일이 두 번 있어요 (%번)', i; end if;
    v_norm := v_norm || e;
  end loop;

  -- 이 계정들만 이메일 방식으로 만들 수 있게 하는 표시(있으면 쓰는 가입 막기 트리거용). 이 트랜잭션 안에서만 켜짐.
  perform set_config('app.review_account', 'on', true);

  for i in 1..3 loop
    e := v_norm[i]; h := btrim(v_hashes[i]);
    select id into uid from auth.users where lower(email) = e;
    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e, h, clock_timestamp(),
              '{"provider":"email","providers":["email"]}'::jsonb, '{"email_verified":true}'::jsonb, clock_timestamp(), clock_timestamp());
    else
      update auth.users set encrypted_password = h, email_confirmed_at = coalesce(email_confirmed_at, clock_timestamp()),
             banned_until = null, deleted_at = null, updated_at = clock_timestamp() where id = uid;
    end if;
    -- 토큰 칸은 NULL 이면 로그인이 실패하므로 빈 문자열로 맞춘다(있는 칸만).
    foreach c in array array['confirmation_token','recovery_token','email_change_token_new','email_change','email_change_token_current','phone_change','phone_change_token','reauthentication_token'] loop
      if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = c) then
        execute format('update auth.users set %I = coalesce(%I, '''') where id = $1', c, c) using uid;
      end if;
    end loop;
    if not exists (select 1 from auth.identities where user_id = uid and provider = 'email') then
      insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true, 'phone_verified', false),
              'email', clock_timestamp(), clock_timestamp(), clock_timestamp());
    end if;
  end loop;

  create table if not exists public.review_age_grants (
    user_id uuid primary key references auth.users(id) on delete cascade,
    granted_at timestamptz not null default clock_timestamp(),
    reason text not null default 'gcrb review account (admin SQL, 2026-12-05)'
  );
  alter table public.review_age_grants enable row level security;
  revoke all on public.review_age_grants from public, anon, authenticated;

  for i in 1..3 loop
    select id into uid from auth.users where lower(email) = v_norm[i];
    -- 프로필은 가입 트리거(on_auth_user_created)가 만든다. 혹시 없으면 여기서 만든다.
    insert into public.profiles (id, nickname) values (uid, left(split_part(v_norm[i], '@', 1), 20)) on conflict (id) do nothing;
    update public.profiles set age_verified = true, age_verified_at = coalesce(age_verified_at, clock_timestamp()) where id = uid;
    insert into public.review_age_grants (user_id, reason) values (uid, 'gcrb review login account (admin SQL, 2026-12-08)') on conflict (user_id) do update set reason = excluded.reason;
  end loop;

  update public.maintenance
     set allow_emails = (select array_agg(distinct x order by x) from unnest(coalesce(allow_emails, '{}'::text[]) || v_norm) x),
         updated_at = clock_timestamp()
   where id = 1;
  if (select cardinality(allow_emails) from public.maintenance where id = 1) > 30 then
    raise exception 'STOP: 허용 이메일이 30개를 넘어요';
  end if;
end $review$;
commit;
-- 결과: 3줄, can_login=true, age_verified=true, in_allow_list=true (이메일 주소만 보임, 비밀번호는 어디에도 없음)
select u.email, (u.encrypted_password like '$2%' and u.email_confirmed_at is not null and u.banned_until is null) as can_login,
       p.age_verified,
       lower(u.email) = any(select lower(x) from unnest((select allow_emails from public.maintenance where id = 1)) x) as in_allow_list
  from auth.users u join public.profiles p on p.id = u.id
 where u.id in (select user_id from public.review_age_grants where reason like 'gcrb review login account%')
 order by u.email;
