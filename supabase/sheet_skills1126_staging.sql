-- =====================================================================
-- 2026-11-26 스킬 탭 299·300행 (기존 카드, 시트 그대로):
--   민유연 10115 패시브 '이젠 안녕' (사망 시 아군 전체 2턴 피해 면역)
--   정연아 10362 액티브 '내가 그렇게 만만하니?' (적 전체 15%×2, 10% 혼란 · MP40 · 쿨3 · Lv2 해금)
-- 전투력은 시트 POWER 와 같게 스킬 배율 반영 (4472→4562, 16143→16789). 스탯 변화 없음.
-- 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 순서: ① new_cards_1126_staging.sql (PR #725) 먼저 실행 — 안 돌렸으면 이 파일은 STOP 으로 멈추고 아무것도 안 바뀜.
--       ② Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
--          story-tower-verify-v6, story-direct-verify-v7)를 이 PR 의 dashboard_single_file.ts 로 재배포
--       ③ 이 파일 실행 → sheet_skills1126_check_staging.sql 로 확인
-- STAGING ONLY (cuyqchmdcnsgzkwyclji).
-- 생성: python3 tools/build_sheet1126_skills_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sheet skills 1126 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_skill_meta (card_id, idx, unlock) values
  ('10362',1,2)
on conflict (card_id, idx) do update set unlock = excluded.unlock;

do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62' where singleton and engine_hash in ('6904ceb0f07b76222a05fc6b360af47f13859b42a78590b2435db69927fa0904', '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62');
  update public.guildbattle_policy_v4 set engine_hash = '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7' where singleton and engine_hash in ('e17c4b000c0ce0cafb6e0818725f6d3c8da56d60bc5846cc5008c82cc9975e07', '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7');
  update public.arcade_policy_v5 set engine_hash = '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3' where singleton and engine_hash in ('d9254657d45c6e0d8ee4a42340186bb044cf4ef024668cf3d4945ced2d63377b', '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3');
  update public.battle_replay_policy_v6 set engine_hash = 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336' where singleton and engine_hash in ('69a2cfd23e3ce2f7d3e2ae84e941fca0849828b385dcc8e50046e0d4a7c16f46', 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336');
  update public.battle_replay_policy_v7 set engine_hash = '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557' where singleton and engine_hash in ('7b81f7597a78316812bdf5605760c5040ea5738fbcafd4aec8f058ecc00f2804', '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. new_cards_1126_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
