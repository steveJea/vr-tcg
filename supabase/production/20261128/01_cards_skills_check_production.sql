-- 읽기만 함. 01_cards_skills_production.sql 뒤에 실행. 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select count(*) from public.battle_card_meta_v2 where id in ('10546','10548','10544','10545','10547','10549','10550','10551','10552','10553','10554','10555')) = 12
  and (select count(*) from public.story_card_pool where id in ('10546','10548') and not gacha) = 2
  and (select count(*) from public.reward_card_catalog where card_id in ('10546','10548')) = 2
  and (select count(*) from public.pvp_card_meta where id in ('10546','10548')) = 2
  and (select count(*) from public.story_skill_meta where (card_id, idx, unlock) in (('10462',1,2),('10264',1,2),('10389',1,2),('10451',1,2),('10546',1,2),('10546',2,5),('10546',3,7),('10546',4,10),('10362',1,2))) = 9
) as ok;
