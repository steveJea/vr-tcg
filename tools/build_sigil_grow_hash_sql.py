#!/usr/bin/env python3
"""12/5 증표 레벨 (레벨 보너스 · 스냅샷 sigLv/gsig.lv · PvP·세력전 50%): 엔진(js/gear-core.js)이 바뀌어 엔진 해시 5개 갱신.
직전 해시 = 12/5 범용 증표 59종(gen59_hash_staging.sql) 후 값. 그 전 값(12/4 증표 v2 후)에서도 이어서 갱신.
출력: supabase/sigil_grow_hash_staging.sql · supabase/sigil_grow_hash_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_sigil_grow_hash_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {   # 12/5 증표 레벨 직후 값으로 고정 (이후 엔진 변경은 build_skills1214_sql.py)
    'pvp_policy_v3': 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2',
    'guildbattle_policy_v4': 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112',
    'arcade_policy_v5': '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983',
    'battle_replay_policy_v6': '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584',
    'battle_replay_policy_v7': '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295',
}
# 12/5 gen59 직후 값 (= gen59_hash_staging.sql 실행 후 테섭 값)
GEN59 = {
    'pvp_policy_v3': 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177',
    'guildbattle_policy_v4': '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff',
    'arcade_policy_v5': 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829',
    'battle_replay_policy_v6': 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066',
    'battle_replay_policy_v7': '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb',
}
# 12/4 증표 v2(#821) 직후 값 (gen59 해시 SQL 을 아직 안 돌린 경우)
SIG1204 = {
    'pvp_policy_v3': 'cad6989a9936908543c11c689276b43925f104c2ef6ae798638deca689e0d8ee',
    'guildbattle_policy_v4': 'bf748daa03007bd94daaddeb4525a3ab21b0b634532285dd3d1ce5043b86afbc',
    'arcade_policy_v5': '58f5fb421f04a0b558836d0d4783900e01d2ee7c3f92d0cc3283b8a533039e95',
    'battle_replay_policy_v6': '1d7c28ced45c738e2411ba5145bde7afdd7360ffc686405be10000903beb0a80',
    'battle_replay_policy_v7': '39246530031a592f1dff4ed25ece84fef5858608472be6baad3c686ce3c72a5d',
}
assert all(GEN59[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
def prevs(t): return [SIG1204[t], GEN59[t]]
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ({', '.join(repr(x) for x in prevs(t))}, '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/5 증표 레벨 (레벨 보너스 · 전투 스냅샷 레벨 · PvP·세력전 50%): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 순서: sigil_grow_staging.sql → Edge 5개 → 이 파일.
-- 이전 값이 예상(gen59 후 또는 12/4 증표 v2 후)과 다르면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_sigil_grow_hash_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sigil grow hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. gen59_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = "-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and " + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items()) + "\n) as ok;\n"
out = {'supabase/sigil_grow_hash_staging.sql': sql, 'supabase/sigil_grow_hash_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sigil_grow_hash_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('sigil grow hash SQL:', ', '.join(f'{t} {GEN59[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
