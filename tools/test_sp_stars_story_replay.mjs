// 스페셜 스테이지(파우스트) 성급 전달 · 미클리어 스토리 보기 검사: node tools/test_sp_stars_story_replay.mjs
import { readFileSync } from 'fs';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const oe = rd('js/open-event.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cut = (src, start, end) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); const j = src.indexOf(end, i); if (j < 0) throw new Error('missing end ' + end); return src.slice(i, j); };

// ---- 전투 엔진 → 이벤트 콜백: 전투 결과(st)를 그대로 넘기는지 ----
const rb = cut(oe, 'function runBattle(', '// --- 결과 창 ---');
const onEndSrc = cut(rb, 'onEnd: (', '\n    });');
function runOnEnd(args) {
  let got = null;
  const env = { inBattle: true, game: null, page: null, lobby: null, lobbyWasOn: false, syncBgm() {}, done: (...a) => { got = a; } };
  const fn = new Function(...Object.keys(env), 'return ({' + onEndSrc + '}).onEnd;')(...Object.values(env));
  fn(...args);
  return got;
}
const st3 = { myTurns: 1, mana: 150, maxMana: 200 };
const fwd = runOnEnd([true, 'wipe', st3]);
ok(fwd && fwd[0] === true && fwd[2] === st3, 'SP: 전투 종료 콜백이 전투 결과(st)를 done 으로 전달');

// ---- 성급 계산·저장·소탕 ----
const spSrc = cut(oe, 'const SP_STAR_TURNS = 10', 'const spStarHtml =');
function mkSP(TS) {
  const f = new Function('ts', 'tsSave', 'tCleared', spSrc + '\nreturn { spStarsCalc, spStarsOf, spSaveStars, spSweepOk };');
  const tCleared = id => Array.isArray(TS.cleared[id]) ? TS.cleared[id] : [];
  return { ...f(() => TS, () => {}, tCleared), TS };
}
// 전투 종료 → 결과 처리(testChallenge 의 done 콜백) 흐름을 그대로 흉내
const ch = { id: 'SP1' };
function clearOnce(sp, p, engineStats) {
  const got = runOnEnd([true, 'wipe', engineStats]);
  const st = got[2];
  if (!sp.TS.cleared.SP1.includes(p)) sp.TS.cleared.SP1.push(p);
  const stars = sp.spStarsCalc(st); sp.spSaveStars(ch, p, stars);
  return stars;
}
let sp = mkSP({ cleared: { SP1: [] } });
ok(clearOnce(sp, 1, { myTurns: 1, mana: 150, maxMana: 200 }) === 3 && sp.spStarsOf('SP1', 1) === 3, 'SP: 1턴 · 남은 마나 75% → 3성 저장');
ok(sp.spSweepOk(ch, 1), 'SP: 3성 → 소탕 해금');
ok(clearOnce(sp, 2, { myTurns: 10, mana: 20, maxMana: 200 }) === 2 && sp.spStarsOf('SP1', 2) === 2 && sp.spSweepOk(ch, 2), 'SP: 10턴 · 마나 10% → 2성 · 소탕 해금');
ok(clearOnce(sp, 3, { myTurns: 12, mana: 80, maxMana: 200 }) === 2 && sp.spStarsOf('SP1', 3) === 2, 'SP: 12턴 · 마나 40% → 2성');
ok(clearOnce(sp, 4, { myTurns: 11, mana: 59, maxMana: 200 }) === 1 && sp.spStarsOf('SP1', 4) === 1 && !sp.spSweepOk(ch, 4), 'SP: 11턴 · 마나 29.5% → 1성 · 소탕 잠금');
ok(clearOnce(sp, 4, { myTurns: 3, mana: 100, maxMana: 200 }) === 3 && sp.spStarsOf('SP1', 4) === 3 && sp.spSweepOk(ch, 4), 'SP: 1성 뒤 재도전 3성 → 3성으로 갱신 · 소탕 해금');
ok(clearOnce(sp, 4, { myTurns: 15, mana: 0, maxMana: 200 }) === 1 && sp.spStarsOf('SP1', 4) === 3, 'SP: 3성 뒤 1성 재클리어해도 최고 3성 유지');
ok(clearOnce(sp, 5, { myTurns: 2, mana: 60, maxMana: 200 }) === 3, 'SP: 남은 마나 정확히 30% → 마나 별 포함');
// 저장 형식: localStorage 에 JSON 으로 남는 형태
const saved = JSON.parse(JSON.stringify(sp.TS));
ok(saved.stars.SP1[1] === 3 && saved.stars.SP1[4] === 3 && saved.stars.SP1[5] === 3, 'SP: 성급이 진행 저장(ts.stars)에 기록됨');

// ---- 스토리 보기: 미클리어 vs 클리어 ----
const tsoSrc = cut(oe, 'function testStoryOnly(', 'function testSweep(');
const D = { SP1: { intro: [{ text: 'INTRO' }], endingVideo: 'd5jb4LW405A', phases: Array.from({ length: 15 }, (_, i) => ({ pre: [{ text: 'PRE' + (i + 1) }], post: [{ text: 'POST' + (i + 1) }] })) } };
function storyOnly(p, clearedList, seenDone = true) {
  const played = []; let ending = 0;
  const env = {
    SPD: () => D, closeSheet() {}, chapterOpen: () => true, toast() {},
    tCleared: () => clearedList,
    playStory: (lines, cb) => { played.push(...lines.map(l => l.text)); cb(seenDone); },
    endingIdOf: id => D[id].endingVideo,
    playEnding: () => { ending++; return Promise.resolve(); },
    redraw() {}, PHASES: 15,
  };
  const fn = new Function(...Object.keys(env), tsoSrc + '\nreturn testStoryOnly;')(...Object.values(env));
  fn({ id: 'SP1' }, p);
  return { played, ending };
}
let r = storyOnly(1, []);
ok(r.played.join() === 'INTRO,PRE1' && r.ending === 0, 'SP: 미클리어 P1 스토리 보기 → 챕터 시작 + 전투 전만 (전투 후 없음)');
r = storyOnly(3, [1, 2]);
ok(r.played.join() === 'PRE3', 'SP: 미클리어 P3 스토리 보기 → 전투 전만');
r = storyOnly(15, [1]);
ok(r.played.join() === 'PRE15' && r.ending === 0, 'SP: 미클리어 마지막 페이즈 → 전투 후·엔딩 없음');
r = storyOnly(3, [1, 2, 3]);
ok(r.played.join() === 'PRE3,POST3', 'SP: 클리어 P3 스토리 보기 → 전투 전 + 전투 후');
r = storyOnly(1, [1]);
ok(r.played.join() === 'INTRO,PRE1,POST1', 'SP: 클리어 P1 스토리 보기 → 챕터 시작 + 전투 전 + 전투 후');
r = storyOnly(15, [15]);
ok(r.played.join() === 'PRE15,POST15' && r.ending === 1, 'SP: 클리어 마지막 페이즈 → 전투 후 + 엔딩');
r = storyOnly(15, [15], false);
ok(r.ending === 0, 'SP: 스토리 보기 중 나가면 엔딩 재생 안 함');

console.log(fails ? fails + ' FAIL' : 'ALL OK');
process.exit(fails ? 1 : 0);
