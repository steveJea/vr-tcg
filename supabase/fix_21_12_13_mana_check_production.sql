-- 읽기만 함. production 전용. fix_21_12_13_mana_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 68
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 13 and variant = '') = 68
  and (select (definition#>>'{rules,survive}')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 10
  and (select (definition#>>'{rules,survive}')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 13 and variant = '') = 8
  and (select definition#>'{rules,maxTurns}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') is null
  and (select definition#>'{rules,maxTurns}' from public.battle_story_defs_v2 where chapter = 21 and phase = 13 and variant = '') is null
  and (select definition#>'{rules,recharge}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') is null
  and (select definition#>'{rules,manaPerTurn}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') is null
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = 'NORMAL'
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 21 and phase = 12 and variant = '') = '10045'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 11 and variant = '') = 120
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 21 and phase = 10 and variant = '') = 80
) as ok;
