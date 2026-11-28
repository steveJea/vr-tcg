// 쿠폰 캡처. 관리자 쿠폰 탭은 로컬(흉내 낸 RPC), 유저 쿠폰 입력 창은 로컬 또는 테섭 주소에서 (로그인 상태·RPC 흉내).
// 실행: node tools/shot_coupon.mjs /workspace/coupon_caps [게임 URL (기본: 로컬)]
import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outDir = process.argv[2] || '/workspace/coupon_caps'; mkdirSync(outDir, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.csv': 'text/csv', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const file = join(root, p);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const GAME = process.argv[3] || `http://127.0.0.1:${port}/`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const day = 864e5, T = Date.now();
const ROWS = [
  { id: 4, code: 'OPEN2026', title: '🎁 오픈 기념 쿠폰', payload: { gem: 300, tickets: 5, cur: { gold: 50000 } }, max_uses: null, used: 128, expires_at: new Date(T + 30 * day).toISOString(), memo: '정식 오픈 이벤트', active: true, status: 'on', created_by: 'stevejean77@gmail.com', created_at: new Date(T - day).toISOString() },
  { id: 3, code: 'K7QMX2RPHV9A', title: '🎁 쿠폰 보상', payload: { special_tickets: 1, drink_bound: 3, card: '10118' }, max_uses: 100, used: 100, expires_at: null, memo: '방송 선착순 100명', active: true, status: 'exhausted', created_by: 'mbbs.art@gmail.com', created_at: new Date(T - 2 * day).toISOString() },
  { id: 2, code: '형님최고', title: '🎁 쿠폰 보상', payload: { ur_tickets: 1 }, max_uses: 10, used: 3, expires_at: new Date(T - day).toISOString(), memo: '', active: true, status: 'expired', created_by: 'stevejean77@gmail.com', created_at: new Date(T - 9 * day).toISOString() },
  { id: 1, code: 'TEST1234', title: '테스트', payload: { stamina: 50 }, max_uses: 1, used: 0, expires_at: null, memo: '테스트용', active: false, status: 'off', created_by: 'stevejean77@gmail.com', created_at: new Date(T - 10 * day).toISOString() }];
async function adminShot(name, w, h, fill) {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(rows => { window.__ADMIN_NO_BOOT = true; window.__ADMIN_MOCK = { cloud: { ready: true, user: { email: 'stevejean77@gmail.com' }, sb: {}, login() {}, logout() {} }, rpc: async n => n === 'admin_check' ? { admin: true, email: 'stevejean77@gmail.com' } : n === 'admin_coupon_list' ? rows : n === 'admin_coupon_create' ? { ok: true, code: 'OPEN2026' } : [] }; window.confirm = () => true; }, ROWS);
  await page.goto(`http://127.0.0.1:${port}/admin.html`, { waitUntil: 'networkidle0' }).catch(() => {});
  await page.waitForFunction(() => typeof window.VRAdmin?.boot === 'function'); await page.evaluate(() => window.VRAdmin.boot());
  await page.waitForSelector('[data-tab="coupon"]'); await page.click('[data-tab="coupon"]'); await page.waitForSelector('.ad-cptable');
  if (fill) { await page.type('#ad-cp-code', 'open-2026'); await page.$eval('#ad-cp-gem', e => e.value = ''); await page.type('#ad-cp-gem', '300'); await page.$eval('#ad-cp-tk', e => e.value = ''); await page.type('#ad-cp-tk', '5'); await page.type('#ad-cp-card', '10118'); await page.type('#ad-cp-max', '1000'); await page.type('#ad-cp-memo', '정식 오픈 이벤트'); }
  await wait(400); await page.screenshot({ path: join(outDir, name), fullPage: true }); console.log('wrote', name); await page.close();
}
async function gameShot(name, w, h, loggedIn, view) {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: w < 600 });
  await page.evaluateOnNewDocument(li => { window.__COUPON_MOCK = { cloud: { user: li ? { email: 'player@gmail.com' } : null, sb: {}, login() {} }, rpc: async (n, a) => a.p_code === 'OPEN2026' ? { ok: true, mail_id: 1 } : a.p_code === 'USED1234' ? { ok: false, reason: 'used' } : { ok: false, reason: 'invalid' } }; }, loggedIn);
  await page.goto(GAME, { waitUntil: 'networkidle2', timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.VRCoupon, { timeout: 60000 });
  if (view === 'row') { await page.evaluate(() => { document.getElementById('main-settings-pop')?.classList.remove('hidden'); window.VRCoupon.paint(); document.getElementById('coupon-settings')?.scrollIntoView({ block: 'center' }); }); }
  else {
    await page.evaluate(() => window.VRCoupon.open());
    if (view === 'typed') await page.type('#cp-code', 'open-2026');
    if (view === 'used') { await page.type('#cp-code', 'used 1234'); await page.click('#cp-send'); }
    if (view === 'ok') { await page.type('#cp-code', 'open 2026'); await page.click('#cp-send'); }
  }
  await wait(view === 'ok' ? 300 : 800);
  await page.screenshot({ path: join(outDir, name) }); console.log('wrote', name); await page.close();
}
await adminShot('admin_coupon_pc.png', 1440, 900, true);
await adminShot('admin_coupon_mobile.png', 390, 844, false);
if (!process.argv.includes('--admin-only')) {
  for (const [tag, w, h] of [['pc', 1440, 900], ['mobile', 390, 844]]) {
    await gameShot(`user_settings_row_${tag}.png`, w, h, true, 'row');
    await gameShot(`user_coupon_input_${tag}.png`, w, h, true, 'typed');
    await gameShot(`user_coupon_error_used_${tag}.png`, w, h, true, 'used');
    await gameShot(`user_coupon_success_toast_${tag}.png`, w, h, true, 'ok');
    await gameShot(`user_coupon_loggedout_${tag}.png`, w, h, false, 'form');
  }
}
await browser.close(); server.close();
