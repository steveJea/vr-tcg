-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'd7c2028bc7ce6eb917348aaf6aa351fbbaca821970620ff866c4b6169e5e16e9'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'fa3d0389502e95ea98297ca83dd5ae8e8c84acda88460c052b19fb5db894927d'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '562200333502e52bbb30d5f80f598b220abdcf6fb4d67381bc1bca87252ad2f6'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = 'd4a86c6003d869e6daed3cd45c5c8aa2232bf8986aa4dea61fc800d1b7b749a1'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = 'e8b48fb81e81873cbb4ce6ecd2c8e478006c3b697b930ae198aea71d98351589'
) as ok;
