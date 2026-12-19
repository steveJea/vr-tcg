// 증표 성장 화면 (js/gear.js) 검사: 성급 별 · 등급별 완제 조각 · 완제 중복 합성 · 레벨 줄 · 레벨업 버튼(비용) · 전투 입력(sigLv · gsig.lv). 서버는 가짜 RPC.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import * as GC from '../js/gear-core.js';
const { SIGIL_V2 } = GC;
const { window, document } = parseHTML('<!doctype html><html><body></body></html>');
const calls = [], ids = Object.keys(SIGIL_V2);
const cost = Array.from({ length: 99 }, (_, i) => [i + 1, 1000 * (i + 1), 3 + i, [20, 40, 60, 80].includes(i + 1) ? 1 : 0]);
let G0 = { ok: true, mats: { blood: 40, seal: 0 }, grade: { N: { craft: 50, lv_max: 30 }, R: { craft: 60, lv_max: 40 }, HR: { craft: 80, lv_max: 50 }, SR: { craft: 100, lv_max: 60 }, UR: { craft: 150, lv_max: 80 }, MR: { craft: 200, lv_max: 100 } },
  cost, lv: { 'ex:10440': 7, 'gen:gs01': 3 }, dups: { 'ex:10440': 1 } };
const tables = { gear_defs: [], sigil_defs: ids.map(c => ({ card_id: c, name: SIGIL_V2[c].name, steps: [] })), sigil_cost: [0, 1, 2, 3, 4, 5].map((plus, i) => ({ plus, frags: [50, 30, 50, 80, 120, 200][i] })),
  sigil_drop_config: [], player_gsigils: [{ gid: 'gs01', plus: 0, frags: 3, equipped_card: '10118' }], gear_enhance_cost: [], gear_salvage: [], gear_reroll_cost: [], sigil_sources: [] };
const res = data => Promise.resolve({ data, error: null });
const sb = { from: t => ({ select: () => res(tables[t] || []) }),
  rpc: (fn, a) => { calls.push([fn, a]);
    if (fn === 'gear_status') return res({ gear: [], sigils: [{ card: '10440', plus: 1, frags: 160 }] });
    if (fn === 'sgrow_status') return res(G0);
    if (fn === 'sigil_levelup') { G0 = { ...G0, lv: { ...G0.lv, 'ex:10440': 8 } }; return res({ ok: true, lv: 8 }); }
    if (fn === 'sigil_enhance') return res({ ok: true, plus: 2, dups: 0 });
    return res({ ok: true }); } };
window.VRCloud = { sb, user: { id: 'u1' } };
window.VRGem = { toast: () => {} };
window.VRGearCore = { ...GC };
const src = readFileSync(new URL('../js/gear.js', import.meta.url), 'utf8');
new Function('window', 'document', 'MutationObserver', 'localStorage', src)(window, document, class { observe() {} disconnect() {} }, { getItem() {}, setItem() {} });
const V = window.VRGear, tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const top = () => [...document.body.querySelectorAll('.gear-pop-bg')].at(-1);
await V.load(true);
// 전투 입력: 레벨이 같이 감
assert.deepEqual(V.forCard('10440'), { gear: [], sigil: 1, sigLv: 7, gsig: null });
assert.deepEqual(V.forCard('10118').gsig, { id: 'gs01', plus: 0, lv: 3 });
// 전용 UR (하지혜 10440): ★★ · 완제 150 · ★★★ 합성 (중복 1) · Lv 7 / 80 · 레벨업 +1 (선혈 충분) · +10 (선혈 부족)
V.sigilPop('10440'); await tick();
let t = top().textContent;
assert.match(t, /★★(?!★)/); assert.match(t, /UR/); assert.match(t, /조각 160 \/ 150/); assert.match(t, /완제 1 \/ 1/); assert.match(t, /Lv 7 \/ 80/); assert.match(t, /선혈 40 · 각인 0/);
assert.doesNotMatch(t, /만들기/);
const b1 = top().querySelector('[data-lv="1"]'), b10 = top().querySelector('[data-lv="10"]');
assert.ok(b1 && !b1.disabled, 'Lv8 버튼'); assert.match(b1.textContent, /Lv 8/); assert.match(b1.textContent, /7,000/); assert.match(b1.textContent, /선혈 9/);
assert.ok(b10 && b10.disabled, '+10 은 선혈 부족'); assert.match(b10.textContent, /Lv 17/);
assert.equal(top().querySelector('[data-s="craft"]').disabled, false); assert.equal(top().querySelector('[data-s="star"]').disabled, false);
b1.click(); await tick(20);
assert.deepEqual(calls.find(c => c[0] === 'sigil_levelup')[1], { p_kind: 'ex', p_id: '10440', p_n: 1 });
assert.match(top().textContent, /Lv 8 \/ 80/, '레벨업 뒤 다시 그림');
top().querySelector('[data-s="star"]').click(); await tick(20);
assert.deepEqual(calls.find(c => c[0] === 'sigil_enhance')[1], { p_card: '10440' });
// 범용 N gs01: ★ · 완제 50 · 합성 버튼 꺼짐 (중복 0) · Lv 3 / 30
V.genPop('gs01', '10118'); await tick();
t = top().textContent;
assert.match(t, /조각 3 \/ 50/); assert.match(t, /완제 0 \/ 1/); assert.match(t, /Lv 3 \/ 30/);
assert.equal(top().querySelector('[data-s="star"]').disabled, true);
// 성장 SQL 전(sgrow_status 없음) = 예전 화면 그대로
G0 = null; await V.load(true); V.sigilPop('10440'); await tick();
assert.match(top().textContent, /LV2/); assert.equal(top().querySelector('[data-lv]'), null); assert.equal(V.forCard('10440').sigLv, null);
console.log('sigil grow UI PASS: 성급 별 · 완제 조각(등급별) · 중복 합성 · 레벨 줄/레벨업 · 전투 입력 레벨 · 예전 화면 대체');
