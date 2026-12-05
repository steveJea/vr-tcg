-- 확인용 (읽기 전용): guild_quest_stamina_phase_log_staging.sql 실행 뒤 ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and to_regclass('public.guild_quest_ledger_v5') is not null
  and (select relrowsecurity from pg_class where oid = 'public.guild_quest_ledger_v5'::regclass)
  and not has_table_privilege('authenticated', 'public.guild_quest_ledger_v5', 'select')
  and not has_table_privilege('authenticated', 'public.guild_quest_ledger_v5', 'insert')
  and exists (select 1 from pg_trigger where tgname = 'guild_quest_story_v5' and tgrelid = 'public.battle_events_v2'::regclass and not tgisinternal)
  and position('_guild_quest_log_v5' in pg_get_functiondef('public.story_sweep(int,int,int)'::regprocedure)) > 0
  and position('_phase2_old_story_sweep' in pg_get_functiondef('public.story_sweep(int,int,int)'::regprocedure)) > 0
  and has_function_privilege('authenticated', 'public.story_sweep(int,int,int)', 'execute')
  and not has_function_privilege('anon', 'public.story_sweep(int,int,int)', 'execute')
  and not has_function_privilege('authenticated', 'public._guild_quest_log_v5(uuid,text,text,int,int)', 'execute')
  and public._guild_quest_verified_v5('stamina') and public._guild_quest_verified_v5('phase') and public._guild_quest_verified_v5('draw')
) as ok;
