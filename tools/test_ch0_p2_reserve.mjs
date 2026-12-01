// 챕터 0-2: 보유 중인 예비 소환(오유나)이 서버 시작 필드에 이미 있으면
// 클라이언트는 reserve 행동을 기록하지 않아야 검증이 통과한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { verifyDirect } from '../supabase/functions/story-direct-verify-v7/engine.mjs';

const stage = {
  no: 2, type: 'normal',
  enemies: { ids: ['10154', '10153', '10153', '10153', '10153'] },
  party: { forced: ['10325'], mustLive: ['10325'], noExtra: true, auto: true },
  reserve: ['10256'], tutorial: true, single: true,
};
const owned = [
  { uid: 'u-yuri', id: '10325', level: 1 },
  { uid: 'u-yuna', id: '10256', level: 1 },
];
const partyOnly = [owned[0]];
const session = cards => ({ mode: 'story', target: '0:2', seed: 12345, snapshot: { stage, cards, mana: null } });

function after(cards, acts) {
  try { return verifyDirect(session(cards), acts); }
  catch (e) { return { threw: String(e.message || e) }; }
}

// 현재 서버 엔진: 보유 예비를 snap.cards 에 넣으면 시작 필드에 이미 오유나가 있다.
const reserved = after(owned, [{ t: 1, k: 'reserve', id: '10256' }]);
assert.equal(reserved.threw, undefined, reserved.threw);
assert.deepEqual(reserved.debug.me.units.map(u => u.id), ['10325', '10256', '10256']);

const omitted = after(owned, [{ t: 1, k: 'swap', i: 0, g: 1 }]);
assert.equal(omitted.threw, undefined, omitted.threw);
assert.deepEqual(omitted.debug.me.units.map(u => u.id), ['10256', '10325']);

const partyNeedReserve = after(partyOnly, [{ t: 1, k: 'swap', i: 0, g: 1 }]);
assert.equal(partyNeedReserve.threw, 'tampered');
const partyOk = after(partyOnly, [{ t: 1, k: 'reserve', id: '10256' }, { t: 1, k: 'swap', i: 0, g: 1 }]);
assert.equal(partyOk.threw, undefined, partyOk.threw);
assert.deepEqual(partyOk.debug.me.units.map(u => u.id), ['10256', '10325']);

const storySrc = readFileSync(new URL('../js/story.js', import.meta.url), 'utf8');
assert.match(storySrc, /snapshotCards:\s*storySession\?\.snapshot\?\.cards/);

const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const start = gameSrc.indexOf('function summonReserve(');
assert.ok(start >= 0);
const fn = gameSrc.slice(start, gameSrc.indexOf('\n}', start) + 2);
assert.match(fn, /alreadyOnServerField/);
assert.match(fn, /snapshotCards/);
assert.match(fn, /if \(!alreadyOnServerField\) noteAct\('reserve'/);

// 클라이언트 분기: 보유 스냅샷이면 기록 생략, 아니면 reserve 기록.
function runSummon(story) {
  const notes = [];
  const c = {
    S: {
      turn: 'me', over: false, busy: false,
      me: { mana: 0, manaPool: false, name: '나', field: [] },
      reserve: [{ card: { id: '10256', name: '오유나' }, cost: 0 }],
      log: { played: new Set() },
      holdPassive: [],
      story,
    },
    noteAct(k, extra) { notes.push({ k, ...extra }); },
    placeUnit(p, card) { const u = { card, canAttack: false }; p.field.push(u); return u; },
    makeUnit() {},
    log() {},
    playSe() {},
    render() {},
    onEnter() {},
    flushHeldPassives() {},
    TUT() {},
  };
  vm.createContext(c);
  vm.runInContext(fn + '\nsummonReserve();', c);
  return { notes, field: c.S.me.field.map(u => String(u.card.id)), reserveLeft: c.S.reserve.length };
}

const skip = runSummon({ snapshotCards: owned });
assert.deepEqual(skip.notes, []);
assert.deepEqual(skip.field, ['10256']);
assert.equal(skip.reserveLeft, 0);

const keep = runSummon({ snapshotCards: partyOnly });
assert.deepEqual(keep.notes, [{ k: 'reserve', id: '10256' }]);
assert.deepEqual(keep.field, ['10256']);

const manaPool = runSummon({ snapshotCards: owned });
// manaPool 전투는 시작 필드 배치가 아니므로 기록을 생략하면 안 됨 — 별도 호출
{
  const notes = [];
  const c = {
    S: {
      turn: 'me', over: false, busy: false,
      me: { mana: 0, manaPool: true, name: '나', field: [] },
      reserve: [{ card: { id: '10256', name: '오유나' }, cost: 0 }],
      log: { played: new Set() },
      holdPassive: [],
      story: { snapshotCards: owned },
    },
    noteAct(k, extra) { notes.push({ k, ...extra }); },
    placeUnit(p, card) { const u = { card, canAttack: false }; p.field.push(u); return u; },
    makeUnit() {}, log() {}, playSe() {}, render() {}, onEnter() {}, flushHeldPassives() {}, TUT() {},
  };
  vm.createContext(c);
  vm.runInContext(fn + '\nsummonReserve();', c);
  assert.deepEqual(notes, [{ k: 'reserve', id: '10256' }]);
}

console.log('test_ch0_p2_reserve ok');
