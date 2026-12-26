// 모바일 앱 전용 분기: 일반 브라우저 접속을 홍보·스토어 안내 화면(또는 공식 홈페이지)으로 넘긴다.
// 앱(구글 플레이·원스토어 TWA, 홈 화면 앱)과 관리자·QA·심사용 우회는 절대 막지 않는다.
// 기본값 enabled:false → 아무것도 하지 않는다. ?preview_mobile_gate=1 로 미리보기.
(function () {
  'use strict';
  var APP_KEY = 'vr_app_mode';
  var BYPASS_KEY = 'vr_web_bypass';
  var APP_REFERRER = 'android-app://kr.co.entincode.abyssgate';
  var DEFAULTS = {
    enabled: false,
    mode: 'landing',
    redirectUrl: 'https://violenceroyale.com',
    playStoreUrl: '',
    oneStoreUrl: '',
  };

  function ss(win) {
    try { return win.sessionStorage; } catch (e) { return null; }
  }
  function get(store, k) { try { return store ? store.getItem(k) : null; } catch (e) { return null; } }
  function set(store, k, v) { try { if (store) store.setItem(k, v); } catch (e) {} }

  function params(win) {
    try { return new URLSearchParams(win.location.search || ''); } catch (e) { return new URLSearchParams(''); }
  }
  function flag(p, name) {
    var v = p.get(name);
    return v !== null && v !== '0' && v.toLowerCase() !== 'false';
  }

  function isStandalone(win) {
    try { if (win.navigator && win.navigator.standalone === true) return true; } catch (e) {}
    try {
      if (typeof win.matchMedia === 'function') {
        if (win.matchMedia('(display-mode: standalone)').matches) return true;
        if (win.matchMedia('(display-mode: fullscreen)').matches) return true;
      }
    } catch (e) {}
    return false;
  }

  // 앱 실행 신호(이번 요청에서 보이는 것)를 확인하고, 보이면 세션에 저장한다.
  function detectApp(win) {
    var store = ss(win);
    var p = params(win);
    var market = (p.get('market') || '').trim().toLowerCase();
    var hit = market === 'onestore' || market === 'play' || flag(p, 'app');
    if (!hit) { try { hit = String(win.document.referrer || '').indexOf(APP_REFERRER) === 0; } catch (e) {} }
    if (!hit) hit = isStandalone(win);
    if (!hit) { try { hit = get(store, 'vr_market') === 'onestore'; } catch (e) {} }
    if (hit) set(store, APP_KEY, '1');
    return hit || get(store, APP_KEY) === '1';
  }

  function detectBypass(win) {
    var store = ss(win);
    var p = params(win);
    if (flag(p, 'web') || flag(p, 'review')) set(store, BYPASS_KEY, '1');
    return get(store, BYPASS_KEY) === '1';
  }

  function config(win) {
    var c = {}, src = win.VR_MOBILE_ONLY_CONFIG || {};
    for (var k in DEFAULTS) c[k] = Object.prototype.hasOwnProperty.call(src, k) ? src[k] : DEFAULTS[k];
    return c;
  }

  // 결과: 'allow' | 'landing' | 'redirect'
  function decide(win) {
    var app = detectApp(win);
    var bypass = detectBypass(win);
    var preview = flag(params(win), 'preview_mobile_gate');
    if (preview) return { action: 'landing', preview: true, app: app, bypass: bypass };
    if (app || bypass) return { action: 'allow', app: app, bypass: bypass };
    var c = config(win);
    if (c.enabled !== true) return { action: 'allow', app: app, bypass: bypass };
    return { action: c.mode === 'redirect' ? 'redirect' : 'landing', app: app, bypass: bypass };
  }

  function storeButton(doc, label, url, cls) {
    var el;
    if (url) {
      el = doc.createElement('a');
      el.href = url;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
      el.className = 'vr-mog-btn ' + cls;
      el.textContent = label;
    } else {
      el = doc.createElement('span');
      el.className = 'vr-mog-btn ' + cls + ' vr-mog-soon';
      el.setAttribute('aria-disabled', 'true');
      var b = doc.createElement('b'); b.textContent = label;
      var s = doc.createElement('small'); s.textContent = '출시 준비 중';
      el.appendChild(b); el.appendChild(s);
    }
    return el;
  }

  var CSS = ''
    + '#vr-mobile-only-gate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;'
    + 'padding:24px 20px;box-sizing:border-box;overflow:auto;background:#05060c url("img/main-portrait_v3.webp") center/cover no-repeat;'
    + 'font-family:"Pretendard","Noto Sans KR",system-ui,-apple-system,sans-serif;color:#e8e3d6}'
    + '#vr-mobile-only-gate::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(5,6,12,.55) 0%,rgba(5,6,12,.92) 70%,#05060c 100%)}'
    + '#vr-mobile-only-gate .vr-mog-box{position:relative;width:100%;max-width:380px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:18px}'
    + '#vr-mobile-only-gate .vr-mog-logo{width:min(78vw,300px);height:auto;filter:drop-shadow(0 6px 24px rgba(0,0,0,.8))}'
    + '#vr-mobile-only-gate .vr-mog-title{margin:0;font-family:"Cinzel","Noto Serif KR",serif;font-size:26px;letter-spacing:.08em;color:#f1d58a}'
    + '#vr-mobile-only-gate .vr-mog-msg{margin:0;font-size:16px;line-height:1.5;color:#d9d3c5;word-break:keep-all}'
    + '#vr-mobile-only-gate .vr-mog-stores{display:flex;flex-direction:column;gap:12px;width:100%;margin-top:8px}'
    + '#vr-mobile-only-gate .vr-mog-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:52px;padding:8px 16px;'
    + 'box-sizing:border-box;border-radius:12px;text-decoration:none;font-size:17px;font-weight:700;letter-spacing:.02em;border:1px solid rgba(241,213,138,.55)}'
    + '#vr-mobile-only-gate .vr-mog-play{background:linear-gradient(180deg,#2a2440,#151226);color:#f4efe2}'
    + '#vr-mobile-only-gate .vr-mog-one{background:linear-gradient(180deg,#3a1d24,#1d0f14);color:#f4efe2}'
    + '#vr-mobile-only-gate .vr-mog-soon{opacity:.62;cursor:default;border-style:dashed}'
    + '#vr-mobile-only-gate .vr-mog-soon b{font-weight:700}'
    + '#vr-mobile-only-gate .vr-mog-soon small{font-size:12px;font-weight:500;color:#b9b2a3;margin-top:2px}'
    + '#vr-mobile-only-gate .vr-mog-home{margin-top:6px;font-size:14px;color:#c9b27a;text-decoration:underline;text-underline-offset:3px}'
    + 'html.vr-mobile-only,html.vr-mobile-only body{overflow:hidden!important}';

  function showLanding(win) {
    var doc = win.document;
    var c = config(win);
    doc.documentElement.classList.add('vr-mobile-only');
    function render() {
      if (doc.getElementById('vr-mobile-only-gate')) return;
      if (!doc.getElementById('vr-mobile-only-gate-css')) {
        var st = doc.createElement('style');
        st.id = 'vr-mobile-only-gate-css';
        st.textContent = CSS;
        (doc.head || doc.documentElement).appendChild(st);
      }
      var root = doc.createElement('div');
      root.id = 'vr-mobile-only-gate';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-label', '모바일 앱 안내');
      var box = doc.createElement('div');
      box.className = 'vr-mog-box';
      var logo = doc.createElement('img');
      logo.className = 'vr-mog-logo';
      logo.src = 'img/ui/main/logo_v2.webp';
      logo.alt = '어비스게이트';
      var h = doc.createElement('h1');
      h.className = 'vr-mog-title';
      h.textContent = '어비스게이트';
      var msg = doc.createElement('p');
      msg.className = 'vr-mog-msg';
      msg.textContent = '어비스게이트는 모바일 앱에서 즐기실 수 있어요';
      var stores = doc.createElement('div');
      stores.className = 'vr-mog-stores';
      stores.appendChild(storeButton(doc, 'Google Play', c.playStoreUrl, 'vr-mog-play'));
      stores.appendChild(storeButton(doc, 'ONE store', c.oneStoreUrl, 'vr-mog-one'));
      var home = doc.createElement('a');
      home.className = 'vr-mog-home';
      home.href = c.redirectUrl || DEFAULTS.redirectUrl;
      home.textContent = '공식 홈페이지';
      box.appendChild(logo); box.appendChild(h); box.appendChild(msg); box.appendChild(stores); box.appendChild(home);
      root.appendChild(box);
      doc.body.appendChild(root);
      try { doc.title = '어비스게이트'; } catch (e) {}
    }
    if (doc.body) render();
    else doc.addEventListener('DOMContentLoaded', render);
  }

  function run(win) {
    var r = decide(win);
    if (r.action === 'redirect') {
      var url = config(win).redirectUrl || DEFAULTS.redirectUrl;
      try { win.location.replace(url); } catch (e) { win.location.href = url; }
    } else if (r.action === 'landing') {
      showLanding(win);
    }
    return r;
  }

  var api = { detectApp: detectApp, detectBypass: detectBypass, decide: decide, run: run, APP_KEY: APP_KEY, BYPASS_KEY: BYPASS_KEY };
  if (typeof window !== 'undefined' && window.document) {
    window.VRMobileOnlyGate = api;
    try { run(window); } catch (e) {}
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
