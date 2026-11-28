-- 읽기만 함. staging 전용. fix_23_14_solo_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select definition#>'{party,noFemale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select definition#>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = '10362'
  and (select definition#>>'{party,mustLive,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = '10362'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = 150
  and (select (definition#>>'{rules,maxTurns}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = 20
  and (select definition#>'{rules,enemyFirst}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select definition#>'{enemies,ids}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = '["10091"]'::jsonb
) as ok;
