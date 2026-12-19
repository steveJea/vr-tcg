-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f'
) as ok;
