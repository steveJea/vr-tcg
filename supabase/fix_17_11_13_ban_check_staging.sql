-- 읽기만 함. staging 전용. fix_17_11_13_ban_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select definition#>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 17 and phase = 11 and variant = '') is null
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 17 and phase = 11 and variant = '') is null
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 17 and phase = 11 and variant = '') = '10307'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 17 and phase = 11 and variant = '') = '10025'
  and (select definition#>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 17 and phase = 13 and variant = '') is null
  and (select definition#>'{party,noMale}' from public.battle_story_defs_v2 where chapter = 17 and phase = 13 and variant = '') = 'true'::jsonb
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 17 and phase = 13 and variant = '') = '10307'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 17 and phase = 13 and variant = '') = '10200'
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 17 and phase = 9 and variant = '') = 'HIGH RARE'
) as ok;
