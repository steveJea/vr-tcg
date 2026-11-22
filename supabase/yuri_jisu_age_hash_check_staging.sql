-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '79508ef2b173e879a38e63b2e7f8257b4c871f158203c3e5f630b7e5f0c3868b'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '3bb2c80e8be17c83b43539e596367b21ccccd38905cd06bcfdd341ad2c3b7d3b'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '0b822afea8d1357fa557b1c633a34ac771e6418769cc59bde157ec8f2f1fb0cf'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '9543209e70e4dee0a159b56001b64abc4177e218ffbb5763a46ff8167902b287'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = 'de65b58129decc08f085468388e483092f5200d32afc469d14277966455ccc6d'
) as ok;
