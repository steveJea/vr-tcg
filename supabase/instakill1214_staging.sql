-- =====================================================================
-- 12/14 즉사 규칙 통일 (모든 즉사가 피해 면역·불사 등 버프 무시): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 skills1214 후 값·skills1214b 후 값 둘 중 하나면 갱신 (이미 새 값이면 그대로). 그 외면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_instakill1214_sql.py (직접 고치지 말 것)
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
  update public.pvp_policy_v3 set engine_hash = '63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8' where singleton and engine_hash in ('74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4', '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6', '63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8');
  update public.guildbattle_policy_v4 set engine_hash = 'ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255' where singleton and engine_hash in ('8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b', 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87', 'ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255');
  update public.arcade_policy_v5 set engine_hash = '88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d' where singleton and engine_hash in ('1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b', '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e', '88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d');
  update public.battle_replay_policy_v6 set engine_hash = '7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad' where singleton and engine_hash in ('86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207', '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f', '7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad');
  update public.battle_replay_policy_v7 set engine_hash = 'f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688' where singleton and engine_hash in ('96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985', '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f', 'f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. skills1214_staging.sql 또는 skills1214b_staging.sql 적용 후 값인지 확인해 주세요.';
  end if;
end $hash$;
commit;
