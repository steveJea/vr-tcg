-- =====================================================================
-- 운영(실서버) 전용 · 형님 계정(mbbs.art@gmail.com) 성인인증 완료 표시 + 계정 레벨 50
-- 목적: 실서버에서 mbbs.art 계정으로 거래소 거래를 녹화할 수 있게 합니다.
--
-- 하는 일 (이 계정 하나만 바꿉니다. 이메일은 아래 auth.users 조회로만 찾습니다)
--  1) 성인인증 완료 표시: 심의용 계정 3개에 쓴 방식(supabase/production/20261205/11_review_accounts_age_verified_production.sql)과 같습니다.
--     · profiles.age_verified = true (이미 시각이 있으면 그대로), profiles.age_verified_at 이 비어 있으면 지금 시각.
--       게임의 본인인증 창은 age_gate_status() 가 이 profiles.age_verified 값을 보고 판단합니다.
--     · public.review_age_grants 에 부여 기록을 남깁니다(표가 없으면 만들고, 이미 있으면 그대로 둡니다).
--  2) 계정 레벨 50: 계정 레벨은 public.player_state.level 에 저장됩니다(화면은 player_status() 로 이 값을 읽음).
--     · level 이 50 보다 낮으면 50 으로 올립니다. 이미 50 이상이면 낮추지 않고 그대로 둡니다.
--     · xp 는 "지금 레벨 안에서 모은 경험치"라서 레벨을 올릴 때 0(레벨 50 시작점)으로 둡니다.
--     · 행동력(stamina)은 바꾸지 않습니다.
--
-- 하지 않는 일
--  · 본인인증 기록(identity_verified_users)은 만들지 않습니다 = 누구의 신원 정보도 쓰지 않습니다.
--    (형님 명의 실제 본인인증은 stevejean77 계정에 이미 있습니다.)
--  · 레벨업 보상(골드·행동력), 레벨 달성 안내 보상, 업적 「모험가의 길」 보상은 주지 않습니다.
--    업적 「모험가의 길」 10·30·50Lv 보상은 레벨 50 이 되면 업적 화면에서 직접 받을 수 있는 상태가 됩니다.
--  · 게임 코드·함수·다른 계정은 바꾸지 않습니다.
--
-- 여러 번 실행해도 결과는 같습니다. 계정이 없거나 2개 이상이면, 프로필이나 레벨 행이 없으면 아무것도 바꾸지 않고 멈춥니다.
-- 주의: 실행 전에 이 계정의 게임 탭을 모두 닫고, 실행 뒤 게임을 새로 열어 주세요(새로고침 또는 다시 로그인).
-- 되돌리기: 실행 전 값은 public.owner_mbbs_art_age_level_backup_20261211 표에 남습니다.
-- =====================================================================

begin;

-- 실행 전 값 백업 (service_role 외에는 접근 불가. 이미 있으면 처음 값 유지)
create table if not exists public.owner_mbbs_art_age_level_backup_20261211 (
  user_id uuid primary key,
  email text not null,
  age_verified boolean,
  age_verified_at timestamptz,
  had_review_grant boolean,
  had_player_state boolean,
  player_level int,
  player_xp int,
  player_stamina int,
  saved_at timestamptz not null default clock_timestamp()
);
alter table public.owner_mbbs_art_age_level_backup_20261211 enable row level security;
revoke all on public.owner_mbbs_art_age_level_backup_20261211 from public, anon, authenticated;

do $fix$
declare
  v_email text := 'mbbs.art@gmail.com';
  v_uid uuid;
  v_n int;
  v_had_grant boolean := false;
