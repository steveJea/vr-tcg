-- 읽기만 함. sheet_skills1127_staging.sql (staging 전용) 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_sheet1127_skills_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.story_skill_meta m join (values
  ('10015',1,2),
  ('10017',1,2),
  ('10136',1,4),
  ('10205',1,3),
  ('10338',1,2),
  ('10336',1,2),
  ('10035',1,2),
  ('10036',1,2),
  ('10041',1,2),
  ('10047',1,5),
  ('10065',1,5),
  ('10078',1,2),
  ('10102',1,2),
  ('10123',1,2),
  ('10371',1,2),
  ('10288',1,2),
  ('10374',1,4),
  ('10203',1,5),
  ('10239',1,5),
  ('10138',1,2),
  ('10137',1,2),
  ('10400',1,5),
  ('10282',1,5)
  ) as v(card_id, idx, unlock) on m.card_id = v.card_id and m.idx = v.idx and m.unlock = v.unlock) = 23
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11'
) as ok;
