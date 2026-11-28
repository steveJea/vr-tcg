#!/usr/bin/env python3
"""전투정리2 시트(CSV) → js/story-data-ch*.js 전투 조건 반영 (초기 마나 · 출전 금지 · 필수캐 · 승리/패배 턴 · 클리어 보상 카드).
사용: python3 tools/story_sheet_apply.py <새 시트.csv> <기준(이전) 시트.csv> [--dry]
- 기준 시트와 '의미가 다른' 페이즈만 바꿉니다 (토큰 순서만 바뀐 것 · 'HR 초과'='SR이상' 같은 동의어는 같은 값으로 봄).
- 이미 같은 값이면 건드리지 않음 (여러 번 실행해도 안전). 대사·적·레벨·이미지는 건드리지 않음.
- 서버 카탈로그 SQL 은 tools/build_story_catalog_patch.mjs 가 git diff 로 만듭니다.
출전 금지 토큰: 추가(편성)불가/금지=solo · 남성/여성 · R이상=NORMAL만 · HR이상=RARE까지 · SR이상=HIGH RARE까지 · UR이상=SUPER RARE까지 ·
               코스트 N 이상=costBelow · 품성 N 이상=maxMor N-1 · 이름=그 인물 출전 금지 (필수 카드는 예외)
"""
import csv, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DRY = '--dry' in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith('--')]
GO = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE']
GRADE_TOK = {'R이상': 0, 'HR이상': 1, 'R초과': 1, 'SR이상': 2, 'HR초과': 2, 'UR이상': 3, 'SR초과': 3, 'MR이상': 4, 'UR초과': 4}
VARIANT = {'1-1': (1, '10265'), '1-2': (1, '10111'), '1-3': (1, '10224'), '2-1': (2, '10298'), '2-2': (2, '10081')}   # 시트 탭 → (챕터, 시작 카드/루트 id)
# 클리어 보상 카드 (시트 '클리어 보상' 칸 '이름 / 스탯+N') — 챕터 2~6 마지막 페이즈 (챕터 0·1 은 이미 rewardCards)
REWARD_CH = {2, 3, 4, 5, 6}
# 보류: 시트대로 바꾸면 깰 수 없을 가능성이 커서 형님 확인 전까지 승리/패배 턴은 그대로 둠
HOLD_RULES = {('21', '12'): '10턴 생존 → 적 전멸 (적 [염원] 이로하 ×3 Lv50 · 마나 68 · 노멀만 출전)',
              ('21', '13'): '8턴 생존 → 적 전멸 (적 [염원] 이로하 ×5 Lv50 · 마나 68 · 노멀만 출전)'}

def load(p): return {(r['C'], r['P']): r for r in csv.DictReader(open(p, encoding='utf-8'))}

def ban_canon(r):
    c, ex = {}, []
    for k in ('출전금지-1', '출전금지-2', '출전금지-3'):
        for t in re.split(r'\s*,\s*', (r.get(k) or '').strip()):
            t = t.strip(); tt = t.replace(' ', '')
            if not t: continue
            if tt in ('추가편성불가', '추가편성금지', '단독출전'): c['solo'] = True
            elif tt == '남성': c['noMale'] = True
            elif tt == '여성': c['noFemale'] = True
            elif tt in GRADE_TOK: c['maxGrade'] = min(c.get('maxGrade', 9), GRADE_TOK[tt])
            elif re.fullmatch(r'코스트\d+이상', tt): c['costBelow'] = int(re.findall(r'\d+', tt)[0])
            elif re.fullmatch(r'품성\d+이상', tt): c['maxMor'] = int(re.findall(r'\d+', tt)[0]) - 1
            else: ex.append(t)
    if ex: c['exclude'] = sorted(set(ex))
    return c

def spec(r):
    m = (r['초기 지급마나'] or '').strip()
    lose = r['패배조건'].strip(); win = r['승리조건'].strip()
    mt = re.search(r'(\d+)턴 초과', lose); sv = re.match(r'(\d+)턴 간 생존', win)
    return dict(
        forced=[r[f'필수캐{i}'].strip() for i in range(1, 6) if r.get(f'필수캐{i}', '').strip()],
        ban=ban_canon(r), mana=int(m) if re.fullmatch(r'\d+', m) else None,
        maxTurns=int(mt.group(1)) if mt else None, survive=int(sv.group(1)) if sv else None,
        lose_name=re.split(r'\s*[,·]\s*', lose)[0].replace(' 사망', '').strip() if '사망' in lose.split(',')[0] else '',
        reward=(r['클리어 보상'].split('/')[0].strip() if '/' in r['클리어 보상'] else ''))

