import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const root = resolve('/workspace/vr-tcg-legal-fill');
const outDir = '/workspace/legal_caps';
mkdirSync(outDir, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.csv': 'text/csv', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const file = join(root, p);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'] });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function shot(name, w, h, after) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: w < 600 });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.VRGaConsent && document.getElementById('ga-consent-banner'), { timeout: 20000 });
  if (after) await after(page); else await wait(400);
  await page.screenshot({ path: join(outDir, name) });
  console.log('wrote', name);
  await page.close();
}

await shot('ga_banner_pc.png', 1440, 900);
await shot('ga_banner_mobile.png', 390, 844);
await shot('ga_settings_pc.png', 1440, 900, async page => {
  await page.evaluate(() => {
    window.VRGaConsent.hideBanner();
    document.getElementById('main-settings-pop')?.classList.remove('hidden');
    window.VRGaConsent.paintSettings();
    document.getElementById('ga-consent-settings')?.scrollIntoView({ block: 'center' });
  });
  await wait(400);
});
await shot('ga_settings_mobile.png', 390, 844, async page => {
  await page.evaluate(() => {
    window.VRGaConsent.hideBanner();
    document.getElementById('main-settings-pop')?.classList.remove('hidden');
    window.VRGaConsent.paintSettings();
    document.getElementById('ga-consent-settings')?.scrollIntoView({ block: 'center' });
  });
  await wait(400);
});
await shot('ga_settings_on_pc.png', 1440, 900, async page => {
  await page.evaluate(() => {
    window.VRGaConsent.setConsent('granted');
    document.getElementById('main-settings-pop')?.classList.remove('hidden');
    document.getElementById('ga-consent-settings')?.scrollIntoView({ block: 'center' });
  });
  await wait(400);
});

await browser.close();
server.close();
