// 모바일 앱 전용 분기(js/mobile-only-gate.js) 단위 테스트
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const src = await readFile(new URL('../js/mobile-only-gate.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const cloud = await readFile(new URL('../js/cloud.js', import.meta.url), 'utf8');

function memStore() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

function makeWin({ search = '', referrer = '', standalone = false, modes = [], session = memStore(), local = memStore(), config } = {}) {
  const listeners = {};
  const els = [];
  const doc = {
    referrer,
    title: '',
    documentElement: { classList: { _s: new Set(), add(c) { this._s.add(c); }, contains(c) { return this._s.has(c); } }, appendChild() {} },
    head: { appendChild() {} },
    body: { children: [], appendChild(el) { this.children.push(el); els.push(el); } },
    getElementById(id) { return els.find(e => e.id === id) || null; },
    createElement(tag) {
      return { tag, children: [], attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); },
        get textContent() { return this._t ?? this.children.map(c => c.textContent).join(' '); }, set textContent(v) { this._t = v; } };
    },
    addEventListener(n, f) { (listeners[n] ||= []).push(f); },
  };
  const replaced = [];
  const win = {
    document: doc,
    navigator: { standalone },
    location: { search, href: 'https://vr-tcg-staging.notcold.workers.dev/' + search, replace: u => replaced.push(u) },
    sessionStorage: session,
    localStorage: local,
    matchMedia: q => ({ matches: modes.some(m => q.includes('display-mode: ' + m)) }),
    replaced,
  };
  if (config) win.VR_MOBILE_ONLY_CONFIG = config;
  win.window = win; win.URLSearchParams = URLSearchParams;
  vm.createContext(win);
  vm.runInContext(src, win);
  return win;
}
const gate = w => w.document.getElementById('vr-mobile-only-gate');
const ON = { enabled: true, mode: 'landing', redirectUrl: 'https://violenceroyale.com', playStoreUrl: '', oneStoreUrl: '' };
let n = 0;
const ok = msg => { n++; console.log('  ok', msg); };

// 1) 기본값 enabled:false → 일반 브라우저도 그대로 게임
{
  const w = makeWin({ config: { ...ON, enabled: false } });
  assert.equal(w.VRMobileOnlyGate.decide(w).action, 'allow');
  assert.equal(gate(w), null);
  const w2 = makeWin({});
  assert.equal(gate(w2), null);
  ok('기본 enabled:false 에서는 일반 브라우저 차단 없음');
}

// 2) 켜짐 + 일반 브라우저 → 안내 화면
{
  const w = makeWin({ config: ON });
  assert.ok(gate(w), 'landing should show');
  const text = gate(w).textContent;
  assert.ok(text.includes('어비스게이트는 모바일 앱에서 즐기실 수 있어요'));
  assert.ok(text.includes('Google Play') && text.includes('ONE store'));
  assert.equal((text.match(/출시 준비 중/g) || []).length, 2, 'empty store urls → 출시 준비 중');
  assert.ok(text.includes('공식 홈페이지'));
  assert.ok(!/인재|영입/.test(text));
  assert.ok(w.document.documentElement.classList.contains('vr-mobile-only'));
  ok('켜짐 + 일반 브라우저 → 모바일 전용 안내 화면');
}

// 3) 스토어 URL 있으면 링크 버튼
{
  const w = makeWin({ config: { ...ON, playStoreUrl: 'https://play.google.com/store/apps/details?id=kr.co.entincode.abyssgate', oneStoreUrl: 'https://m.onestore.co.kr/x' } });
  const stores = gate(w).children[0].children.find(c => c.className === 'vr-mog-stores');
  assert.equal(stores.children[0].tag, 'a');
  assert.ok(stores.children[0].href.includes('play.google.com'));
  assert.equal(stores.children[1].tag, 'a');
  const home = gate(w).children[0].children.find(c => c.className === 'vr-mog-home');
  assert.equal(home.href, 'https://violenceroyale.com');
  ok('스토어 URL 이 있으면 다운로드 링크, 홈페이지 바로가기');
}

// 4) 앱 감지: 각 신호
for (const [label, opt] of [
  ['?market=onestore', { search: '?market=onestore' }],
  ['?market=play', { search: '?market=play' }],
  ['?app=1', { search: '?app=1' }],
  ['referrer android-app', { referrer: 'android-app://kr.co.entincode.abyssgate' }],
  ['display-mode standalone', { modes: ['standalone'] }],
  ['display-mode fullscreen', { modes: ['fullscreen'] }],
  ['navigator.standalone', { standalone: true }],
]) {
  const w = makeWin({ ...opt, config: ON });
  assert.equal(gate(w), null, label + ' must not be blocked');
  assert.equal(w.sessionStorage.getItem('vr_app_mode'), '1', label + ' stores vr_app_mode');
  assert.equal(w.localStorage._m.size, 0, 'localStorage must not be used');
  ok('앱 감지: ' + label);
}

