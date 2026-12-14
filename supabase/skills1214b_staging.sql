-- =====================================================================
-- 12/14 스킬 시트 후속 (THE HERMIT 즉사: 피해 면역이면 안 통함): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 예상(12/14 스킬 시트 후)과 다르면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_skills1214b_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: skills1214 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6' where singleton and engine_hash in ('74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4', '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6');
  update public.guildbattle_policy_v4 set engine_hash = 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87' where singleton and engine_hash in ('8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b', 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87');
  update public.arcade_policy_v5 set engine_hash = '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e' where singleton and engine_hash in ('1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b', '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e');
  update public.battle_replay_policy_v6 set engine_hash = '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f' where singleton and engine_hash in ('86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207', '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f');
  update public.battle_replay_policy_v7 set engine_hash = '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f' where singleton and engine_hash in ('96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985', '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. skills1214_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
