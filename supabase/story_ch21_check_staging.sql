-- 읽기만 함. staging 전용. story_ch21_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_ch21_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.story_phase_config where chapter = 21) = 14
  and (select count(*) from public.story_phase_config where chapter = 21 and enemy_count = 0) = 0
  and (select count(*) from public.story_phase_config where chapter = 21 and points = 1) = 14
  and (select type from public.story_phase_config where chapter = 21 and phase = 14) = 'boss'
  and (select enemy_count from public.story_phase_config where chapter = 21 and phase = 14) = 6
  and (select count(*) from public.battle_story_defs_v2 where chapter = 21 and variant = '') = 14
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 21 and phase = 14 and variant = '') = '10151'
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 21 and phase = 14 and variant = '') = '10147'
  and (select (definition->'rules'->>'survive')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 10
  and (select (definition->'rules'->>'survive')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 13 and variant = '') = 8
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 10 and variant = '') = 80
) as ok;
