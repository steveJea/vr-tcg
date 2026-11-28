// 테섭 게임설정 메뉴(문의하기 타일) + 타일 눌렀을 때 문의 창 캡처. 실제 테섭, 게스트 상태.
// 실행: node tools/shot_inquiry_menu.mjs /workspace/inquiry_caps [테섭 URL]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
const outDir = process.argv[2] || '/workspace/inquiry_caps'; mkdirSync(outDir, { recursive: true });
const STG = process.argv[3] || 'https://vr-tcg-staging.notcold.workers.dev/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'] });
for (const [tag, w, h] of [['pc', 1440, 900], ['mobile', 390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: w < 600 });
  await page.goto(STG, { waitUntil: 'networkidle2', timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.VRInquiry && window.VRMenu, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('intro-guest')?.click()); await wait(800);
  await page.evaluate(() => document.querySelector('#vr-confirm [data-yn="y"]')?.click()); await wait(3000);
  // 튜토리얼 안내 등 겹친 창 숨김
  await page.evaluate(() => { document.querySelectorAll('body *').forEach(el => { if (el.closest('#main-menu-pop') || el.querySelector('#main-menu-pop')) return; const cs = getComputedStyle(el); if (cs.position === 'fixed' && +cs.zIndex > 40 && el.offsetWidth > 200) el.style.display = 'none'; }); });
  await page.evaluate(() => window.VRMenu.open()); await wait(800);
  await page.screenshot({ path: join(outDir, `menu_tile_${tag}.png`) }); console.log('wrote', `menu_tile_${tag}.png`);
  await page.click('#main-inquiry-open'); await wait(800);
  const opened = await page.evaluate(() => !!document.getElementById('iq-ov'));
  console.log(tag, 'tile opens inquiry:', opened);
  await page.screenshot({ path: join(outDir, `menu_tile_click_${tag}.png`) }); console.log('wrote', `menu_tile_click_${tag}.png`);
  await page.close();
}
await browser.close();
