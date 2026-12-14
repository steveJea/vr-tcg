#!/usr/bin/env python3
"""12/14 스킬 시트 (김신현·이지영·오유나·조윤하·김소영·최태석·고세연·이혜림·길선재 + 신캐 메커니즘): 전투 엔진(js/skills.js·rules.js)이 바뀌어
엔진 해시 5개 갱신 + 스킬 해금 레벨(story_skill_meta) 3건 (김신현 S1 2 · 오유나 S1 2 · 길선재 S1 3).
직전 해시 = 12/5 증표 레벨(sigil_grow_hash_staging.sql) 후 값 (= 12/14 테섭 값).
출력: supabase/skills1214_staging.sql · supabase/skills1214_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_skills1214_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {   # 12/14 스킬 시트 직후 값으로 고정 (이후 엔진 변경은 build_skills1214b_sql.py)
    'pvp_policy_v3': '74a7faa71fda5999d9467d4e504999c1567a53e89bd59b4f520020250d5fc7e4',
    'guildbattle_policy_v4': '8fa00bf8636e35385fc3be70cd9d87f49a2cb838fb01d6a64c07fd19ee7b770b',
    'arcade_policy_v5': '1b4b11fc278d734de12d24ae63aafa0aaab5169c5470aeea46990ebcca58868b',
    'battle_replay_policy_v6': '86c973e272b820d4ec6501fcb023ee735de17d7e4f808ca49b7284fa47eee207',
    'battle_replay_policy_v7': '96760aceb538983f7c20cbc730688a76c55286a571fc4ffa78a58b10c83ac985',
}
# 12/5 증표 레벨 직후 값 (sigil_grow_hash_staging.sql 실행 후 테섭 값)
PREV = {
    'pvp_policy_v3': 'bae1c4c13b9d8ca07d98c741af026a8b5c97a3215db94fddf4f2d9a90fbb21d2',
    'guildbattle_policy_v4': 'f094eba0ea23b44a0c7eb794458f66e85c670a3cd40b0603e8c91a0fbb52d112',
    'arcade_policy_v5': '1c7f80809904ea9c759766d40e81704687531a6000f9ad2ce9991ff918a75983',
    'battle_replay_policy_v6': '7890d5018d56fa5b8e7b37bb05f72f04049c7fa22662bbf38f9a59a09f67f584',
    'battle_replay_policy_v7': '83d689d81e3f93edbb28756e473cb4e87d3c29087827c3f886a5c7ba98d28295',
}
META = [('10062', 1, 2), ('10256', 1, 2), ('10047', 1, 3)]
assert all(PREV[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{PREV[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
meta = ', '.join(f"('{c}',{i},{u})" for c, i, u in META)
sql = f"""-- =====================================================================
-- 12/14 스킬 시트 반영: 전투 엔진이 바뀌어 엔진 해시 5개 갱신 + 스킬 해금 레벨 3건. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 값이 예상(12/5 증표 레벨 후)과 다르면 아무것도 안 바꾸고 멈춤.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_skills1214_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: skills1214 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
-- 스킬 해금 레벨: 김신현 [우습네요] 패시브→액티브 Lv2 · 오유나 [촉촉한가요?] Lv2 · 길선재 [당신...정말 위험합니다.] Lv3
insert into public.story_skill_meta (card_id, idx, unlock) values {meta}
on conflict (card_id, idx) do update set unlock = excluded.unlock;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. sigil_grow_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = ("-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and "
       + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())
       + "\n  and (select count(*) from public.story_skill_meta where (card_id, idx, unlock) in (" + meta + ")) = " + str(len(META)) + "\n) as ok;\n")
out = {'supabase/skills1214_staging.sql': sql, 'supabase/skills1214_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_skills1214_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('skills1214 SQL:', ', '.join(f'{t} {PREV[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
