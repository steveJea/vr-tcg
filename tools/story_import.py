#!/usr/bin/env python3
"""스토리 시트 CH20~ 가져오기 (CH20 「조금만 기다려줘」 · CH21 「TESS」 …)
대사: 스토리 시트 CHnn (열: phase, 제목, 대상, 표정, 대화내용, 진행시점, 멀티미디어) / 전투: 전투정리2 (C=nn 행을 그대로 읽음)
사용: python3 tools/story_import.py 20 /tmp/s20/x_CH20.csv /tmp/s20/battle2.csv
형님 답변 (11/26):
- '마나 재충전(턴)' 칸(10)은 쓰지 않음 (규칙 안 만듦). 초기 지급마나만 씀.
- 중간 '프리미엄 소환권 10매' 보상은 만들지 않음 (그 페이즈도 다른 페이즈와 같은 스탯 포인트). 스탯 보상은 시트대로 +1 (story_phase_config.points).
- 정씨 삼형제 순서: 정치환 > 정치성 > 정치욱 (정치욱 = 막내).
- 신규 전투 카드는 형님이 직접 만듦 → 그 전까지 STANDIN (기존 카드 대역, 스탯 새로 안 만듦). 카드가 생기면 STANDIN 에서 빼고 다시 생성.
- 엔딩 영상·챕터 배경·없는 대화 초상화는 기존 대체 그림.
전투 행에 필수캐가 없는 페이즈는 대사 전용 페이즈(scene).
"""
import csv, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__)); from power import card_power

CONF = {
    20: dict(sub='조금만 기다려줘', hero='이혜경', video='', warn='이 챕터에는 괴롭힘·폭력·납치·죽음 묘사가 포함되어 있어요.'),
    21: dict(sub='TESS', hero='금어진', video='', warn='이 챕터에는 괴롭힘·폭력·아동 학대·죽음 묘사가 포함되어 있어요.'),
    22: dict(sub='어떻게 널 잊어', hero='고세린', video='', warn='이 챕터에는 폭력·가족의 죽음·실종·인신매매 묘사가 포함되어 있어요.'),
    24: dict(sub='체크메이트', hero='임나리', video='', warn='이 챕터에는 폭력·폭동·죽음 묘사가 포함되어 있어요.'),
    23: dict(sub='MY WILL', hero='정연아', video='', warn='이 챕터에는 폭력·인신매매·성범죄 암시·가족의 죽음 묘사가 포함되어 있어요.'),
}
# 신규 전투 카드 대역 (PLACEHOLDER): 시트에 스탯이 없어 카드를 못 만듦 → 형님이 카드를 만들면 여기서 지우고 다시 생성
STANDIN = {
    '젊은 금어진': '금어진',      # 21-1~3 필수캐 (같은 인물 기본 카드)
    '[염원] 이로하': '이로하',    # 21-12·13 적 (같은 인물 기본 카드)
    '영혼A': '김후 환영',         # 21-4·6·8 · 22-2·3·14 적 (기존 '환영' NPC 10082, 형님 OK 11/26)
    '영혼B': '김후 환영',         # 22-2 적 (영혼A 와 같은 대역)
    '어린 고세린': '고세린',      # 22-1·2 필수캐 (같은 인물 기본 카드)
    '어린 고세연': '고세연',      # 22-2 필수캐 (같은 인물 기본 카드 10512)
    '[염원] 고세린': '고세린',    # 22-14 보스 (같은 인물 기본 카드)
    '어린 정연아': '정연아',      # 23-2·3 필수캐 (같은 인물 기본 카드 10362)
    '[각성] 임나리': '임나리',    # 24-13·14 필수캐 (같은 인물 기본 카드 10323, 새 스킬 없음)
    '폭도A': '불량배-H',          # 24-1·5·6 적 (기존 남성 R NPC 10150)
    '폭도B': '불량배-I',          # 24-5·6·13 적 (기존 남성 HR NPC 10151)
    '윤정호': '불량배-I',         # 23-5·6·8·13 적 (카드 없음, 시트 신규캐릭터에도 없음 → 기존 남성 HR NPC 불량배-I 10151)
}
CHN = SUB = HERO = VIDEO = WARN = None   # main 에서 채움
ALIAS = {'NA': '내레이션', '나레이션': '내레이션', '내래이션': '내레이션', '내래에션': '내레이션'}
ALIAS.update({f'소녀{x}': f'소녀{i + 1}' for i, x in enumerate('ABCD')})   # 형님 확인: 소녀A~D = 기존 소녀1~4 (10196~10199)
for L in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
    ALIAS[f'불량배{L}'] = f'불량배-{L}'
    ALIAS[L] = f'불량배-{L}'

IDS, CARD = {}, {}
for f in ('data/cards.csv', 'data/npc_cards.csv'):
    for row in csv.DictReader(open(f, encoding='utf-8-sig')):
        IDS.setdefault(row['name'].strip(), row['id']); CARD.setdefault(row['id'], row)

