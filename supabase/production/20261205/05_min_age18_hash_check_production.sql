-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/min_age18_hash_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d'
) as ok;
