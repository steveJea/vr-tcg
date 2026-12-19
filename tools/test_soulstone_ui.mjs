// 영혼석 상점 탭 (js/soulstone.js + js/shop.js): 탭 표시/숨김, 구매·결합 호출, 뽑기 결과 "영혼석 +N", 메인·허브 배너, 아이콘 경로.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile, stat } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
const read = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
for (const k of ['soulstone', 'soul_sr', 'soul_ur', 'soul_weapon_legend', 'soul_weapon_abyss', 'soul_10311', 'soul_10062', 'soul_10060', 'soul_10326', 'banner'])
  assert.ok((await stat(new URL(`../img/ui/soulstone/${k}.webp`, import.meta.url))).size > 500, `icon ${k}`);
const html = await read('index.html');
assert.match(html, /<script src="js\/story\.js"><\/script>\s*<script src="js\/soulstone\.js"><\/script>/);
assert.match(html, /css\/soulstone\.css/);
const story = await read('js/story.js');
assert.equal((story.match(/data-suid="\$\{esc\(x\.uid \|\| ''\)\}"/g) || []).length, 2);
assert.match(story, /VRSoulstone\?\.decorate\?\.\(\$\('tk-result'\)\)/);
assert.match(story, /el\.dataset\.suid = r\.uid/);

