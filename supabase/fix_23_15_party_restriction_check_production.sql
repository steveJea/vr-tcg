-- 읽기만 함. production 전용. fix_23_15_party_restriction_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
-- 진단이 필요하면 아래를 따로 실행:
--   select definition->'party', definition->>'mana'
--     from public.battle_story_defs_v2 where chapter=23 and phase=15 and variant='';
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 'HIGH RARE'
  and (select definition#>'{party,noFemale}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') is null
  and (select definition#>'{party,solo}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') is null
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = '10362'
  and (select definition#>>'{party,mustLive,0}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = '10362'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = 180
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = '10091'
  and (select definition#>'{enemies,ids}' from public.battle_story_defs_v2 where chapter = 23 and phase = 15 and variant = '') = '["10091","10207","10208","10133","10090","10141"]'::jsonb
) as ok;