// 5) 세션에 저장된 앱 표시 → 이후 주소에 표시가 없어도 통과
{
  const s = memStore(); s.setItem('vr_app_mode', '1');
  const w = makeWin({ session: s, search: '?code=abc', config: ON });
  assert.equal(gate(w), null);
  const s2 = memStore(); s2.setItem('vr_market', 'onestore');
  assert.equal(gate(makeWin({ session: s2, config: ON })), null);
  ok('세션 vr_app_mode / vr_market=onestore 유지 시 통과');
}

// 6) 다른 앱 referrer 는 앱으로 보지 않음
{
  const w = makeWin({ referrer: 'android-app://com.other.app', config: ON });
  assert.ok(gate(w));
  ok('다른 패키지 referrer 는 일반 브라우저 취급');
}

// 7) 관리자·QA·심사 우회
for (const q of ['?web=1', '?review=1']) {
  const w = makeWin({ search: q, config: ON });
  assert.equal(gate(w), null, q);
  assert.equal(w.sessionStorage.getItem('vr_web_bypass'), '1');
  assert.equal(gate(makeWin({ session: w.sessionStorage, config: ON })), null, q + ' persists in session');
  ok('우회: ' + q);
}

// 8) 미리보기
{
  assert.ok(gate(makeWin({ search: '?preview_mobile_gate=1', config: { ...ON, enabled: false } })));
  assert.ok(gate(makeWin({ search: '?preview_mobile_gate=1&market=onestore', config: { ...ON, enabled: false } })));
  assert.ok(gate(makeWin({ search: '?preview_mobile_gate=1&web=1', config: { ...ON, enabled: false } })));
  assert.equal(gate(makeWin({ search: '?preview_mobile_gate=0', config: { ...ON, enabled: false } })), null);
  ok('?preview_mobile_gate=1 미리보기');
}

// 9) redirect 모드
{
  const w = makeWin({ config: { ...ON, mode: 'redirect' } });
  assert.deepEqual(w.replaced, ['https://violenceroyale.com']);
  assert.equal(gate(w), null);
  assert.deepEqual(makeWin({ search: '?market=play', config: { ...ON, mode: 'redirect' } }).replaced, []);
  assert.deepEqual(makeWin({ search: '?review=1', config: { ...ON, mode: 'redirect' } }).replaced, []);
  assert.deepEqual(makeWin({ config: { ...ON, mode: 'redirect', enabled: false } }).replaced, []);
  const d = makeWin({ search: '?preview_mobile_gate=1', config: { ...ON, mode: 'redirect', enabled: false } });
  assert.deepEqual(d.replaced, []); assert.ok(gate(d));
  ok('mode:redirect → 공식 홈페이지 이동 (앱·우회·꺼짐 제외, 미리보기는 안내 화면)');
}

// 10) index.html 조기 감지 순서·설정 기본값
{
  const early = html.indexOf("sessionStorage.setItem('vr_app_mode','1')");
  const gateAt = html.indexOf('js/mobile-only-gate.js');
  assert.ok(early > 0 && early < gateAt, 'early capture before gate script');
  assert.ok(gateAt < html.indexOf('</head>'), 'gate in head');
  assert.ok(gateAt < html.indexOf('js/cloud.js'));
  assert.ok(/VR_MOBILE_ONLY_CONFIG\s*=\s*\{[^}]*enabled:\s*false/.test(html), 'default enabled:false');
  const inline = html.slice(html.lastIndexOf('<script>', early), early);
  assert.ok(!inline.replace(/\/\*[\s\S]*?\*\//g, '').includes('localStorage'), 'early capture must not use localStorage');
  assert.ok(!src.includes('localStorage'), 'gate must not use localStorage');
  assert.ok(!/인재|영입/.test(src));
  ok('index.html 조기 감지·기본 꺼짐·localStorage 미사용');
}

// 11) cloud.js 로그인 복귀 URL
{
  const line = cloud.split('\n').find(l => l.startsWith('const REDIRECT = '));
  assert.ok(line);
  const evalR = sess => vm.runInNewContext("(function(){ const REDIRECT_BASE='https://x/'; const sessionStorage={getItem:k=>sess[k]??null}; " + line + " return REDIRECT; })()", { sess });
  assert.equal(evalR({ vr_market: 'onestore', vr_app_mode: '1' }), 'https://x/?market=onestore');
  assert.equal(evalR({ vr_app_mode: '1' }), 'https://x/?app=1');
  assert.equal(evalR({}), 'https://x/');
  ok('cloud.js 로그인 복귀: onestore 유지, 앱 모드면 ?app=1');
}

console.log(`mobile-only gate tests passed (${n} groups)`);