async function boot(missing) {
  const { window } = parseHTML('<html><body><div id="start-screen"><div class="main-grid"></div></div><div id="game" class="hidden"></div><button data-gnb="summon"></button><div id="tk-result"><div class="story-tk-card" data-suid="u1"><div class="tk-front">a</div></div><div class="story-tk-card" data-suid="u2"></div><div class="story-tk-card" data-suid=""></div></div></body></html>');
  const document = window.document, calls = [], toasts = [];
  const items = [{ sku: 'soul_sr', name: 'SR 인재의 혼', item: 'soul_sr', qty: 10, price: 50, limit: null },
    { sku: 'blood', name: '순수한 피', item: 'blood', qty: 10, price: 30, limit: { period: 'week', max: 10, used: 10 } },
    { sku: 'soul_10311', name: '이지영의 영혼', item: 'soul_10311', qty: 5, price: 100, limit: { period: 'month', max: 10, used: 2 } }];
  const combines = [{ item: 'soul_sr', name: 'SR 인재의 혼', need: 60, kind: 'card_grade', target: 'SUPER RARE' }, { item: 'soul_10311', name: '이지영의 영혼', need: 300, kind: 'card', target: '10311' }];
  const st = () => ({ ok: true, soulstone: 120, inv: { soulstone: 120, soul_sr: 60, soul_10311: 5 }, items, combines });
  window.__SHOP_MOCK = async (name) => name === 'shop_pass_days' ? { passes: [] } : { ok: true, gem: 0, products: [], gem_items: [], gear: [], passes: [] };
  window.__SOULSTONE_MOCK = async (name, args) => {
    calls.push({ name, args });
    if (missing) { const e = new Error('Could not find the function public.soulstone_status'); e.code = 'PGRST202'; throw e; }
    if (name === 'soulstone_pulls') return { u2: 100 };
    if (name === 'soul_combine') return { ...st(), got: { type: 'card', card_id: '10311', grade: 'MYTHIC RARE', uid: 'x', soulstone: 200 } };
    return st();
  };
  window.VRAsk = async () => true;
  window.VRGem = { toast(t) { toasts.push(t); }, status: async () => ({}), open() { return window.VRShop.open(); } };
  const hub = []; window.VRStory = { hubSections: hub };
  window.VRCloud = { isStaging: true, user: { id: 'u' } };
  const location = { search: '', hash: '', pathname: '/', origin: 'https://vr-tcg-staging.notcold.workers.dev' };
  const history = { pushState() {}, replaceState() {}, back() {}, go() {} };
  window.location = location; window.history = history;
  const ctx = vm.createContext({ window, document, console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, history, location, crypto: globalThis.crypto, CustomEvent: window.CustomEvent || class { constructor(t) { this.type = t; } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, matchMedia: () => ({ matches: false }), addEventListener() {}, getComputedStyle: () => ({ display: 'block' }), confirm: () => true });
  for (const file of ['js/pages.js', 'js/gem.js', 'js/shop.js', 'js/soulstone.js']) vm.runInContext(await read(file), ctx);
  const wait = async f => { for (let i = 0; i < 80 && !f(); i++) await new Promise(r => setTimeout(r, 0)); };
  return { window, document, calls, toasts, hub, wait };
}

// SQL 실행 전: 탭·배너 숨김, 결과 화면 그대로
{
  const { window, document, hub, wait } = await boot(true);
  await wait(() => window.VRSoulstone.missing);
  assert.equal(window.VRSoulstone.missing, true);
  assert.equal(hub[0](), '');
  assert.ok(!document.getElementById('main-ss-banner') || document.getElementById('main-ss-banner').hidden);
  window.VRShop.open('soul');
  await wait(() => document.querySelector('.shop-tabs'));
  assert.ok(!document.querySelector('[data-tab="soul"]'), 'tab hidden until SQL');
  await window.VRSoulstone.decorate(document.getElementById('tk-result'));
  assert.ok(!document.querySelector('.ss-plus'));
}
// SQL 실행 후
{
  const { window, document, calls, hub, wait } = await boot(false);
  await wait(() => document.getElementById('main-ss-banner'));
  const mb = document.getElementById('main-ss-banner');
  assert.ok(mb && !mb.hidden, 'main banner'); assert.match(mb.innerHTML, /img\/ui\/soulstone\/banner\.webp/);
  assert.match(hub[0](), /data-ss-open/);
  window.VRShop.open('soul');
  await wait(() => document.querySelector('.ss-bal'));
  const tabs = [...document.querySelectorAll('.shop-tabs [data-tab]')].map(b => b.textContent.trim());
  assert.deepEqual(tabs, ['시즌패스', '심연석 패키지', '아이템 패키지', '심연석 상점', '영혼석 상점', '인재 소환 ↗', '팝업스토어']);
  assert.match(document.querySelector('.ss-bal').textContent, /120/);
  assert.doesNotMatch(document.body.textContent, /구매한 상품은 모두/, 'no mail note in soul tab');
  assert.match(document.body.innerHTML, /img\/ui\/soulstone\/soul_sr\.webp/);
  assert.match(document.body.innerHTML, /img\/ui\/cur_blood\.webp/);
  assert.match(document.body.textContent, /이번 주 10\/10/); assert.match(document.body.textContent, /이번 달 2\/10/);
  assert.equal(document.querySelector('[data-ss-buy="blood"]').disabled, true, 'weekly full');
  assert.equal(document.querySelector('[data-ss-comb="soul_10311"]').disabled, true, 'not enough to combine');
  document.querySelector('[data-ss-buy="soul_sr"]').click();
  await wait(() => calls.some(c => c.name === 'soulstone_buy'));
  const b = calls.find(c => c.name === 'soulstone_buy').args;
  assert.equal(b.p_sku, 'soul_sr'); assert.match(b.p_req, /^[A-Za-z0-9_-]{8,64}$/);
  await wait(() => document.querySelector('[data-ss-comb="soul_sr"]'));
  document.querySelector('[data-ss-comb="soul_sr"]').click();
  await wait(() => document.querySelector('.ss-got-pop'));
  assert.match(document.querySelector('.ss-got-pop').innerHTML, /bt_img\/10311\.webp/);
  assert.match(document.querySelector('.ss-got-pop').textContent, /영혼석 \+200/);
  await window.VRSoulstone.decorate(document.getElementById('tk-result'));
  const plus = [...document.querySelectorAll('#tk-result .ss-plus')];
  assert.equal(plus.length, 1); assert.match(plus[0].textContent, /영혼석 \+100/);
  assert.equal(plus[0].closest('[data-suid]').dataset.suid, 'u2');
  assert.deepEqual([...calls.find(c => c.name === 'soulstone_pulls').args.p_uids], ['u1', 'u2']);
}
console.log('soulstone ui ok');
