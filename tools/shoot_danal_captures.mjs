// 다날 제출용 캡처 (테섭). 깨끗한 화면(?clean=1, 미리보기 띠·링크 없음, TEST 배지는 캡처에서만 숨김).
//   npm run shoot:danal                       → /workspace/danal_caps_submit/
//   node tools/shoot_danal_captures.mjs <폴더>
// 찍기 전에 테섭 /, /age, 푸터에 tools/company_info.mjs 의 활성 주소가 나오는지 확인하고, 다르면 멈춘다
// (주소를 바꿨으면 sync:company → 커밋·PR·deploy:staging 뒤에 실행).
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
import { COMPANY, ACTIVE_ADDRESS, ADDRESSES } from './company_info.mjs';
const U = process.env.STAGING_URL || 'https://vr-tcg-staging.notcold.workers.dev';
const OUT = process.argv[2] || '/workspace/danal_caps_submit';
const shots = [['1_age_start', '/age?clean=1'], ['2_age_pending', '/age?demo=pending&clean=1'], ['3_age_success', '/age?demo=success&clean=1'], ['4_age_minor', '/age?demo=minor&clean=1'], ['5_age_fail', '/age?demo=fail&clean=1'], ['6_age_cancel', '/age?demo=cancel&clean=1'], ['7_main_bizinfo', '/?clean=1']];
const views = { pc: { width: 1280, height: 800, deviceScaleFactor: 1 }, mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
await mkdir(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const files = [];
try {
  for (const [vn, vp] of Object.entries(views)) for (const [name, path] of shots) {
    const p = await b.newPage();
    await p.setViewport(vp);
    if (vp.isMobile) await p.setUserAgent(MOBILE_UA);
    await p.setCacheEnabled(false);
    await p.goto(U + path, { waitUntil: 'networkidle2', timeout: 90000 });
    if (name.includes('main')) {
      await p.waitForFunction(() => !document.getElementById('intro')?.classList.contains('hidden'), { timeout: 60000 });
      await new Promise(r => setTimeout(r, 2500));
    } else await new Promise(r => setTimeout(r, 600));
    // 캡처 전용: TEST 배지 숨김 (페이지 CSP 때문에 style 태그 대신 요소 style 사용)
    await p.evaluate(() => { const t = document.getElementById('vr-test-badge'); if (t) t.style.setProperty('display', 'none', 'important'); });
    const page = await p.evaluate(() => ({ text: document.body.innerText, banner: !document.getElementById('idv-preview')?.hidden && !!document.getElementById('idv-preview'), links: [...document.querySelectorAll('.idv-demo-only')].some(e => !e.hidden), badge: !!document.getElementById('vr-test-badge') && getComputedStyle(document.getElementById('vr-test-badge')).display !== 'none' }));
    if (!page.text.includes(COMPANY.address)) throw Error(`${vn} ${name}: 활성 주소(${ACTIVE_ADDRESS})가 화면에 없음. 배포 먼저 확인`);
    for (const [k, a] of Object.entries(ADDRESSES)) if (k !== ACTIVE_ADDRESS && page.text.includes(a)) throw Error(`${vn} ${name}: 다른 주소(${k})가 보임`);
    if (page.banner || page.links || page.badge) throw Error(`${vn} ${name}: 미리보기 표시가 남아 있음 ${JSON.stringify(page)}`);
    const f = `${OUT}/${vn}_${name}.png`;
    await p.screenshot({ path: f, fullPage: !name.includes('main') });
    files.push(f);
    await p.close();
  }
} finally { await b.close(); }
console.log(`주소(${ACTIVE_ADDRESS}): ${COMPANY.address}\n` + files.join('\n'));
