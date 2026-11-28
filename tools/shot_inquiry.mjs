// 문의하기 캡처. 관리자 화면은 로컬(흉내 낸 RPC), 설정 문의 창은 테섭 주소에서 (로그인 상태만 흉내).
// 실행: node tools/shot_inquiry.mjs /workspace/inquiry_caps [테섭 URL]
import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outDir = process.argv[2] || '/workspace/inquiry_caps'; mkdirSync(outDir, { recursive: true });
const STG = process.argv[3] || 'https://vr-tcg-staging.notcold.workers.dev/';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.csv': 'text/csv' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const file = join(root, p);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ROWS = [
  { id: 3, user_id: 'u3', account_email: 'player3@gmail.com', nickname: '심연러', category: '결제관련', name: '김민수', phone: '010-2222-3333', email: 'player3@gmail.com', body: '심연석 결제했는데 아직 안 들어왔어요.\n주문 시각은 오늘 오전 10시쯤이에요.', status: '접수', admin_memo: null, handled_by: null, created_at: '2026-11-23T02:40:00Z', updated_at: '2026-11-23T02:40:00Z' },
  { id: 2, user_id: 'u2', account_email: 'partner@company.kr', nickname: '', category: '제휴관련', name: '이지은', phone: '02-555-1234', email: 'biz@company.kr', body: '스트리머 제휴 관련해서 문의드립니다.', status: '처리중', admin_memo: '메일 회신함', handled_by: 'stevejean77@gmail.com', created_at: '2026-11-22T08:10:00Z', updated_at: '2026-11-22T09:00:00Z' },
  { id: 1, user_id: 'u1', account_email: 'tester@gmail.com', nickname: '테스터', category: '게임관련', name: '박지훈', phone: '010-9876-5432', email: 'tester@gmail.com', body: '길드전 보상이 안 들어온 것 같아요.', status: '완료', admin_memo: '우편으로 재지급', handled_by: 'stevejean77@gmail.com', created_at: '2026-11-21T05:00:00Z', updated_at: '2026-11-21T06:00:00Z' }];
async function adminShot(name, check, w, h, after) {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((check, rows) => { window.__ADMIN_NO_BOOT = true; window.__ADMIN_MOCK = { cloud: { ready: true, user: { email: 'stevejean77@gmail.com' }, sb: {}, login() {}, logout() {} }, rpc: async n => n === 'admin_check' ? check : n === 'admin_inquiry_list' ? rows : [] }; }, check, ROWS);
  await page.goto(`http://127.0.0.1:${port}/admin.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.VRAdmin?.boot === 'function'); await page.evaluate(() => window.VRAdmin.boot());
  if (after) await after(page); else await wait(400);
  await page.screenshot({ path: join(outDir, name) }); console.log('wrote', name); await page.close();
}
await adminShot('admin_need_google.png', { admin: false, need_google: true }, 980, 600);
await adminShot('admin_inquiry_tab.png', { admin: true, email: 'stevejean77@gmail.com' }, 1100, 700, async p => { await p.waitForSelector('[data-tab="inq"]'); await p.click('[data-tab="inq"]'); await p.waitForSelector('[data-iq]'); await wait(300); });
await adminShot('admin_inquiry_detail.png', { admin: true, email: 'stevejean77@gmail.com' }, 1100, 900, async p => { await p.waitForSelector('[data-tab="inq"]'); await p.click('[data-tab="inq"]'); await p.waitForSelector('[data-iq]'); await p.click('[data-iq="3"]'); await wait(300); });
await adminShot('admin_inquiry_mobile.png', { admin: true, email: 'stevejean77@gmail.com' }, 390, 844, async p => { await p.waitForSelector('[data-tab="inq"]'); await p.click('[data-tab="inq"]'); await p.waitForSelector('[data-iq]'); await wait(300); });

// 설정 문의 창 (테섭). loggedIn=false 는 실제 비로그인 상태 그대로, true 는 로그인·RPC 만 흉내
async function gameShot(name, w, h, loggedIn, view) {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: w < 600 });
  if (loggedIn) await page.evaluateOnNewDocument(() => { window.__INQ_MOCK = { cloud: { user: { email: 'stevejean77@gmail.com' }, sb: {} }, rpc: async n => n === 'support_inquiry_mine' ? [{ id: 2, category: '게임관련', body: '길드전 보상이 안 들어온 것 같아요. 확인 부탁드려요.', status: '처리중', created_at: '2026-11-23T02:40:00Z' }, { id: 1, category: '결제관련', body: '심연석 결제 영수증을 다시 받고 싶어요.', status: '완료', created_at: '2026-11-21T05:00:00Z' }] : { ok: true, id: 3 } }; });
  await page.goto(STG, { waitUntil: 'networkidle2', timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.VRInquiry, { timeout: 60000 });
  await page.evaluate(() => { document.getElementById('main-settings-pop')?.classList.remove('hidden'); window.VRInquiry.paint(); });
  if (view === 'row') { await page.evaluate(() => document.getElementById('inquiry-settings')?.scrollIntoView({ block: 'center' })); }
  else await page.evaluate(v => window.VRInquiry.open(v), view);
  if (view === 'bad') { await page.evaluate(() => window.VRInquiry.open('form')); await page.type('#iq-name', '홍길동'); await page.type('#iq-phone', '0101234'); await page.click('#iq-send'); }
  await wait(800);
  await page.screenshot({ path: join(outDir, name) }); console.log('wrote', name); await page.close();
}
if (!process.argv.includes('--admin-only')) {
  for (const [tag, w, h] of [['pc', 1440, 900], ['mobile', 390, 844]]) {
    await gameShot(`settings_row_${tag}.png`, w, h, false, 'row');
    await gameShot(`form_loggedout_${tag}.png`, w, h, false, 'form');
    await gameShot(`form_${tag}.png`, w, h, true, 'form');
    await gameShot(`form_error_${tag}.png`, w, h, true, 'bad');
    await gameShot(`mine_${tag}.png`, w, h, true, 'mine');
  }
}
await browser.close(); server.close();
