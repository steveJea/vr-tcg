"""12/2 게임 내 인물 나이 18세 미만 → 18 (형님 결정, 마케팅 지적). cards.csv·npc_cards.csv 가 엔진에 들어가므로 엔진 해시 5개 갱신.
직전 해시 = 11/27 스킬 시트(sheet_skills1127_staging.sql) 실행 후 값 (아래 OLD 로 고정).
출력: supabase/min_age18_hash_staging.sql · supabase/min_age18_hash_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_min_age18_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {
    'pvp_policy_v3': h('js/pvp-engine-version.js'), 'guildbattle_policy_v4': h('js/guildbattle-engine-version.js'),
    'arcade_policy_v5': h('js/arcade-engine-version.js'), 'battle_replay_policy_v6': h('js/sweep-engine-version.js'),
    'battle_replay_policy_v7': re.search(r"DIRECT_V7 = '([0-9a-f]{64})'", open('js/battle-session.js').read()).group(1),
}
OLD = {
    'pvp_policy_v3': 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad',
    'guildbattle_policy_v4': '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2',
    'arcade_policy_v5': 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3',
    'battle_replay_policy_v6': 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da',
    'battle_replay_policy_v7': 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11',
}
assert all(OLD[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/2 게임 내 인물 나이: 18세 미만은 전부 18세로 (cards.csv 276장 · npc_cards.csv 30장). 숫자만 바꿈 — 이름·그림·음성·스탯·스킬·전투 규칙 변화 없음.
-- 카드 데이터가 엔진에 들어가 있어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 이전 값은 sheet_skills1127_staging.sql (11/27) 실행 후 값.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_min_age18_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: min age 18 hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. sheet_skills1127_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = "-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and " + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items()) + "\n) as ok;\n"
out = {'supabase/min_age18_hash_staging.sql': sql, 'supabase/min_age18_hash_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_min_age18_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('min age18 hash SQL:', ', '.join(f'{t} {OLD[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
