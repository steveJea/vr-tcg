-- 읽기만 함. production 전용. fix_23_3_enemies_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select definition#>'{enemies,ids}' from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = '["10551", "10552"]'::jsonb
  and (select (definition#>>'{enemies,boost,10551,storyLv}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = 50
  and (select (definition#>>'{enemies,boost,10552,storyLv}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = 50
  and (select (definition#>>'{enemies,boost,10552,HP}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = 297
  and (select (definition#>>'{enemies,levels,10552}')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = 1
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = '10551'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = 200
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 3 and variant = '') = '10555'
  and (select definition#>'{enemies,ids}' from public.battle_story_defs_v2 where chapter = 23 and phase = 2 and variant = '') = '["10551", "10551"]'::jsonb
) as ok;
