// Google Analytics 선택 동의. 동의 전에는 gtag를 불러오지 않음.
// 선택값은 이 기기 localStorage 에만 저장. 게임설정 › 설정에서 언제든 바꿀 수 있음.
export const GA_ID = 'G-NP3VPPBRKL';
export const KEY = 'vrGaConsent.v1';
const SCRIPT_ID = 'vr-ga-gtag';

export function readConsent(store = globalThis.localStorage) {
  try {
    const rec = JSON.parse(store.getItem(KEY) || 'null');
    if (rec === 'granted' || rec === 'denied') return rec;
    if (rec && (rec.status === 'granted' || rec.status === 'denied')) return rec.status;
    return null;
  } catch { return null; }
}
export function writeConsent(status, store = globalThis.localStorage) {
  const rec = { status, at: new Date().toISOString() };
  try { store.setItem(KEY, JSON.stringify(rec)); } catch {}
  return rec;
}

function gaCookies() {
  return (document.cookie || '').split(';').map(s => s.trim()).filter(s => /^((_ga)|(_ga_)|(_gid)|(_gat))/.test(s));
}
function clearGaCookies() {
  if (typeof document === 'undefined') return;
  const loc = globalThis.location || {};
  const host = loc.hostname || '';
  const hosts = host ? [host, host.replace(/^www\./, ''), '.' + host.replace(/^www\./, '')] : [];
  const path = loc.pathname || '/';
  for (const row of gaCookies()) {
    const name = row.split('=')[0];
    for (const d of ['/', path]) {
      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=' + d;
      for (const h of hosts) document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=' + d + '; domain=' + h;
    }
  }
}

export function loadGa() {
  if (typeof document === 'undefined') return false;
  window['ga-disable-' + GA_ID] = false;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('consent', 'update', { analytics_storage: 'granted' });
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  if (document.getElementById(SCRIPT_ID)) return true;
  const s = document.createElement('script');
  s.id = SCRIPT_ID; s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  return true;
}
export function unloadGa() {
  if (typeof window === 'undefined') return;
  window['ga-disable-' + GA_ID] = true;
  if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: 'denied' });
  document.getElementById(SCRIPT_ID)?.remove();
  clearGaCookies();
}

function css() {
  if (typeof document === 'undefined' || document.getElementById('ga-consent-css')) return;
  const c = document.createElement('style'); c.id = 'ga-consent-css';
  c.textContent = `
  #ga-consent-banner{position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom, 0px));z-index:9500;max-width:560px;margin:0 auto;padding:14px 16px 12px;background:linear-gradient(#1e1530,#0e0a18);border:1px solid rgba(251,191,36,.45);border-radius:16px;color:#fde68a;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  #ga-consent-banner h3{margin:0 0 6px;font-size:16px;color:#ffe9b3}
  #ga-consent-banner p{margin:0 0 10px;font-size:13px;line-height:1.55;color:#fde68a}
  #ga-consent-banner a{color:#93c5fd;text-decoration:underline}
  #ga-consent-banner .ga-btns{display:flex;gap:8px;justify-content:flex-end}
  #ga-consent-banner button{min-height:40px;padding:8px 14px;border-radius:10px;border:1px solid rgba(251,191,36,.35);background:rgba(0,0,0,.3);color:#fde68a;font-weight:800;font-size:14px;cursor:pointer}
  #ga-consent-banner button.ga-yes{background:#f59e0b;color:#1a1200;border-color:#f5c96a}
  #ga-consent-banner button:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}`;
  document.head.appendChild(c);
}

export function hideBanner() { document.getElementById('ga-consent-banner')?.remove(); }
export function showBanner() {
  if (typeof document === 'undefined' || document.getElementById('ga-consent-banner')) return;
  css();
  const el = document.createElement('aside');
  el.id = 'ga-consent-banner';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-labelledby', 'ga-consent-title');
  el.setAttribute('aria-describedby', 'ga-consent-desc');
  el.innerHTML = `<h3 id="ga-consent-title">방문 통계 수집 동의</h3>
    <p id="ga-consent-desc">서비스 개선을 위해 Google Analytics로 방문 통계를 모을 수 있어요. 동의하기 전에는 분석 태그를 불러오지 않아요. 나중에 게임설정 › 설정에서 언제든 바꿀 수 있어요. <a href="/privacy.html" target="_blank" rel="noopener noreferrer">개인정보처리방침</a></p>
    <div class="ga-btns"><button type="button" class="ga-no" id="ga-consent-deny">거부</button><button type="button" class="ga-yes" id="ga-consent-allow">동의</button></div>`;
  document.body.appendChild(el);
  el.querySelector('#ga-consent-deny').onclick = () => setConsent('denied');
  el.querySelector('#ga-consent-allow').onclick = () => setConsent('granted');
}

export function paintSettings() {
  const box = typeof document !== 'undefined' && document.getElementById('ga-consent-settings');
  if (!box) return;
  const on = readConsent() === 'granted';
  box.classList.remove('hidden');
  box.innerHTML = `<div class="set-row"><span class="set-label">📊 방문 통계(Google Analytics)</span><button id="main-ga-consent" class="set-toggle${on ? ' on' : ''}" type="button" role="switch" aria-checked="${on}" aria-label="방문 통계 수집">${on ? 'ON' : 'OFF'}</button></div>
    <div class="consent-status" style="font-size:11px;opacity:.7;margin:2px 4px 0;line-height:1.5">선택 동의 · 거부해도 게임은 그대로 이용할 수 있어요</div>`;
  box.querySelector('#main-ga-consent').onclick = () => setConsent(on ? 'denied' : 'granted');
}

export function setConsent(status, { store = globalThis.localStorage } = {}) {
  const next = status === 'granted' ? 'granted' : 'denied';
  writeConsent(next, store);
  if (next === 'granted') loadGa(); else unloadGa();
  hideBanner();
  paintSettings();
  return next;
}

export function initGaConsent({ store = globalThis.localStorage } = {}) {
  const status = readConsent(store);
  if (status === 'granted') { loadGa(); hideBanner(); }
  else if (status === 'denied') { unloadGa(); hideBanner(); }
  else { hideBanner(); showBanner(); }
  paintSettings();
  return status;
}

if (typeof window !== 'undefined') {
  window.VRGaConsent = { GA_ID, KEY, readConsent, writeConsent, setConsent, showBanner, hideBanner, paintSettings, loadGa, unloadGa, initGaConsent };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => initGaConsent());
  else initGaConsent();
}
