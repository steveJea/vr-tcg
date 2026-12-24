// 아케이드 조우 영상(data/event/*.mp4 · 무음, 보통 6초 · m0085는 10초) 검사
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';

const g = await readFile('js/game.js', 'utf8');
const ev = JSON.parse(await readFile('data/events.json', 'utf8'));

// 1) 데이터: 85개 조우 영상 파일 존재 · 정지 이미지/대사/음성 제거 · 고아 파일 없음
const files = (await readdir('data/event')).filter(f => !f.startsWith('.'));
const mp4Set = new Set(files.filter(f => f.endsWith('.mp4')).map(f => `data/event/${f}`));
assert.equal(files.length, mp4Set.size, 'data/event에는 mp4 조우 영상만 존재해야 함');
assert.equal(ev.events.length, 85, '조우 영상 이벤트 85종');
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

// 안전 종료 시간: 영상 실제 길이(v.duration)에 맞춤 — 6초 영상은 기존처럼, 10초 영상(m0085)은 끝까지 재생 후 닫힘
{
  const src = g.slice(i, j);
  assert(!/setTimeout\(close, 6800\)/.test(src), 'playTimer 6800ms 고정 제거');
  assert(!/setTimeout\(close, 10000\)/.test(src), 'hardTimer 10000ms 고정 제거');
  assert(/v\.duration/.test(src), 'showEvent 가 v.duration 사용');

  function timedCtx() {
    const scheduled = [];
    let seq = 0;
    const setT = (fn, ms) => { const id = ++seq; scheduled.push({ id, fn, ms, cleared: false }); return id; };
    const clearT = id => { const t = scheduled.find(t => t.id === id); if (t) t.cleared = true; };
    const createdVideos = [];
    const mkEl = (tag = 'div') => {
      const el = { tag, innerHTML: '', className: '', onclick: null, attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; },
        prepend() {}, querySelector() { return { prepend() {} }; }, play() { return Promise.resolve(); }, pause() {}, load() {} };
      if (tag === 'video') createdVideos.push(el);
      return el;
    };
    const layer = mkEl('div');
    const ctx = vm.createContext({
      window: { TCG_FAST: false, setTimeout: setT },
      document: { createElement: tag => mkEl(tag), body: { appendChild() {} } },
      $: () => layer, escHtml: s => s, resetHScroll() {}, FX_OFF: () => false,
      setTimeout: setT, clearTimeout: clearT, Promise, Number, Math
    });
    vm.runInContext(g.slice(i, j) + ';this.f=showEvent', ctx);
    const active = () => scheduled.filter(t => !t.cleared);
    return { f: ctx.f, layer, createdVideos, scheduled, active };
  }
  const cases = [
    [6.041667, 7242, '6초 영상'],
    [10.041667, 11242, '10초 영상(m0085)'],
    [undefined, 12000, '길이 모름'],
    [Infinity, 12000, '길이 무한대'],
    [2, 6800, '아주 짧은 영상은 최소 6.8초']
  ];
  for (const [dur, wantPlay, label] of cases) {
    const c = timedCtx();
    let resolved = false;
    const p = c.f({ id: 'x', video: 'data/event/x.mp4' }).then(() => { resolved = true; });
    const v = c.createdVideos[0];
    const hard0 = c.scheduled.find(t => t.ms === 20000);
    assert(hard0, label + ': 초기 전체 제한 20초');
    if (dur !== undefined) {
      v.duration = dur; v.onloadedmetadata();
      assert(hard0.cleared, label + ': 메타데이터 후 전체 제한 재설정');
      const wantHard = Number.isFinite(dur) ? Math.min(24000, Math.max(10000, Math.ceil(dur * 1000) + 6000)) : 20000;
      assert(c.active().some(t => t.ms === wantHard), label + ': 전체 제한 ' + wantHard + 'ms');
    }
    v.readyState = 4;
    v.onplaying();
    assert.equal(c.active().filter(t => t.ms === wantPlay).length, 1, label + ': 재생 안전 종료 ' + wantPlay + 'ms');
    assert.equal(resolved, false);
    v.onended();
    await p;
    assert.equal(resolved, true, label + ': ended 시 닫힘');
    assert(c.scheduled.every(t => t.cleared), label + ': 닫힐 때 타이머 정리');
  }
  // 10초 영상: 안전 종료 타이머가 울려도 닫히고, 탭하면 즉시 닫힘
  {
    const c = timedCtx();
    let resolved = false;
    const p = c.f({ id: 'm0085', video: 'data/event/m0085.mp4' }).then(() => { resolved = true; });
    c.layer.onclick({ stopPropagation() {} });
    await p;
    assert.equal(resolved, true, '탭하면 즉시 닫힘');
    assert.equal(c.layer.className, 'hidden');
  }
}

