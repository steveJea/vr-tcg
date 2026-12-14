-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = 'f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688'
) as ok;