def nm(k):
    k = (k or '').strip()
    n = ALIAS.get(k, k)
    m = re.match(r'^불량배-?([A-Za-z])$', n)
    return f'불량배-{m.group(1).upper()}' if m else n

def cid(name):
    n = nm(name)
    n = STANDIN.get(n, n)
    if n not in IDS:
        raise SystemExit(f'MISSING CARD: {name!r} -> {n!r}')
    return IDS[n]

RATE = {'NORMAL': 0.01, 'RARE': 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06}

def battles(path):
    R = list(csv.reader(open(path, encoding='utf8')))
    H = R[0]; out = {}
    for r in R[1:]:
        r = r + [''] * (len(H) - len(r))
        if r[0].strip() != str(CHN): continue
        d = {H[i]: r[i].strip() for i in range(len(H))}
        no = int(d['P'])
        forced = [d[f'필수캐{i}'] for i in range(1, 6) if d[f'필수캐{i}']]
        if not forced:
            out[no] = dict(story=True); continue
        out[no] = dict(
            forced=forced, flv=int(d['필수LV']), elv=int(d['적 LV']), blv=int(d['배틀LV'] or 0) or None,
            boss=d['boss'] or None, enemies=[d[f'적{i}'] for i in range(1, 6) if d[f'적{i}']],
            bans=[d[f'출전금지-{i}'] for i in range(1, 4) if d[f'출전금지-{i}']],
            first=d['선공'] or '아군', win=d['승리조건'], lose=d['패배조건'], note=d['예외처리'],
            intrude=d['난입대상'], intrudeWhen=d['난입조건'],
            mana=int(d['초기 지급마나']) if d['초기 지급마나'] else None, reward=d['클리어 보상'])
    return out

def party_of(b):
    forced = [cid(x) for x in b['forced']]
    lose = b.get('lose') or ''
    must = forced if '필수캐 사망' in lose else [cid(x) for x in b['forced'] if f'{x} 사망' in lose]
    p = {'forced': forced, 'mustLive': must, 'levels': {i: b['flv'] for i in forced}, 'battleLevels': {i: 1 for i in forced}}
    ex = []
    for tok in [x.replace(' ', '') for x in b.get('bans') or []]:
        if tok == '여성': p['noFemale'] = True
        elif tok == '남성': p['noMale'] = True
        elif tok in ('추가편성불가', '단독출전'): p['solo'] = True
        elif tok in ('UR이상', 'SR초과'): p['maxGrade'] = 'SUPER RARE'   # 필수 카드는 예외 (partyOf · 서버 동일)
        elif tok in ('SR이상', 'HR초과'): p['maxGrade'] = 'HIGH RARE'
        else: ex.append(cid(tok))   # 이름 = 그 인물 출전 금지
    if ex: p['exclude'] = ex
    return p

def boost_of(ids, elv):
    b = {}
    for k in ids:
        c = CARD[k]; l = elv; m = 1 + round(RATE[c['grade']] * (l - 1) * 100) / 100
        row = {'HP': round(int(c['HP']) * m), 'ATK': round(int(c['ATK']) * m), 'DEF': round(int(c['DEF']) * m), 'storyLv': l}
        row['power'] = card_power(c, **row)
        b[k] = row
    return b

def line_of(r):
    sp = nm(r[2]); L = {'speaker': sp, 'text': r[4].strip()}
    e = r[3].strip()
    if e and sp not in ('내레이션', '???'): L['expr'] = e
    return L

def parse_lines(path):
    R = list(csv.reader(open(path, encoding='utf8')))
    start, phases, cur, after = [], [], None, False
    for r in R[1:]:
        r = r + [''] * 8
        no = int(r[0]) if re.fullmatch(r'\d+', r[0].strip() or '') else None
        if no:
            cur = {'no': no, 'title': r[1].strip(), 'lines': [], 'after': []}
            phases.append(cur); after = False
        when = r[5].strip()
        if when == '후': after = True
        elif when == '전': after = False
        if not r[2].strip() or not r[4].strip():
            continue
        L = line_of(r)
        if cur is None: start.append(L)
        else: (cur['after'] if after else cur['lines']).append(L)
    return start, phases

