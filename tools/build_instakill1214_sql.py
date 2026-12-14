#!/usr/bin/env python3
"""12/14 즉사 규칙 통일 (모든 즉사가 피해 면역·불사 등 버프 무시): 전투 엔진(js/skills.js)이 바뀌어
이전 해시는 skills1214 후 값 또는 skills1214b 후 값 둘 다 허용.
출력: supabase/instakill1214_staging.sql · supabase/instakill1214_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_instakill1214_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {
    'pvp_policy_v3': h('js/pvp-engine-version.js'), 'guildbattle_policy_v4': h('js/guildbattle-engine-version.js'),
    'arcade_policy_v5': h('js/arcade-engine-version.js'), 'battle_replay_policy_v6': h('js/sweep-engine-version.js'),
    'battle_replay_policy_v7': re.search(r"DIRECT_V7 = '([0-9a-f]{64})'", open('js/battle-session.js').read()).group(1),
}
# skills1214_staging.sql 실행 후 값
PREV = {
    'pvp_policy_v3': '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4',
    'guildbattle_policy_v4': '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b',
    'arcade_policy_v5': '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b',
    'battle_replay_policy_v6': '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207',
    'battle_replay_policy_v7': '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985',
}
# skills1214b_staging.sql 실행 후 값
PREV_B = {
    'pvp_policy_v3': '57958c286b4f38bec819be5f2277e75b899fe537665c361fb13371bc85bd18c6',
    'guildbattle_policy_v4': 'b9568717bcc83bf06624ded68130974fe0a9459b5eb60cbfe2f2d980b4fadf87',
    'arcade_policy_v5': '522edddef611c0cbd43511efa6e4df9d81a1f173e57a88b47d4e646cc47d111e',
    'battle_replay_policy_v6': '875f12d5ff3dcb4c49e05339b0f3e39b87b6441cf81b990691cc85d26ddc3d4f',
    'battle_replay_policy_v7': '149c4ce1141b2824b02f4dd85ec8c2fce68eef0d8b23951b06c2e9af3a8ab96f',
}
assert all(PREV[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{PREV[t]}', '{PREV_B[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/14 즉사 규칙 통일 (모든 즉사가 피해 면역·불사 등 버프 무시): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 skills1214 후 값·skills1214b 후 값 둘 중 하나면 갱신 (이미 새 값이면 그대로). 그 외면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_instakill1214_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: skills1214 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. skills1214_staging.sql 또는 skills1214b_staging.sql 적용 후 값인지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = ("-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and "
       + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())
       + '\n) as ok;\n')
out = {'supabase/instakill1214_staging.sql': sql, 'supabase/instakill1214_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_instakill1214_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('instakill1214 SQL:', ', '.join(f'{t} {PREV[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
