-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295'
) as ok;
