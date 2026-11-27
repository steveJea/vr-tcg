-- 읽기만 함. production 전용. fix_24_solo_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '') = 14
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '' and definition#>'{party,solo}' = 'true'::jsonb) = 14
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '' and jsonb_array_length(coalesce(definition#>'{party,forced}', '[]'::jsonb)) >= 1) = 14
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 24 and phase = 2 and variant = '') = 'true'::jsonb
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 2 and variant = '') = 150
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 24 and phase = 9 and variant = '') = 'SUPER RARE'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 24 and phase = 10 and variant = '') = 'SUPER RARE'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 24 and phase = 11 and variant = '') = 'HIGH RARE'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 9 and variant = '') = 150
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 1 and variant = '') = 200
  and (select definition#>'{party,forced}' from public.battle_story_defs_v2 where chapter = 24 and phase = 1 and variant = '') = '["10323","10338","10336","10418"]'::jsonb
  and (select definition#>'{party,forced}' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '["10546","10312"]'::jsonb
  and (select (definition#>>'{rules,maxTurns}')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = 20
) as ok;
