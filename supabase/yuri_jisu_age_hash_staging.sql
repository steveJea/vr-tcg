-- =====================================================================
-- 2026-11-22 나이 수정: 김지수(10072) 15→16, 임유리(10325)·[각성] 임유리(10326) 16→18.
-- 카드 데이터가 엔진에 들어가 있어 엔진 해시 5개 갱신. 전투 수치·규칙 변화 없음. 삭제 없음.
-- 스토리 대사는 그대로. 나이는 UI에 표시되지 않음.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
-- story-tower-verify-v6, story-direct-verify-v7)를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값은 sheet_skills1121_hash_staging.sql (11/21, b6f69e3) 실행 후 값. 여러 번 실행해도 안전.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: 이 파일은 이번 나이 변경용. 직접 해시 값을 고쳐 쓰지 말 것.
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: yuri jisu age hash is staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '79508ef2b173e879a38e63b2e7f8257b4c871f158203c3e5f630b7e5f0c3868b' where singleton and engine_hash in ('abe96a83071bc0113dd991a0c72a6dc839fc22249a542c9d983ee998becf9537', '79508ef2b173e879a38e63b2e7f8257b4c871f158203c3e5f630b7e5f0c3868b');
  update public.guildbattle_policy_v4 set engine_hash = '3bb2c80e8be17c83b43539e596367b21ccccd38905cd06bcfdd341ad2c3b7d3b' where singleton and engine_hash in ('2cc3e78c3ed78bc08a3da4c8eb21bfdcebe40e1312916c7eb58f167e9d61914c', '3bb2c80e8be17c83b43539e596367b21ccccd38905cd06bcfdd341ad2c3b7d3b');
  update public.arcade_policy_v5 set engine_hash = '0b822afea8d1357fa557b1c633a34ac771e6418769cc59bde157ec8f2f1fb0cf' where singleton and engine_hash in ('d033151109938fa00c57df14afaf6960eb01a7f7f2e3f4834dad27e00c79f104', '0b822afea8d1357fa557b1c633a34ac771e6418769cc59bde157ec8f2f1fb0cf');
  update public.battle_replay_policy_v6 set engine_hash = '9543209e70e4dee0a159b56001b64abc4177e218ffbb5763a46ff8167902b287' where singleton and engine_hash in ('db895f9df849a6e72133d5a9e7af23c2a97ef2518243a28390ad7caaacb46ff4', '9543209e70e4dee0a159b56001b64abc4177e218ffbb5763a46ff8167902b287');
  update public.battle_replay_policy_v7 set engine_hash = 'de65b58129decc08f085468388e483092f5200d32afc469d14277966455ccc6d' where singleton and engine_hash in ('648c70496e80bb3382186ac616f2da1f8caee7ccdec7e8b3a15e3abc1a12e275', 'de65b58129decc08f085468388e483092f5200d32afc469d14277966455ccc6d');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '79508ef2b173e879a38e63b2e7f8257b4c871f158203c3e5f630b7e5f0c3868b')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '3bb2c80e8be17c83b43539e596367b21ccccd38905cd06bcfdd341ad2c3b7d3b')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '0b822afea8d1357fa557b1c633a34ac771e6418769cc59bde157ec8f2f1fb0cf')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '9543209e70e4dee0a159b56001b64abc4177e218ffbb5763a46ff8167902b287')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'de65b58129decc08f085468388e483092f5200d32afc469d14277966455ccc6d')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. sheet_skills1121_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
