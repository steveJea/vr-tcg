// 보이스 한글 자막 (GCRB 한글화): data/voice/<key>.mp3 재생 중 data/voice_ko.json 대사 표시, 끝나면 숨김, 설정으로 끄기
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const v = await readFile('js/voice.js', 'utf8'), html = await readFile('index.html', 'utf8');
const ko = JSON.parse(await readFile('data/voice_ko.json', 'utf8')), idx = JSON.parse(await readFile('data/voice/index.json', 'utf8'));
for (const k of idx) assert(ko.lines[k], `자막 없음: ${k}`);
assert.match(html, /id="main-voice-sub"/, '설정 → 보이스 자막');
class El { constructor() { this.cls = new Set(); this.attrs = {}; this.innerHTML = ''; this.isConnected = true; this.ev = {}; this.classList = { add: c => this.cls.add(c), remove: c => this.cls.delete(c), toggle: (c, on) => on ? this.cls.add(c) : this.cls.delete(c), contains: c => this.cls.has(c) }; } setAttribute(k, x) { this.attrs[k] = x; } addEventListener(e, f) { (this.ev[e] ||= []).push(f); } }
class FakeAudio { constructor(src) { this.paused = true; this.src = src; this.ev = {}; } getAttribute() { return this.src; } addEventListener(e, f) { (this.ev[e] ||= []).push(f); } fire(e) { (this.ev[e] || []).forEach(f => f()); } pause() { this.paused = true; this.fire('pause'); } }
const store = {}, btn = new El(), made = [];
const w = { performance: { now: () => 0 }, setTimeout: f => { f(); return 1; }, clearTimeout() {}, addEventListener() {}, MutationObserver: class { observe() {} },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, x) => { store[k] = String(x); } },
  fetch: async u => ({ ok: true, json: async () => (u === 'data/voice_ko.json' ? { names: { 7: '테스트' }, lines: { '7_0': '한글 <대사>' } } : []) }),
  document: { readyState: 'complete', body: { appendChild: e => made.push(e) }, createElement: () => new El(), getElementById: id => id === 'main-voice-sub' ? btn : null, addEventListener() {} } };
w.window = w; vm.runInContext(v, vm.createContext(w));
await new Promise(r => setImmediate(r));
const a = w.VRVoice.track(new FakeAudio('data/voice/ja/7_0.mp3'));
a.paused = false; a.fire('play');
const el = made[0]; assert(el && el.cls.has('on'), '재생 중 자막 표시'); assert.match(el.innerHTML, /테스트/); assert.match(el.innerHTML, /한글 &lt;대사&gt;/);
a.pause(); assert(!el.cls.has('on'), '끝나면 숨김');
const b = w.VRVoice.track(new FakeAudio('data/event/m0001_0.mp3')); b.paused = false; b.fire('play'); assert(!el.cls.has('on'), '만남 이벤트는 화면 대사로 대신');
btn.ev.click[0](); assert.equal(store.vrTcgVoiceSub, '0'); assert.equal(btn.textContent, 'OFF');
a.paused = false; a.fire('play'); assert(!el.cls.has('on'), '끄면 안 뜸');
console.log(`Voice subtitles: ${idx.length}줄 전부 한글 자막, 재생 중 표시·끝나면 숨김·설정 끄기 OK`);
