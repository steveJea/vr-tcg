-- =====================================================================
-- 12/4 스킬 시트 수정: 김수진(3스킬 액티브화·전체 공격)·이수영(면역·반격 처치)·하승진(전체 공격 3스킬)·임예리(턴 시작 타격 흡수)·이진경(타격 + 처치 쿨타임)·
-- 인창수(남성 추가 피해·출혈)·임규리/김진호/조윤이 표기. 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 카드 데이터·해금 메타는 이미 DB 에 있어 바꾸지 않습니다 (김수진 POWER 는 앱 데이터).
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 순서: raid_hitcap30k_weak_staging.sql (12/2 균열 토벌, 아직이면 먼저) → 이 파일.
-- 이전 값은 min_age18_hash_staging.sql·raid_hitcap30k_weak_staging.sql (12/2) 실행 후 값 (그 전 값에서도 이어서 갱신).
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_skills1204_hash_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: skills 1204 hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837' where singleton and engine_hash in ('a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad', 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa', '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31', 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837');
  update public.guildbattle_policy_v4 set engine_hash = '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462' where singleton and engine_hash in ('57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2', '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea', 'abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb', '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e', '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462');
  update public.arcade_policy_v5 set engine_hash = '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd' where singleton and engine_hash in ('f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3', '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29', '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb', '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd');
  update public.battle_replay_policy_v6 set engine_hash = '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993' where singleton and engine_hash in ('ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da', '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2', '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb', '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993');
  update public.battle_replay_policy_v7 set engine_hash = '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94' where singleton and engine_hash in ('e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11', '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d', '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762', '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. min_age18_hash_staging.sql · raid_hitcap30k_weak_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
