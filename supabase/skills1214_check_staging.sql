-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985'
  and (select count(*) from public.story_skill_meta where (card_id, idx, unlock) in (('10062',1,2), ('10256',1,2), ('10047',1,3))) = 3
) as ok;
