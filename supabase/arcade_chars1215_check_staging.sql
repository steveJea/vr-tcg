-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496'
) as ok;
