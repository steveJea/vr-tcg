-- 읽기만 함. staging 전용. story_ch24_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_ch24_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.story_phase_config where chapter = 24) = 14
  and (select count(*) from public.story_phase_config where chapter = 24 and enemy_count = 0) = 0
  and (select count(*) from public.story_phase_config where chapter = 24 and points = 1) = 14
  and (select type from public.story_phase_config where chapter = 24 and phase = 14) = 'boss'
  and (select enemy_count from public.story_phase_config where chapter = 24 and phase = 14) = 6
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '') = 14
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10325'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 1 and variant = '') = 200
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 2 and variant = '') = 150
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10325'
  and (select definition->'awaken'->>'id' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10060'
  and (select definition->'awaken'->>'on' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10323'
  and (select jsonb_array_length(definition->'party'->'mustLive') from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = 0
) as ok;
