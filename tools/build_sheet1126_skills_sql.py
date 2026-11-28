#!/usr/bin/env python3
"""2026-11-26 스킬 탭 299·300행 (기존 카드): 민유연 10115 사망 패시브 '이젠 안녕' · 정연아 10362 '내가 그렇게 만만하니?'
스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신. 직전 해시 = new_cards_1126_staging.sql (PR #725) 의 새 값 — 그 파일을 먼저 실행해야 함.
출력: supabase/sheet_skills1126_meta.sql (설치본용) · supabase/sheet_skills1126_staging.sql · supabase/sheet_skills1126_check_staging.sql
사용: python3 tools/build_sheet1126_skills_sql.py [--check]"""
import json, re, sys
G = '7703759698107299042'
# 11/26 당시 엔진 해시로 고정 (이후 스킬 변경은 다음 파일이 이 값을 직전 해시로 사용)
NEWH = {
    'pvp_policy_v3': '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62',
    'guildbattle_policy_v4': '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7',
    'arcade_policy_v5': '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3',
    'battle_replay_policy_v6': 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336',
    'battle_replay_policy_v7': '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557',
}
prev = open('supabase/new_cards_1126_staging.sql', encoding='utf8').read()
OLD = {t: re.search(rf"update public\.{t} set engine_hash = '([0-9a-f]{{64}})'", prev).group(1) for t in NEWH}
SK = json.load(open('data/skills.json', encoding='utf8'))
META = [(cid, n, s['unlock']) for cid in ('10362',) for n, s in enumerate(SK[cid], 1) if s['mode'] == 'active']
assert META == [('10362', 1, 2)], META
assert [s['name'] for s in SK['10115']] == ['이젠 안녕'] and SK['10115'][0]['mode'] == 'passive'
vals = ',\n'.join(f"  ('{c}',{n},{u})" for c, n, u in META)
metasql = f"""insert into public.story_skill_meta (card_id, idx, unlock) values
{vals}
on conflict (card_id, idx) do update set unlock = excluded.unlock;
"""
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
meta_file = f"""-- 2026-11-26 스킬 탭 300행: 정연아 10362 새 액티브 '내가 그렇게 만만하니?' 해금 Lv2 (스킬 레벨업). 민유연 10115 '이젠 안녕' 은 패시브라 레벨업 대상 아님.
-- staging installer 에 포함. 기존 staging DB 에는 sheet_skills1126_staging.sql 로 같이 반영 (이 파일만 따로 실행할 필요 없음).
-- 생성: python3 tools/build_sheet1126_skills_sql.py (직접 고치지 말 것)
{metasql}"""
sql = f"""-- =====================================================================
-- 2026-11-26 스킬 탭 299·300행 (기존 카드, 시트 그대로):
--   민유연 10115 패시브 '이젠 안녕' (사망 시 아군 전체 2턴 피해 면역)
--   정연아 10362 액티브 '내가 그렇게 만만하니?' (적 전체 15%×2, 10% 혼란 · MP40 · 쿨3 · Lv2 해금)
-- 전투력은 시트 POWER 와 같게 스킬 배율 반영 (4472→4562, 16143→16789). 스탯 변화 없음.
-- 스킬 데이터가 엔진에 들어가 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 순서: ① new_cards_1126_staging.sql (PR #725) 먼저 실행 — 안 돌렸으면 이 파일은 STOP 으로 멈추고 아무것도 안 바뀜.
--       ② Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
--          story-tower-verify-v6, story-direct-verify-v7)를 이 PR 의 dashboard_single_file.ts 로 재배포
--       ③ 이 파일 실행 → sheet_skills1126_check_staging.sql 로 확인
-- STAGING ONLY (cuyqchmdcnsgzkwyclji).
-- 생성: python3 tools/build_sheet1126_skills_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sheet skills 1126 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

{metasql}
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. new_cards_1126_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = f"""-- 읽기만 함. staging 전용. sheet_skills1126_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_sheet1126_skills_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select unlock from public.story_skill_meta where card_id = '10362' and idx = 1) = 2{''.join(f"{chr(10)}  and (select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())}
) as ok;
"""
out = {'supabase/sheet_skills1126_meta.sql': meta_file, 'supabase/sheet_skills1126_staging.sql': sql, 'supabase/sheet_skills1126_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sheet1126_skills_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('sheet skills 1126 SQL:', ', '.join(f'{t} {OLD[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
