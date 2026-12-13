-- =====================================================================
-- 테섭(staging) 전용 · 형님 계정(stevejean77@gmail.com) 본인인증(성인인증) 통과 처리
--
-- 테섭 게이트 방식 (supabase/age_19plus_staging.sql, js/age-gate.js)
--  · 게임은 age_gate_status() 만 부릅니다.
--  · age_gate_status 는 app_flags 의 age_verification_required(게이트 켜짐 여부)와
--    profiles.age_verified 만 봅니다. 결과 ok = 게이트가 꺼져 있음 또는 age_verified.
--  · 테섭에서 이 밖에 게이트가 보는 값은 없습니다.
--
-- 하는 일 (이 계정 하나만 바꿉니다. 이메일은 아래 auth.users 조회로만 찾습니다)
--  · 테섭 시험 계정에 쓴 방식(supabase/tester_age_grant_staging.sql)과 같습니다.
--    - profiles.age_verified = true, age_verified_at 이 비어 있으면 지금 시각.
--    - public.review_age_grants 에 부여 기록을 남깁니다(표가 없으면 만들고, 이미 있으면 그대로 둡니다).
--      이 기록이 있으면 테섭 본인인증 초기화 SQL(identity_reset_staging.sql)을 다시 돌려도 이 계정은 풀리지 않습니다.
--
-- 하지 않는 일
--  · 본인인증 기록(identity_verified_users)은 만들지 않습니다 = 누구의 신원 정보도 쓰지 않습니다.
--  · 게이트 켜짐/꺼짐(app_flags), 게임 코드·함수, 다른 계정은 바꾸지 않습니다.
--
-- 여러 번 실행해도 결과는 같습니다. 계정이 없거나 2개 이상이면, 프로필이 없으면 아무것도 바꾸지 않고 멈춥니다.
-- 주의: 실행 뒤 게임을 새로고침하거나 다시 로그인해 주세요.
-- 되돌리기: 실행 전 값은 public.staging_owner_age_grant_backup_20261213 표에 남습니다.
-- =====================================================================

begin;

-- 실행 전 값 백업 (service_role 외에는 접근 불가. 이미 있으면 처음 값 유지)
create table if not exists public.staging_owner_age_grant_backup_20261213 (
  user_id uuid primary key,
  email text not null,
  age_verified boolean,
  age_verified_at timestamptz,
  had_review_grant boolean,
  saved_at timestamptz not null default clock_timestamp()
);
alter table public.staging_owner_age_grant_backup_20261213 enable row level security;
revoke all on public.staging_owner_age_grant_backup_20261213 from public, anon, authenticated;

do $grant$
declare
  v_email text := 'stevejean77@gmail.com';
  v_uid uuid;
  v_n int;
  v_had_grant boolean := false;
begin
  -- STAGING ONLY (cuyqchmdcnsgzkwyclji · DB 고유번호 7703759698107299042). 실서버 DB 에서는 STOP.
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 테섭(staging) DB 에서만 실행해 주세요';
  end if;
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified_at') then
    raise exception 'STOP: profiles.age_verified 칸이 없어요 (age_19plus_staging.sql 먼저)';
  end if;

  select count(*) into v_n from auth.users where lower(email) = lower(v_email);
  if v_n <> 1 then
    raise exception 'STOP: % 계정이 %개예요. 아무것도 바꾸지 않았어요', v_email, v_n;
  end if;
  select id into v_uid from auth.users where lower(email) = lower(v_email);
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'STOP: % 프로필이 아직 없어요. 테섭에 한 번 로그인해 게임 화면까지 들어가 주세요', v_email;
  end if;

  if to_regclass('public.review_age_grants') is null then
    create table public.review_age_grants (
      user_id uuid primary key references auth.users(id) on delete cascade,
      granted_at timestamptz not null default clock_timestamp(),
      reason text not null default 'staging tester account (admin SQL)'
    );
    alter table public.review_age_grants enable row level security;
    revoke all on public.review_age_grants from public, anon, authenticated;
  else
    v_had_grant := exists (select 1 from public.review_age_grants where user_id = v_uid);
  end if;

  perform 1 from public.profiles where id = v_uid for update;

  insert into public.staging_owner_age_grant_backup_20261213 (user_id, email, age_verified, age_verified_at, had_review_grant)
  select v_uid, v_email, p.age_verified, p.age_verified_at, v_had_grant
    from public.profiles p where p.id = v_uid
  on conflict (user_id) do nothing;

  update public.profiles
     set age_verified = true,
         age_verified_at = coalesce(age_verified_at, clock_timestamp())
   where id = v_uid;
  insert into public.review_age_grants (user_id, reason)
  values (v_uid, 'owner admin account stevejean77 staging (admin SQL, 2026-12-13)')
  on conflict (user_id) do nothing;
end $grant$;

commit;

-- 결과 확인 (읽기만 함). 기대: age_verified=t, gate_ok=t, admin_sql_grant=t
select u.email,
       p.age_verified,                                   -- 성인인증 완료 표시 (age_gate_status 가 보는 값)
       p.age_verified_at,
       (not coalesce((select enabled from public.app_flags where key = 'age_verification_required'), false))
         or coalesce(p.age_verified, false) as gate_ok,  -- age_gate_status 의 ok 와 같은 계산: true 면 본인인증 창이 안 뜸
       (select enabled from public.app_flags where key = 'age_verification_required') as gate_on,
       case when to_regclass('public.review_age_grants') is not null
            then exists (select 1 from public.review_age_grants g where g.user_id = u.id) else false end as admin_sql_grant,
       case when to_regclass('public.identity_verified_users') is not null
            then exists (select 1 from public.identity_verified_users v where v.user_id = u.id) else false end as real_danal_verified,  -- 이 SQL 로는 만들지 않음
       b.age_verified as backup_age_verified,             -- 실행 전 값
       b.had_review_grant as backup_had_review_grant
  from auth.users u
  join public.profiles p on p.id = u.id
  left join public.staging_owner_age_grant_backup_20261213 b on b.user_id = u.id
 where lower(u.email) = 'stevejean77@gmail.com';
