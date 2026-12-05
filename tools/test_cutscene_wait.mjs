// 연출 ON일 때 등장/이벤트 큐가 끝날 때까지 공격을 기다리고, OFF·타임아웃에서는 멈추지 않는지
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
assert.match(source, /async function cutsceneWait/);
assert.match(source, /const FX_WAIT_MAX = 20000/);
for (const fn of ['arcadeAiTurn', 'autoTurn', 'aiTurn', 'attack(', 'castSkill', 'attackAll']) {
  const i = source.indexOf(fn === 'attack(' ? 'async function attack(' : fn === 'castSkill' ? 'async function castSkill(' : fn === 'attackAll' ? 'async function attackAll(' : fn === 'arcadeAiTurn' ? 'async function arcadeAiTurn(' : fn === 'autoTurn' ? 'async function autoTurn(' : 'async function aiTurn(');
  assert.ok(i >= 0, fn);
  const slice = source.slice(i, i + 1800);
  assert.match(slice, /cutsceneWait/, `${fn} must wait for cutscenes`);
}

const start = source.indexOf('const FX_WAIT_MAX = 20000;');
const end = source.indexOf('\nfunction passiveCutIn(', start);
assert.ok(start >= 0 && end > start);
const fns = source.slice(start, end);

function load(overrides = {}) {
  const c = {
    S: { over: false },
    fxQueue: [],
    fxQueueRun: false,
    passiveUntil: 0,
    FX_OFF: () => false,
    vidWait: async () => {},
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    performance: { now: () => performance.now() },
    Date, setTimeout, ...overrides,
  };
  vm.createContext(c);
  vm.runInContext(fns, c);
  return c;
}

const off = load({ FX_OFF: () => true, fxQueueRun: true, fxQueue: [1] });
const t0 = Date.now();
await vm.runInContext('cutsceneWait()', off);
assert.ok(Date.now() - t0 < 50, 'FX_OFF must not wait');

const queued = load();
queued.fxQueueRun = true;
const p = vm.runInContext('cutsceneWait()', queued);
await new Promise(r => setTimeout(r, 120));
assert.equal(queued.fxQueueRun, true, 'still waiting while queue runs');
queued.fxQueueRun = false;
await p;

const cap = load();
cap.fxQueueRun = true;
const t1 = Date.now();
await vm.runInContext('cutsceneWait(150)', cap);
assert.ok(Date.now() - t1 >= 140, 'timeout still waits up to the cap');
assert.ok(Date.now() - t1 < 800, 'timeout must not hang the battle');

console.log('test_cutscene_wait ok');