// FX_OFF 시 즉시 스킵
{
  const { f, createdVideos } = makeCtx(true);
  await f({ id: 'm0001', title: '임유리 × 임나리', video: 'data/event/m0001.mp4' });
  assert.equal(createdVideos.length, 0);
}

// 5) m0001 vs m0078 비충돌: [각성] 임유리(10326) × [각성] 임나리(10546) 대면은 m0078 만, 그 외 임유리 × 임나리 조합은 m0001
{
  const m1 = ev.events.find(e => e.id === 'm0001'), m78 = ev.events.find(e => e.id === 'm0078');
  assert.deepEqual(m1.sides, [['10325', '10326'], ['10323', '10546']]);
  assert.deepEqual(m1.excludeSides, [['10326'], ['10546']]);
  assert.deepEqual(m78.sides, [['10326'], ['10546']]);
  assert.equal(m78.title, '[각성] 임유리 × [각성] 임나리');
  const ci = g.indexOf('const fieldIds = p =>'), cj = g.indexOf('/** 아케이드 조우 영상 연출', ci);
  assert(ci > 0 && cj > ci);
  const unit = id => ({ card: { id }, base: { id } });
  function fired(me, ai, events = ev.events) {
    const played = [];
    const ctx = vm.createContext({
      S: { me: { field: me.map(unit) }, ai: { field: ai.map(unit) }, over: false, story: null },
      EVENTS: { events }, combos: () => [], log() {},
      fxQueue: { push: job => played.push(job) }, runFxQueue() {}, showEvent: e => e.id
    });
    vm.runInContext(g.slice(ci, cj) + ';this.f=checkEvents', ctx);
    ctx.f();
    return played.map(job => job());
  }
  const cases = [
    [['10326'], ['10546'], ['m0078'], '각성 유리 vs 각성 나리 → m0078'],
    [['10546'], ['10326'], ['m0078'], '반대 방향도 m0078'],
    [['10325'], ['10323'], ['m0001'], '기본 유리 vs 기본 나리 → m0001'],
    [['10323'], ['10325'], ['m0001'], '기본 쌍 반대 방향 → m0001'],
    [['10325'], ['10546'], ['m0001'], '기본 유리 vs 각성 나리 → m0001'],
    [['10326'], ['10323'], ['m0001'], '각성 유리 vs 기본 나리 → m0001'],
    [['10325', '10326'], ['10323', '10546'], ['m0078'], '양쪽 모두 있으면 각성 쌍 우선 → m0078 만'],
    [['10326', '10546'], ['10325', '10323'], ['m0001'], '각성 쌍이 같은 편이면 m0001'],
    [['10326'], ['10324'], [], '각성 유리 혼자 → 없음']
  ];
  for (const [me, ai, want, label] of cases) assert.deepEqual(fired(me, ai), want, label);
  // 한 전투에서 각 이벤트는 1회: 각성 쌍으로 m0078 이 뜬 뒤 같은 전투에서 다시 확인해도 중복 없음
  {
    const played = [];
    const ctx = vm.createContext({
      S: { me: { field: [unit('10326')] }, ai: { field: [unit('10546')] }, over: false, story: null },
      EVENTS: { events: ev.events }, combos: () => [], log() {},
      fxQueue: { push: job => played.push(job) }, runFxQueue() {}, showEvent: e => e.id
    });
    vm.runInContext(g.slice(ci, cj) + ';this.f=checkEvents', ctx);
    ctx.f(); ctx.f();
    assert.deepEqual(played.map(job => job()), ['m0078']);
  }
}

console.log(`encounter video OK: ${ev.events.length} videos`);
