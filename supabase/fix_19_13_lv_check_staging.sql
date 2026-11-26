-- 읽기만 함. staging 전용. fix_19_13_lv_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select definition#>>'{party,levels,10062}' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '100'
  and (select definition#>>'{party,battleLevels,10062}' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '10'
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '10062'
  and (select definition#>>'{party,mustLive,0}' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '10062'
  and (select definition#>'{rules,maxTurns}' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') is null
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '10534'
  and (select definition->>'type' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = 'boss'
  and (select definition->>'mana' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '60'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 19 and phase = 13 and variant = '') = '10534'
) as ok;
