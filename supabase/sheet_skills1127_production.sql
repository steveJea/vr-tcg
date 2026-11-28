-- =====================================================================
-- 2026-11-27 스킬 시트 (형님 11/28 답변 반영): 카드 30장에 새 스킬 1개씩 (액티브 23 · 패시브 7).
-- 전투력은 시트 POWER 와 같게 스킬 배율 반영. 스탯 변화 없음. 삭제 없음. 여러 번 실행해도 안전.
-- 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신 + 새 액티브 23개 해금 메타 (story_skill_meta).
-- 순서: 11/28 운영 배포가 끝난 뒤(운영 엔진 해시 = #746 기준)에만. 아니면 STOP 으로 멈추고 아무것도 안 바뀜.
--       ① Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
--          story-tower-verify-v6, story-direct-verify-v7)를 이 PR 의 dashboard_single_file.ts 로 재배포
--       ② 이 파일 실행 → sheet_skills1127_check_production.sql 로 확인
-- PRODUCTION ONLY (htarwisgkkphutxxnuak). 형님 OK 후에만 실행. 다음 운영 배포용으로만 준비됨 (11/28 22:00 배포에는 포함 안 함).
-- 생성: python3 tools/build_sheet1127_skills_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: sheet skills 1127 is production htarwisgkkphutxxnuak only';
  end if;
end $guard$;

insert into public.story_skill_meta (card_id, idx, unlock) values
  ('10015',1,2),
  ('10017',1,2),
  ('10136',1,4),
  ('10205',1,3),
  ('10338',1,2),
  ('10336',1,2),
  ('10035',1,2),
  ('10036',1,2),
  ('10041',1,2),
  ('10047',1,5),
  ('10065',1,5),
  ('10078',1,2),
  ('10102',1,2),
  ('10123',1,2),
  ('10371',1,2),
  ('10288',1,2),
  ('10374',1,4),
  ('10203',1,5),
  ('10239',1,5),
  ('10138',1,2),
  ('10137',1,2),
  ('10400',1,5),
  ('10282',1,5)
on conflict (card_id, idx) do update set unlock = excluded.unlock;

do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad' where singleton and engine_hash in ('3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62', 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad');
  update public.guildbattle_policy_v4 set engine_hash = '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2' where singleton and engine_hash in ('0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7', '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2');
  update public.arcade_policy_v5 set engine_hash = 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3' where singleton and engine_hash in ('2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3', 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3');
  update public.battle_replay_policy_v6 set engine_hash = 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da' where singleton and engine_hash in ('a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336', 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da');
  update public.battle_replay_policy_v7 set engine_hash = 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11' where singleton and engine_hash in ('95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557', 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. 11/28 운영 배포(엔진 해시 #746 기준)가 끝났는지 확인해 주세요.';
  end if;
end $hash$;
commit;
