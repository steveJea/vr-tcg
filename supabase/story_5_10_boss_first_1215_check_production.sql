-- 읽기만 함. production 전용. story_5_10_boss_first_1215_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select count(*) from (values
    (5,10,'','{enemies}'::text[],'{"ids":["10360","10357","10168","10143","10147"],"boost":{"10357":{"HP":240,"ATK":40,"DEF":30,"power":7800},"10360":{"HP":360,"ATK":62,"DEF":44,"power":4883}},"storyLevels":{"10143":25,"10147":25,"10168":25}}'::jsonb)
  ) as t(c,p,v,path,val) join public.battle_story_defs_v2 d on d.chapter=t.c and d.phase=t.p and d.variant=t.v
    where (t.val is null and d.definition #> t.path is null) or d.definition #> t.path = t.val) = 1
) as ok;
