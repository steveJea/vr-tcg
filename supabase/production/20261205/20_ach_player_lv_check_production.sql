-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/ach_player_lv_20261202_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 운영 ONLY 읽기만 함 (아무것도 바꾸지 않음). 20_ach_player_lv_production.sql 실행 후 한 줄로 확인.
-- 기대: ok=true. 아래 칸은 참고용 숫자입니다.
--   lv_ge_10/30/50/80 = 해당 레벨 이상인 계정 수(= 이론상 받을 수 있는 사람 수)
--   claimed_10/30/50/80 = 이미 받은 계정 수 · grant_log_missing = 받음 표시는 있는데 지급 로그가 없는 건수(0이어야 함)
select
  (
    (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
    and to_regprocedure('public._ach_lv_old_prog(uuid,text)') is not null
    and position('player_lv' in pg_get_functiondef('public._ach_prog(uuid,text)'::regprocedure)) > 0
    and position('player_state' in pg_get_functiondef('public._ach_prog(uuid,text)'::regprocedure)) > 0
    and position('''player_lv''' in pg_get_functiondef('public._ach_json(uuid)'::regprocedure)) > 0
    and not has_function_privilege('authenticated', 'public._ach_prog(uuid,text)', 'execute')
    and not has_function_privilege('anon', 'public._ach_prog(uuid,text)', 'execute')
    and not has_function_privilege('authenticated', 'public._ach_lv_old_prog(uuid,text)', 'execute')
    and has_function_privilege('authenticated', 'public.achievements_claim(text)', 'execute')
    and not exists (select 1 from public.achievement_claims c where c.key like 'player_lv:%' and not exists (
      select 1 from public.reward_claims r where r.user_id = c.user_id and r.reward_kind = 'ach' and r.source_or_period = 'ach:' || c.key))
  ) as ok,
  (select count(*) from public.player_state where level >= 10) as lv_ge_10,
  (select count(*) from public.player_state where level >= 30) as lv_ge_30,
  (select count(*) from public.player_state where level >= 50) as lv_ge_50,
  (select count(*) from public.player_state where level >= 80) as lv_ge_80,
  (select count(*) from public.achievement_claims where key = 'player_lv:10') as claimed_10,
  (select count(*) from public.achievement_claims where key = 'player_lv:30') as claimed_30,
  (select count(*) from public.achievement_claims where key = 'player_lv:50') as claimed_50,
  (select count(*) from public.achievement_claims where key = 'player_lv:80') as claimed_80,
  (select count(*) from public.achievement_claims c where c.key like 'player_lv:%' and not exists (
    select 1 from public.reward_claims r where r.user_id = c.user_id and r.reward_kind = 'ach' and r.source_or_period = 'ach:' || c.key)) as grant_log_missing;
