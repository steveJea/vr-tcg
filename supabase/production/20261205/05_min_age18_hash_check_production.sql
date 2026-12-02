-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/min_age18_hash_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762'
) as ok;
