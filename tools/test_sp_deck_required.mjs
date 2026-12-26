// 스페셜 스테이지(파우스트 SP1~SP3) 출전 고르기 · 필수캐 전원 사망 패배 회귀 검사: node tools/test_sp_deck_required.mjs
import { readFileSync } from 'fs';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const game = rd('js/game.js'), oe = rd('js/open-event.js'), story = rd('js/story.js'), data = rd('js/open-event-data.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cut = (src, start, end) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); const j = src.indexOf(end, i); if (j < 0) throw new Error('missing end ' + end); return src.slice(i, j); };

// ---- 데이터: 페이즈별 필수·출전금지 ----
const SPD = JSON.parse(data.slice(data.indexOf('{'), data.lastIndexOf('}') + 1));
const phases = Object.entries(SPD).flatMap(([ch, v]) => v.phases.map(p => ({ ch, ...p })));
ok(phases.length === 45, 'SP1~SP3 45페이즈 (' + phases.length + ')');
ok(phases.every(p => (p.req || []).length >= 1), '모든 페이즈에 필수 출전 카드가 있음');

// ---- 2번: 필수캐 사망 패배 (game.js checkEnd) ----
const fnAll = cut(game, 'function storyMustLiveAllDown()', '\nfunction checkEnd()');
const fnEnd = cut(game, 'function checkEnd()', '\n/** 챕터 0 P3');
function run(state) {
  const calls = [];
  const f = new Function('S', 'finish', 'awakenCheck', 'affordable', 'log', fnAll + '\n' + fnEnd + '\nreturn checkEnd();');
  const r = f(state, (win, reason) => { calls.push([win, reason]); state.over = true; return true; }, () => {}, () => state.me.hand, () => {});
  return { r, calls, down: state.mustLiveDown };
}
const C = (id, hp = 10) => ({ card: { id, name: 'N' + id }, hp });
const H = id => ({ id, name: 'N' + id });
const mk = (req, me) => ({ over: false, story: { win: 'wipe', rules: { mustLiveAll: req } }, me: { field: [], hand: [], deck: [], grave: [], manaPool: 200, ...me }, ai: { field: [C('x')], hand: [], deck: [] } });

// 필수 1명 (SP1 P6: 10599)
let s = mk(['10599'], { hand: [H('10599'), H('a')], field: [C('b')] });
ok(!run(s).r, '필수 1명: 손패에 살아 있으면 계속');
s = mk(['10599'], { field: [C('10599'), C('b')], hand: [H('a')] });
ok(!run(s).r, '필수 1명: 필드에 살아 있으면 계속');
s = mk(['10599'], { field: [C('b')], hand: [H('a')], grave: [H('10599')] });
let o = run(s);
ok(o.r && o.calls[0]?.[0] === false && o.calls[0]?.[1] === 'mustlive', '필수 1명: 그 카드가 쓰러지면 즉시 패배 ' + JSON.stringify(o.calls));
s = mk(['10599'], { field: [C('10599', 0), C('b')], hand: [H('a')] });
ok(run(s).r, '필수 1명: 필드에 HP 0으로 남아 있어도 패배');

// 필수 2명 (SP1 P1: 10439, 10599)
s = mk(['10439', '10599'], { hand: [H('10599')], field: [C('b')], grave: [H('10439')] });
ok(!run(s).r, '필수 2명: 1명만 쓰러지면 계속');
s = mk(['10439', '10599'], { deck: [H('10439')], field: [C('b')], grave: [H('10599')] });
ok(!run(s).r, '필수 2명: 나머지 1명이 덱에 있으면 계속');
s = mk(['10439', '10599'], { field: [C('b')], hand: [H('a')], grave: [H('10439'), H('10599')] });
o = run(s);
ok(o.r && o.calls[0]?.[1] === 'mustlive' && o.down === 'N10439·N10599', '필수 2명: 둘 다 쓰러지면 패배 ' + JSON.stringify(o));
// 필수 3명 (SP1 P3)
s = mk(['10439', '10127', '10599'], { field: [C('10127')], grave: [H('10439'), H('10599')] });
ok(!run(s).r, '필수 3명: 1명 살아 있으면 계속');
s = mk(['10439', '10127', '10599'], { field: [C('b')], grave: [H('10439'), H('10127'), H('10599')] });
ok(run(s).r, '필수 3명: 모두 쓰러지면 패배');
// 규칙 없는 스토리 전투는 영향 없음
s = mk([], { field: [C('b')], hand: [H('a')] }); delete s.story.rules.mustLiveAll;
ok(!run(s).r, 'mustLiveAll 없는 스토리 전투: 영향 없음');
s = { ...mk([], { field: [], hand: [], deck: [] }) }; s.story = { win: 'wipe' };
ok(run(s).calls[0]?.[1] === 'wipe', '규칙 자체가 없는 스토리 전투: 기존 전멸 판정 유지');
// 기존 mustLive(한 명이라도 쓰러지면 패배) 유지
s = mk([], { field: [C('b')], hand: [H('a')] }); s.mustLiveDown = '누군가';
ok(run(s).calls[0]?.[1] === 'mustlive', '기존 mustLive 패배 유지');

ok(/rules: \{ mustLiveAll: \(ph\.req \|\| \[\]\)\.map\(String\)[,}]/.test(oe), '스페셜 전투 시작 때 필수 카드 목록을 mustLiveAll 로 넘김');

// ---- 1번: 출전 고르기 (open-event.js) ----
ok(/chooseParty\(ch, p, ph, picked => runBattle/.test(oe), '도전 → 출전 고르기 → 전투 순서');
ok(/const me = picked \? partyFromPick\(ph, picked\) : myParty\(ph\)/.test(oe), '고른 카드가 있으면 그 카드로, 없으면(추가 편성 금지) 기존 편성');
ok(/api\.pickDeck\(enemies, list => done\(list \|\| \[\]\)/.test(oe) && /mode: 'special'/.test(oe), '스토리 출전 고르기 창(보유 카드 전체·마이 덱 불러오기) 사용');
ok(/if \(banSolo\(ph\.ban\) \|\| !api\?\.pickDeck\) return done\(null\)/.test(oe), '추가 편성 금지 페이즈는 고르기 창 없이 필수 카드만');
ok(/party\.minGrade/.test(story) && /GO\.indexOf\(c\.grade\) >= gmin/.test(story), 'story.js 출전 고르기에 최소 등급(minGrade) 조건 추가');

const helpers = cut(oe, '  // 출전금지(ban)는 일반 스토리', '\n  function runBattle(');
const GRADE_RANK = { 'NORMAL': 0, 'RARE': 1, 'HIGH RARE': 2, 'SUPER RARE': 3, 'ULTRA RARE': 4, 'LEGENDARY RARE': 5, 'MYTHIC RARE': 6 };
const pool = { '10439': 'SUPER RARE', '10599': 'ULTRA RARE', '10127': 'SUPER RARE', '10367': 'RARE', '10058': 'ULTRA RARE', n1: 'NORMAL', r1: 'RARE', h1: 'HIGH RARE', s1: 'SUPER RARE', u1: 'ULTRA RARE', m1: 'MYTHIC RARE' };
const cardOf = id => pool[id] ? { id, grade: pool[id], name: id } : null;
const scaled = (c, lv) => ({ ...c, storyLv: lv });
const api = {};
function makeOE() {
  return new Function('cardOf', 'scaled', 'GRADE_RANK', 'window', 'esc', 'const pickShown = () => false, releaseHeldStory = () => {}, dropHeldStory = () => {}, dropCover = () => {};\n' + helpers + '\nreturn { partyRule, chooseParty, partyFromPick };')(cardOf, scaled, GRADE_RANK, { VRStory: { api } }, x => x);
}
const phOf = (ch, no) => SPD[ch].phases[no - 1];

// partyFromPick: 필수 포함, 등급 조건, 최대 10장
let OE = makeOE();
let party = OE.partyFromPick(phOf('SP1', 1), [{ id: 'n1', level: 5 }, { id: 'm1', level: 50 }, { id: '10439', level: 1 }]);
ok(party.map(c => c.id).join() === '10439,10599,n1,m1', 'SP1 P1(출전금지 없음): 필수 2 + 고른 카드 전부(등급 제한 없음) ' + party.map(c => c.id));
ok(party[2].storyLv === 10 && party[3].storyLv === 50, '고른 카드 레벨: 내 레벨, 스테이지 레벨보다 낮으면 스테이지 레벨');
party = OE.partyFromPick(phOf('SP3', 2), [{ id: 'n1' }, { id: 'r1' }, { id: 'h1' }, { id: 's1' }]);
ok(party.map(c => c.id).join() === '10127,10367,h1,s1', 'SP3 P2(R 이하 출전 금지): R 이하 제외, HR 이상만 ' + party.map(c => c.id));
party = OE.partyFromPick({ ...phOf('SP3', 9), ban: 'SR이상' }, [{ id: 'n1' }, { id: 'h1' }, { id: 's1' }, { id: 'u1' }, { id: 'm1' }]);
ok(party.map(c => c.id).join() === '10058,n1,h1', 'SR이상 출전 금지: SR 이상 제외, HR 이하만 ' + party.map(c => c.id));
party = OE.partyFromPick(phOf('SP3', 11), [{ id: 'n1' }, { id: 'h1' }, { id: 's1' }, { id: 'u1' }, { id: 'm1' }]);
ok(party.map(c => c.id).join() === '10058,u1,m1', 'SP3 P11(sr이하 출전 금지): SR 이하 제외, UR 이상만 ' + party.map(c => c.id));
party = OE.partyFromPick(phOf('SP1', 6), Array.from({ length: 12 }, (_, i) => ({ id: 'x' + i })));
ok(party.length <= 10, '최대 10장');

// chooseParty: 창에 넘기는 조건
async function choose(ch, no) {
  let call = null, doneArg = 'unset';
  api.pickDeck = (...a) => { call = a; };
  api.save = {}; api.load = async () => {};
  const oe2 = makeOE();
  await oe2.chooseParty({ id: ch, title: 'T' }, no, phOf(ch, no), v => { doneArg = v; });
  return { call, doneArg };
}
let c = await choose('SP1', 1);
ok(c.call && c.call[4] && JSON.stringify(c.call[4].forced) === JSON.stringify(['10439', '10599']) && !c.call[4].maxGrade && !c.call[4].minGrade && !c.call[4].solo, 'SP1 P1(출전금지 없음): 필수만 고정, 등급 제한 없음 ' + JSON.stringify(c.call?.[4]));
ok(c.call?.[5]?.pickMax === 10 && c.call?.[5]?.mode === 'special', 'SP1 P1: 최대 10장, 스페셜 전용 마지막 선택 저장');
c = await choose('SP3', 2);
ok(c.call?.[4]?.minGrade === 'HIGH RARE' && !c.call?.[4]?.maxGrade, 'SP3 P2(R 이하 출전 금지): minGrade HIGH RARE');
c = await choose('SP3', 11);
ok(c.call?.[4]?.minGrade === 'ULTRA RARE' && !c.call?.[4]?.maxGrade, 'SP3 P11(sr이하 출전 금지): minGrade ULTRA RARE ' + JSON.stringify(c.call?.[4]));
c = await choose('SP3', 9);
ok(!c.call && c.doneArg === null, 'SP3 P9(추가 편성 금지): 고르기 창 없이 바로 전투');
c = await choose('SP3', 15);
ok(c.call?.[4] && !c.call[4].maxGrade && !c.call[4].minGrade && !c.call[4].solo, 'SP3 P15(없음): 등급 제한 없음 ' + JSON.stringify(c.call?.[4]));
c = await choose('SP2', 4);
ok(!c.call && c.doneArg === null, 'SP2 P4(추가 편성 금지): 고르기 창 없이 바로 전투');

// 모든 페이즈: 추가 편성 금지가 아니면 고르기 창, 조건 매핑 확인
let bad = [];
for (const p of phases) {
  const r = await choose(p.ch, p.no);
  if (p.ban === '추가 편성 금지') { if (r.call || r.doneArg !== null) bad.push(p.ch + p.no); continue; }
  const rule = r.call?.[4];
  if (!rule) { bad.push(p.ch + p.no + ' no pick'); continue; }
  if (JSON.stringify(rule.forced) !== JSON.stringify((p.req || []).map(String))) bad.push(p.ch + p.no + ' forced');
  if (p.ban === 'R 이하' && (rule.minGrade !== 'HIGH RARE' || rule.maxGrade)) bad.push(p.ch + p.no);
  if (p.ban === 'SR이상' && (rule.maxGrade !== 'HIGH RARE' || rule.minGrade)) bad.push(p.ch + p.no);
  if (String(p.ban).toLowerCase() === 'sr이하' && (rule.minGrade !== 'ULTRA RARE' || rule.maxGrade)) bad.push(p.ch + p.no);
  if (p.ban === '없음' && (rule.maxGrade || rule.minGrade || rule.solo)) bad.push(p.ch + p.no + ' unexpected rule');
}
ok(!bad.length, '45페이즈 전부 출전 조건대로 고르기 창/바로 전투 ' + bad.join(','));

console.log(fails ? fails + ' FAIL' : 'ALL OK'); process.exit(fails ? 1 : 0);
