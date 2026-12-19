-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94'
) as ok;
