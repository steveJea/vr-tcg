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
    window, document: window.document, console,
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
  assert.equal(N.resolve('daily'), null, 'daily tab has no NPC by default');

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

  // 일반 소환 탭 전환 시 기존 NPC 제거
  window.VRStory.renderShop('daily');
  assert.equal(window.document.querySelector('.gr-stage .gr-npc'), null);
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
