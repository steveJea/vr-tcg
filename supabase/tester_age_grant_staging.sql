-- STAGING ONLY (cuyqchmdcnsgzkwyclji · DB 고유번호 7703759698107299042). 운영 DB 에서는 STOP.
-- 테섭 시험 계정(예: 테스트순이)에 관리자 권한으로 성인인증 완료(age_verified=true) 표시.
--   · 이유: 1인 1계정 규칙 때문에 형님 명의로 여러 계정을 본인인증할 수 없음 → 심의 계정과 같은 방식.
--   · 본인인증 기록(identity_verified_users)은 만들지 않음 = 누구의 신원 정보도 쓰지 않음.
-- 사용법: 아래 v_emails 의 REPLACE_ME 를 시험 계정 이메일로 바꾸고(여러 개 가능) SQL Editor 에서 통째로 실행.
--   테섭에 아직 없는 계정은 건너뛰니, 나중에 로그인한 뒤 다시 실행하면 됨. 여러 번 실행해도 결과 같음. 지우는 것 없음.
begin;
do $grant$
declare
  v_emails text[] := array[
    'mbbs.art@gmail.com',
    'notcold7896@gmail.com',
    'steve@toyoudream.com',
    'steve.chang7896@gmail.com'
  ];
  e text; n int; uid uuid;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified') then
    raise exception 'STOP: run age_19plus_staging.sql first (profiles.age_verified)';
  end if;

  create table if not exists public.review_age_grants (
    user_id uuid primary key references auth.users(id) on delete cascade,
    granted_at timestamptz not null default clock_timestamp(),
    reason text not null default 'staging tester account (admin SQL)'
  );
  alter table public.review_age_grants enable row level security;
  revoke all on public.review_age_grants from public, anon, authenticated;

  foreach e in array v_emails loop
    e := lower(btrim(e));
    if e like 'replace_me%' or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'STOP: 이메일을 먼저 채워 주세요 (지금 값: %)', e;
    end if;
    select count(*) into n from auth.users where lower(email) = e;
    if n <> 1 then
      raise notice '건너뜀: 테섭에 계정이 없거나 여러 개예요 (%, %개). 그 이메일로 테섭에 로그인한 뒤 다시 실행하면 돼요', e, n;
      continue;
    end if;
    select id into uid from auth.users where lower(email) = e;
    if not exists (select 1 from public.profiles where id = uid) then
      raise notice '건너뜀: 프로필이 아직 없어요 (%). 게임 화면까지 한 번 들어간 뒤 다시 실행하면 돼요', e;
      continue;
    end if;
    update public.profiles set age_verified = true, age_verified_at = coalesce(age_verified_at, clock_timestamp()) where id = uid;
    insert into public.review_age_grants (user_id, reason) values (uid, 'staging tester account (admin SQL)') on conflict (user_id) do nothing;
  end loop;
end $grant$;
commit;
-- 결과: 넣은 이메일마다 age_verified=true
select u.email, p.age_verified, p.age_verified_at, g.granted_at
  from public.review_age_grants g join auth.users u on u.id = g.user_id join public.profiles p on p.id = g.user_id
 order by g.granted_at desc;
