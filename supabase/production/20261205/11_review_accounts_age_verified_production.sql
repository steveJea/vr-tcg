-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 게임물관리위원회(등급분류 심사)용 계정 3개에 관리자 권한으로 성인인증 완료(age_verified=true) 표시.
--   · 이유: 1인 1계정(DI) 규칙 때문에 한 사람이 3개 계정을 본인인증할 수 없음 → 형님 결정(12/2): 관리자 SQL 로 부여.
--   · 본인인증 기록(identity_verified_users)은 만들지 않는다 = 누구의 신원 정보도 쓰지 않음.
--   · 부여 내역은 public.review_age_grants 에 남긴다(되돌리기: 11_review_accounts_revoke_production.sql).
--   · 같은 3개 이메일을 곧 오픈 잠금의 허용 이메일(maintenance.allow_emails)에도 추가한다(잠금 중에도 입장 확인 가능). 기존 허용 이메일은 그대로.
-- 사용법: 아래 v_emails 의 REPLACE_ME 3개를 심의용 계정 이메일로 바꾸고 SQL Editor 에서 통째로 실행.
--   먼저 그 3개 계정으로 ag.violenceroyale.com 에 한 번씩 로그인해 두어야 함(계정이 있어야 부여됨).
-- 여러 번 실행해도 결과 같음. 지우는 것 없음.
begin;
do $grant$
declare
  v_emails text[] := array[
    'REPLACE_ME_1@example.com',
    'REPLACE_ME_2@example.com',
    'REPLACE_ME_3@example.com'
  ];
  e text; n int; uid uuid; v_norm text[] := '{}';
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified') then
    raise exception 'STOP: run age_19plus_production.sql first (profiles.age_verified)';
  end if;
  if to_regclass('public.maintenance') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'maintenance' and column_name = 'allow_emails') then
    raise exception 'STOP: maintenance(allow_emails) missing';
  end if;
  foreach e in array v_emails loop
    e := lower(btrim(e));
    if e like 'replace_me%' or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'STOP: 이메일 3개를 먼저 채워 주세요 (지금 값: %)', e;
    end if;
    if e = any(v_norm) then raise exception 'STOP: 같은 이메일이 두 번 있어요: %', e; end if;
    v_norm := v_norm || e;
  end loop;
  if cardinality(v_norm) <> 3 then raise exception 'STOP: 이메일은 정확히 3개'; end if;

  create table if not exists public.review_age_grants (
    user_id uuid primary key references auth.users(id) on delete cascade,
    granted_at timestamptz not null default clock_timestamp(),
    reason text not null default 'gcrb review account (admin SQL, 2026-12-05)'
  );
  alter table public.review_age_grants enable row level security;
  revoke all on public.review_age_grants from public, anon, authenticated;

  foreach e in array v_norm loop
    select count(*) into n from auth.users where lower(email) = e;
    if n <> 1 then
      raise exception 'STOP: 계정을 찾을 수 없거나 여러 개예요 (%, %개). 그 이메일로 ag.violenceroyale.com 에 먼저 로그인해 주세요', e, n;
    end if;
    select id into uid from auth.users where lower(email) = e;
    if not exists (select 1 from public.profiles where id = uid) then
      raise exception 'STOP: 프로필이 아직 없어요 (%). 한 번 로그인해 게임 화면까지 들어가 주세요', e;
    end if;
    update public.profiles set age_verified = true, age_verified_at = coalesce(age_verified_at, clock_timestamp()) where id = uid;
    insert into public.review_age_grants (user_id) values (uid) on conflict (user_id) do nothing;
  end loop;

  update public.maintenance
     set allow_emails = (select array_agg(distinct x order by x) from unnest(coalesce(allow_emails, '{}'::text[]) || v_norm) x),
         updated_at = clock_timestamp()
   where id = 1;
  if (select cardinality(allow_emails) from public.maintenance where id = 1) > 30 then
    raise exception 'STOP: 허용 이메일이 30개를 넘어요';
  end if;
end $grant$;
commit;
-- 결과: 3줄, age_verified=true, in_allow_list=true
select u.email, p.age_verified, p.age_verified_at, g.granted_at,
       lower(u.email) = any(select lower(x) from unnest((select allow_emails from public.maintenance where id = 1)) x) as in_allow_list
  from public.review_age_grants g join auth.users u on u.id = g.user_id join public.profiles p on p.id = g.user_id
 order by u.email;
