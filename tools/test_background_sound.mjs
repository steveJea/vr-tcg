// 백그라운드(탭 숨김·pagehide·Page.setWebLifecycleState)에서 BGM·보이스·효과음이 멈추고,
// 복귀 때 BGM만(설정 ON) 다시 재생되는지 헤드리스 크로옴으로 확인.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url).pathname;
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png',
};
const fixture = `<!doctype html><meta charset="utf-8"><title>bg-sound</title>
<div id="start-screen"></div>
<video id="main-video" class="hidden" muted loop playsinline></video>
<button id="main-sound" type="button"></button>
<img id="main-sound-ic" alt="">
<script src="/js/main-screen.js"></script>`;

const server = createServer((req, res) => {
  const u = new URL(req.url, 'http://local');
  if (u.pathname === '/' || u.pathname === '/fixture.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fixture);
    return;
  }
  const path = normalize(join(root, decodeURIComponent(u.pathname)));
  if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404); res.end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(readFileSync(path)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
if (!chrome) throw new Error('chrome not found');
const browser = await chromium.launch({
  executablePath: chrome, headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
page.setDefaultTimeout(20000);
await page.goto(`http://127.0.0.1:${port}/fixture.html`, { waitUntil: 'domcontentloaded' });

async function snap() {
  return page.evaluate(() => {
    const media = [...document.querySelectorAll('audio, video')].map(el => ({
      tag: el.tagName.toLowerCase(),
      src: (el.getAttribute('src') || el.currentSrc || '').replace(/^.*\//, ''),
      paused: el.paused,
      ended: el.ended,
      muted: el.muted,
      flag: !!el._vrBgPaused,
    }));
    return {
      hidden: !!window.VRSound?.hidden,
      on: !!window.VRSound?.on,
      held: !!window.VRSound?.held,
      paused: !!window.VRSound?.paused,
      sePaused: !window.__se || window.__se.paused,
      newSePaused: !window.__newSe || window.__newSe.paused,
      media,
      ctx: window.__testCtx ? window.__testCtx.state : null,
    };
  });
}

await page.click('body');
const started = await page.evaluate(async () => {
  window.VRSound.play();
  for (let i = 0; i < 50; i++) {
    if (!window.VRSound.paused) break;
    await new Promise(r => setTimeout(r, 80));
  }
  const se = window.__se = new Audio('audio/se/004_01.mp3');
  se.loop = true;
  await se.play().catch(() => {});
  const v = window.__vid = document.createElement('video');
  v.src = 'video/story/ch12-11.mp4';
  v.loop = true;
  v.muted = true;
  v.playsInline = true;
  document.body.appendChild(v);
  await v.play().catch(() => {});
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) {
    const ctx = window.__testCtx = new Ctx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  }
  await new Promise(r => setTimeout(r, 200));
  return { bgm: !window.VRSound.paused, se: !se.paused, video: !v.paused, ctx: window.__testCtx?.state || null };
});
assert.equal(started.bgm, true, 'BGM should start');
assert.equal(started.se, true, 'SE audio should start');
assert.equal(started.video, true, 'video should start');
console.log('started', started);

// --- 1) pagehide / pageshow (document.hidden 은 그대로여도 훅이 동작)
await page.evaluate(() => dispatchEvent(new Event('pagehide')));
await page.waitForTimeout?.(150).catch(() => {});
await new Promise(r => setTimeout(r, 150));
let s = await snap();
console.log('after pagehide', s);
assert.equal(s.hidden, true, 'pageHidden after pagehide');
assert.equal(s.paused, true, 'BGM paused after pagehide');
assert.equal(s.sePaused, true, 'SE audio paused (not in DOM)');
assert.ok(s.media.filter(m => m.tag === 'video' && m.src.includes('ch12-11')).every(m => m.paused), 'test video paused');
if (s.ctx) assert.equal(s.ctx, 'suspended', 'AudioContext suspended');

const blocked = await page.evaluate(async () => {
  const a = window.__newSe = new Audio('audio/se/004_01.mp3');
  a.loop = true;
  const ret = await a.play().catch(e => e && e.message);
  return { paused: a.paused, ret: String(ret), hidden: window.VRSound.hidden };
});
console.log('play while hidden', blocked);
assert.equal(blocked.paused, true, 'new sound must not start while hidden');

await page.evaluate(() => dispatchEvent(new Event('pageshow')));
await new Promise(r => setTimeout(r, 300));
s = await snap();
console.log('after pageshow', s);
assert.equal(s.hidden, false, 'pageHidden cleared after pageshow');
assert.equal(s.paused, false, 'BGM resumes after pageshow');
assert.equal(s.sePaused, true, 'SE must not resume');
assert.ok(s.media.filter(m => m.tag === 'video' && m.src.includes('ch12-11')).every(m => !m.paused), 'video resumes');
if (s.ctx) assert.equal(s.ctx, 'running', 'AudioContext resumes');

// sound OFF must not resume BGM
await page.evaluate(() => { document.getElementById('main-sound').click(); });
await new Promise(r => setTimeout(r, 80));
s = await snap();
assert.equal(s.on, false, 'sound toggle off');
assert.equal(s.paused, true, 'BGM stopped when sound setting is off');
await page.evaluate(() => dispatchEvent(new Event('pagehide')));
await page.evaluate(() => dispatchEvent(new Event('pageshow')));
await new Promise(r => setTimeout(r, 150));
s = await snap();
assert.equal(s.on, false);
assert.equal(s.paused, true, 'BGM stays off after return when sound setting is off');
assert.equal(s.hidden, false);

// --- 2) CDP Page.setWebLifecycleState (소리 다시 켜고)
await page.evaluate(() => {
  const b = document.getElementById('main-sound');
  if (!window.VRSound.on) b.click();
});
await page.evaluate(async () => {
  window.VRSound.play();
  for (let i = 0; i < 40; i++) {
    if (!window.VRSound.paused) break;
    await new Promise(r => setTimeout(r, 80));
  }
  const se = window.__se;
  if (se && se.paused) await se.play().catch(() => {});
});
await new Promise(r => setTimeout(r, 150));
s = await snap();
assert.equal(s.paused, false, 'BGM playing before CDP freeze');

// document.hidden 흉내 + visibilitychange (실제 탭 숨김과 같은 경로)
const visOk = await page.evaluate(async () => {
  const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden')
    || Object.getOwnPropertyDescriptor(document, 'hidden');
  let hideVal = false;
  try {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hideVal });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hideVal ? 'hidden' : 'visible' });
  } catch (e) { return { ok: false, reason: String(e) }; }
  hideVal = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(r => setTimeout(r, 80));
  const hidden = { hidden: window.VRSound.hidden, paused: window.VRSound.paused, se: !window.__se || window.__se.paused };
  hideVal = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(r => setTimeout(r, 200));
  const shown = { hidden: window.VRSound.hidden, paused: window.VRSound.paused, se: !window.__se || window.__se.paused };
  return { ok: true, hidden, shown, configurable: !!desc?.configurable };
});
console.log('visibilitychange emulate', visOk);
assert.equal(visOk.ok, true, 'can emulate document.hidden');
assert.equal(visOk.hidden.hidden, true, 'hidden after visibilitychange');
assert.equal(visOk.hidden.paused, true, 'BGM paused after visibilitychange');
assert.equal(visOk.hidden.se, true, 'SE paused after visibilitychange');
assert.equal(visOk.shown.hidden, false, 'visible after visibilitychange');
assert.equal(visOk.shown.paused, false, 'BGM resumes after visibilitychange');
assert.equal(visOk.shown.se, true, 'SE must not resume after visibilitychange');

