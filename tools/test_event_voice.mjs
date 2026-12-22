// 아케이드 조우 영상(data/event/*.mp4 · 무음 6초) 검사
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';

const g = await readFile('js/game.js', 'utf8');
const ev = JSON.parse(await readFile('data/events.json', 'utf8'));

// 1) 데이터: 14개 조우 영상 파일 존재 · 정지 이미지/대사/음성 제거 · 고아 파일 없음
const files = (await readdir('data/event')).filter(f => !f.startsWith('.'));
const mp4Set = new Set(files.filter(f => f.endsWith('.mp4')).map(f => `data/event/${f}`));
assert.equal(files.length, mp4Set.size, 'data/event에는 mp4 조우 영상만 존재해야 함');
assert.equal(ev.events.length, 14, '조우 영상 이벤트 14종');
const used = new Set();
for (const e of ev.events) {
  assert.equal(e.type, 'encounter');
  assert(Array.isArray(e.sides) && e.sides.length === 2, `sides ${e.id}`);
  assert.equal(e.video, `data/event/${e.id}.mp4`, `video path ${e.id}`);
  assert(mp4Set.has(e.video), `missing ${e.video}`);
  assert(!e.image && !e.lines && !e.voice, `no legacy image/lines/voice on ${e.id}`);
  used.add(e.video);
}
for (const p of mp4Set) assert(used.has(p), 'orphan ' + p);

// 2) showEvent: 무음(muted)·playsinline·끝나면 resolve·탭 시 즉시 닫힘·FX_OFF 시 즉시 스킵
const i = g.indexOf('function showEvent'), j = g.indexOf('/** 전투 시작 때 미뤄 둔', i);
assert(i > 0 && j > i);

function makeCtx(fxOff = false) {
  const createdVideos = [];
  const mkEl = (tag = 'div') => {
    const el = {
      tag, innerHTML: '', className: '', textContent: '', style: {}, readyState: 4,
      attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; },
      removeAttribute(k) { delete this.attrs[k]; },
      prepend() {},
      querySelector() { return { prepend() {} }; },
      play() { return Promise.resolve(); },
      pause() {},
      load() {}
    };
    if (tag === 'video') createdVideos.push(el);
    return el;
  };
  const layer = mkEl('div');
  const ctx = vm.createContext({
    window: { TCG_FAST: false, setTimeout: () => 1 },
    document: { createElement: tag => mkEl(tag), body: { appendChild() {} } },
    $: () => layer,
    escHtml: s => s,
    resetHScroll() {},
    FX_OFF: () => fxOff,
    setTimeout: () => 1,
    clearTimeout() {},
    Promise
  });
  vm.runInContext(g.slice(i, j) + ';this.f=showEvent', ctx);
  return { f: ctx.f, layer, createdVideos };
}

// 정상 재생 + ended 시 resolve
{
  const { f, layer, createdVideos } = makeCtx(false);
  let resolved = false;
  const p = f({ id: 'm0001', title: '임유리 × 임나리', video: 'data/event/m0001.mp4' }).then(() => { resolved = true; });
  assert.equal(createdVideos.length, 1);
  const v = createdVideos[0];
  assert.equal(v.muted, true, 'muted');
  assert.equal(v.defaultMuted, true, 'defaultMuted');
  assert.equal(v.playsInline, true, 'playsInline');
  assert.equal(v.src, 'data/event/m0001.mp4');
  v.onended();
  await p;
  assert.equal(resolved, true);
  assert.equal(layer.className, 'hidden');
}

// FX_OFF 시 즉시 스킵
{
  const { f, createdVideos } = makeCtx(true);
  await f({ id: 'm0001', title: '임유리 × 임나리', video: 'data/event/m0001.mp4' });
  assert.equal(createdVideos.length, 0);
}

console.log(`encounter video OK: ${ev.events.length} videos`);
