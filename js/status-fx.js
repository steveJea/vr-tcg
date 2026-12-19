// 상태이상(마비·혼란·출혈·도발) 연출 — 걸리는 순간 큰 연출 + 걸려 있는 동안 은은한 지속 연출
// 이미지 에셋(img/effects/{paralyze,confuse,bleed}_{icon,fx}.webp)이 있으면 사용, 없으면 CSS 로 대체
const KIND = { para: 'paralyze', confuse: 'confuse', bleed: 'bleed', taunt: 'taunt', freeze: 'freeze', burn: 'burn' };
const LABEL = { para: '마비!', confuse: '혼란!', bleed: '출혈!', taunt: '도발!', freeze: '동결!', burn: '화상!' };
const ASSET = {};   // 'paralyze_icon' → url | null(없음) | undefined(확인 중)
// 있는 파일만 요청. effects/ 에 없는 도발·동결·화상은 같은 그림이 있는 ui 아이콘을 쓴다. 중독 전용 그림은 없음.
const EFFECT_URL = {
  paralyze_icon: 'img/effects/paralyze_icon.webp', paralyze_fx: 'img/effects/paralyze_fx.webp',
  confuse_icon: 'img/effects/confuse_icon.webp', confuse_fx: 'img/effects/confuse_fx.webp',
  bleed_icon: 'img/effects/bleed_icon.webp', bleed_fx: 'img/effects/bleed_fx.webp',
  taunt_icon: 'img/ui/taunt.webp', taunt_fx: 'img/ui/taunt.webp',
  freeze_icon: 'img/ui/el_freeze.webp', freeze_fx: 'img/ui/el_freeze.webp',
  burn_icon: 'img/ui/el_fire.webp', burn_fx: 'img/ui/el_fire.webp',
};
function probe(n) {
  if (n in ASSET) return ASSET[n];
  const src = EFFECT_URL[n]; if (!src) { ASSET[n] = null; return null; }
  ASSET[n] = undefined;
  const im = new Image();
  im.onload = () => { ASSET[n] = src; };
  im.onerror = () => { ASSET[n] = null; };
  im.src = src;
  return undefined;
}
Object.values(KIND).forEach(k => { probe(k + '_icon'); probe(k + '_fx'); });
// 틱 그림. img/fx/status/ 는 없음. 출혈·저주·재생·화상·동결은 있는 아이콘, 중독은 CSS만.
const TICK_ASSET = {};
const TICK_URL = { bleed: 'img/ui/bleed.webp', curse: 'img/ui/st_curse.webp', regen: 'img/ui/heal.webp', burn: 'img/ui/el_fire.webp', freeze: 'img/ui/el_freeze.webp' };
Object.entries(TICK_URL).forEach(([k, src]) => { const im = new Image(); im.onload = () => { TICK_ASSET[k] = src; }; im.onerror = () => { TICK_ASSET[k] = null; }; im.src = src; });
export const isStatusFxKind = k => k in KIND;
/** 상태 아이콘 이미지 URL (에셋이 있을 때만) */
export const statusIconUrl = k => (KIND[k] && ASSET[KIND[k] + '_icon']) || null;

let opt = { off: () => false, quick: () => false };
/** off: 연출 완전히 끔(테스트·소탕), quick: 스킵·빨리감기 → 짧고 약하게 */
export function initStatusFx(o) { opt = { ...opt, ...o }; }
const REDUCED = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const scale = () => (opt.quick() || REDUCED() ? 0.35 : 1);

