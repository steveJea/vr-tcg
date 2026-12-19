#!/usr/bin/env python3
"""증표 v2 (40종, 6단계) — 시트 '어비스게이트 아이템 목록 2026-12-04' 증표 탭 → js/sigil-v2.js + supabase/sigil_v2_staging.sql
원본: data/sigil_v2_sheet.csv (시트 행 1~2 머리글, 3~42행 = 증표 40종), 아이콘·카드 id: data/sigil_icons_v2.json
단계: player_sigils.plus 0~5 = LV1~LV6. 공·방·체는 단계마다 더해짐(누적), 부가효과도 누적.
효과 표기 → 엔진 키 (js/skills.js sigMods):
  dmg 피해 +%  · cd 쿨타임 -N · hits 타격 +N · prob 확률 +%p · dur 지속 턴 +N · durK {상태: +N}
  dAtk/dDef 디버프 하락률 +%p(0.1=10%p) · bDef 버프 DEF +%p · heal 회복 배율(×) · eh 종료 회복 +%p
  ign 방어 무시 +%p · pa 스킬 배율 +%p · xa 추가 피해 +%p · fixed 고정 피해 +N · drain 흡혈(준 피해 비율)
  split 양 옆 분산 +%p · sides 양 옆도 타격 · mp MP -N · red 피해 감면 +%p · cm 반격 배율 +N · cmKill 반격 처치 가능
  그 밖: subDmg·subBleed(대신 맞기) · cut(HP 제거율) · pierce(면역·불사 무시) · tgt(rand3/all) · anyGender · lvDown · mpCut
         counterN(반격 횟수) · cryHeal·cryStat(천사의 절규) · lifesteal(우습네요) · noliPoison · costTh · revive·reviveImm · immSwap
사용: python3 tools/build_sigil_v2.py [--check]"""
import csv, json, sys
A = 0   # 모든 스킬
# 시트 결정 (형님 12/4): '턴 -N' = 쿨타임 -N · 조윤이 LV6 = 스킬2 배틀 레벨 -2 · 임규리 LV5 '회복' = 상승
# no: { LV: [(대상 스킬, 키, 값), ...] }  (LV1 은 부가효과 없음)
FX = {
 1: {3: [(A, 'dmg', 10)], 4: [(A, 'durK', {'bleed': 1})], 5: [(A, 'prob', 20)], 6: [(A, 'cd', 1)]},
 2: {3: [(1, 'subDmg', 10)], 4: [(1, 'subBleed', 20)], 5: [(A, 'cd', 1)], 6: [(2, 'cut', 0.9)]},
 3: {2: [(1, 'dmg', 10)], 3: [(2, 'dmg', 10)], 4: [(3, 'cd', 1)], 5: [(A, 'cd', 1)], 6: [(A, 'dmg', 5), (A, 'prob', 5)]},
 4: {2: [(1, 'hits', 1)], 3: [(2, 'hits', 1)], 4: [(3, 'dmg', 5)], 5: [(A, 'cd', 1)], 6: [(A, 'dmg', 9)]},
 5: {2: [(1, 'hits', 1)], 3: [(2, 'dur', 1)], 4: [(3, 'ign', 0.2)], 5: [(A, 'cd', 1)], 6: [((2, 3), 'cd', 1)]},
 6: {2: [(1, 'dmg', 4)], 3: [(2, 'dur', 1)], 4: [(3, 'pierce', 1)], 5: [((1, 3), 'cd', 1)], 6: [(1, 'cd', 2)]},
 7: {2: [(1, 'dmg', 5)], 3: [(2, 'dmg', 5)], 4: [(3, 'dmg', 5)], 5: [(A, 'cd', 1)], 6: [(A, 'ign', 0.1)]},
 8: {2: [(2, 'healP', 5)], 3: [(2, 'healP', 10)], 4: [(2, 'healP', 15)], 5: [(2, 'cd', 1)], 6: [((2, 3), 'cd', 2)]},
 9: {2: [(1, 'dmg', 6)], 3: [(2, 'dmg', 6)], 4: [(2, 'tgt', 'rand3')], 5: [(2, 'tgt', 'all')], 6: [(3, 'tgt', 'all')]},
 10: {2: [(1, 'dmg', 4)], 3: [(2, 'dmg', 4)], 4: [(3, 'dmg', 5)], 5: [(A, 'cd', 1)], 6: [(A, 'dmg', 4), (A, 'xa', 0.1)]},
 11: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [(1, 'prob', 20)], 5: [(3, 'dmg', 3)], 6: [((1, 2), 'cd', 1)]},
 12: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [(2, 'dmg', 5)], 5: [(3, 'cryHeal', 0.05), (3, 'cryStat', 0.01)], 6: [((1, 2), 'cd', 1)]},
 13: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [((2, 3), 'ign', 0.2)], 5: [(3, 'dmg', 5)], 6: [(A, 'dmg', 6)]},
 14: {2: [(1, 'dDef', 0.1)], 3: [(2, 'dAtk', 0.1)], 4: [((1, 2), 'pa', 0.05)], 5: [((1, 2), 'cd', 1)], 6: [(A, 'dmg', 6)]},
 15: {2: [(1, 'healP', 5)], 3: [(2, 'eh', 0.1)], 4: [(2, 'durK', {'endure': 1})], 5: [(3, 'healP', 10)], 6: [(2, 'durK', {'endure': 1})]},
 16: {2: [(1, 'dmg', 3), (1, 'dDef', 0.01)], 3: [(2, 'dmg', 3), (2, 'prob', 5)], 4: [(3, 'dmg', 5)], 5: [(A, 'cd', 1)], 6: [(3, 'lvDown', 1), (3, 'mpCut', 0.2)]},
 17: {2: [((1, 2), 'prob', 10)], 3: [((1, 2), 'prob', 15)], 4: [(A, 'dmg', 5)], 5: [(3, 'counterN', 1)], 6: [((1, 2), 'cd', 1)]},
 18: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [(A, 'prob', 10)], 5: [(A, 'dmg', 3)], 6: [(A, 'cd', 1)]},
 19: {2: [(1, 'eh', 0.1)], 3: [(2, 'dmg', 3)], 4: [(3, 'counterN', 1)], 5: [(2, 'dmg', 5)], 6: [((1, 2), 'cd', 1)]},
 20: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [(3, 'anyGender', 1), (3, 'tgt', 'rand3')], 5: [(A, 'dmg', 3)], 6: [(A, 'hits', 1)]},
 21: {2: [(2, 'healP', 5)], 3: [(1, 'healP', 5)], 4: [(3, 'dur', 1)], 5: [(1, 'bDef', 0.1)], 6: [(A, 'cd', 1)]},
 22: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [((1, 2), 'hits', 1)], 5: [(A, 'healP', 5)], 6: [(A, 'dmg', 5)]},
 23: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [((1, 2), 'hits', 1)], 5: [(A, 'prob', 10)], 6: [(A, 'cd', 1)]},
 24: {2: [(1, 'dmg', 3)], 3: [(2, 'dmg', 3)], 4: [((1, 2), 'hits', 1)], 5: [(A, 'prob', 20)], 6: [(A, 'cd', 1)]},
 25: {2: [(A, 'split', 0.05)], 3: [(A, 'split', 0.05)], 4: [(A, 'dmg', 7)], 5: [(A, 'dmg', 5)], 6: [(A, 'cd', 1)]},
 26: {2: [(1, 'lifesteal', 0.15)], 3: [(2, 'hits', 1)], 4: [(3, 'hits', 1)], 5: [(4, 'durK', {'존재의 증명': -1})], 6: [(4, 'durK', {'존재의 증명': -1})]},
 27: {2: [(1, 'hits', 1)], 3: [(1, 'cd', 1)], 4: [(4, 'mp', 50)], 5: [(1, 'hits', 1), (1, 'cd', 1)], 6: [((2, 3), 'dur', 1)]},
 28: {2: [(1, 'dmg', 2)], 3: [(1, 'dmg', 2)], 4: [(3, 'hits', 1)], 5: [(4, 'noliPoison', 1)], 6: [((1, 3), 'dmg', 10)]},
 29: {2: [(1, 'fixed', 30)], 3: [(2, 'fixed', 50)], 4: [((1, 2, 3), 'fixed', 20)], 5: [(4, 'dmg', 5)], 6: [((1, 2, 3), 'cd', 1)]},
 30: {2: [(1, 'dmg', 2)], 3: [(2, 'dmg', 2)], 4: [((1, 2, 3), 'dmg', 2)], 5: [(4, 'costTh', 5)], 6: [(A, 'cd', 1)]},
 31: {3: [(1, 'dur', 1)], 4: [(1, 'dotAdd', 0.05)], 5: [(A, 'cd', 1)], 6: [(2, 'lvDown', 1)]},
 32: {3: [(1, 'sides', 1), (1, 'drain', 0.1)], 4: [(2, 'sides', 1), (2, 'drain', 0.1)], 5: [(A, 'drain', 0.2)], 6: [(A, 'cd', 1)]},
 33: {3: [(1, 'subDmg', 10)], 4: [(1, 'subBleed', 20)], 5: [(2, 'dmg', 20)], 6: [(A, 'cd', 1)]},
 34: {3: [(1, 'pa', 0.05)], 4: [(1, 'sides', 1), (1, 'drain', 0.1)], 5: [(1, 'hits', 1)], 6: [(A, 'cd', 1)]},
 35: {3: [(2, 'cm', 0.5)], 4: [(2, 'red', 0.15)], 5: [(1, 'reviveImm', 1)], 6: [(1, 'revive', 1)]},
 36: {3: [(1, 'bDef', 0.05), (1, 'eh', 0.05)], 4: [(A, 'dur', 1)], 5: [(2, 'cm', 0.5)], 6: [(A, 'cd', 1)]},
 37: {3: [(1, 'bDef', 0.05), (1, 'eh', 0.05)], 4: [(A, 'dur', 1)], 5: [(2, 'immSwap', 1)], 6: [(A, 'cd', 1)]},
 38: {3: [(1, 'sides', 1), (1, 'drain', 0.1)], 4: [(2, 'sides', 1), (2, 'drain', 0.1)], 5: [(A, 'hits', 1)], 6: [(A, 'dmg', 10)]},
 39: {3: [(1, 'red', 0.1)], 4: [(2, 'eh', 0.4)], 5: [(1, 'cm', 0.5), (1, 'cmKill', 1)], 6: [(A, 'cd', 1)]},
 40: {3: [(A, 'dmg', 3)], 4: [(A, 'dmg', 5)], 5: [(A, 'prob', 30)], 6: [(A, 'cd', 1)]},
}
# 회복률 +%p → 배율: 스킬의 원래 회복 % (서성민 열반 20 · 임혜리 재생 10·기적 10 · 이수영 S1 20·S2 재생 10 · 이동주 흡혈 5)
HEAL_BASE = {(8, 2): 20, (15, 1): 10, (15, 3): 10, (21, 1): 20, (21, 2): 10, (22, 0): 5}
GR = {'SR': 'SUPER RARE', 'UR': 'ULTRA RARE', 'MR': 'MYTHIC RARE'}
pct = lambda s: int(s.strip().rstrip('%') or 0)
rows = list(csv.reader(open('data/sigil_v2_sheet.csv', encoding='utf8')))[2:]
icons = json.load(open('data/sigil_icons_v2.json', encoding='utf8'))
assert len(rows) == 40 == len(icons), (len(rows), len(icons))
out = {}
for i, (r, ic) in enumerate(zip(rows, icons)):
    no = i + 1
    assert ic['no'] == no and ic['name'] == r[1].strip() and ic['character'] == r[2].strip(), (no, ic, r[:3])
    steps = []
    for lv in range(6):
        a, d, h, txt = r[5 + lv * 4: 9 + lv * 4]
        fx = []
        for s, k, v in FX[no].get(lv + 1, []):
            if k == 'healP':   # 회복률 %p → 배율
                for sk in ((s,) if not isinstance(s, tuple) else s):
                    base = HEAL_BASE[(no, sk)]
                    fx.append({'s': sk, 'k': 'healP', 'v': v, 'base': base})
                continue
            fx.append({'s': list(s) if isinstance(s, tuple) else s, 'k': k, 'v': v})
        t = txt.strip()
        steps.append({'atk': pct(a), 'def': pct(d), 'hp': pct(h), 'fx': fx, 'txt': '' if t in ('', '-') else t})
        assert (t in ('', '-')) == (not FX[no].get(lv + 1)), (no, lv + 1, t)
    out[str(ic['card_id'])] = {'no': no, 'name': ic['name'], 'char': ic['character'], 'rarity': ic['rarity'], 'icon': ic['file'], 'steps': steps}
