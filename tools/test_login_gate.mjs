// 로그인 + 본인인증 전에는 플레이 화면이 열리지 않음. 탈퇴 신청이 끝나면 바로 로그아웃.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

const root = new URL('../', import.meta.url);
const read = p => readFile(new URL(p, root), 'utf8');
const index = await read('index.html');
const menu = await read('js/main-menu.js');
const cloud = await read('js/cloud.js');
const gate = await read('js/age-gate.js');
const game = await read('js/game.js');
const tut = await read('js/arcade-tut.js');
const wd = await read('js/withdraw.js');
const about = await read('about.html');
const ageSql = await read('supabase/age_19plus_staging.sql');

assert.doesNotMatch(index, /id="intro-guest"|게스트로 시작/);
assert.match(index, /documentElement\.classList\.add\("vr-gated"\)/);
assert.match(index, /id="intro-logout"/);
assert.match(index, /id="intro-legal-links"/);
assert.match(index, /href="\/terms\.html"/);
assert.match(index, /href="\/privacy\.html"/);
assert.match(index, /href="\/age\.html"/);
assert.doesNotMatch(menu, /게스트로 시작|intro-guest|vrTcgIntroSeen/);
assert.match(menu, /playReady\(\)\) hideIntro\(\); else showIntro\(\)/);
assert.match(menu, /#ga-consent-banner/);
assert.match(await read('css/main-screen.css'), /\.intro \{ position: fixed; inset: 0; z-index: 60;/);
assert.match(await read('css/main-screen.css'), /body:has\(#ga-consent-banner\) #intro \.intro-body/);
assert.match(index, /<body[^>]*>\n<!--[^\n]*-->\n<div id="vr-boot"/);
assert.match(menu, /\$\('intro-login'\)\.onclick = \(\) => \{ login\('google'\); \}/);
const ageAt = cloud.indexOf('if (!await ensureAgeGate(sb, u)) return;');
const readyAt = cloud.lastIndexOf('setPlayReady(true)');
assert.ok(ageAt > 0 && readyAt > ageAt, 'lobby opens only after the age gate returns');
assert.match(cloud, /get playReady\(\) \{ return playReady; \}/);
assert.match(cloud, /if \(!r\.ok\) return true|ensureAgeGate/);
assert.match(gate, /if \(!r\.data\?\.required \|\| r\.data\?\.verified\) return true/);
assert.match(gate, /if \(!r\.ok\) return true/);
assert.match(gate, /class="ag-out">로그아웃/);
assert.match(game, /window\.VRCloud\.playReady === false\) return/);
assert.match(tut, /async function migrateGuest\(/);
assert.doesNotMatch(tut, /바로 시작 \(게스트\)|vrTcgIntroSeen/);
assert.match(wd, /await signOutAfterWithdraw\(uid\)/);
assert.match(wd, /function clearUserCaches\(uid\)/);
assert.match(wd, /if \(!user\(\) \|\| mode === 'guest'\) return null/);
assert.doesNotMatch(about, /게스트로도 아케이드|게스트는 아케이드만/);
assert.match(ageSql, /age_verification_required', false/);
assert.match(await read('docs/danal-identity-verification.md'), /게임 게이트\(`age_verification_required`\)는 꺼져/);

for (const p of ['privacy.html', 'terms.html', 'about.html', 'age.html', 'shop-info.html', 'age-verify-return.html', 'payment-return.html', 'robots.txt']) {
  const text = await read(p);
  assert.doesNotMatch(text, /vr-gated|id="intro-guest"|js\/cloud\.js/, p + ' stays outside the login gate');
}

const { window, document } = parseHTML('<!doctype html><html><body><div id="withdraw-settings"></div><section id="intro" class="hidden"></section></body></html>');
const store = new Map([
  ['vrTcgStory.v1:uid-1', '{}'],
  ['vrConsent.v1:uid-1', '{}'],
  ['vrTcgStats.v5:uid-1', '{"wins":1}'],
  ['vrTcgSound', '1'],
  ['vrArcTut:guest', '{"1":1}'],
]);
const session = new Map([['vrAttendShown:uid-1', '2026-12-09']]);
const mem = map => ({
  get length() { return map.size; },
  key: i => [...map.keys()][i] ?? null,
  getItem: k => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(k, String(v)),
  removeItem: k => map.delete(k),
});
Object.assign(globalThis, { window, document, localStorage: mem(store), sessionStorage: mem(session), CustomEvent: window.CustomEvent });
window.addEventListener = window.addEventListener.bind(window);
let signedOut = 0;
window.VRCloud = {
  user: { id: 'uid-1' },
  sb: { rpc: async () => ({ data: { ok: true, scheduled: false }, error: null }) },
  logout: async () => { signedOut++; window.VRCloud.user = null; },
};
window.VRGem = { toast() {} };
const mod = await import('../js/withdraw.js');
mod._test.clearUserCaches('uid-1');
assert.equal(store.has('vrTcgStory.v1:uid-1'), false);
assert.equal(store.has('vrConsent.v1:uid-1'), false);
assert.equal(store.has('vrTcgStats.v5:uid-1'), false);
assert.equal(store.get('vrTcgSound'), '1', 'device settings stay');
assert.equal(store.get('vrArcTut:guest'), '{"1":1}', 'old guest arcade-tut progress stays for migrateGuest');
assert.equal(session.has('vrAttendShown:uid-1'), false);
window.VRCloud.user = { id: 'uid-1' };
await mod._test.signOutAfterWithdraw('uid-1');
assert.equal(signedOut, 1, 'withdraw signs out');
assert.equal(window.VRCloud.user, null);
assert.equal(mod.openDialog('guest'), null);
assert.equal(mod.openDialog('auto'), null, 'logged-out withdraw dialog does not open');

console.log('login gate: no guest play, age flag default OFF, withdraw signs out');
