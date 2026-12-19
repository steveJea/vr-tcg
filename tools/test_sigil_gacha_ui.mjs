// 증표 뽑기 화면 (js/gear.js) 검사: 뽑기 버튼 · 10회 결과 · 확률 화면 · 무료/선택 버튼 · 선택 목록 · 상점 이름. 서버는 가짜 RPC.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { SIGIL_V2, SIGIL_GEN } from '../js/sigil-v2.js';
const { window, document } = parseHTML('<!doctype html><html><body></body></html>');
const calls = [], ids = Object.keys(SIGIL_V2);
const rates = [['gen_sr', 50, 0, '범용 SR', ['g01', 'g02', 'g03']], ['gen_ur', 30, 30, '범용 UR', ['g04', 'g05', 'g06', 'g07', 'g08']], ['ex', 15, 15, '전용 SR·UR', ids.slice(0, 35)],
  ['mr_gen', 2.5, 2.5, '범용 MR', ['g09']], ['mr_ex', 2.5, 2.5, '전용 MR', ids.slice(35)]].map(([cat, pct, forced_w, label, l]) => ({ cat, pct, forced_w, label, items: l.map(id => ({ id, kind: id[0] === 'g' ? 'gen' : 'ex', rarity: 'SR' })) }));
let S = { ok: true, cfg: { price_1: 300, price_10: 2700, frags: 10, free_frags: 5, pity_ur: 10, pity_pick: 50, pick_frags: 50 }, rates, tickets: 12, pulls: 49, since_ur: 3, pity_ready: 0, free_ready: true };
const tables = { gear_defs: [], sigil_defs: ids.map(c => ({ card_id: c, name: SIGIL_V2[c].name, steps: [] })), sigil_cost: [0, 1, 2, 3, 4, 5].map((plus, i) => ({ plus, frags: [50, 30, 50, 80, 120, 200][i] })),
  sigil_drop_config: [{ key: 'exchange_rate', v: 3 }], player_gsigils: [{ gid: 'g01', plus: null, frags: 30 }, { gid: 'g02', plus: 0, frags: 3 }], gear_enhance_cost: [], gear_salvage: [], gear_reroll_cost: [], sigil_sources: [] };
const res = (data) => Promise.resolve({ data, error: null });
const sb = {
  from: t => ({ select: () => res(tables[t] || []) }),
  rpc: (fn, a) => { calls.push([fn, a]);
    if (fn === 'sgacha_status') return res(S);
    if (fn === 'sgacha_pull') { S = { ...S, pulls: S.pulls + a.p_n, pity_ready: 1, tickets: a.p_mode === 'ticket' ? S.tickets - a.p_n : S.tickets };
      return res({ ...S, results: Array.from({ length: a.p_n }, (_, i) => ({ id: i === 0 ? 'g09' : '10118', kind: i === 0 ? 'gen' : 'ex', rarity: i === 0 ? 'MR' : 'UR', n: 10 })) }); }
    if (fn === 'sgacha_free') { S = { ...S, free_ready: false }; return res({ ...S, results: [{ id: 'g01', kind: 'gen', rarity: 'SR', n: 5 }] }); }
    if (fn === 'sgacha_pity_claim') { S = { ...S, pity_ready: 0 }; return res({ ...S, ok: true, card: a.p_card, n: 50 }); }
    if (fn === 'gear_status') return res({ gear: [], sigils: [{ card: '10118', plus: null, frags: 30 }] });
    if (fn === 'sigil_exchange') return res({ ok: true });
    return res(null); } };
const toasts = [];
window.VRCloud = { sb, user: { id: 'u1' } };
window.VRGem = { now: { gem: 5000 }, status: async () => window.VRGem.now, toast: t => toasts.push(t), ICON: '🔮' };
window.VRGearCore = { SIGIL_V2, SIGIL_GEN };
const src = readFileSync(new URL('../js/gear.js', import.meta.url), 'utf8');
new Function('window', 'document', 'MutationObserver', 'localStorage', src)(window, document, class { observe() {} disconnect() {} }, { getItem() {}, setItem() {} });
const G = window.VRGear; assert.equal(typeof G.sigilGacha, 'function');
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const top = () => [...document.body.querySelectorAll('.gear-pop-bg')].at(-1);
const click = async sel => { const el = top().querySelector(sel); assert.ok(el, `no ${sel} in ${top()?.textContent}`); el.click(); await tick(); };
const yes = async () => { await click('[data-y]'); };

await G.sigilGacha(); await tick(20);
let t = top().textContent;
assert.match(t, /증표 뽑기/); assert.match(t, /5,000/); assert.match(t, /49 \/ 50/); assert.match(t, /300/); assert.match(t, /2,700/);
assert.ok(top().querySelector('[data-p="10:ticket"]'), '뽑기권 10회 (12장)'); assert.ok(top().querySelector('[data-free]'), '무료 1회'); assert.equal(top().querySelector('[data-pity]'), null);
assert.doesNotMatch(t, /보장|천장|확률은|안내/, '화면에 설명 문구 없음 (확률 버튼 안에만)');
// 확률 화면
await click('[data-rates]'); t = top().textContent;
assert.match(t, /범용 SR 50%/); assert.match(t, /범용 UR 30%/); assert.match(t, /전용 SR·UR 15%/); assert.match(t, /범용 MR 2\.5%/); assert.match(t, /전용 MR 2\.5%/); assert.match(t, /각 16\.6667%/); assert.match(t, /천장 10회/); assert.match(t, /누적 50회/);
assert.match(t, /범용 UR 60%/); top().remove();
// 심연석 10회: 확인 → 결과 10칸
await click('[data-p="10:gem"]'); await yes(); await tick(10);
assert.deepEqual(calls.find(c => c[0] === 'sgacha_pull')[1], { p_n: 10, p_mode: 'gem' });
assert.equal(top().querySelectorAll('.gear-drop').length, 10); assert.ok(top().querySelector('.gear-drop.sg-mr') && top().querySelector('.gear-drop.sg-ur'));
await click('[data-ok]'); await tick(10);
assert.ok(top().querySelector('[data-pity]'), '누적 50회 → 선택 버튼');
// 뽑기권 1회 (확인 없이)
await click('[data-p="1:ticket"]'); await tick(10); assert.deepEqual(calls.filter(c => c[0] === 'sgacha_pull').at(-1)[1], { p_n: 1, p_mode: 'ticket' }); await click('[data-ok]'); await tick(10);
// 무료
await click('[data-free]'); await tick(10); assert.ok(calls.some(c => c[0] === 'sgacha_free')); await click('[data-ok]'); await tick(10); assert.equal(top().querySelector('[data-free]'), null);
// 선택: 전용 40종 목록 → 확인
await click('[data-pity]'); assert.equal(top().querySelectorAll('[data-c]').length, 40);
await click('[data-c="10304"]'); await yes(); await tick(10);
assert.deepEqual(calls.find(c => c[0] === 'sgacha_pity_claim')[1], { p_card: '10304' });
// 범용 조각 교환: 범용 → 범용 (g01 30개 → g03)
document.body.innerHTML = '';
await G.sigilGacha(); await tick(20); document.body.innerHTML = '';
assert.equal(G.shopName({ sigil: { pick: 'gen', n: 5 } }), '범용 증표 조각 선택 ×5'); assert.equal(G.shopName({ sigil: { card: '10325', n: 1 } }), '임유리 증표 조각 ×1');
console.log('sigil gacha UI PASS: status · rates · gem 10-pull result · ticket · free · pity pick (40) · shop names');
