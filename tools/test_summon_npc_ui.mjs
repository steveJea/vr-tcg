// 카드 소환 움직이는 2D NPC(js/summon-npc.js) + story.js 연동 테스트
// 실행: node tools/test_summon_npc_ui.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile, access } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

const rootUrl = new URL('../', import.meta.url);

// 1. 에셋 파일 존재 확인 (김희원 10592 idle/cast 6종)
for (const f of [
  'img/summon/npc/summon_heewon_idle_512.webm',
  'img/summon/npc/summon_heewon_idle_animated.webp',
  'img/summon/npc/summon_heewon_idle_poster_512.webp',
  'img/summon/npc/summon_heewon_cast_512.webm',
  'img/summon/npc/summon_heewon_cast_animated.webp',
  'img/summon/npc/summon_heewon_cast_poster_512.webp',
  'img/summon/npc/summon_hyekyung_idle_512.webm',
  'img/summon/npc/summon_hyekyung_idle_animated.webp',
  'img/summon/npc/summon_hyekyung_idle_poster_512.webp',
  'img/summon/npc/summon_hyekyung_cast_512.webm',
  'img/summon/npc/summon_hyekyung_cast_animated.webp',
  'img/summon/npc/summon_hyekyung_cast_poster_512.webp',
]) {
  await access(new URL(f, rootUrl));
}

