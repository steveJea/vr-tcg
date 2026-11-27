-- 읽기만 함. production 전용. fix_20_22_ban_turns_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 20 and phase = 1 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 20 and phase = 1 and variant = '') is null
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 20 and phase = 8 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,exclude}' from public.battle_story_defs_v2 where chapter = 20 and phase = 8 and variant = '') is null
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 20 and phase = 8 and variant = '') = '10317'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 20 and phase = 8 and variant = '') = 120
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 20 and phase = 12 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,exclude,0}' from public.battle_story_defs_v2 where chapter = 20 and phase = 12 and variant = '') = '10312'
  and (select definition#>>'{party,exclude,1}' from public.battle_story_defs_v2 where chapter = 20 and phase = 12 and variant = '') = '10108'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = 'SUPER RARE'
  and (select definition#>>'{party,exclude,0}' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = '10108'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 21 and phase = 6 and variant = '') = 'HIGH RARE'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 21 and phase = 7 and variant = '') = 'RARE'
  and (select definition#>'{party,exclude}' from public.battle_story_defs_v2 where chapter = 21 and phase = 7 and variant = '') is null
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 'NORMAL'
  and (select definition#>'{party,exclude}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') is null
  and (select (definition#>>'{rules,survive}')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 10
  and (select definition#>'{rules,maxTurns}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') is null
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 120
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 21 and phase = 8 and variant = '') = '10045'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 21 and phase = 14 and variant = '') = 'RARE'
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 21 and phase = 14 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,exclude,0}' from public.battle_story_defs_v2 where chapter = 21 and phase = 14 and variant = '') = '10297'
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 22 and phase = 11 and variant = '') = 'true'::jsonb
  and (select definition#>'{party,exclude}' from public.battle_story_defs_v2 where chapter = 22 and phase = 11 and variant = '') is null
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 22 and phase = 12 and variant = '') = 'HIGH RARE'
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 22 and phase = 12 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,exclude,0}' from public.battle_story_defs_v2 where chapter = 22 and phase = 12 and variant = '') = '10290'
  and (select definition#>>'{party,exclude,1}' from public.battle_story_defs_v2 where chapter = 22 and phase = 12 and variant = '') = '10097'
  and (select (definition#>>'{rules,maxTurns}')::int from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = 40
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = 'true'::jsonb
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = '10551'
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = '10513'
) as ok;
