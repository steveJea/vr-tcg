-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/raid_hitcap30k_weak_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 06_raid_hitcap30k_weak_production.sql 확인용 (읽기 전용 단일 SELECT). ok = true 여야 함.
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e'
  and (public._raid_numbers_v4()->>'hit_cap')::int = 30000
  and (public._raid_numbers_v4()->>'tick_cap')::int = 6000
  and (public._raid_numbers_v4()->>'hit_cap_growth')::numeric = 1.1
  and public._raid_attempt_cap_v4(1) = 6000000
) as ok;
