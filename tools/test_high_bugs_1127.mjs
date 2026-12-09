// 테스트순이 11/27 높음 4건 회귀 검사 (로컬 서버 + 헤드리스 크롬, 네트워크 DB 안 씀)
// 1) UR 확정권 함수가 없을 때(PGRST202) 요청 1번만 · 2) 스토리 제목 카드에서 홈으로 나오면 상·하단 메뉴 복귀
// 3) 📜 스토리 버튼: 챕터 0 중이면 바로 연출 대신 안내 + 이어하기 · 4) 아케이드 「아케이드 전투」 확인창
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const root = new URL('..', import.meta.url).pathname;
const src = f => readFileSync(join(root, f), 'utf8');
// 정적 검사 (크롬 없어도)
assert.match(src('js/story.js'), /urSrv === false/, 'UR 확정권: 함수 없음 기억');
assert.match(src('js/story.js'), /enter\('hub'\)/, '📜 스토리 버튼 = hub 모드');
assert.match(src('js/gnb.js'), /#story-screen:not\(\.hidden\) #story-intro/, 'GNB: 숨은 제목 카드 무시');
assert.match(src('js/hubs.js'), /아케이드 전투를 시작할까요/, '아케이드 확인창');
const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
if (!chrome) { console.log('ok   static (chrome 없음: 브라우저 검사 생략)'); process.exit(0); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://local').pathname)));
  if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404); res.end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(readFileSync(path)); } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'], defaultViewport: { width: 1920, height: 1072 } });
try {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('vrTcgIntroSeen', '1'); window.__STORY_MOCK_USER = { id: 'hb-1' };
    localStorage.setItem('vrTcgStory.v1:hb-1', JSON.stringify({ openingSeen: true, owned: [], cleared: {} })); });
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.TCG?.ready && window.VRArcadeHub && window.VRGnb && window.VRConfirm && window.VRCloud, { timeout: 30000 });
  await page.evaluate(() => {
    try { Object.defineProperty(window.VRCloud, 'playReady', { configurable: true, get: () => true }); } catch {}
    document.documentElement.classList.remove('vr-gated');
    document.getElementById('intro')?.classList.add('hidden');
  });

  // 4) 아케이드
  const arc = await page.evaluate(async () => {
    let started = 0; window.TCG.startGame = () => { started++; };
    window.VRArcadeHub.open();
    const lbl = document.querySelector('#arcade-hub [data-a=play]').textContent.trim();
    document.querySelector('#arcade-hub [data-a=play]').click(); await new Promise(r => setTimeout(r, 50));
    const ask1 = !document.getElementById('vr-confirm').classList.contains('hidden'), msg = document.getElementById('vr-confirm-msg').textContent;
    document.querySelector('#vr-confirm [data-yn=n]').click(); await new Promise(r => setTimeout(r, 50));
    const afterNo = { started, hub: !!document.getElementById('arcade-hub') };
    document.querySelector('#arcade-hub [data-a=play]').click(); await new Promise(r => setTimeout(r, 50));
    document.querySelector('#vr-confirm [data-yn=y]').click(); await new Promise(r => setTimeout(r, 50));
    return { lbl, ask1, msg, afterNo, started, hub: !!document.getElementById('arcade-hub') };
  });
  assert.equal(arc.lbl, '아케이드 전투'); assert.ok(arc.ask1, '확인창 뜸'); assert.match(arc.msg, /아케이드 전투를 시작할까요/);
  assert.deepEqual(arc.afterNo, { started: 0, hub: true }, '취소 = 시작 안 함 · 허브 유지');
  assert.equal(arc.started, 1); assert.equal(arc.hub, false);
  console.log('ok   4) 아케이드 확인창');

  // 2) 스토리 제목 카드가 숨은 화면에 남아도 메뉴 복귀
  const nav = await page.evaluate(async () => {
    const ss = document.getElementById('story-screen'), st = document.getElementById('start-screen');
    ss.innerHTML = '<div class="story-wrap"><div class="story-intro" id="story-intro">Phase.2</div></div>'; ss.classList.remove('hidden'); st.classList.add('hidden');
    const during = window.VRGnb.busy();
    ss.classList.add('hidden'); st.classList.remove('hidden');   // 뒤로가기 → home() 과 같은 상태 (제목 카드 DOM 은 남음)
    window.VRGnb.paint(); window.VRTnb?.paint?.(true);
    return { during, after: window.VRGnb.busy(), gnbHide: document.getElementById('vr-gnb').classList.contains('gnb-hide'), tnbHide: document.body.classList.contains('tnb-hidden') };
  });
  assert.equal(nav.during, true); assert.equal(nav.after, false); assert.equal(nav.gnbHide, false); assert.equal(nav.tnbHide, false);
  console.log('ok   2) 홈 복귀 시 상·하단 메뉴');

  // 3) 📜 스토리 버튼 (챕터 0 미클리어)
  const hub = await page.evaluate(async () => {
    const b = document.getElementById('story-hub-btn'); if (!b) return { skip: true };
    b.click(); await new Promise(r => setTimeout(r, 800));
    const pop = document.getElementById('story-pop'), txt = pop && !pop.classList.contains('hidden') ? pop.textContent : '';
    const ss = document.getElementById('story-screen');
    return { txt, storyShown: !ss.classList.contains('hidden'), go: !!document.getElementById('story-ch0-go') };
  });
  if (!hub.skip) {
    assert.match(hub.txt, /챕터 0/, '안내 팝업'); assert.equal(hub.go, true); assert.equal(hub.storyShown, false, '바로 연출로 넘어가지 않음');
    const go = await page.evaluate(async () => { document.getElementById('story-ch0-go').click(); await new Promise(r => setTimeout(r, 800)); return !document.getElementById('story-screen').classList.contains('hidden'); });
    assert.equal(go, true, '이어하기 = 챕터 0 시작');
    console.log('ok   3) 📜 스토리: 챕터 0 안내 → 이어하기');
  } else console.log('skip 3) story-hub-btn 없음');
} finally { await browser.close(); server.close(); }
console.log('ALL OK');
