// 게스트 플레이 제거: 로그인 전엔 로비를 열지 않고, 본인인증은 서버 플래그를 그대로 따른다.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

const root = new URL('../', import.meta.url);
const read = p => readFile(new URL(p, root), 'utf8');
const [index, cloud, age, menu, tut, gate] = await Promise.all([
  'index.html', 'js/cloud.js', 'js/age-gate.js', 'js/main-menu.js', 'js/arcade-tut.js', 'js/play-gate.js',
].map(read));

assert.doesNotMatch(index, /id="intro-guest"|게스트로 시작/);
assert.match(index, /src="js\/play-gate\.js"/);
assert.match(index, /<section id="intro" class="intro"/);
assert.doesNotMatch(index, /id="intro" class="intro hidden"/);
assert.match(index, /id="intro-status"/);
assert.match(index, /id="intro-legal-links"/);
for (const page of ['terms.html', 'privacy.html', 'about.html', 'shop-info.html', 'age.html', 'age-verify-return.html', 'robots.txt']) {
  const html = await read(page);
  assert.doesNotMatch(html, /play-gate|VRPlay/, page + ' stays public');
}

assert.match(cloud, /window\.VRPlay\?\.hold\?\.\(\)/);
assert.match(cloud, /window\.VRPlay\?\.set\?\.\(true\)/);
assert.doesNotMatch(cloud, /게스트 모드/);
assert.match(age, /if \(!r\.ok\) return true/);
assert.match(age, /if \(!r\.data\?\.required \|\| r\.data\?\.verified\) return true/);
const ageAt = cloud.indexOf('ensureAgeGate(sb, u)');
const openAt = cloud.indexOf('window.VRPlay?.set?.(true)');
assert.ok(ageAt > 0 && openAt > ageAt, 'lobby opens only after the age gate returns');
assert.match(menu, /gateOpen/);
assert.doesNotMatch(menu, /intro-guest|게스트로 시작/);
assert.match(tut, /migrateGuest/);
assert.doesNotMatch(tut, /바로 시작 \(게스트\)/);
assert.match(await read('js/game.js'), /if \(window\.VRPlay && !window\.VRPlay\.canPlay\(\)\) return;/);
assert.match(await read('js/withdraw.js'), /if \(!user\(\) \|\| mode === 'guest'\) return null/);
assert.doesNotMatch(await read('js/withdraw.js'), /openDialog\('guest'\)/);

const { window } = parseHTML(`<!doctype html><html><body>
<section id="intro" class="intro"><button id="intro-login">로그인</button><a href="/terms.html">이용약관</a><p id="intro-status" hidden></p></section>
<section id="start-screen"><button id="start-btn">아케이드</button></section>
<section id="game" class="hidden"></section>
<header id="vr-tnb"><button id="tnb-set">설정</button></header>
</body></html>`);
const ctx = vm.createContext({ window, document: window.document, CustomEvent: window.CustomEvent });
vm.runInContext(gate, ctx);
assert.equal(window.VRPlay.canPlay(), false);
assert.equal(window.document.documentElement.classList.contains('vr-playable'), false);
assert.equal(window.document.getElementById('intro').classList.contains('hidden'), false);
assert.match(gate, /stopPropagation\(\)/);
assert.match(gate, /#vr-boot, #vr-maint/);
window.VRPlay.set(true);
assert.equal(window.VRPlay.ok, true);
assert.equal(window.document.documentElement.classList.contains('vr-playable'), true);
assert.equal(window.document.getElementById('intro').classList.contains('hidden'), true);
window.VRPlay.hold();
assert.equal(window.VRPlay.canPlay(), false);
assert.equal(window.document.getElementById('intro').classList.contains('hidden'), false);

console.log('login gate: no guest start, public pages stay public, age flag still fail-open, lobby waits for VRPlay');
