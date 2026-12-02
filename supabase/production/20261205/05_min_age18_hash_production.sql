-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/min_age18_hash_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- =====================================================================
-- 12/2 게임 내 인물 나이: 15~17세·나이 0 은 18세로 (cards.csv 265장 · npc_cards.csv 24장). 7~14세 어린이 캐릭터 17명은 원래 나이 유지. 숫자만 바꿈 — 이름·그림·음성·스탯·스킬·전투 규칙 변화 없음.
-- 카드 데이터가 엔진에 들어가 있어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 이전 값은 sheet_skills1127_production.sql (11/27 스킬 30장) 실행 후 값 → 반드시 그 다음에 실행.
-- 운영판: 이 파일은 직접 고치지 말 것 (원본 생성: python3 tools/build_min_age18_sql.py)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: min age 18 hash production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3 set engine_hash = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31' where singleton and engine_hash in ('a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad', 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa', '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31');
  update public.guildbattle_policy_v4 set engine_hash = 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea' where singleton and engine_hash in ('57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2', '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea');
  update public.arcade_policy_v5 set engine_hash = '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb' where singleton and engine_hash in ('f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3', '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29', '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb');
  update public.battle_replay_policy_v6 set engine_hash = '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb' where singleton and engine_hash in ('ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da', '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2', '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb');
  update public.battle_replay_policy_v7 set engine_hash = '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762' where singleton and engine_hash in ('e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11', '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d', '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762');
  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. sheet_skills1127_production.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
