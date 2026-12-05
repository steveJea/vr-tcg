#!/usr/bin/env python3
"""2026-11-27 스킬 시트 (카드 30장 새 스킬, 형님 11/28 답변 반영): 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신 + 새 액티브 23개 해금 메타.
직전 해시 = sheet_skills1126_staging.sql (PR #729) 의 새 값 (= 11/28 운영 배포 기준 #746 의 엔진 해시).
출력: supabase/sheet_skills1127_meta.sql (설치본용)
      supabase/sheet_skills1127_staging.sql · supabase/sheet_skills1127_check_staging.sql
      supabase/sheet_skills1127_production.sql · supabase/sheet_skills1127_check_production.sql (다음 운영 배포용, 실행하지 않음)
사용: python3 tools/build_sheet1127_skills_sql.py [--check]"""
import json, re, sys
G = '7703759698107299042'; GP = '7692130048193495360'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
# 11/27 당시 엔진 해시로 고정 (이후 나이 18세 정리는 min_age18_hash_staging.sql 이 이 값을 직전 해시로 사용)
NEWH = {
    'pvp_policy_v3': 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad',
    'guildbattle_policy_v4': '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2',
    'arcade_policy_v5': 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3',
    'battle_replay_policy_v6': 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da',
    'battle_replay_policy_v7': 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11',
}
prev = open('supabase/sheet_skills1126_check_staging.sql', encoding='utf8').read()
OLD = {t: re.search(rf"select engine_hash from public\.{t} where singleton\) = '([0-9a-f]{{64}})'", prev).group(1) for t in NEWH}
assert all(OLD[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
CARDS = ['10002', '10084', '10085', '10015', '10017', '10077', '10136', '10205', '10338', '10336', '10268', '10035', '10036', '10041', '10043',
         '10047', '10065', '10078', '10087', '10102', '10123', '10371', '10288', '10374', '10203', '10239', '10138', '10137', '10400', '10282']
SK = json.load(open('data/skills.json', encoding='utf8'))
assert all(len(SK[c]) == 1 for c in CARDS)
META = [(c, n, s['unlock']) for c in CARDS for n, s in enumerate(SK[c], 1) if s['mode'] == 'active']
assert len(META) == 23, len(META)
vals = ',\n'.join(f"  ('{c}',{n},{u})" for c, n, u in META)
metasql = f"""insert into public.story_skill_meta (card_id, idx, unlock) values
{vals}
on conflict (card_id, idx) do update set unlock = excluded.unlock;
"""
meta_file = f"""-- 2026-11-27 스킬 시트: 카드 30장 새 스킬 중 액티브 23개 해금 레벨 (스킬 레벨업). 패시브 3개(강나빛·나윤아·나윤영 사망 패시브)와
-- 김한결·유나리·권지아·남고은 패시브는 레벨업 대상 아님.
-- staging installer 에 포함. 기존 staging DB 에는 sheet_skills1127_staging.sql 로 같이 반영 (이 파일만 따로 실행할 필요 없음).
-- 생성: python3 tools/build_sheet1127_skills_sql.py (직접 고치지 말 것)
{metasql}"""
def patch(guard, env, label, order):
    upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{v}');" for t, v in NEWH.items())
    need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
    return f"""-- =====================================================================
-- 2026-11-27 스킬 시트 (형님 11/28 답변 반영): 카드 30장에 새 스킬 1개씩 (액티브 23 · 패시브 7).
-- 전투력은 시트 POWER 와 같게 스킬 배율 반영. 스탯 변화 없음. 삭제 없음. 여러 번 실행해도 안전.
-- 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신 + 새 액티브 23개 해금 메타 (story_skill_meta).
-- 순서: {order}
--       ① Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
--          story-tower-verify-v6, story-direct-verify-v7)를 이 PR 의 dashboard_single_file.ts 로 재배포
--       ② 이 파일 실행 → {label} 로 확인
-- {env}
-- 생성: python3 tools/build_sheet1127_skills_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{guard}' then
    raise exception 'STOP: sheet skills 1127 is {"staging cuyqchmdcnsgzkwyclji" if guard == G else "production htarwisgkkphutxxnuak"} only';
  end if;
end $guard$;

{metasql}
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. {"sheet_skills1126_staging.sql 을 먼저 돌렸는지" if guard == G else "11/28 운영 배포(엔진 해시 #746 기준)가 끝났는지"} 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
def check(guard, name):
    return f"""-- 읽기만 함. {name} 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_sheet1127_skills_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{guard}'
  and (select count(*) from public.story_skill_meta m join (values
{vals}
  ) as v(card_id, idx, unlock) on m.card_id = v.card_id and m.idx = v.idx and m.unlock = v.unlock) = {len(META)}{''.join(f"{chr(10)}  and (select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())}
) as ok;
"""
out = {
    'supabase/sheet_skills1127_meta.sql': meta_file,
    'supabase/sheet_skills1127_staging.sql': patch(G, 'STAGING ONLY (cuyqchmdcnsgzkwyclji).', 'sheet_skills1127_check_staging.sql',
        'sheet_skills1126_staging.sql (PR #729) 를 이미 돌렸어야 함 — 아니면 STOP 으로 멈추고 아무것도 안 바뀜.'),
    'supabase/sheet_skills1127_check_staging.sql': check(G, 'sheet_skills1127_staging.sql (staging 전용)'),
    'supabase/sheet_skills1127_production.sql': patch(GP, 'PRODUCTION ONLY (htarwisgkkphutxxnuak). 형님 OK 후에만 실행. 다음 운영 배포용으로만 준비됨 (11/28 22:00 배포에는 포함 안 함).',
        'sheet_skills1127_check_production.sql', '11/28 운영 배포가 끝난 뒤(운영 엔진 해시 = #746 기준)에만. 아니면 STOP 으로 멈추고 아무것도 안 바뀜.'),
    'supabase/sheet_skills1127_check_production.sql': check(GP, 'sheet_skills1127_production.sql (운영 전용)'),
}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sheet1127_skills_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('sheet skills 1127 SQL:', ', '.join(f'{t} {OLD[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