IDS, NAME = {}, {}
for f in ('data/cards.csv', 'data/npc_cards.csv'):
    for row in csv.DictReader(open(os.path.join(ROOT, f), encoding='utf-8-sig')): IDS.setdefault(row['name'].strip(), row['id']); NAME.setdefault(row['id'], row['name'].strip())
def client_ban(pt):
    c = {}
    if pt.get('solo') or pt.get('noExtra'): c['solo'] = True
    for k in ('noMale', 'noFemale', 'costBelow', 'maxMor'):
        if pt.get(k) not in (None, False): c[k] = pt[k]
    if pt.get('maxGrade'): c['maxGrade'] = GO.index(pt['maxGrade'])
    ex = sorted({NAME.get(str(i), str(i)) for i in pt.get('exclude', []) if str(i) not in map(str, pt.get('forced', []))})
    if ex: c['exclude'] = ex
    return c
def ban_ok(pt, want):   # 이미 시트와 같은 의미면 True (solo 면 다른 금지는 의미 없음)
    have = client_ban(pt)
    if want.get('solo'): return bool(have.get('solo'))
    return have == want
def cid(n):
    if n not in IDS: raise SystemExit(f'MISSING CARD: {n!r}')
    return IDS[n]

# ---------- 텍스트 편집 도구 (포맷 유지) ----------
def skip_str(t, i):
    i += 1
    while t[i] != '"':
        i += 2 if t[i] == '\\' else 1
    return i + 1
def match(t, i):
    o = t[i]; c = '}' if o == '{' else ']'; d = 0
    while True:
        ch = t[i]
        if ch == '"': i = skip_str(t, i); continue
        if ch in '{[': d += 1
        elif ch in '}]':
            d -= 1
            if d == 0: return i
        i += 1
def keys_of(t, s, e):   # 객체 t[s]=='{' 의 최상위 키 → (키시작, 값시작, 값끝(exclusive))
    out = {}; i = s + 1
    while i < e:
        ch = t[i]
        if ch == '"':
            j = skip_str(t, i); k = t[i + 1:j - 1]
            k2 = j
            while t[k2] in ' \n\t': k2 += 1
            if t[k2] == ':':
                v = k2 + 1
                while t[v] in ' \n\t': v += 1
                ve = (match(t, v) + 1) if t[v] in '{[' else (skip_str(t, v) if t[v] == '"' else next(x for x in range(v, e + 1) if t[x] in ',\n}' ))
                out[k] = (i, v, ve); i = ve; continue
            i = j; continue
        if ch in '{[': i = match(t, i) + 1; continue
        i += 1
    return out
def indent_of(t, pos):
    ls = t.rfind('\n', 0, pos) + 1
    return t[ls:pos]
def fmt(value, base, expanded):
    if not expanded: return json.dumps(value, ensure_ascii=False)
    s = json.dumps(value, ensure_ascii=False, indent=1)
    return s.replace('\n', '\n' + base)
def set_key(t, obj_s, key, value, after_key='no'):
    """객체(obj_s) 의 key 값을 교체하거나(없으면 after_key 뒤에 삽입). value=None 이면 삭제."""
    e = match(t, obj_s); ks = keys_of(t, obj_s, e)
    if key in ks:
        k0, vs, ve = ks[key]; base = indent_of(t, k0)
        if value is None:
            a = k0
            while t[a - 1] in ' \n\t': a -= 1
            if t[a - 1] == ',': return t[:a - 1] + t[ve:]
            b = ve
            while t[b] in ' \n\t,': b += 1
            return t[:k0] + t[b:]
        return t[:vs] + fmt(value, base, '\n' in t[vs:ve]) + t[ve:]
    if value is None: return t
    k0, vs, ve = ks[after_key]; base = indent_of(t, k0)
    return t[:ve] + ',\n' + base + json.dumps(key) + ': ' + fmt(value, base, True) + t[ve:]