// 2. linkedom 환경에서 summon-npc.js + story.js 로드 및 검증
function boot({ ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0 Mobile Safari/537.36', canPlayVp9 = 'probably', reduced = false } = {}) {
  const { window } = parseHTML('<html><body><div id="start-screen"></div><div id="story-screen" class="hidden"></div><div id="game" class="hidden"></div></body></html>');
  const store = new Map();
  for (const k of ['load', 'pause']) window.HTMLElement.prototype[k] ||= function () {};
  window.HTMLElement.prototype.play ||= () => Promise.resolve();
  window.HTMLElement.prototype.canPlayType ||= function (t) { return /vp9/.test(t) ? canPlayVp9 : ''; };

  const card = { id: '10592', name: '김희원', grade: 'ULTRA RARE', ATK: 10, HP: 10, DEF: 10, power: 100, class: 'DARK', region: '서울', cost: 1 };
  window.STORY_DATA = {
    chapters: [{ id: 0, title: 'CHAPTER 0', subtitle: '공허한 여신', phases: [{ no: 1, type: 'normal', title: '각성' }] }],
    statPoints: { normal: 3, boss: 5 }, statPerPoint: { ATK: 1, HP: 1, DEF: 1 }, statFull: 10, statRuleV: 1,
    battleCards: 5, poolCards: 10, gacha: { ticketsPerChapter: 10, rates: {}, special: {} },
  };
  window.TCG = { ready: true, POOL: [card], NPC: [], skillsOf: () => [] };
  window.VRCloud = { user: { id: 'tester' } };
  window.VRIcon = { icon: () => '' };
  window.cardThumb = () => 'img/x.webp';
  store.set('vrTcgStory.v1:tester', JSON.stringify({
    v: 1, openingSeen: true, starter: '10592',
    owned: [{ uid: 'u1', id: '10592', level: 1, boost: {} }],
    points: 0, cleared: { '0': [1] }, leader: 'u1', decks: [{ name: '', uids: ['u1'] }], statV: 1,
  }));
  window.matchMedia = q => ({ matches: reduced && /prefers-reduced-motion/.test(q) });
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const nav = { userAgent: ua, platform: /iPhone|iPad/.test(ua) ? 'iPhone' : 'Linux', maxTouchPoints: 0 };
  const ctx = vm.createContext({
    window, document: window.document, console, crypto: globalThis.crypto,
    MutationObserver: class { observe() {} disconnect() {} },
    localStorage, navigator: nav, performance,
    cardThumb: () => 'img/x.webp',
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, addEventListener() {},
    innerWidth: 390, innerHeight: 844, requestAnimationFrame: f => f(),
    getComputedStyle: () => ({ display: 'block' }),
    history: { pushState() {}, replaceState() {}, back() {} },
    location: { search: '', hash: '', pathname: '/' },
    matchMedia: q => ({ matches: reduced && /prefers-reduced-motion/.test(q) }),
    Image: class { constructor() { return window.document.createElement('img'); } },
  });
  return { window, ctx };
}

const npcSrc = await readFile(new URL('js/summon-npc.js', rootUrl), 'utf8');
const storySrc = await readFile(new URL('js/story.js', rootUrl), 'utf8');

// 2a. Chrome/Android (VP9 alpha 지원)
{
  const { window, ctx } = boot();
  vm.runInContext(npcSrc, ctx);
  vm.runInContext(storySrc, ctx);
  const N = window.VRSummonNpc;
  assert.equal(N.supportsVp9Alpha(), true, 'Chrome/Android supports VP9 alpha');
  assert.equal(N.resolve('special')?.cardId, '10592', 'special tab resolves to Kim Heewon 10592');
  assert.equal(N.resolve('daily')?.cardId, '10317', 'daily (일반) tab resolves to Lee Hyekyung 10317');
  assert.equal(N.resolve('normal')?.cardId, '10317', 'normal alias resolves to Lee Hyekyung 10317');

  // 확장성: register로 스페셜 픽업 캐릭터 추가 시 bannerId 우선 조회
  N.register('pickup:banner_faust', { cardId: '10440', name: '파우스트', idle: { webm: 'f_i.webm', anim: 'f_i.webp', poster: 'f_p.webp' } });
  assert.equal(N.resolve('pickup', 'banner_faust')?.cardId, '10440');
  assert.equal(N.resolve('pickup', 'other'), null);

  // 프리미엄 소환 화면 마운트 확인
  await window.VRStory.openShop('card');
  window.VRStory.renderShop('special');
  const npc = window.document.querySelector('.gr-stage .gr-npc');
  assert.ok(npc, 'NPC mounted on special (프리미엄) tab');
  assert.equal(npc.getAttribute('data-npc-id'), '10592');
  assert.equal(npc.getAttribute('data-mode'), 'webm');
  assert.equal(npc.getAttribute('data-motion'), 'idle');
  const poster = npc.querySelector('.gr-npc-poster');
  assert.ok(poster.getAttribute('src').includes('summon_heewon_idle_poster_512.webp'));
  const idleVid = npc.querySelector('video[data-motion="idle"]');
  assert.ok(idleVid.getAttribute('src').includes('summon_heewon_idle_512.webm'));

  // cast 모션 재생 후 hidden 전환 확인
  await N.playCast(window.document.querySelector('.gr-stage'), { minMs: 20, autoReturn: false });
  assert.equal(npc.getAttribute('data-motion'), 'cast');
  N.setHidden(window.document.querySelector('.gr-stage'), true);
  assert.equal(npc.classList.contains('is-hidden'), true);
  N.playIdle(window.document.querySelector('.gr-stage'));
  assert.equal(npc.classList.contains('is-hidden'), false);
  assert.equal(npc.getAttribute('data-motion'), 'idle');

  // 일반 소환 탭 전환 시 이혜경 + 거래 테이블 구도
  window.VRStory.renderShop('daily');
  const dnpc = window.document.querySelector('.gr-stage .gr-npc');
  assert.ok(dnpc, 'NPC mounted on daily (일반) tab');
  assert.equal(dnpc.getAttribute('data-npc-id'), '10317');
  assert.ok(dnpc.querySelector('.gr-npc-poster').getAttribute('src').includes('summon_hyekyung_idle_poster_512.webp'));
  const dshop = window.document.querySelector('.story-shop.gr-ui');
  assert.ok(dshop.classList.contains('gr-tarot-mode') && dshop.classList.contains('gr-trade-mode'), 'daily tab uses trade table layout');
  assert.ok(dshop.querySelector(':scope > .gr-tarot-table .gr-tarot-slot #gacha-stage'), 'daily result card is placed on the trade table');
  assert.ok(dshop.querySelector('.gr-bn-wrap .gr-own-daily'), 'daily status chip sits on the banner');
  // 프리미엄으로 돌아오면 거래 테마는 꺼짐
  window.VRStory.renderShop('special');
  assert.equal(window.document.querySelector('.story-shop.gr-ui').classList.contains('gr-trade-mode'), false);
  assert.equal(window.document.querySelector('.gr-stage .gr-npc')?.getAttribute('data-npc-id'), '10592');
}

// 2b. iOS Safari (animated webp 폴백)
{
  const { window, ctx } = boot({
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  vm.runInContext(npcSrc, ctx);
  const N = window.VRSummonNpc;
  assert.equal(N.supportsVp9Alpha(), false, 'iOS Safari disables VP9 alpha');
  const stage = window.document.createElement('div');
  const npc = N.mount(stage, 'special');
  assert.equal(npc.getAttribute('data-mode'), 'anim');
  const animImg = npc.querySelector('img.gr-npc-anim[data-motion="idle"]');
  assert.ok(animImg.getAttribute('src').includes('summon_heewon_idle_animated.webp'));
}

// 2c. prefers-reduced-motion (정지 poster 폴백)
{
  const { window, ctx } = boot({ reduced: true });
  vm.runInContext(npcSrc, ctx);
  const N = window.VRSummonNpc;
  const stage = window.document.createElement('div');
  const npc = N.mount(stage, 'special');
  assert.equal(npc.getAttribute('data-mode'), 'poster');
  assert.equal(npc.querySelector('.gr-npc-poster').classList.contains('hidden'), false);
}

console.log('test_summon_npc_ui: ALL PASS');
// 3. 시전 모션 시간차: NPC 있는 탭은 최소 ~1.3초 뒤 결과, 탭하면 즉시, NPC 없는 탭·에러는 대기 없음
const sleep = ms => new Promise(r => setTimeout(r, ms));
function tapScreen(window) {
  const doc = window.document;
  const Ev = window.Event || globalThis.Event;
  doc.dispatchEvent(new Ev('pointerup', { bubbles: true }));
  doc.dispatchEvent(new Ev('click', { bubbles: true }));
}
async function openPremium(opts) {
  const b = boot(opts);
  vm.runInContext(npcSrc, b.ctx);
  vm.runInContext(storySrc, b.ctx);
  b.window.__TICKET_MOCK = {
    tickets: 25, noSpecial: true,
    sync: async () => ({ tickets: 25, added: 0 }),
    draw: async n => b.drawImpl ? b.drawImpl(n) : ({ ok: true, tickets: 24, cards: Array.from({ length: n }, () => ({ card_id: '10592', grade: 'NORMAL', uid: 'x' })) }),
  };
  await b.window.VRStory.openShop('card');
  return b;
}
const resultShown = window => (window.document.querySelector('#tk-result')?.children.length || 0) > 0;

// 3a. 프리미엄(김희원, 타로 테이블 구도): 결과 카드는 약 0.8초 뒤에 아래 테이블에 나타나고, 김희원은 계속 보인다
{
  const { window } = await openPremium();
  window.VRStory.renderShop('special');
  const btn = window.document.querySelector('[data-draw="1"]');
  assert.ok(btn, 'premium 1-draw button');
  const t0 = Date.now();
  btn.onclick();
  await sleep(600);
  assert.equal(resultShown(window), false, 'result hidden while cast is showing');
  let shownAt = 0;
  for (let k = 0; k < 60 && !shownAt; k++) { await sleep(25); if (resultShown(window)) shownAt = Date.now(); }
  assert.ok(window.document.querySelector('.story-shop.gr-tarot-mode'), 'premium tab uses tarot table layout');
  const npc = window.document.querySelector('.gr-npc');
  assert.ok(npc && !npc.classList.contains('is-hidden'), 'Heewon visible during cast hold');
  assert.equal(npc.getAttribute('data-motion'), 'cast');
  const dt = Date.now() - t0;
  assert.equal(resultShown(window), true, 'result shown after hold');
  assert.equal(window.document.querySelector('.gr-npc')?.classList.contains('is-hidden'), false, 'tarot table layout: Heewon stays visible once results show');
  assert.ok(window.document.querySelector('.story-shop.gr-tarot-mode .gr-tarot-table .gr-tarot-slot #tk-result'), 'result cards are placed on the tarot table');
  assert.ok(shownAt - t0 >= 750 && shownAt - t0 < 1150, 'tarot cast hold is the shorter ~0.8s rhythm, got ' + (shownAt - t0));
}

// 3b. 대기 중 화면 탭 → 즉시 결과
{
  const { window } = await openPremium();
  window.VRStory.renderShop('special');
  const btn = window.document.querySelector('[data-draw="10"]');
  const t0 = Date.now();
  btn.onclick();
  await sleep(250);
  assert.equal(resultShown(window), false, 'still holding before tap');
  tapScreen(window);
  await sleep(80);
  assert.equal(resultShown(window), true, 'tap skips the hold');
  assert.ok(Date.now() - t0 < 900, 'skip finished well before 1.3s');
}

// 3c. NPC 없는 탭(스페셜 픽업): 대기 없이 즉시 결과
{
  const b = await openPremium();
  const { window } = b;
  window.VRSpecial = { tickets: 10, misses: 0, offUrs: 0, banner: () => ({ open: true, pickup_id: '10440', pickup_name: '파우스트', pity: 100 }), refresh: async () => {}, draw: async n => ({ ok: true, tickets: 9, cards: Array.from({ length: n }, () => ({ card_id: '10592', grade: 'NORMAL', uid: 'x' })) }) };
  window.VRStory.renderShop('pickup');
  assert.equal(window.document.querySelector('.gr-stage .gr-npc'), null, 'pickup tab has no NPC');
  const btn = window.document.querySelector('[data-draw="1"]');
  assert.ok(btn, 'pickup draw button');
  const t0 = Date.now();
  btn.onclick();
  await sleep(150);
  assert.equal(resultShown(window), true, 'no-NPC tab shows result immediately');
  assert.ok(Date.now() - t0 < 700, 'no extra hold on no-NPC tab');
}

// 3d. 소환 실패: 대기 없이 idle 복귀 + 에러 메시지
{
  const b = await openPremium();
  const { window } = b;
  b.drawImpl = async () => ({ ok: false, reason: 'error', msg: 'network' });
  window.VRStory.renderShop('special');
  const btn = window.document.querySelector('[data-draw="1"]');
  const t0 = Date.now();
  btn.onclick();
  await sleep(150);
  assert.ok(Date.now() - t0 < 700);
  assert.equal(resultShown(window), false);
  assert.match(window.document.querySelector('#gacha-msg')?.textContent || '', /실패/);
  const npc = window.document.querySelector('.gr-npc');
  assert.ok(npc && !npc.classList.contains('is-hidden'));
  assert.equal(npc.getAttribute('data-motion'), 'idle', 'error returns to idle immediately');
}

// 3e. prefers-reduced-motion: 대기 생략
{
  const { window } = await openPremium({ reduced: true });
  window.VRStory.renderShop('special');
  const btn = window.document.querySelector('[data-draw="1"]');
  btn.onclick();
  await sleep(150);
  assert.equal(resultShown(window), true, 'reduced motion skips hold');
}

console.log('test_summon_npc_ui timing: ALL PASS');

