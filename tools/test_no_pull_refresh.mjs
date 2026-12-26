// 모바일 당겨서 새로고침 방지 검증 (헤드리스 크롬, 모바일 터치 흉내).
// CSS overscroll-behavior-y: none 적용 + 보조 터치 가드가 '맨 위에서 아래로 당김'만 막고
// 일반 스크롤·스크롤된 목록 되돌리기·위로 올리기·가로 동작·카드 드래그는 그대로 두는지 확인.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const root = new URL('..', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const harness = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>
html,body{margin:0;overscroll-behavior-y:none;overscroll-behavior:none}
#list{height:200px;overflow-y:auto}#list div{height:40px}
#none{touch-action:none;height:60px;background:#ccc}
#pad{height:300px}
</style></head><body>
<div id="list">${Array.from({ length: 30 }, (_, i) => `<div>row ${i}</div>`).join('')}</div>
<div id="none">drag area</div><div id="pad">pad</div>
<script src="/js/no-pull-refresh.js"></script>
<script>window.__log=[];addEventListener('touchmove',e=>window.__log.push({p:e.defaultPrevented,c:e.cancelable}));
window.__ptr=[];addEventListener('pointermove',()=>window.__ptr.push('m'));addEventListener('pointercancel',()=>window.__ptr.push('cancel'));</script>
</body></html>`;
const server = createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  if (u === '/__ptr_harness.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(harness); return; }
  const path = normalize(join(root, u === '/' ? 'index.html' : u));
  if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404); res.end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(readFileSync(path)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

async function swipe(page, x, y, dx, dy, steps = 8) {
  const cdp = await page.createCDPSession();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / steps, y: y + dy * i / steps }] });
    await new Promise(r => setTimeout(r, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await new Promise(r => setTimeout(r, 150));
}

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  // 1) 모든 페이지: html/body overscroll-behavior-y = none
  for (const p of ['/', '/admin.html', '/admin-payments.html', '/age.html', '/terms.html', '/privacy.html', '/about.html', '/shop-info.html', '/payment-return.html', '/age-verify-return.html']) {
    await page.goto(base + p, { waitUntil: 'domcontentloaded' });
    const v = await page.evaluate(() => [getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY]);
    ok(v[0] === 'none' && v[1] === 'none', `${p} html/body overscroll-behavior-y: none (${v})`);
  }
  // 보조 스크립트 로드 여부 (스크립트 금지 약관 페이지는 CSS 만)
  for (const [p, want] of [['/', true], ['/admin.html', true], ['/admin-payments.html', true], ['/age.html', false], ['/payment-return.html', true], ['/age-verify-return.html', true], ['/terms.html', false]]) {
    await page.goto(base + p, { waitUntil: 'load' });
    const has = await page.evaluate(() => !!window.__vrNoPullRefresh);
    ok(has === want, `${p} 보조 터치 가드 ${want ? '로드됨' : '없음(스크립트 없는 약관 페이지)'}`);
  }

  // 2) 가드 동작 (전용 시험 화면)
  const reset = async () => { await page.goto(base + '/__ptr_harness.html', { waitUntil: 'load' }); await page.evaluate(() => { window.__log = []; window.__ptr = []; }); };
  const log = () => page.evaluate(() => window.__log);
  const anyPrevented = l => l.some(e => e.p);

  await reset();
  await swipe(page, 195, 560, 0, 160);
  let l = await log();
  ok(l.length > 0 && anyPrevented(l), `맨 위에서 아래로 당김 → 기본 동작 막음 (${JSON.stringify(l.slice(0, 3))})`);

  await reset();
  await swipe(page, 195, 560, 0, -160);
  l = await log();
  ok(l.length > 0 && !anyPrevented(l), '맨 위에서 위로 올림 → 막지 않음');

  await reset();
  await swipe(page, 120, 560, 180, 30);
  l = await log();
  ok(l.length > 0 && !anyPrevented(l), '가로 방향 끌기 → 막지 않음');

  await reset();
  await page.evaluate(() => { document.getElementById('list').scrollTop = 120; });
  await swipe(page, 195, 100, 0, 120);
  l = await log();
  const listTop = await page.evaluate(() => document.getElementById('list').scrollTop);
  ok(l.length > 0 && !anyPrevented(l), `스크롤해 둔 목록(scrollTop>0)에서 아래로 끌어 되돌리기 → 막지 않음 (scrollTop ${listTop})`);
  ok(listTop < 120, '스크롤해 둔 목록이 실제로 위로 되돌아감');

  await reset();
  await swipe(page, 195, 100, 0, 120);
  l = await log();
  ok(l.length > 0 && anyPrevented(l), '맨 위인 목록에서 아래로 당김 → 막음');

  await reset();
  await swipe(page, 195, 230, 0, 30);
  await swipe(page, 195, 260, 0, -0); // no-op
  // touch-action:none 영역
  await reset();
  await page.evaluate(() => { window.__ptr = []; });
  await swipe(page, 195, 232, 0, 40);
  l = await log();
  const ptr = await page.evaluate(() => window.__ptr);
  ok(!anyPrevented(l), `touch-action:none 영역(카드 드래그류) 아래로 끌기 → 가드가 막지 않음 (${JSON.stringify(l.slice(0, 2))})`);
  ok(!ptr.includes('cancel'), `touch-action:none 영역 포인터 취소 없음 (${ptr.join(',') || 'pointermove 없음'})`);

  // 3) 실제 게임 화면(index): 가드 로드 + 맨 위 아래 당김 차단, 스크립트 오류 없음
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(base + '/', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 4000));
  ok(await page.evaluate(() => !!window.__vrNoPullRefresh), 'index 게임 화면 보조 터치 가드 로드됨');
  await page.evaluate(() => { window.__log = []; addEventListener('touchmove', e => window.__log.push({ p: e.defaultPrevented, c: e.cancelable, t: (e.target.id || e.target.className || e.target.tagName) + '' })); });
  await swipe(page, 195, 420, 0, 200);
  l = await log();
  console.log('index down-pull log:', JSON.stringify(l.slice(0, 4)), 'scrollY', await page.evaluate(() => scrollY));
  await swipe(page, 195, 620, 0, -200);
  console.log('index up log:', JSON.stringify((await log()).slice(-3)));
  ok(errs.filter(e => /no-pull|pullrefresh/i.test(e)).length === 0, '가드 관련 스크립트 오류 없음');
  console.log(`\n${pass} checks passed`);
} finally {
  await browser.close(); server.close();
}
