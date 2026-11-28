// GA 선택 동의: 동의 전 태그 미적재, 배너 동의/거부, 로컬 저장, 설정 토글
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

const { window, document } = parseHTML('<!doctype html><html><head></head><body><div id="ga-consent-settings"></div></body></html>');
const store = new Map();
const ls = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
Object.assign(globalThis, { window, document, localStorage: ls });
window.localStorage = ls;
window.dataLayer = undefined;
document.cookie = '';
const C = await import('../js/ga-consent.js');
const tick = () => new Promise(r => setTimeout(r, 0));
await tick();

assert.equal(C.GA_ID, 'G-NP3VPPBRKL');
assert.equal(C.readConsent(ls), null, 'no prior choice');
const banner = document.getElementById('ga-consent-banner');
assert(banner, 'banner shown when undecided');
assert.match(banner.textContent, /방문 통계/);
assert(banner.querySelector('#ga-consent-allow'));
assert(banner.querySelector('#ga-consent-deny'));
assert.equal(document.getElementById('vr-ga-gtag'), null, 'no gtag before consent');

C.setConsent('granted', { store: ls });
assert.equal(C.readConsent(ls), 'granted');
assert.equal(document.getElementById('ga-consent-banner'), null, 'banner hidden after accept');
const tag = document.getElementById('vr-ga-gtag');
assert(tag, 'gtag script injected after grant');
assert.equal(tag.getAttribute('src'), 'https://www.googletagmanager.com/gtag/js?id=G-NP3VPPBRKL');
assert.equal(typeof window.gtag, 'function');
const sw = document.getElementById('main-ga-consent');
assert(sw, 'settings toggle painted');
assert.equal(sw.getAttribute('aria-checked'), 'true');
assert.match(sw.textContent, /ON/);

C.setConsent('denied', { store: ls });
assert.equal(C.readConsent(ls), 'denied');
assert.equal(document.getElementById('vr-ga-gtag'), null, 'script removed after decline');
assert.equal(window['ga-disable-' + C.GA_ID], true);
assert.equal(document.getElementById('main-ga-consent').getAttribute('aria-checked'), 'false');

store.clear();
C.hideBanner();
C.initGaConsent({ store: ls });
assert(document.getElementById('ga-consent-banner'), 'banner returns when cleared');
document.getElementById('ga-consent-deny').onclick();
assert.equal(C.readConsent(ls), 'denied');
assert.equal(document.getElementById('ga-consent-banner'), null);
assert.equal(document.getElementById('vr-ga-gtag'), null);

store.clear();
C.writeConsent('granted', ls);
C.initGaConsent({ store: ls });
assert.equal(document.getElementById('ga-consent-banner'), null, 'no banner if already granted');
assert(document.getElementById('vr-ga-gtag'), 'loads immediately when previously granted');

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /src="js\/ga-consent\.js"/);
assert.doesNotMatch(html, /googletagmanager\.com\/gtag/);
assert.match(html, /id="ga-consent-settings"/);
assert.match(await readFile(new URL('../privacy.html', import.meta.url), 'utf8'), /동의 배너/);

console.log('GA consent: no tag until opt-in, local accept/decline, settings toggle, persist OK');
process.exit(0);
