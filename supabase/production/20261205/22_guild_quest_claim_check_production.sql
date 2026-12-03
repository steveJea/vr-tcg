-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/guild_quest_claim_enable_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 확인용 (읽기 전용): 22_guild_quest_claim_production.sql 실행 뒤 ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and to_regprocedure('public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz)') is not null
  and public._guild_quest_verified_v5('draw') and public._guild_quest_verified_v5('checkin') and public._guild_quest_verified_v5('pvp_win')
  and public._guild_quest_verified_v5('tower') and public._guild_quest_verified_v5('levelup') and public._guild_quest_verified_v5('raid')
  and position('_guild_quest_daily_n_v5' in pg_get_functiondef('public.guild_quest_claim(int)'::regprocedure)) > 0
  and position('_guild_quest_guild_total_v5' in pg_get_functiondef('public.guild_weekly_claim(int,int)'::regprocedure)) > 0
  and position('claimable' in pg_get_functiondef('public.guild_quests()'::regprocedure)) > 0
  and position('claimable' in pg_get_functiondef('public.guild_dots()'::regprocedure)) > 0
  and not has_function_privilege('authenticated', 'public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz)', 'execute')
  and has_function_privilege('authenticated', 'public.guild_quest_claim(int)', 'execute')
  and not has_function_privilege('anon', 'public.guild_quest_claim(int)', 'execute')
) as ok;
