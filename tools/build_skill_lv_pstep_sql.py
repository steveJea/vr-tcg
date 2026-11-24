"""2026-11-24 스킬 레벨 확률 스텝: SKILL_LV_PSTEP 0.003 → 0.01 (레벨당 +1%p, Lv10 +9%p).
이전 해시 = yuri_jisu_age_hash_staging.sql (PR #686) 의 새 값.
사용: python3 tools/build_skill_lv_pstep_sql.py [--check]
"""
import re, sys
from pathlib import Path
G_ST = '7703759698107299042'
G_PR = '7692130048193495360'

def h(f):
    return re.search(r'[0-9a-f]{64}', Path(f).read_text()).group(0)

NEWH = {
    'pvp_policy_v3': h('js/pvp-engine-version.js'),
    'guildbattle_policy_v4': h('js/guildbattle-engine-version.js'),
    'arcade_policy_v5': h('js/arcade-engine-version.js'),
    'battle_replay_policy_v6': h('js/sweep-engine-version.js'),
    'battle_replay_policy_v7': re.search(r"DIRECT_V7[^;]*?([0-9a-f]{64})", Path('js/battle-session.js').read_text()).group(1),
}
prev = Path('supabase/yuri_jisu_age_hash_staging.sql').read_text()
OLD = {t: re.search(rf"update public\.{t}\s+set engine_hash = '([0-9a-f]{{64}})'", prev).group(1) for t in NEWH}

def body(guard_id, stop_msg, prev_hint, env_comment, forbid_word):
    upd = '\n'.join(
        f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{v}');"
        for t, v in NEWH.items()
    )
    need = '\n     or '.join(
        f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')"
        for t, v in NEWH.items()
    )
    return f"""-- =====================================================================
-- 2026-11-24 스킬 레벨 확률 스텝: SKILL_LV_PSTEP 0.003 → 0.01 (레벨당 +1%p, Lv10 +9%p).
-- 효과 +3%/lv, 쿨타임 Lv5/Lv10 −1, 전투력 +0.5%/lv 는 그대로. 스킬 데이터가 엔진에 들어가
-- 있어 엔진 해시 5개 갱신. 삭제 없음.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
-- story-tower-verify-v6, story-direct-verify-v7)를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값은 {prev_hint}. 여러 번 실행해도 안전.
-- {env_comment}
-- 생성: python3 tools/build_skill_lv_pstep_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{guard_id}' then
    raise exception 'STOP: {stop_msg}';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. {forbid_word}';
  end if;
end $hash$;
commit;
"""

def check(guard_id):
    conds = [f"(select system_identifier::text from pg_catalog.pg_control_system()) = '{guard_id}'"]
    conds += [f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items()]
    return "-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  " + "\n  and ".join(conds) + "\n) as ok;\n"

out = {
    'supabase/skill_lv_pstep_hash_staging.sql': body(
        G_ST,
        'skill lv pstep hash is staging cuyqchmdcnsgzkwyclji only; production forbidden',
        'yuri_jisu_age_hash_staging.sql (PR #686, 11/22) 실행 후 값',
        'STAGING ONLY (cuyqchmdcnsgzkwyclji).',
        'yuri_jisu_age_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.',
    ),
    'supabase/skill_lv_pstep_hash_check_staging.sql': check(G_ST),
    'supabase/skill_lv_pstep_hash_production.sql': body(
        G_PR,
        'skill lv pstep hash is production htarwisgkkphutxxnuak only; staging forbidden',
        'yuri_jisu_age 실섭 해시 SQL (PR #686 실섭분) 실행 후 값 — 다음 실섭 배포 때 #683·#686 해시 SQL을 먼저 실행',
        'PRODUCTION ONLY (htarwisgkkphutxxnuak). 형님 승인 후에만 실행. 이 파일은 실행하지 않은 채 다음 실섭 배포용으로만 준비됨.',
        'PR #686 실섭 해시 SQL을 먼저 돌렸는지 확인해 주세요.',
    ),
    'supabase/skill_lv_pstep_hash_check_production.sql': check(G_PR),
}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if Path(f).read_text() != s]
    if bad:
        sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_skill_lv_pstep_sql.py')
else:
    for f, s in out.items():
        Path(f).write_text(s)
print('skill lv pstep hash SQL:', ', '.join(f'{t} {OLD[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
