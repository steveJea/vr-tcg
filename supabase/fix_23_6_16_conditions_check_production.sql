-- 읽기만 함. production 전용. fix_23_6_16_conditions_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 6 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,noFemale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 6 and variant = '') is null
  and (select definition#>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 6 and variant = '') is null
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 7 and variant = '') = 60
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 7 and variant = '') = 'NORMAL'
  and (select definition#>'{party,noFemale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 7 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 8 and variant = '') = 'RARE'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 9 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 9 and variant = '') is null
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 10 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 10 and variant = '') = '10362'
  and (select definition#>>'{party,forced,1}' from public.battle_story_defs_v2 where chapter = 23 and phase = 10 and variant = '') = '10207'
  and (select definition#>>'{party,mustLive,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 10 and variant = '') = '10362'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 13 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select definition#>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') is null
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 14 and variant = '') = 150
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 180
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 'HIGH RARE'
  and (select definition->>'type' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 'boss'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 16 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 16 and variant = '') = '10070'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 6 and variant = '') = 150
  and (select (definition#>>'{rules,maxTurns}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 7 and variant = '') = 20
  and (select definition#>'{enemies,ids}' from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = '["10551", "10552"]'::jsonb
) as ok;
