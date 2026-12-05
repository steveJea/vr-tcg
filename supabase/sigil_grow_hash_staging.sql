-- =====================================================================
-- 12/5 증표 레벨 (레벨 보너스 · 전투 스냅샷 레벨 · PvP·세력전 50%): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 순서: sigil_grow_staging.sql → Edge 5개 → 이 파일.
-- 이전 값이 예상(gen59 후 또는 12/4 증표 v2 후)과 다르면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_sigil_grow_hash_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil grow hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2' where singleton and engine_hash in ('cad6989a9936908543c11c689276b43925f104c2ef6ae798638deca689e0d8ee', 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177', 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2');
  update public.guildbattle_policy_v4 set engine_hash = 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112' where singleton and engine_hash in ('bf748daa03007bd94daaddeb4525a3ab21b0b634532285dd3d1ce5043b86afbc', '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff', 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112');
  update public.arcade_policy_v5 set engine_hash = '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983' where singleton and engine_hash in ('58f5fb421f04a0b558836d0d4783900e01d2ee7c3f92d0cc3283b8a533039e95', 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829', '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983');
  update public.battle_replay_policy_v6 set engine_hash = '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584' where singleton and engine_hash in ('1d7c28ced45c738e2411ba5145bde7afdd7360ffc686405be10000903beb0a80', 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066', '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584');
  update public.battle_replay_policy_v7 set engine_hash = '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295' where singleton and engine_hash in ('39246530031a592f1dff4ed25ece84fef5858608472be6baad3c686ce3c72a5d', '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb', '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. gen59_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
