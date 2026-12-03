-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/raid_hitcap30k_weak_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- =====================================================================
-- 12/2 균열 토벌 2차: 행동 1번(일반 공격·스킬) 직접 피해 상한 → 30,000, 턴 시작·끝 지속 피해(출혈·중독·화상·저주)는 6,000 그대로,
-- 약점 속성 공격력 ×1.25 실제 적용 (엔진 수정).
-- 둘 다 단계마다 ×1.1. 서버 _raid_numbers_v4 의 hit_cap·tick_cap 을 클라이언트(js/raid-core.js)와 같은 값으로 맞추고
-- guildbattle 엔진 해시 1개를 갱신 (토벌·세력전 공용 엔진). 이전 raid_hitcap15k_staging.sql 실행 여부와 상관없이 됨. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function guildbattle-verify-v4 를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 운영판: 이 파일은 직접 고치지 말 것 (원본 생성: node tools/build_raid_hitcap30k_weak_sql.mjs). 테섭 금지.
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: raid hit cap 30k/weak production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
create or replace function public._raid_numbers_v4() returns jsonb language sql immutable as $$ select '{
  "attempts_per_day": 3, "sweep_pct": 90, "min_secs": 3, "open_minutes": 20,
  "hp_per_member": {"normal": 500000, "hard": 1250000, "abyss": 3000000}, "hp_min_members": 5, "hp_growth": 1.35,
  "diff_level": {"normal": 1, "hard": 3, "abyss": 5}, "diff_mult": {"normal": 1, "hard": 1.6, "abyss": 2.5},
  "hit_cap": 30000, "tick_cap": 6000, "hit_cap_growth": 1.1, "attempt_hits": 200,
  "attempt": {"loyalty": 5, "gold_base": 200, "gold_per_damage": 200, "gold_max": 2000, "exp": 5},
  "stage": {"loyalty": 20, "gold": 2000, "gem": 30, "gem_every3": 150, "tickets_every5": 1, "exp_per_stage": 30},
  "last_hit": {"loyalty": 10},
  "rank": [{"from": 1, "to": 1, "reward": {"gem": 1000, "loyalty": 100}}, {"from": 2, "to": 3, "reward": {"gem": 500, "loyalty": 70}}, {"from": 4, "to": 10, "reward": {"gem": 200, "loyalty": 40}}],
  "member": {"gem": 100, "loyalty": 20},
  "join_hours": 24
}'::jsonb $$;
do $hash$
begin
  update public.guildbattle_policy_v4 set engine_hash = '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e' where singleton and engine_hash in ('abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea', '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e');
  if not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e') then
    raise exception 'STOP: guildbattle 엔진 해시가 예상과 다릅니다. 05_min_age18_hash_production.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
  if (public._raid_numbers_v4()->>'hit_cap')::int <> 30000 or (public._raid_numbers_v4()->>'tick_cap')::int <> 6000 or public._raid_attempt_cap_v4(1) <> 6000000 then
    raise exception 'STOP: 토벌 상한 값이 예상과 다릅니다.';
  end if;
end $hash$;
commit;