def build(path, bpath):
    start, dlg = parse_lines(path)
    B = battles(bpath)
    by_no = {p['no']: p for p in dlg}
    for no in [n for n in B if B[n].get('story') and n not in by_no]: del B[no]   # 예: 24-15 빈 행 (대사 페이즈 없음)
    assert sorted(by_no) == sorted(B), (sorted(by_no), sorted(B))
    phases = []
    for no in sorted(B):
        b, d = B[no], by_no[no]
        lines, after = d['lines'], d['after']
        if b.get('story'):
            cur = {'no': no, 'type': 'normal', 'scene': True, 'title': d['title'] or f'Phase {no}', 'lines': {'default': lines}, 'hero': [cid(HERO)]}
            if after: cur['after'] = after; cur['afterTitle'] = '그 후'
            phases.append(cur); continue
        enames = ([b['boss']] if b.get('boss') else []) + list(b['enemies'])
        ids = [cid(x) for x in enames]
        rules = {}
        if '20턴 초과' in (b.get('lose') or ''): rules['maxTurns'] = 20
        m = re.match(r'(\d+)턴 간 생존', b.get('win') or '')
        if m: rules['survive'] = int(m.group(1)); rules.pop('maxTurns', None)   # 18-5 와 같음: 생존 턴이 곧 끝
        m = re.match(r'^(.+?)\s*(\d+)턴 후 부활$', b.get('note') or '')
        if m: rules['revive'] = [{'id': cid(m.group(1)), 'delay': int(m.group(2))}]
        elif b.get('note'): raise SystemExit(f'{CHN}-{no} 예외처리 해석 불가: {b["note"]!r}')
        awaken = None
        if b.get('intrude'):   # 예: 김성진(100,1) / '[각성] 임나리 사망 시 난입' → 17-14 와 같은 awaken (쓰러지면 그 자리에 합류)
            m = re.match(r'^(.+?)\((\d+),(\d+)\)$', b['intrude'].replace(' ', '') if '[' not in b['intrude'] else b['intrude'])
            w = re.match(r'^(.+?) 사망 시 난입$', b.get('intrudeWhen') or '')
            if not (m and w): raise SystemExit(f'{CHN}-{no} 난입 해석 불가: {b["intrude"]!r} / {b.get("intrudeWhen")!r}')
            awaken = {'on': cid(w.group(1)), 'id': cid(m.group(1).strip()), 'storyLevel': int(m.group(2)), 'battleLevel': int(m.group(3))}
        boss = bool(b.get('boss'))
        if boss: assert b['win'] == '보스 격퇴', (no, b['win'])
        cur = {
            'no': no, 'type': 'boss' if boss else 'normal', 'enemyName': CARD[ids[0]]['name'], 'title': d['title'],
            'enemies': {'ids': ids, 'boost': boost_of(ids, b['elv'])},
            'lines': {'default': lines}, 'party': party_of(b), 'hero': [cid(HERO)],
            'bossId': ids[0],
        }
        if b.get('blv'): cur['enemies']['levels'] = {i: b['blv'] for i in ids}
        if b.get('first') == '적군': cur['enemyFirst'] = True
        if b.get('mana') is not None: cur['mana'] = b['mana']
        if after: cur['after'] = after; cur['afterTitle'] = '전투 후'
        if rules: cur['rules'] = rules
        if awaken: cur['awaken'] = awaken
        ph = {x: cid(x) for x in b['forced'] + enames + ([w.group(1)] if awaken else []) if nm(x) in STANDIN}
        if ph: cur['placeholders'] = ph   # 대역 카드 표시 (서버 정의엔 안 들어감)
        phases.append(cur)
    phases[-1]['final'] = True
    ch = {
        'id': CHN, 'title': f'CHAPTER {CHN}', 'subtitle': SUB, 'rewardCard': None,
        'hero': cid(HERO), 'single': True, 'phases': phases, 'tagline': '',
        'warning': WARN, 'start': start, 'ending': [], 'endingVideo': VIDEO,
    }
    hdr = (f'// ===== 스토리 챕터 {CHN} 「{SUB}」 (시트 CH{CHN} + 전투정리2 → python3 tools/story_import.py {CHN} 로 생성. 직접 고쳐도 됨) =====\n'
           f'// 단일 루트(single) · 페이즈 {len(phases)}개. 초상화 = STORY_DATA.portraits · chapterPortraits[{CHN}]. 적 레벨은 전투정리2 적LV → enemies.boost\n'
           f'// 엔딩 영상·챕터 배경(ch_bg_{CHN}) 아직 없음 → 기존 대체. 마나 재충전·중간 프리미엄 소환권은 형님 결정으로 안 씀 (11/26)\n'
           + (f'// PLACEHOLDER 대역 카드: {", ".join(sorted({f"{k}→{v}" for p in phases for k, v in (p.get("placeholders") or {}).items()}))} (형님 신규 카드 나오면 교체)\n' if any(p.get('placeholders') for p in phases) else ''))
    open(f'js/story-data-ch{CHN}.js', 'w', encoding='utf8').write(hdr + 'window.STORY_DATA.chapters.push(' + json.dumps(ch, ensure_ascii=False, indent=1) + ');\n')
    print(f'CH{CHN}', len(phases), 'start', len(start))
    for p in phases:
        if p.get('scene'):
            print(' ', p['no'], 'STORY', p['title'], 'lines', len(p['lines']['default']), 'after', len(p.get('after') or []))
        else:
            print(' ', p['no'], p['type'], p['title'], [CARD[i]['name'] for i in p['enemies']['ids']], p.get('mana'), json.dumps(p['party'], ensure_ascii=False), json.dumps(p.get('rules'), ensure_ascii=False))

if __name__ == '__main__':
    CHN = int(sys.argv[1]); c = CONF[CHN]
    SUB, HERO, VIDEO, WARN = c['sub'], c['hero'], c['video'], c['warn']
    build(sys.argv[2], sys.argv[3])