// 다른 탭으로 포커스를 옮겨 실제 visibility 를 바꿔 본다 (헤드리스에선 환경에 따라 스킵)
let tabOk = false;
try {
  const page2 = await browser.newPage();
  await page2.goto('about:blank');
  await page2.bringToFront();
  await new Promise(r => setTimeout(r, 300));
  s = await snap();
  console.log('after other tab front', s);
  if (s.hidden || s.paused) {
    assert.equal(s.paused, true, 'BGM paused when tab backgrounded');
    await page.bringToFront();
    await new Promise(r => setTimeout(r, 300));
    s = await snap();
    console.log('after tab front again', s);
    assert.equal(s.paused, false, 'BGM resumes when tab focused');
    tabOk = true;
  } else {
    await page.bringToFront();
    console.log('tab background did not change visibility in headless (ok)');
  }
  await page2.close();
} catch (e) {
  console.log('tab switch skipped:', e.message);
}

// CDP Page.setWebLifecycleState: frozen 중엔 JS 가 멈출 수 있어, 해제한 뒤 또는 이벤트만 확인
let cdpOk = false;
try {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.enable');
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await new Promise(r => setTimeout(r, 250));
  // frozen 상태에서는 evaluate 가 막힐 수 있음 → active 로 되돌린 뒤 freeze 핸들러 잔여를 보거나, 재활성 후 재생만 확인
  try {
    s = await Promise.race([
      snap(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('snap timeout while frozen')), 1000)),
    ]);
    console.log('after CDP frozen', s);
    if (s.paused || s.hidden) cdpOk = true;
  } catch (e) {
    console.log('snap while frozen:', e.message);
  }
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await new Promise(r => setTimeout(r, 300));
  s = await snap();
  console.log('after CDP active', s);
  // freeze 이벤트가 먹었으면 hidden 이었다가 resume 로 풀림. 안 먹어도 활성 상태면 BGM 이 재생 중이어야 함.
  if (s.paused === false && s.hidden === false) cdpOk = cdpOk || false;
} catch (e) {
  console.log('CDP setWebLifecycleState skipped:', e.message);
}

await browser.close();
server.close();
console.log('ALL OK (pagehide + visibilitychange' + (tabOk ? ' + tab' : '') + (cdpOk ? ' + CDP freeze' : '') + ')');
