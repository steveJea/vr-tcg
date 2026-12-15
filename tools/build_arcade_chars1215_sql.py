#!/usr/bin/env python3
"""12/15 아케이드 신규 캐릭터 43명(10556~10598) + 박하나 스킬 시트 수정: 전투 엔진(데이터·js/skills.js)이 바뀌어 엔진 해시 5개 갱신.
직전 해시 = instakill1214_staging.sql 실행 후 값 (= 12/15 테섭 값).
출력: supabase/arcade_chars1215_staging.sql · supabase/arcade_chars1215_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_arcade_chars1215_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {
    'pvp_policy_v3': h('js/pvp-engine-version.js'), 'guildbattle_policy_v4': h('js/guildbattle-engine-version.js'),
    'arcade_policy_v5': h('js/arcade-engine-version.js'), 'battle_replay_policy_v6': h('js/sweep-engine-version.js'),
    'battle_replay_policy_v7': re.search(r"DIRECT_V7 = '([0-9a-f]{64})'", open('js/battle-session.js').read()).group(1),
}
# instakill1214_staging.sql 실행 후 값
PREV = {
    'pvp_policy_v3': '63791f87a71614e3579753796efef440853ff08858e35298a163c1f10d4341a8',
    'guildbattle_policy_v4': 'ba5ce41e5a3d9984dfca80fb0ebdd075987da2623ba395acce8397c1a5e1b255',
    'arcade_policy_v5': '88c64a58cdf1e86de711f2e8132cea03deff53b1644d555b6a8b01ade9095c8d',
    'battle_replay_policy_v6': '7b81df577a1feaa00deeb4e6143c465ba19c785349327ad20c25f5e9555ac6ad',
    'battle_replay_policy_v7': 'f3bde16b87f27b63562a9e380896ad13bb968566d108a9a2cabeaea69bff7688',
}
assert all(PREV[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{PREV[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/15 아케이드 신규 캐릭터 43명(10556~10598, 아케이드에서만 등장) + 박하나 스킬 수정: 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 instakill1214_staging.sql 적용 후 값이면 갱신 (이미 새 값이면 그대로). 그 외면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_arcade_chars1215_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: arcade_chars1215 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. instakill1214_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = ("-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and "
       + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())
       + '\n) as ok;\n')
out = {'supabase/arcade_chars1215_staging.sql': sql, 'supabase/arcade_chars1215_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_arcade_chars1215_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('arcade_chars1215 SQL:', ', '.join(f'{t} {PREV[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
