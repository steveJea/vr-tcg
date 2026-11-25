// Regression: CH17 P14 — 이영하(손패 시작, 제한 마나)가 필드에 나온 뒤 쓰러져야 이지영 난입.
// 소환 전 난입하던 클라이언트와 서버(direct-battle-core seenAwaken)가 어긋나 '전투 기록이 맞지 않아요' 저장 실패가 났음.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const fn = name => { const start = source.indexOf(`function ${name}(`); return source.slice(start, source.indexOf('\n}', start) + 2); };
const storyData = { chapters: [] };
vm.runInNewContext(readFileSync(new URL('../js/story-data-ch17.js', import.meta.url), 'utf8'), { window: { STORY_DATA: storyData } });
const ph = storyData.chapters[0].phases.find(p => p.no === 14);
assert.equal(ph.type, 'boss'); assert.equal(ph.bossId, '10200'); assert.equal(ph.awaken.on, '10307'); assert.equal(ph.awaken.id, '10311');
assert.equal(ph.awaken.pauseOnEntrance, true); assert.equal(ph.awaken.label, '난입');
assert.ok(!ph.lines.default.some(l => l.speaker === '이지영' || l.speaker === '???' || l.speaker === '최윤희'), '전투 전 대사에는 이지영 일행이 없음');
assert.equal(ph.awaken.lines[0].text, '그때 멀리서 발소리가 들렸다.');
assert.ok(ph.awaken.lines.some(l => l.speaker === '이지영'));
const presented = [];
const c = {
  S: { story: { awaken: { ...ph.awaken, card: { id: '10311', name: '이지영' }, present: async () => { presented.push('lines'); } } }, me: { field: [] }, turn: 'ai', log: { played: new Set() }, meActed: true },
  autoOn: true, autoLocked: () => false, autoHeld: () => false, selected: null, fastForward: true, autoEndTimer: 1, fxQueue: [],
  makeUnit() {}, RULES: { LEVEL_MAX: 10 }, clearTimeout() {}, setTimeout() {},
  placeUnit(p, card) { const u = { card, level: 1, maxHp: 100, maxMp: 100, hp: 100 }; p.field.push(u); return u; },
  levelUpOnce(u) { u.level++; }, log() {}, render() {}, playSe() {}, runFxQueue() {}, storyIntrusionCard: A => A.card,
  document: { createElement: () => ({ remove() {}, style: {} }), body: { appendChild() {} } },
  escHtml: s => s, withTimeout: p => p, cutIn: async () => {}, TUT() {},
};
vm.createContext(c);
vm.runInContext(['awakenPlayerControl', 'awakenCheck'].map(fn).join('\n'), c);
vm.runInContext('awakenCheck()', c);
assert.equal(c.S.me.field.length, 0, '이영하가 손패에만 있으면 난입하지 않음');
assert.equal(c.S.awakened, undefined);
c.S.me.field.push({ card: { id: '10307' }, hp: 50 });
vm.runInContext('awakenCheck()', c);
assert.equal(c.S.seenAwaken, true); assert.equal(c.S.awakened, undefined);
c.S.me.field = [];   // 이영하 사망
vm.runInContext('awakenCheck()', c);
assert.equal(c.S.awakened, true); assert.equal(c.S.me.field[0].card.id, '10311'); assert.equal(c.S.awakenPause, true);
await c.fxQueue.shift()();
assert.deepEqual(presented, ['lines'], '난입 대사는 이영하 사망 뒤에 재생');
// 소환 경로도 서버처럼 '나왔음' 표시 (소환 직후 checkEnd 에서 보는 서버와 같음)
assert.match(fn('summon'), /S\.story\?\.awaken && String\(card\.id\) === String\(S\.story\.awaken\.on\)\) S\.seenAwaken = true/);
// 서버 재계산 엔진도 같은 규칙 (seenAwaken)
const engine = readFileSync(new URL('../supabase/functions/story-direct-verify-v7/engine.mjs', import.meta.url), 'utf8');
assert.match(engine, /if \(!state\.seenAwaken\) return;/);
console.log('CH17 P14: 이영하 등장→사망 뒤에만 이지영 난입 · 난입 대사는 그 뒤 · 보스전: OK');