begin
  -- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 실서버(production) DB 에서만 실행해 주세요';
  end if;
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age_verified_at') then
    raise exception 'STOP: profiles.age_verified 칸이 없어요';
  end if;
  if to_regclass('public.player_state') is null then
    raise exception 'STOP: player_state 표가 없어요';
  end if;

  select count(*) into v_n from auth.users where lower(email) = lower(v_email);
  if v_n <> 1 then
    raise exception 'STOP: % 계정이 %개예요. 아무것도 바꾸지 않았어요', v_email, v_n;
  end if;
  select id into v_uid from auth.users where lower(email) = lower(v_email);
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'STOP: % 프로필이 아직 없어요. 한 번 로그인해 게임 화면까지 들어가 주세요', v_email;
  end if;
  if not exists (select 1 from public.player_state where user_id = v_uid) then
    raise exception 'STOP: % 레벨 정보(player_state)가 아직 없어요. 한 번 로그인해 게임 화면까지 들어가 주세요', v_email;
  end if;

  if to_regclass('public.review_age_grants') is null then
    create table public.review_age_grants (
      user_id uuid primary key references auth.users(id) on delete cascade,
      granted_at timestamptz not null default clock_timestamp(),
      reason text not null default 'gcrb review account (admin SQL, 2026-12-05)'
    );
    alter table public.review_age_grants enable row level security;
    revoke all on public.review_age_grants from public, anon, authenticated;
  else
    v_had_grant := exists (select 1 from public.review_age_grants where user_id = v_uid);
  end if;

  -- 행 잠금
  perform 1 from public.profiles where id = v_uid for update;
  perform 1 from public.player_state where user_id = v_uid for update;

  insert into public.owner_mbbs_art_age_level_backup_20261211
    (user_id, email, age_verified, age_verified_at, had_review_grant, had_player_state, player_level, player_xp, player_stamina)
  select v_uid, v_email, p.age_verified, p.age_verified_at, v_had_grant, true, s.level, s.xp, s.stamina
    from public.profiles p join public.player_state s on s.user_id = p.id
   where p.id = v_uid
  on conflict (user_id) do nothing;

  -- 1) 성인인증 완료 표시 (심의용 계정과 같은 방식)
  update public.profiles
     set age_verified = true,
         age_verified_at = coalesce(age_verified_at, clock_timestamp())
   where id = v_uid;
  insert into public.review_age_grants (user_id, reason)
  values (v_uid, 'owner admin account mbbs.art (admin SQL, 2026-12-11)')
  on conflict (user_id) do nothing;

  -- 2) 계정 레벨 50 (이미 50 이상이면 그대로)
  update public.player_state
     set level = 50, xp = 0, updated_at = now()
   where user_id = v_uid and level < 50;
end $fix$;

commit;

-- 결과 확인 (읽기만 함). 기대: age_verified=t, gate_ok=t, admin_sql_grant=t, level=50 이상
select u.email,
       p.age_verified,                                   -- 성인인증 완료 표시 (age_gate_status 가 보는 값)
       p.age_verified_at,
       (not coalesce((select enabled from public.app_flags where key = 'age_verification_required'), false))
         or coalesce(p.age_verified, false) as gate_ok,  -- age_gate_status 의 ok 와 같은 계산: true 면 본인인증 창이 안 뜸
       (select enabled from public.app_flags where key = 'age_verification_required') as gate_on,
       exists (select 1 from public.review_age_grants g where g.user_id = u.id) as admin_sql_grant,
       exists (select 1 from public.identity_verified_users v where v.user_id = u.id) as real_danal_verified,  -- 기대: false (만들지 않음)
       s.level,                                          -- 계정 레벨 (기대: 50 이상)
       s.xp,                                             -- 지금 레벨 안에서 모은 경험치
       case when s.level >= 100 then 0 else public._player_xp_need(s.level) end as xp_next,
       s.stamina,
       public._stamina_max(s.level) as stamina_max,
       s.level >= coalesce((select val from public.trade_config where key = 'min_level'), 0) as trade_level_ok,
       u.created_at <= now() - make_interval(days => coalesce((select val from public.trade_config where key = 'min_account_days'), 0)) as trade_account_age_ok,
       b.age_verified as backup_age_verified,
       b.player_level as backup_level,
       b.player_xp as backup_xp
  from auth.users u
  join public.profiles p on p.id = u.id
  left join public.player_state s on s.user_id = u.id
  left join public.owner_mbbs_art_age_level_backup_20261211 b on b.user_id = u.id
 where lower(u.email) = 'mbbs.art@gmail.com';
