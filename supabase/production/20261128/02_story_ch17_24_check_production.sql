-- 읽기만 함. 02_story_ch17_24_production.sql 뒤에 실행. 기대: ok=true, phases=71, defs=85
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select count(*) from public.story_phase_config where chapter between 20 and 24) = 71
  and (select type from public.story_phase_config where chapter = 17 and phase = 14) = 'boss'
  and (select count(*) from public.battle_story_defs_v2 where (chapter, phase, variant) in ((17,10,''),(17,11,''),(17,13,''),(17,14,''),(18,3,''),(18,4,''),(18,5,''),(19,7,''),(19,8,''),(19,9,''),(19,10,''),(19,11,''),(19,12,''),(19,13,''),(20,1,''),(20,2,''),(20,3,''),(20,4,''),(20,5,''),(20,6,''),(20,7,''),(20,8,''),(20,9,''),(20,10,''),(20,11,''),(20,12,''),(20,13,''),(21,1,''),(21,2,''),(21,3,''),(21,4,''),(21,5,''),(21,6,''),(21,7,''),(21,8,''),(21,9,''),(21,10,''),(21,11,''),(21,12,''),(21,13,''),(21,14,''),(22,1,''),(22,2,''),(22,3,''),(22,4,''),(22,5,''),(22,6,''),(22,7,''),(22,8,''),(22,9,''),(22,10,''),(22,11,''),(22,12,''),(22,13,''),(22,14,''),(23,1,''),(23,2,''),(23,3,''),(23,4,''),(23,5,''),(23,6,''),(23,7,''),(23,8,''),(23,9,''),(23,10,''),(23,11,''),(23,12,''),(23,13,''),(23,14,''),(23,15,''),(23,16,''),(24,1,''),(24,2,''),(24,3,''),(24,4,''),(24,5,''),(24,6,''),(24,7,''),(24,8,''),(24,9,''),(24,10,''),(24,11,''),(24,12,''),(24,13,''),(24,14,''))) = 85
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '' and (definition->'party'->>'solo')::boolean) = 14
  and (select (definition->>'specialTickets')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = 10
) as ok,
  (select count(*) from public.story_phase_config where chapter between 20 and 24) as phases,
  (select count(*) from public.battle_story_defs_v2 where chapter between 20 and 24) as defs_20_24;
