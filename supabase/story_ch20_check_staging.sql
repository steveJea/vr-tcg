-- 읽기만 함. staging 전용. story_ch20_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_ch20_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.story_phase_config where chapter = 20) = 13
  and (select count(*) from public.story_phase_config where chapter = 20 and enemy_count = 0) = 2
  and (select count(*) from public.story_phase_config where chapter = 20 and points = 1) = 13
  and (select type from public.story_phase_config where chapter = 20 and phase = 13) = 'boss'
  and (select enemy_count from public.story_phase_config where chapter = 20 and phase = 13) = 6
  and (select count(*) from public.battle_story_defs_v2 where chapter = 20 and variant = '') = 13
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = '10147'
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = '10146'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = 200
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 19 and phase = 7 and variant = '') = 200
  and (select count(*) from public.battle_story_defs_v2 where chapter = 19 and phase between 8 and 12 and variant = '' and (definition->>'mana')::int = 150) = 5
) as ok;
