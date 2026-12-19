-- =====================================================================
-- 12/5 범용 증표 59종 (부가효과 누적 · 새 전투 효과): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 순서: sigil_gen59_staging.sql → 이 파일.
-- 이전 값은 sigil_v2_hash_staging.sql 실행 후 값 (아직 안 돌렸어도 그 전 값에서 이어서 갱신).
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_gen59_hash_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: gen59 hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177' where singleton and engine_hash in ('a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad', 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa', '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31', 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837', 'cad6989a9936908543c11c689276b43925f104c2ef6ae798638deca689e0d8ee', 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177');
  update public.guildbattle_policy_v4 set engine_hash = '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff' where singleton and engine_hash in ('57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2', '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea', 'abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb', '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e', '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462', 'bf748daa03007bd94daaddeb4525a3ab21b0b634532285dd3d1ce5043b86afbc', '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff');
  update public.arcade_policy_v5 set engine_hash = 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829' where singleton and engine_hash in ('f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3', '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29', '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb', '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd', '58f5fb421f04a0b558836d0d4783900e01d2ee7c3f92d0cc3283b8a533039e95', 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829');
  update public.battle_replay_policy_v6 set engine_hash = 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066' where singleton and engine_hash in ('ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da', '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2', '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb', '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993', '1d7c28ced45c738e2411ba5145bde7afdd7360ffc686405be10000903beb0a80', 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066');
  update public.battle_replay_policy_v7 set engine_hash = '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb' where singleton and engine_hash in ('e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11', '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d', '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762', '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94', '39246530031a592f1dff4ed25ece84fef5858608472be6baad3c686ce3c72a5d', '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. Edge Function 5개를 새로 배포했는지, sigil_v2_hash_staging.sql 이전 단계 SQL 을 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
