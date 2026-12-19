-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'cad6989a9936908543c11c689276b43925f104c2ef6ae798638deca689e0d8ee'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'bf748daa03007bd94daaddeb4525a3ab21b0b634532285dd3d1ce5043b86afbc'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '58f5fb421f04a0b558836d0d4783900e01d2ee7c3f92d0cc3283b8a533039e95'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '1d7c28ced45c738e2411ba5145bde7afdd7360ffc686405be10000903beb0a80'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '39246530031a592f1dff4ed25ece84fef5858608472be6baad3c686ce3c72a5d'
) as ok;
