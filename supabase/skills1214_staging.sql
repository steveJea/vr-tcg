-- =====================================================================
-- 12/14 스킬 시트 반영: 전투 엔진이 바뀌어 엔진 해시 5개 갱신 + 스킬 해금 레벨 3건. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 예상(12/5 증표 레벨 후)과 다르면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_skills1214_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: skills1214 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
-- 스킬 해금 레벨: 김신현 [우습네요] 패시브→액티브 Lv2 · 오유나 [촉촉한가요?] Lv2 · 길선재 [당신...정말 위험합니다.] Lv3
insert into public.story_skill_meta (card_id, idx, unlock) values ('10062',1,2), ('10256',1,2), ('10047',1,3)
on conflict (card_id, idx) do update set unlock = excluded.unlock;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4' where singleton and engine_hash in ('bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2', '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4');
  update public.guildbattle_policy_v4 set engine_hash = '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b' where singleton and engine_hash in ('f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112', '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b');
  update public.arcade_policy_v5 set engine_hash = '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b' where singleton and engine_hash in ('1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983', '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b');
  update public.battle_replay_policy_v6 set engine_hash = '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207' where singleton and engine_hash in ('7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584', '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207');
  update public.battle_replay_policy_v7 set engine_hash = '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985' where singleton and engine_hash in ('83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295', '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. sigil_grow_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