# ===== 범용 증표 59종 (형님 12/5 시트 「범용증표」 탭 → data/sigil_gen_sheet.csv). 아무 카드 1장에 장착, 전용 증표가 만들어진 카드는 전용이 우선 =====
# 공·방·체 % = 그 단계 값 그대로 (단계마다 더하지 않음, abs: 1) · 부가효과 = LV1~지금 단계까지 전부 더함 (형님 12/5 '계속 쌓이는 걸로')
# fx 키: 스킬 개조(s=0 모든 스킬: dmg 피해 +% · cd 쿨타임 -N · prob 확률 +%p) 또는 g_* = 유닛 보정 (gear-core.js GEN_UNIT → card.gear / card.gsx)
GEN_RAR = {'NORMAL': 'N', 'RARE': 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR'}
import re
GPAT = [   # (정규식, [(키, 값 또는 None = 첫 숫자)]) — 괄호 안 설명은 떼고 맞춤
 (r'(공격력|공)\+(\d+)%', [('g_atk', None)]), (r'(방어력|방)\+(\d+)%', [('g_def', None)]), (r'(체력|체)\+(\d+)%', [('g_hp', None)]),
 (r'(치명확률|치확)\+(\d+)%', [('g_crit', None)]), (r'MP\+(\d+)', [('g_mp', None)]), (r'MP회복\+(\d+)%', [('g_mpRegen', None)]),
 (r'품성\+(\d+)%', [('g_mor', None)]), (r'(회복|회복효과)\+(\d+)%', [('g_healOut', None)]), (r'회복력\+(\d+)%', [('g_healIn', None)]),
 (r'(고정)?데미지\+(\d+)', [('g_flat', None)]), (r'모든스킬데미지\+(\d+)%', [('dmg', None)]), (r'모든스킬턴-(\d+)', [('cd', None)]),
 (r'속성버프\+(\d+)%', [('g_elem', None)]), (r'회피\+(\d+)%', [('g_evade', None)]), (r'명중률\+(\d+)%', [('g_acc', None)]),
 (r'최초(\d+)턴간상대방랜덤3인의기술봉인', [('g_seal', None)]), (r'도발스킬효과(\d+)턴확장', [('g_tauntDur', None)]),
 (r'도발스킬종료시체력\+(\d+)%', [('g_tauntHeal', None)]), (r'모든디버프효과\+(\d+)%', [('g_dotAll', None)]),
 (r'반격데미지\+(\d+)%', [('g_counter', None)]), (r'모든디버프에서면역', [('g_debImm', 1)]), (r'모든디버프성공확률\+(\d+)%', [('prob', None)]),
 (r'출혈데미지\+(\d+)%', [('g_bleed', None)]), (r'화상데미지\+(\d+)%', [('g_burn', None)]), (r'중독데미지\+(\d+)%', [('g_poison', None)]),
 (r'공격시상대방방어(\d+)%무시', [('g_ign', None)]), (r'최초(\d+)턴간피해면역', [('g_dmgImm', None)]), (r'최초(\d+)턴간디버프면역', [('g_debImmT', None)]),
 (r'매턴HP(\d+)%회복', [('g_regen', None)]), (r'매턴자신과양옆의HP(\d+)%회복', [('g_regenSide', None)]),
 (r'모든공격에\[흡혈(\d+)%\]속성부여/일반공격포함', [('g_ls', None)]), (r'일반공격시(\d+)%확률로상대방혼란', [('g_bConfuse', None)]),
 (r'본증표를통한공격시혼란확률(\d+)%추가상승', [('g_bConfuse', None)]), (r'일반공격시(\d+)%확률로상대방은2턴간실명', [('g_bBlind', None)]),
 (r'상대방전체의명중률-(\d+)%', [('g_accDown', None)]), (r'반격시(\d+)%확률로상대방은실명', [('g_cBlind', None)]),
 (r'일반공격/반격에대한실명확률(\d+)%증가', [('g_bBlind', None), ('g_cBlind', None)]),
 (r'모든공격에\[화상\]속성부여/(\d+)%확률로화상/일반공격포함', [('g_aBurn', None)]), (r'화상확률(\d+)%증가', [('g_aBurn', None)]),
 (r'일반공격에\[동결\]속성부여/(\d+)%확률로동결', [('g_bFreeze', None)]), (r'동결확률(\d+)%증가', [('g_bFreeze', None)]),
]
def gparse(t):
    t = re.sub(r'\([^)]*\)', '', t.replace(' ', ''))
    if t in ('', '-'): return []
    parts, fx = (t.split(',') if not t.startswith('모든공격에') else [t]), []
    for p in parts:
        for rx, ks in GPAT:
            m = re.fullmatch(rx, p)
            if m:
                n = int([g for g in m.groups() if g and g.isdigit()][0]) if m.groups() else 1
                fx += [{'s': 0, 'k': k, 'v': n if v is None else v} for k, v in ks]; break
        else: raise SystemExit(f'범용 증표 부가효과를 못 읽음: {p!r} (tools/build_sigil_v2.py GPAT 에 추가)')
    return fx
grows = list(csv.reader(open('data/sigil_gen_sheet.csv', encoding='utf8')))[2:]
gen_out = {}
for i, r in enumerate(grows):
    nm, tgt, rar = r[0].strip(), r[1].strip(), r[2].strip()
    assert tgt == '범용' and rar in GEN_RAR, (i, r[:3])
    steps = []
    for lv in range(6):
        a, d, h, txt = (r[3 + lv * 4: 7 + lv * 4] + ['', '', '', ''])[:4]
        t = txt.strip()
        steps.append({'atk': pct(a), 'def': pct(d), 'hp': pct(h), 'fx': gparse(t), 'txt': '' if t in ('', '-') else t})
    gen_out['gs%02d' % (i + 1)] = {'name': nm, 'rarity': GEN_RAR[rar], 'abs': 1, 'icon': 'img/gear/sigil_0_1.webp', 'steps': steps}
assert len(gen_out) == len(grows) and len({v['name'] for v in gen_out.values()}) == len(gen_out)
# 예전 범용 9종(g01~g09) → 새 증표 옮김은 tools/build_sigil_gacha.py (sigil_gen59_staging.sql)
js = ('// GENERATED: python3 tools/build_sigil_v2.py (원본 data/sigil_v2_sheet.csv · 시트 증표 탭, data/sigil_gen_sheet.csv · 시트 범용증표 탭). 직접 고치지 말 것\n'
      '// 카드 id → { no, name, char, rarity, icon, steps[LV1..LV6]: { atk, def, hp (%, 단계마다 더함), fx: [{ s: 스킬 번호(0=모든 스킬)|[..], k, v }], txt } }\n'
      'export const SIGIL_V2 = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '// 범용 증표 id → { name, rarity(N·R·HR·SR·UR), abs: 1 (공·방·체 = 그 단계 값), icon, steps } (아무 카드 1장에 장착, 부가효과는 단계마다 쌓임)\n'
      'export const SIGIL_GEN = ' + json.dumps(gen_out, ensure_ascii=False, separators=(',', ':')) + ';\n')

G = '7703759698107299042'
vals = ',\n'.join("  ('%s', '%s', %d, '%s', '%s'::jsonb)" % (cid, v['name'].replace("'", "''"), 1 if v['rarity'] == 'SR' else 2, v['icon'],
                  json.dumps(v['steps'], ensure_ascii=False, separators=(',', ':')).replace("'", "''")) for cid, v in out.items())
gvals = ',\n'.join("  ('%s', '%s', '%s', '%s', '%s'::jsonb)" % (gid, v['name'], v['rarity'], v['icon'], json.dumps(v['steps'], ensure_ascii=False, separators=(',', ':'))) for gid, v in gen_out.items())
srcs = ', '.join("('%s', 'exchange')" % cid for cid in out)
sql = f"""-- =====================================================================
-- 증표 v2 (전용 40종 · LV1~6) sigil_defs 40행 넣기/바꾸기 + 조각 교환 허용 · 범용 증표 {len(gen_out)}종(표·제작·강화·장착) · 전투 스냅샷에 범용 증표. 삭제 없음. 여러 번 실행해도 안전.
-- 기존 3종(민홍기·최윤희·임유리)은 같은 카드 id 라 이름·아이콘·효과만 새 것으로 바뀌고, 보유 단계·조각은 그대로.
-- 전투 효과는 앱·엔진(js/sigil-v2.js)이 읽음. 이 표의 steps 는 참고용 사본.
-- STAGING ONLY. 생성: python3 tools/build_sigil_v2.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sigil v2 staging only; production forbidden';
  end if;
end $guard$;
insert into public.sigil_defs (card_id, name, effects, icon, steps) values
{vals}
on conflict (card_id) do update set name = excluded.name, effects = excluded.effects, icon = excluded.icon, steps = excluded.steps;
insert into public.sigil_sources (card_id, source) values {srcs}
on conflict do nothing;

-- 범용 증표: 정의 · 보유(제작 단계·조각·장착 카드) · 제작/강화/장착 RPC
create table if not exists public.sigil_gen_defs (gid text primary key, name text not null, rarity text not null, icon text not null, steps jsonb not null);
insert into public.sigil_gen_defs (gid, name, rarity, icon, steps) values
{gvals}
on conflict (gid) do update set name = excluded.name, rarity = excluded.rarity, icon = excluded.icon, steps = excluded.steps;
create table if not exists public.player_gsigils (
  user_id uuid not null references auth.users(id) on delete cascade,
  gid text not null references public.sigil_gen_defs(gid),
  plus int check (plus between 0 and 5),            -- null = 아직 제작 전 (조각만)
  frags int not null default 0 check (frags >= 0),
  equipped_card text,                               -- story_progress owned[].id (카드 id)
  primary key (user_id, gid)
);
create unique index if not exists player_gsigils_one_card on public.player_gsigils (user_id, equipped_card) where equipped_card is not null;
alter table public.sigil_gen_defs enable row level security;
revoke all on public.sigil_gen_defs from public, anon, authenticated;
grant select on public.sigil_gen_defs to authenticated;
drop policy if exists sigil_gen_defs_read on public.sigil_gen_defs;
create policy sigil_gen_defs_read on public.sigil_gen_defs for select to authenticated using (true);
alter table public.player_gsigils enable row level security;
revoke all on public.player_gsigils from public, anon, authenticated;
grant select on public.player_gsigils to authenticated;
drop policy if exists player_gsigils_own on public.player_gsigils;
create policy player_gsigils_own on public.player_gsigils for select to authenticated using (user_id = auth.uid());

create or replace function public.gsigil_craft(p_gid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_gsigils; need int := (select frags from sigil_cost where plus = 0);
begin
  if uid is null then raise exception 'login required'; end if;
  select * into s from player_gsigils where user_id = uid and gid = p_gid for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', need, 'have', 0); end if;
  if s.plus is not null then return jsonb_build_object('ok', false, 'reason', 'already crafted'); end if;
  if s.frags < need then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', need, 'have', s.frags); end if;
  update player_gsigils set plus = 0, frags = frags - need where user_id = uid and gid = p_gid;
  return jsonb_build_object('ok', true, 'gid', p_gid, 'plus', 0, 'frags', s.frags - need);
end $$;
create or replace function public.gsigil_enhance(p_gid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_gsigils; need int;
begin
  if uid is null then raise exception 'login required'; end if;
  select * into s from player_gsigils where user_id = uid and gid = p_gid for update;
  if not found or s.plus is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  if s.plus >= 5 then return jsonb_build_object('ok', false, 'reason', 'max plus'); end if;
  need := (select frags from sigil_cost where plus = s.plus + 1);
  if s.frags < need then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', need, 'have', s.frags); end if;
  update player_gsigils set plus = plus + 1, frags = frags - need where user_id = uid and gid = p_gid;
  return jsonb_build_object('ok', true, 'gid', p_gid, 'plus', s.plus + 1, 'frags', s.frags - need);
end $$;
-- 장착: p_card = null 이면 해제. 카드 1장에 범용 1개, 범용 1개는 카드 1장에만. 전용 증표를 만든 카드에는 못 낌
create or replace function public.gsigil_equip(p_gid text, p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_gsigils;
begin
  if uid is null then raise exception 'login required'; end if;
  select * into s from player_gsigils where user_id = uid and gid = p_gid for update;
  if not found or s.plus is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  if p_card is null then update player_gsigils set equipped_card = null where user_id = uid and gid = p_gid; return jsonb_build_object('ok', true, 'gid', p_gid, 'card', null); end if;
  if not exists (select 1 from story_progress sp, jsonb_array_elements(case when jsonb_typeof(sp.data->'owned') = 'array' then sp.data->'owned' else '[]'::jsonb end) o
                 where sp.user_id = uid and o->>'id' = p_card) then return jsonb_build_object('ok', false, 'reason', 'card not owned'); end if;
  if exists (select 1 from player_sigils where user_id = uid and card_id = p_card and plus is not null) then return jsonb_build_object('ok', false, 'reason', 'exclusive'); end if;
  update player_gsigils set equipped_card = null where user_id = uid and equipped_card = p_card and gid <> p_gid;
  update player_gsigils set equipped_card = p_card where user_id = uid and gid = p_gid;
  return jsonb_build_object('ok', true, 'gid', p_gid, 'card', p_card);
end $$;
revoke all on function public.gsigil_craft(text), public.gsigil_enhance(text), public.gsigil_equip(text, text) from public, anon;
grant execute on function public.gsigil_craft(text), public.gsigil_enhance(text), public.gsigil_equip(text, text) to authenticated;

-- 전투 스냅샷 (gear_snap.sql 그대로 + 범용 증표 gsig). 전용 증표를 만든 카드는 전용이 우선 (gear-core.js)
create or replace function public._gear_snap(p_user uuid, p_card text) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'gear', coalesce((select jsonb_agg(jsonb_build_object('def', g.def_id, 'stat', d.main_stat, 'pct', d.main_pct, 'plus', g.plus, 'opts', g.opts) order by d.slot)
                      from player_gear g join gear_defs d on d.id = g.def_id where g.user_id = p_user and g.equipped_card = p_card), '[]'::jsonb),
    'sigil', (select to_jsonb(s.plus) from player_sigils s where s.user_id = p_user and s.card_id = p_card and s.plus is not null),
    'gsig', (select jsonb_build_object('id', x.gid, 'plus', x.plus) from player_gsigils x where x.user_id = p_user and x.equipped_card = p_card and x.plus is not null limit 1))
$$;
revoke all on function public._gear_snap(uuid, text) from public, anon, authenticated;
commit;
"""
grant = f"""-- =====================================================================
-- 테스트용 (관리자 stevejean77@gmail.com 계정만): 전용 증표 40종 + 범용 증표 {len(gen_out)}종 조각을 각각 530개(제작 + LV6 까지) 더해 줌.
-- 다시 돌리면 530개씩 또 더해짐. STAGING ONLY. 선행: sigil_v2_staging.sql
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sigil v2 staging only; production forbidden';
  end if;
end $guard$;
insert into public.player_sigils (user_id, card_id, plus, frags)
select u.id, d.card_id, null, 530 from auth.users u cross join public.sigil_defs d
 where lower(u.email) = 'stevejean77@gmail.com' and d.card_id in ({', '.join("'%s'" % c for c in out)})
on conflict (user_id, card_id) do update set frags = public.player_sigils.frags + 530;
insert into public.player_gsigils (user_id, gid, plus, frags)
select u.id, d.gid, null, 530 from auth.users u cross join public.sigil_gen_defs d where lower(u.email) = 'stevejean77@gmail.com'
on conflict (user_id, gid) do update set frags = public.player_gsigils.frags + 530;
commit;
select count(*) as sigils, min(frags) as min_frags from public.player_sigils s join auth.users u on u.id = s.user_id
 where lower(u.email) = 'stevejean77@gmail.com' and s.card_id in ({', '.join("'%s'" % c for c in out)});
"""
chk = f"""-- 확인용 (읽기 전용): ok = true 면 정상
select (select count(*) from public.sigil_defs where card_id in ({', '.join("'%s'" % c for c in out)}) and icon like 'img/gear/sigil_v2/%') = 40
   and (select count(*) from public.sigil_sources where source = 'exchange' and card_id in ({', '.join("'%s'" % c for c in out)})) = 40
   and (select count(*) from public.sigil_gen_defs) = {len(gen_out)}
   and to_regprocedure('public.gsigil_equip(text,text)') is not null
   and public._gear_snap('00000000-0000-0000-0000-000000000000'::uuid, '0') ? 'gsig' as ok;
"""
files = {'js/sigil-v2.js': js, 'supabase/sigil_v2_staging.sql': sql, 'supabase/sigil_v2_check_staging.sql': chk, 'supabase/sigil_v2_admin_grant_staging.sql': grant}
if '--check' in sys.argv:
    bad = [f for f, s in files.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sigil_v2.py')
else:
    for f, s in files.items(): open(f, 'w', encoding='utf8').write(s)
print('sigil v2:', len(out), 'sigils')
