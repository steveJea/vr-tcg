// 홈 화면 앱(PWA): 매니페스트·아이콘·메타·전체화면 가드·빌드 복사
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const rd = name => readFile(new URL(name, root), 'utf8');
const pngSize = buf => {
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
};

const [html, game, inst, css, manTxt, stage, prod] = await Promise.all([
  'index.html', 'js/game.js', 'js/pwa-install.js', 'css/main-screen.css',
  'manifest.webmanifest', 'tools/build_staging.mjs', 'tools/build_production_assets.mjs',
].map(rd));

const man = JSON.parse(manTxt);
assert.equal(man.name, 'Violence Royale : The Abyss Gate');
assert.equal(man.short_name, 'VR 어비스게이트');
assert.equal(man.start_url, '/');
assert.equal(man.scope, '/');
assert.equal(man.display, 'fullscreen');
assert.deepEqual(man.display_override, ['fullscreen', 'standalone']);
assert.equal(man.theme_color, '#0b0b12');
assert.equal(man.background_color, '#0b0b12');
assert.equal(man.lang, 'ko');
assert.ok(!('orientation' in man), 'both portrait and landscape layouts exist — do not lock orientation');

const icons = man.icons;
assert.equal(icons.length, 4);
for (const ic of icons) {
  assert.match(ic.src, /^\/img\/icons\/icon-(192|512)(-maskable)?\.png$/);
  const buf = await readFile(new URL(ic.src.slice(1), root));
  const { w, h } = pngSize(buf);
  const expect = Number(ic.sizes.split('x')[0]);
  assert.equal(w, expect); assert.equal(h, expect);
  assert.ok(buf.length < 80_000, ic.src + ' should stay small');
  if (ic.src.includes('maskable')) assert.equal(ic.purpose, 'maskable');
  else assert.equal(ic.purpose, 'any');
}

assert.match(html, /viewport-fit=cover/);
assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
assert.match(html, /name="mobile-web-app-capable" content="yes"/);
assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="black-translucent"/);
assert.match(html, /name="apple-mobile-web-app-title" content="VR 어비스게이트"/);
assert.match(html, /id="main-pwa-install"/);
assert.match(html, /홈 화면에 추가/);
assert.match(html, /src="js\/pwa-install\.js"/);
assert.match(html, /name="theme-color" content="#0b0b12"/);

assert.match(inst, /beforeinstallprompt/);
assert.match(inst, /공유 → 홈 화면에 추가/);
assert.match(inst, /display-mode: standalone/);
assert.match(inst, /navigator\.standalone/);

assert.match(game, /display-mode: fullscreen/);
assert.match(game, /display-mode: standalone/);
assert.match(game, /bfxIsApp\(\)/);
assert.match(game, /requestFullscreen\(\{ navigationUI: 'hide' \}\)/);

assert.match(css, /env\(safe-area-inset-top\)/);
assert.match(css, /#pwa-ios-tip/);
assert.match(css, /#game \{ padding-top: max\(8px, env\(safe-area-inset-top\)\)/);

for (const b of [stage, prod]) {
  assert.match(b, /'manifest\.webmanifest'/);
  assert.match(b, /Content-Type: application\/manifest\+json/);
  assert.match(b, /\/manifest\.webmanifest\\n {2}Content-Type/);
}

console.log('pwa homescreen tests: OK');