function layer() {
  let l = document.getElementById('stfx-layer');
  if (!l) { l = document.createElement('div'); l.id = 'stfx-layer'; l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l); }
  return l;
}
const isIOS = () => document.documentElement.classList.contains('ios');
const iosStatusPool = [];
function spawn(cls, r, ms, extra) {
  const lite = isIOS();
  let d;
  if (lite) {
    d = iosStatusPool.find(e => e.hidden);
    if (!d && iosStatusPool.length < 16) { d = document.createElement('div'); layer().appendChild(d); iosStatusPool.push(d); }
    if (!d) d = iosStatusPool.reduce((a, b) => a._stAt < b._stAt ? a : b);   // 최대 16개: 가장 오래된 것 재사용
    clearTimeout(d._stTimer); d.style.cssText = ''; d.textContent = ''; d._stAt = performance.now(); d.hidden = false;
  } else d = document.createElement('div');
  d.className = cls;
  if (r) { d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px'; d.style.setProperty('--w', r.width + 'px'); d.style.setProperty('--h', r.height + 'px'); }
  const dur = Math.max(120, Math.round(ms * scale()));
  d.style.setProperty('--d', dur + 'ms');
  if (extra) extra(d);
  if (!lite) layer().appendChild(d);
  d._stTimer = setTimeout(() => { if (lite) d.hidden = true; else d.remove(); }, dur + 60);
  return d;
}
function screen(cls, ms) { if (!opt.quick()) spawn(`stfx-screen ${cls}`, null, ms); }
function sprite(d, name) { const u = ASSET[name]; if (u) { d.classList.add('has-img'); d.style.backgroundImage = `url("${u}")`; } }
function textPop(r, kind) {
  spawn(`stfx-text stfx-text-${kind}`, r, 900, d => { d.textContent = LABEL[kind]; });
}

// 위치 읽기·애니메이션 다시 시작은 game.js 와 같은 방식 (같은 순간 여러 장에 걸릴 때 화면 재계산을 한 번만). game.js 가 없으면 예전 방식
const rectOf = el => (window.VRFxRect ? window.VRFxRect(el) : el.getBoundingClientRect());
const restart = (el, c) => { if (window.VRRestartCls) return window.VRRestartCls(el, c); el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
/** 걸리는 순간 */
export function statusApplyFx(el, kind) {
  if (!el || !KIND[kind] || opt.off() || !el.isConnected) return;
  const r = rectOf(el); if (!r.width) return;
  const fx = KIND[kind] + '_fx';
  if (kind === 'para') {
    spawn('stfx-bolt', r, 520, d => sprite(d, fx));
    screen('stfx-flash-yellow', 260);
  } else if (kind === 'confuse') {
    spawn('stfx-swirl', r, 800, d => sprite(d, fx));
  } else if (kind === 'bleed') {
    spawn('stfx-slash', r, 600, d => sprite(d, fx));
    for (let i = 0; i < 7; i++) spawn('stfx-blood', r, 700, d => { const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 50; d.style.setProperty('--dx', Math.cos(a) * s + 'px'); d.style.setProperty('--dy', Math.sin(a) * s + 'px'); });
    bleedTickFx(el);
  } else if (kind === 'freeze') {
    if (TICK_ASSET.freeze) spawn('stfx-tick-img freeze', r, 700, d => { d.style.backgroundImage = `url("${TICK_ASSET.freeze}")`; });
    spawn('stfx-ice-burst', r, 650);
    for (let i = 0; i < 8; i++) spawn('stfx-tick freeze', r, 800, d => { const a = Math.random() * Math.PI * 2, s = 25 + Math.random() * 40; d.style.setProperty('--dx', Math.cos(a) * s + 'px'); d.style.setProperty('--dy', Math.sin(a) * s + 'px'); });
    screen('stfx-flash-ice', 260);
  } else if (kind === 'burn') {
    for (let i = 0; i < 6; i++) spawn('stfx-tick burn', r, 800, d => { d.style.setProperty('--dx', ((Math.random() - .5) * r.width * .8) + 'px'); d.style.setProperty('--dy', (-(20 + Math.random() * 40)) + 'px'); });
  } else if (kind === 'taunt') {
    spawn('stfx-aura-burst', r, 700, d => sprite(d, fx));
    spawn('stfx-shield-slam', r, 600, d => sprite(d, 'taunt_icon'));
    screen('stfx-edge-red', 450);
  }
  textPop(r, kind);
  restart(el, 'stfx-pop');
  setTimeout(() => el.classList.remove('stfx-pop'), Math.round(500 * scale()));
}
/** 출혈 피해 틱: 화면 가장자리 붉은 맥박 + 카드 아래 핏방울 */
export function bleedTickFx(el) {
  if (!el || opt.off() || !el.isConnected) return;
  screen('stfx-edge-red', 700);
  const r = rectOf(el); if (!r.width) return;
  for (let i = 0; i < 3; i++) spawn('stfx-drip', r, 900, d => { d.style.setProperty('--dx', ((i - 1) * r.width * 0.25) + 'px'); d.style.animationDelay = (i * 120 * scale()) + 'ms'; });
}
/** 지속 피해/회복 틱: poison(초록·보라 거품) · curse(검보라 연기) · regen(초록·금빛 반짝이) + 카드 맥박 */
export function tickFx(el, kind) {
  if (!el || opt.off() || !el.isConnected) return;
  const r = rectOf(el); if (!r.width) return;
  const n = opt.quick() || isIOS() ? 3 : kind === 'regen' ? 7 : 6;   // iOS: 빨리감기와 같은 입자 수
  if (TICK_ASSET[kind]) spawn(`stfx-tick-img ${kind}`, r, 800, d => { d.style.backgroundImage = `url("${TICK_ASSET[kind]}")`; });
  for (let i = 0; i < n; i++) spawn(`stfx-tick ${kind}`, r, 900, d => { d.style.setProperty('--dx', ((Math.random() - .5) * r.width * .8) + 'px'); d.style.setProperty('--dy', (-(20 + Math.random() * 40)) + 'px'); d.style.animationDelay = Math.round(i * 70 * scale()) + 'ms'; });
  if (kind === 'bleed') screen('stfx-edge-red', 500);
  el.classList.remove(...['poison', 'curse', 'regen', 'bleed', 'burn'].filter(k => k !== kind).map(k => 'stfx-pulse-' + k)); restart(el, 'stfx-pulse-' + kind);
  setTimeout(() => el.classList.remove('stfx-pulse-' + kind), Math.round(650 * scale()));
}
/** 마비로 행동 불가: 지지직 떨림 */
export function paraSkipFx(el, kind = 'para') {
  if (!el || opt.off() || !el.isConnected) return;
  if (kind === 'freeze') { const r = rectOf(el); if (r.width) { spawn('stfx-ice-shatter', r, 600); for (let i = 0; i < 6; i++) spawn('stfx-tick freeze', r, 700, d => { const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 40; d.style.setProperty('--dx', Math.cos(a) * s + 'px'); d.style.setProperty('--dy', Math.sin(a) * s + 'px'); }); textPop(r, 'freeze'); } return; }
  restart(el, 'stfx-jitter');
  setTimeout(() => el.classList.remove('stfx-jitter'), Math.round(600 * scale()));
  const r = rectOf(el); if (r.width) spawn('stfx-spark', r, 400);
}
/** 혼란으로 아군 공격: 화면 소용돌이 */
export function confuseAllyFx(el) {
  if (opt.off()) return;
  screen('stfx-screen-swirl', 600);
  if (el?.isConnected) { const r = rectOf(el); if (r.width) spawn('stfx-swirl small', r, 500, d => sprite(d, 'confuse_fx')); }
}
/** 도발 유닛을 공격할 때: 공격자 → 도발 유닛으로 끌려가는 붉은 선 */
export function tauntPullFx(fromEl, toEl) {
  if (!fromEl || !toEl || opt.off() || !fromEl.isConnected || !toEl.isConnected) return;
  const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect(); if (!a.width || !b.width) return;
  const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
  const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
  spawn('stfx-pull', null, 450, d => { d.style.left = x1 + 'px'; d.style.top = y1 + 'px'; d.style.width = len + 'px'; d.style.transform = `rotate(${ang}rad)`; });
}
/** 렌더 시 유닛 지속 연출 클래스 */
export function statusClasses(u) {
  const s = u.st || {};
  return `${s.para ? 'st-para' : ''} ${s.confuse || s.disrupt ? 'st-confuse' : ''} ${s.disrupt && !s.confuse ? 'st-disrupt' : ''} ${s.bleed ? 'st-bleed' : ''} ${s.taunt ? 'st-taunt' : ''} ${s.dot ? 'st-poison' : ''} ${s.esoteric ? 'st-curse' : ''} ${s.regen ? 'st-regen' : ''} ${s.burn ? 'st-burn' : ''} ${s.freeze ? 'st-freeze' : ''}`;
}
/** 지속 연출용 장식 레이어 HTML (카드 .relative 안에 넣음) */
export function statusDecor(u) {
  const s = u.st || {};
  let h = '';
  if (s.para) h += '<span class="stfx-p-spark"></span><span class="stfx-p-spark b"></span>';
  if (s.confuse || s.disrupt) h += '<span class="stfx-stars"><img src="img/ui/dizzy_stars.webp" alt="" width="64" height="64" draggable="false"></span>';
  if (s.bleed) h += '<span class="stfx-b-drip"></span><span class="stfx-b-drip b"></span>';
  if (s.dot) h += '<span class="stfx-bub"></span><span class="stfx-bub b"></span>';
  if (s.freeze) h += '<span class="stfx-ice"></span>';
  if (s.burn) h += '<span class="stfx-emb"></span><span class="stfx-emb b"></span>';
  if (s.regen) h += '<span class="stfx-spk"></span><span class="stfx-spk b"></span>';
  if (s.taunt) h += `<span class="stfx-t-emblem${ASSET.taunt_icon ? ' has-img' : ''}"${ASSET.taunt_icon ? ` style="background-image:url('${ASSET.taunt_icon}')"` : ''}></span>`;
  return h ? `<div class="stfx-decor" aria-hidden="true">${h}</div>` : '';
}

// ===== 맞는 순간 연출 (시트 12/14): 해로운 효과는 '맞는' 느낌(카드 흔들림·바깥으로 튀는 입자), 버프는 '강해지는' 느낌(위로 솟는 빛·화살표) =====
// 연출 OFF(스킵·빨리감기·소탕)면 나오지 않음. 0.4~0.8초, CSS 만 사용
const IMPACT = {
  poison: { c: '#4ade80', bad: 1 }, burn: { c: '#fb923c', bad: 1 }, bleed: { c: '#ef4444', bad: 1 }, confuse: { c: '#c084fc', bad: 1 },
  mpDown: { c: '#60a5fa', bad: 1 }, down: { c: '#a1a1aa', bad: 1, arrow: 'down' }, strip: { c: '#f472b6', bad: 1 }, debuffUp: { c: '#a855f7', bad: 1, arrow: 'down' },
  mpUp: { c: '#60a5fa', inward: 1 }, atkUp: { c: '#f87171', arrow: 'up' }, defUp: { c: '#38bdf8', arrow: 'up' }, buff: { c: '#fcd34d', arrow: 'up' },
  undying: { c: '#fbbf24' }, immune: { c: '#f8fafc' }, cleanse: { c: '#a7f3d0' }, cdDown: { c: '#67e8f9', spin: 1 }, counterKill: { c: '#dc2626' },
};
const impLast = new WeakMap();
export const isImpactKind = k => k in IMPACT;
export function impactFx(el, kind) {
  const m = IMPACT[kind];
  if (!el || !m || opt.off() || opt.quick() || !el.isConnected) return;
  const now = performance.now(), seen = impLast.get(el) || {};
  if (now - (seen[kind] || 0) < 180) return;   // 같은 카드·같은 효과가 한꺼번에 여러 번 와도 한 번만
  seen[kind] = now; impLast.set(el, seen);
  const r = rectOf(el); if (!r.width) return;
  const col = d => d.style.setProperty('--c', m.c);
  spawn(`stfx-imp-ring ${m.bad ? 'bad' : 'good'}${m.spin ? ' spin' : ''}`, r, m.bad ? 480 : 640, col);
  const n = isIOS() ? 4 : 7;
  for (let i = 0; i < n; i++) spawn(`stfx-imp-p ${m.bad ? 'bad' : m.inward ? 'in' : 'good'}`, r, 620, d => { col(d);
    if (m.bad || m.inward) { const a = Math.random() * Math.PI * 2, s = 28 + Math.random() * 46; d.style.setProperty('--dx', Math.cos(a) * s + 'px'); d.style.setProperty('--dy', Math.sin(a) * s + 'px'); }
    else { d.style.setProperty('--dx', ((Math.random() - .5) * r.width * .8) + 'px'); d.style.setProperty('--dy', (-(r.height * .35 + Math.random() * 30)) + 'px'); }
    d.style.animationDelay = Math.round(i * 35) + 'ms'; });
  if (m.arrow) for (let i = 0; i < 3; i++) spawn(`stfx-imp-arrow ${m.arrow}`, r, 700, d => { col(d); d.style.setProperty('--dx', ((i - 1) * r.width * .28) + 'px'); d.style.animationDelay = (i * 70) + 'ms'; });
  const c = m.bad ? 'stfx-jolt' : 'stfx-rise';
  el.classList.remove('stfx-jolt', 'stfx-rise'); restart(el, c);
  setTimeout(() => el.classList.remove(c), m.bad ? 420 : 600);
}
