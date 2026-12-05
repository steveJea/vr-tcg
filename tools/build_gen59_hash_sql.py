#!/usr/bin/env python3
"""12/5 범용 증표 59종 (부가효과 누적 · 새 전투 효과): 엔진(스킬·장비·기본 공격 계산)이 바뀌어 엔진 해시 5개 갱신.
직전 해시 = 12/4 증표 v2(sigil_v2_hash_staging.sql) 후 값. 그 전 단계 값에서도 이어서 갱신.
출력: supabase/gen59_hash_staging.sql · supabase/gen59_hash_check_staging.sql (STAGING ONLY)
사용: python3 tools/build_gen59_hash_sql.py [--check]"""
import re, sys
G = '7703759698107299042'
def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {   # 12/5 gen59 직후 값으로 고정 (이후 엔진 변경은 build_sigil_grow_hash_sql.py)
    'pvp_policy_v3': 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177',
    'guildbattle_policy_v4': '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff',
    'arcade_policy_v5': 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829',
    'battle_replay_policy_v6': 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066',
    'battle_replay_policy_v7': '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb',
}
# 12/4 증표 v2(#821) 직후 값 = 지금 테섭 값
SIG1204 = {
    'pvp_policy_v3': 'cad6989a9936908543c11c689276b43925f104c2ef6ae798638deca689e0d8ee',
    'guildbattle_policy_v4': 'bf748daa03007bd94daaddeb4525a3ab21b0b634532285dd3d1ce5043b86afbc',
    'arcade_policy_v5': '58f5fb421f04a0b558836d0d4783900e01d2ee7c3f92d0cc3283b8a533039e95',
    'battle_replay_policy_v6': '1d7c28ced45c738e2411ba5145bde7afdd7360ffc686405be10000903beb0a80',
    'battle_replay_policy_v7': '39246530031a592f1dff4ed25ece84fef5858608472be6baad3c686ce3c72a5d',
}
# 12/4 스킬 수정(#818) 직후 값
S1204 = {
    'pvp_policy_v3': 'aa3d6ac55de302a6f9873968fd3687c552ea0d20e844dc87c84e8731c1785837',
    'guildbattle_policy_v4': '72ca7d47731a7497c78c6de72919e026b2cff3085a1c0fb41ff67ce60a61f462',
    'arcade_policy_v5': '67472a23ef888b2467bec983983a154a2ebf1fe682b807f414d298c9e6f567fd',
    'battle_replay_policy_v6': '7878cf4f385996d631da39eede19191f5d6da8127b34319e36f8913230233993',
    'battle_replay_policy_v7': '46f7afb1a411ab1a7d570a68db1cf1f4aca46f829280902dda6bcf438d840d94',
}
# 직전 값 = 현재 staging 기준 (12/2 나이 정리 후 + guildbattle 은 12/2 균열 토벌 30k 후)
PREV = {
    'pvp_policy_v3': '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31',
    'guildbattle_policy_v4': '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e',
    'arcade_policy_v5': '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb',
    'battle_replay_policy_v6': '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb',
    'battle_replay_policy_v7': '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762',
}
# #796 직후(어린이까지 18로 올린) 값
MID = {
    'pvp_policy_v3': 'a14d6797ba0f46ecf41dd3c86c66929128e827b9cb65f15ef8a3869298f39ffa',
    'guildbattle_policy_v4': '0b960f6fbca600dcced9d2cd0c5a36f7619b4df6a732fc8bd9939d3103e1debd',
    'arcade_policy_v5': '470f7809be326998dd5706c6ace595ea9a434b655f6ab72bc47a06ff843c9a29',
    'battle_replay_policy_v6': '57564ea0deef29c2bccbfe265cd10ac6836146fff70449cb8f6a49656374edb2',
    'battle_replay_policy_v7': '83eff5f6c7f3220cfe07266c70965beab77b5ed1ffe44c602d5fbf629448921d',
}
# 12/2 균열 토벌 단계 (guildbattle 만 바뀜): raid_hitcap15k_staging.sql 후 · raid_hitcap30k_weak_staging.sql 후
RAID = {'guildbattle_policy_v4': ['abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb', '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e']}
# 11/27 스킬 시트 직후 값
OLD = {
    'pvp_policy_v3': 'a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad',
    'guildbattle_policy_v4': '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2',
    'arcade_policy_v5': 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3',
    'battle_replay_policy_v6': 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da',
    'battle_replay_policy_v7': 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11',
}
assert all(SIG1204[t] != NEWH[t] for t in NEWH), '엔진 해시가 그대로입니다 — 엔진을 다시 만들었는지 확인'
AGE = {'guildbattle_policy_v4': 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea'}   # 12/2 나이 정리 직후 guildbattle
def prevs(t): return list(dict.fromkeys([OLD[t], MID[t], *([AGE[t]] if t in AGE else []), *RAID.get(t, []), PREV[t], S1204[t], SIG1204[t]]))
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ({', '.join(repr(x) for x in prevs(t))}, '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())
sql = f"""-- =====================================================================
-- 12/5 범용 증표 59종 (부가효과 누적 · 새 전투 효과): 전투 엔진이 바뀌어 엔진 해시 5개 갱신. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5, story-tower-verify-v6, story-direct-verify-v7)를
-- 새 dashboard_single_file.ts 로 재배포한 뒤 실행. 순서: sigil_gen59_staging.sql → 이 파일.
-- 이전 값은 sigil_v2_hash_staging.sql 실행 후 값 (아직 안 돌렸어도 그 전 값에서 이어서 갱신).
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_gen59_hash_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: gen59 hash staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. Edge Function 5개를 새로 배포했는지, sigil_v2_hash_staging.sql 이전 단계 SQL 을 돌렸는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
chk = "-- 확인용 (읽기 전용): ok = true 면 정상\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '" + G + "'\n  and " + '\n  and '.join(f"(select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items()) + "\n) as ok;\n"
out = {'supabase/gen59_hash_staging.sql': sql, 'supabase/gen59_hash_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_gen59_hash_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('gen59 hash SQL:', ', '.join(f'{t} {SIG1204[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
