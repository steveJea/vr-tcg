-- =====================================================================
-- 2026-11-24 스킬 레벨 확률 스텝: SKILL_LV_PSTEP 0.003 → 0.01 (레벨당 +1%p, Lv10 +9%p).
-- 효과 +3%/lv, 쿨타임 Lv5/Lv10 −1, 전투력 +0.5%/lv 는 그대로. 스킬 데이터가 엔진에 들어가
-- 있어 엔진 해시 5개 갱신. 삭제 없음.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
-- story-tower-verify-v6, story-direct-verify-v7)를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값은 yuri_jisu_age 실섭 해시 SQL (PR #686 실섭분) 실행 후 값 — 다음 실섭 배포 때 #683·#686 해시 SQL을 먼저 실행. 여러 번 실행해도 안전.
-- PRODUCTION ONLY (htarwisgkkphutxxnuak). 형님 승인 후에만 실행. 이 파일은 실행하지 않은 채 다음 실섭 배포용으로만 준비됨.
-- 생성: python3 tools/build_skill_lv_pstep_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: skill lv pstep hash is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = 'd7c2028bc7ce6eb917348aaf6aa351fbbaca821970620ff866c4b6169e5e16e9' where singleton and engine_hash in ('79508ef2b173e879a38e63b2e7f8257b4c871f158203c3e5f630b7e5f0c3868b', 'd7c2028bc7ce6eb917348aaf6aa351fbbaca821970620ff866c4b6169e5e16e9');
  update public.guildbattle_policy_v4 set engine_hash = 'fa3d0389502e95ea98297ca83dd5ae8e8c84acda88460c052b19fb5db894927d' where singleton and engine_hash in ('3bb2c80e8be17c83b43539e596367b21ccccd38905cd06bcfdd341ad2c3b7d3b', 'fa3d0389502e95ea98297ca83dd5ae8e8c84acda88460c052b19fb5db894927d');
  update public.arcade_policy_v5 set engine_hash = '562200333502e52bbb30d5f80f598b220abdcf6fb4d67381bc1bca87252ad2f6' where singleton and engine_hash in ('0b822afea8d1357fa557b1c633a34ac771e6418769cc59bde157ec8f2f1fb0cf', '562200333502e52bbb30d5f80f598b220abdcf6fb4d67381bc1bca87252ad2f6');
  update public.battle_replay_policy_v6 set engine_hash = 'd4a86c6003d869e6daed3cd45c5c8aa2232bf8986aa4dea61fc800d1b7b749a1' where singleton and engine_hash in ('9543209e70e4dee0a159b56001b64abc4177e218ffbb5763a46ff8167902b287', 'd4a86c6003d869e6daed3cd45c5c8aa2232bf8986aa4dea61fc800d1b7b749a1');
  update public.battle_replay_policy_v7 set engine_hash = 'e8b48fb81e81873cbb4ce6ecd2c8e478006c3b697b930ae198aea71d98351589' where singleton and engine_hash in ('de65b58129decc08f085468388e483092f5200d32afc469d14277966455ccc6d', 'e8b48fb81e81873cbb4ce6ecd2c8e478006c3b697b930ae198aea71d98351589');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = 'd7c2028bc7ce6eb917348aaf6aa351fbbaca821970620ff866c4b6169e5e16e9')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'fa3d0389502e95ea98297ca83dd5ae8e8c84acda88460c052b19fb5db894927d')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '562200333502e52bbb30d5f80f598b220abdcf6fb4d67381bc1bca87252ad2f6')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = 'd4a86c6003d869e6daed3cd45c5c8aa2232bf8986aa4dea61fc800d1b7b749a1')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'e8b48fb81e81873cbb4ce6ecd2c8e478006c3b697b930ae198aea71d98351589')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. PR #686 실섭 해시 SQL을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
