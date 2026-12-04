"""12/2 게임 내 인물 나이 15~17세·나이 0 → 18 (형님 결정, 마케팅 지적). 7~14세 어린이 캐릭터 17명(카드 11·NPC 6)과 어린 시절 대사는 원래 나이 유지. cards.csv·npc_cards.csv 가 엔진에 들어가므로 엔진 해시 5개 갱신.
직전 해시 = 11/27 스킬 시트(sheet_skills1127_staging.sql) 실행 후 값 (아래 OLD 로 고정).
출력: supabase/min_age18_hash_staging.sql · supabase/min_age18_hash_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_min_age18_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
# 12/2 당시 엔진 해시로 고정 (이후 12/4 스킬 수정은 skills1204_hash_staging.sql 이 이 값을 직전 해시로 사용)
NEWH = {
    'pvp_policy_v3': '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31',
    'guildbattle_policy_v4': 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea',
    'arcade_policy_v5': '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb',
    'battle_replay_policy_v6': '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb',
    'battle_replay_policy_v7': '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762',
}
# #796 직후(어린이까지 18로 올린) 값 — 형님이 그 SQL 을 이미 실행했어도 이어서 갱신되도록 허용
MID = {
    'pvp_policy_v3': 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa',
    'guildbattle_policy_v4': '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd',
    'arcade_policy_v5': '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29',
    'battle_replay_policy_v6': '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2',
    'battle_replay_policy_v7': '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d',
}
OLD = {
    'pvp_policy_v3': 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad',
    'guildbattle_policy_v4': '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2',
    'arcade_policy_v5': 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3',
    'battle_replay_policy_v6': 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da',
    'battle_replay_policy_v7': 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11',
}
assert all(OLD[t] != NEWH[t] and MID[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{MID[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/2 게임 내 인물 나이: 15~17세·나이 0 은 18세로 (cards.csv 265장 · npc_cards.csv 24장). 7~14세 어린이 캐릭터 17명은 원래 나이 유지. 숫자만 바꿈 — 이름·그림·음성·스탯·스킬·전투 규칙 변화 없음.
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
