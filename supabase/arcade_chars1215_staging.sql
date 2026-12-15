-- =====================================================================
-- 12/15 아케이드 신규 캐릭터 43명(10556~10598, 아케이드에서만 등장) + 박하나 스킬 수정: 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 instakill1214_staging.sql 적용 후 값이면 갱신 (이미 새 값이면 그대로). 그 외면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_arcade_chars1215_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: arcade_chars1215 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8' where singleton and engine_hash in ('63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8', '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8');
  update public.guildbattle_policy_v4 set engine_hash = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872' where singleton and engine_hash in ('ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255', '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872');
  update public.arcade_policy_v5 set engine_hash = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92' where singleton and engine_hash in ('88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d', 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92');
  update public.battle_replay_policy_v6 set engine_hash = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0' where singleton and engine_hash in ('7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad', '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0');
  update public.battle_replay_policy_v7 set engine_hash = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496' where singleton and engine_hash in ('f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688', 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. instakill1214_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
