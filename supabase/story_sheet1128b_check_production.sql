-- 읽기만 함. production 전용. story_sheet1128b_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
-- 1128 을 이 파일 뒤에 다시 돌렸다면 ok=false 가 된다. 그때는 story_sheet1128b 를 한 번 더 실행.
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select count(*) from (values
    (8,11,'','{party,exclude}'::text[],'["10231"]'::jsonb),
    (11,16,'','{party,noMale}'::text[],null::jsonb),
    (11,16,'','{party,maxGrade}'::text[],null::jsonb),
    (11,16,'','{party,solo}'::text[],'true'::jsonb),
    (18,5,'','{rules}'::text[],'{"survive":12}'::jsonb)
  ) as t(c,p,v,path,val) join public.battle_story_defs_v2 d on d.chapter=t.c and d.phase=t.p and d.variant=t.v
    where (t.val is null and d.definition #> t.path is null) or d.definition #> t.path = t.val) = 5
) as ok;
