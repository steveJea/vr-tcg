#!/usr/bin/env python3
"""CH20 「조금만 기다려줘」 (주인공 이혜경)
대사: 스토리 시트 CH20 (열: phase, 제목, 대상, 표정, 대화내용, 진행시점, 멀티미디어) / 전투: 전투정리2 (C=20 행을 그대로 읽음)
사용: python3 tools/ch20_import.py /tmp/s20/x_CH20.csv /tmp/s20/battle2.csv
형님 답변 (11/26):
- '마나 재충전(턴)' 칸(10)은 쓰지 않음 (규칙 안 만듦). 초기 지급마나만 씀.
- 20-8 '프리미엄 소환권 10매' 중간 보상은 만들지 않음. 스탯 보상은 시트대로 +1 (story_phase_config.points).
- 정씨 삼형제 순서: 정치환 > 정치성 > 정치욱 (정치욱 = 막내).
- 엔딩 영상·챕터 배경·대화 초상화(문유선·정치환·정치성·정치욱·김대욱·금어진·유선 엄마·귓골목 정보원)는 아직 없음 → 기존 대체 그림.
전투 행에 필수캐가 없는 페이즈(20-2·20-7)는 대사 전용 페이즈(scene).
"""
import csv, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__)); from power import card_power

CHN, SUB, HERO = 20, '조금만 기다려줘', '이혜경'
VIDEO = ''   # 시트 멀티미디어 'ending:' 빈칸 → 형님이 나중에 줌
WARN = '이 챕터에는 괴롭힘·폭력·납치·죽음 묘사가 포함되어 있어요.'
ALIAS = {'NA': '내레이션', '나레이션': '내레이션', '내래이션': '내레이션', '내래에션': '내레이션'}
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
        if m: rules['survive'] = int(m.group(1))
        m = re.match(r'^(.+?)\s*(\d+)턴 후 부활$', b.get('note') or '')
        if m: rules['revive'] = [{'id': cid(m.group(1)), 'delay': int(m.group(2))}]
        elif b.get('note'): raise SystemExit(f'20-{no} 예외처리 해석 불가: {b["note"]!r}')
        if b.get('intrude'): raise SystemExit(f'20-{no} 난입은 아직 이 스크립트가 처리하지 않음')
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
        phases.append(cur)
    phases[-1]['final'] = True
    ch = {
        'id': CHN, 'title': f'CHAPTER {CHN}', 'subtitle': SUB, 'rewardCard': None,
        'hero': cid(HERO), 'single': True, 'phases': phases, 'tagline': '',
        'warning': WARN, 'start': start, 'ending': [], 'endingVideo': VIDEO,
    }
    hdr = (f'// ===== 스토리 챕터 {CHN} 「{SUB}」 (시트 CH{CHN} + 전투정리2 → python3 tools/ch20_import.py 로 생성. 직접 고쳐도 됨) =====\n'
           f'// 단일 루트(single) · 페이즈 {len(phases)}개. 초상화 = STORY_DATA.portraits · chapterPortraits[{CHN}]. 적 레벨은 전투정리2 적LV → enemies.boost\n'
           f'// 엔딩 영상·챕터 배경(ch_bg_{CHN}) 아직 없음 → 기존 대체. 마나 재충전·20-8 프리미엄 소환권은 형님 결정으로 안 씀 (11/26)\n')
    open(f'js/story-data-ch{CHN}.js', 'w', encoding='utf8').write(hdr + 'window.STORY_DATA.chapters.push(' + json.dumps(ch, ensure_ascii=False, indent=1) + ');\n')
    print(f'CH{CHN}', len(phases), 'start', len(start))
    for p in phases:
        if p.get('scene'):
            print(' ', p['no'], 'STORY', p['title'], 'lines', len(p['lines']['default']), 'after', len(p.get('after') or []))
        else:
            print(' ', p['no'], p['type'], p['title'], [CARD[i]['name'] for i in p['enemies']['ids']], p.get('mana'), json.dumps(p['party'], ensure_ascii=False), json.dumps(p.get('rules'), ensure_ascii=False))

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2])
