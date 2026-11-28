-- 읽기만 함. staging 전용. fix_17_14_jina_required_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select type from public.story_phase_config where chapter = 17 and phase = 14) = 'boss'
  and (select definition->>'type' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = 'boss'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '10200'
  and (select definition#>>'{enemies,ids,0}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '10200'
  and (select definition->>'enemyFirst' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = 'true'
  and (select definition#>'{party,forced}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '["10290"]'::jsonb
  and (select definition#>'{party,mustLive}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '["10311"]'::jsonb
  and (select definition#>>'{party,levels,10290}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '45'
  and (select definition#>'{party,levels,10307}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') is null
  and (select definition#>>'{awaken,on}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '10290'
  and (select definition#>>'{awaken,id}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') = '10311'
  and (select definition#>'{awaken,pauseOnEntrance}' from public.battle_story_defs_v2 where chapter = 17 and phase = 14 and variant = '') is null
  and (select definition#>>'{party,forced,0}' from public.battle_story_defs_v2 where chapter = 17 and phase = 13 and variant = '') = '10307'
) as ok;