def find_phases(t):
    """순수 JSON 챕터 파일: 최상위 "phases": [...] 의 페이즈 객체 시작 위치 {no: pos}"""
    top = keys_of(t, t.index('{', t.index('chapters.push(')), t.rindex(');'))
    ps, _, pe = top['phases'][0], top['phases'][1], top['phases'][2]
    res = {}; i = top['phases'][1] + 1
    while i < pe:
        if t[i] == '{':
            e = match(t, i); k = keys_of(t, i, e); n = int(t[k['no'][1]:k['no'][2]].strip().rstrip(',')); res[n] = i; i = e + 1
        else: i += 1
    return res, top

def main():
    new, base = load(args[0]), load(args[1])
    cur = json.loads(__import__('subprocess').check_output(['node', os.path.join(ROOT, 'tools/story_dump.mjs')]))   # 현재 챕터 데이터
    C = {c['id']: c for c in cur}
    changes = []   # (ch, variant, phase, what)
    files = {}
    def ftext(ch):
        p = os.path.join(ROOT, 'js', 'story-data.js' if ch == 1 else f'story-data-ch{ch}.js')
        if p not in files: files[p] = open(p, encoding='utf-8').read()
        return p
    log = []; early = {}
    for (cs, ps), r in new.items():
        a, b = spec(base[(cs, ps)]), spec(r)
        if a == b: continue
        ch, variant = VARIANT[cs] if cs in VARIANT else (int(cs), '')
        if ch == 0: continue
        pn = int(ps)
        ph = next((p for p in C[ch]['phases'] if p['no'] == pn), None)
        if ph is None or ph.get('scene'): log.append(f'SKIP (장면 페이즈) {cs}-{ps}'); continue
        if ch <= 2:
            if b['mana'] is not None and a['mana'] != b['mana']: early.setdefault((ch, pn), {})[variant] = b['mana']
            continue
        if variant: raise SystemExit('variant 챕터는 3 미만만 지원')
        eff = json.loads(json.dumps(ph))
        pt = eff.get('party') or {}; npt = dict(pt); rules = dict(eff.get('rules') or {}); nrules = dict(rules)
        # 마나
        if b['mana'] is not None and a['mana'] != b['mana'] and eff.get('mana') != b['mana']: changes.append((ch, '', pn, 'mana', b['mana']))
        # 출전 금지
        if a['ban'] != b['ban'] and not ban_ok(pt, b['ban']):
            for k in ('noMale', 'noFemale', 'maxGrade', 'costBelow', 'maxMor', 'exclude', 'solo', 'banClass'): npt.pop(k, None)
            bn = b['ban']
            if bn.get('solo'): npt['solo'] = True
            else:
                if bn.get('noMale'): npt['noMale'] = True
                if bn.get('noFemale'): npt['noFemale'] = True
                if 'maxMor' in bn: npt['maxMor'] = bn['maxMor']
                if 'costBelow' in bn: npt['costBelow'] = bn['costBelow']
                if 'maxGrade' in bn: npt['maxGrade'] = GO[bn['maxGrade']]
                if bn.get('exclude'): npt['exclude'] = [cid(n) for n in bn['exclude']]
        # 필수캐 (21-8·9 처럼 시트가 바꾼 경우만)
        if a['forced'] != b['forced']:
            ids = [cid(n) for n in b['forced']]; old = [str(x) for x in pt.get('forced', [])]
            npt['forced'] = ids
            for k in ('levels', 'battleLevels', 'fixedLevel'):
                if k in npt: npt[k] = {i: v for i, v in {**{x: npt[k].get(x) for x in old if x in npt[k]}, **npt[k]}.items() if i in ids}
            if b['lose_name']: npt['mustLive'] = [cid(b['lose_name'])]
        # 승리/패배 턴
        if (cs, ps) in HOLD_RULES: log.append(f'HOLD {cs}-{ps} 승리조건: {HOLD_RULES[(cs, ps)]}')
        elif a['survive'] != b['survive'] or a['maxTurns'] != b['maxTurns']:
            if b['survive']: nrules['survive'] = b['survive']; nrules.pop('maxTurns', None)
            else:
                nrules.pop('survive', None)
                if b['maxTurns']: nrules['maxTurns'] = b['maxTurns']
                else: nrules.pop('maxTurns', None)
        if npt != pt: changes.append((ch, '', pn, 'party', npt))
        if nrules != rules: changes.append((ch, '', pn, 'rules', nrules or None))
        # 클리어 보상 카드 (챕터 2~6)
        if ch in REWARD_CH and b['reward'] and a['reward'] != b['reward']: changes.append((ch, '', pn, 'reward', cid(b['reward'])))
    # 챕터 1·2 마나: 루트마다 같으면 기본 페이즈에, 다르면 첫 루트 값을 기본으로 두고 다른 루트만 override
    for (ch, pn), vm in sorted(early.items()):
        order = [v for (c_, v) in VARIANT.values() if c_ == ch and v in vm]
        basev = vm[order[0]]
        changes.append((ch, '', pn, 'mana', basev))
        for v in order[1:]:
            if vm[v] != basev: changes.append((ch, v, pn, 'mana', vm[v]))
    # 챕터 2 (루트) · 챕터 1 (시작 카드) 보상: 시트 2-1·2-2 같은 카드
    for (cs, ps), r in new.items():
        if cs in ('2-1', '2-2'):
            a, b = spec(base[(cs, ps)]), spec(r)
            if b['reward'] and a['reward'] != b['reward']: changes.append((2, '', int(ps), 'reward', cid(b['reward'])))
    # 중복 제거
    seen = set(); uniq = []
    for c in changes:
        k = (c[0], c[1], c[2], c[3])
        if k in seen and c[3] == 'reward': continue
        seen.add(k); uniq.append(c)
    changes = uniq
    # ---------- 적용 ----------
    for ch in sorted({c[0] for c in changes}):
        p = ftext(ch); t = files[p]
        if ch == 1:
            # story-data.js 기본 페이즈 5개 (JS 리터럴): mana 가 같은 값이면 한 번에
            vals = {c[2]: c[4] for c in changes if c[0] == 1 and c[3] == 'mana'}
            assert len(set(vals.values())) == 1 and not any(c[1] for c in changes if c[0] == 1), vals
            v = list(vals.values())[0]
            t2 = re.sub(r"\{ no: [1-5], type: '(?:normal|boss)',[^\n]*", lambda m: m.group(0) if re.search(r'\bmana:', m.group(0)) else re.sub(r"type: '", f"mana: {v}, type: '", m.group(0), count=1), t)
            files[p] = t2; continue
        ch_changes = [c for c in changes if c[0] == ch]
        for c in [c for c in ch_changes if c[3] in ('mana', 'party', 'rules')]:
            t = files[p]
            if c[1]:   # 루트 override (챕터 2): byRoute[루트].phases[번호]
                top = keys_of(t, t.index('{', t.index('chapters.push(')), t.rindex(');'))
                br = keys_of(t, top['byRoute'][1], match(t, top['byRoute'][1]))
                rk = keys_of(t, br[c[1]][1], match(t, br[c[1]][1]))
                pk = keys_of(t, rk['phases'][1], match(t, rk['phases'][1]))
                os_ = pk[str(c[2])][1]
                first = next(iter(keys_of(t, os_, match(t, os_))))
                files[p] = set_key(t, os_, c[3], c[4], after_key=first)
            else:
                phases, _ = find_phases(t)
                files[p] = set_key(t, phases[c[2]], c[3], c[4])
        # 클리어 보상 카드 (챕터 레벨 rewardCards)
        rw = {str(c[2]): c[4] for c in ch_changes if c[3] == 'reward'}
        if rw:
            t = files[p]; top = keys_of(t, t.index('{', t.index('chapters.push(')), t.rindex(');'))
            if 'rewardCards' in top: raise SystemExit('rewardCards 이미 있음')
            files[p] = set_key(t, t.index('{', t.index('chapters.push(')), 'rewardCards', rw, after_key='subtitle')
    for c in changes: log.append(f'CH{c[0]}{"/"+c[1] if c[1] else ""} P{c[2]} {c[3]} → {json.dumps(c[4], ensure_ascii=False)}')
    print('\n'.join(log)); print(len(changes), 'changes')
    if not DRY:
        for p, t in files.items(): open(p, 'w', encoding='utf-8').write(t)
main()
