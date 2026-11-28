-- 읽기만 함. 03_engine_hash_production.sql 뒤에 실행. 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557'
) as ok;
