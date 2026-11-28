-- 읽기만 함. staging 전용. fix_18_3_5_solo_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.battle_story_defs_v2
        where chapter = 18 and phase in (3, 4, 5) and variant = ''
          and definition#>'{party,solo}' = 'true'::jsonb
          and definition#>'{party,maxGrade}' is null
          and definition#>'{party,exclude}' is null
          and definition#>'{party,noMale}' is null) = 3
  and (select definition#>>'{party,forced}' from public.battle_story_defs_v2 where chapter = 18 and phase = 3 and variant = '') = '["10535"]'
  and (select definition#>>'{party,forced}' from public.battle_story_defs_v2 where chapter = 18 and phase = 4 and variant = '') = '["10535", "10538"]'
  and (select definition#>>'{party,forced}' from public.battle_story_defs_v2 where chapter = 18 and phase = 5 and variant = '') = '["10535", "10538", "10537"]'
  and (select jsonb_array_length(definition#>'{party,mustLive}') from public.battle_story_defs_v2 where chapter = 18 and phase = 5 and variant = '') = 0
  and (select definition#>>'{party,maxGrade}' from public.battle_story_defs_v2 where chapter = 18 and phase = 7 and variant = '') = 'SUPER RARE'
) as ok;
