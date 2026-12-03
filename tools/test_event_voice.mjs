// 조우 이벤트 대사 음성(영어 voice / 일본어 voiceJa) 검사 — 2026-12-02
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';
const g = await readFile('js/game.js', 'utf8'), ac = await readFile('js/asset-cache.js', 'utf8');
const ev = JSON.parse(await readFile('data/events.json', 'utf8'));
// 1) 데이터: 경로 규칙·파일 존재·고아 파일 없음
const fsExists = new Set([...(await readdir('data/event')).filter(f => f.endsWith('.mp3')).map(f => `data/event/${f}`), ...(await readdir('data/event/ja')).map(f => `data/event/ja/${f}`)]);
let nEn = 0, nJa = 0; const used = new Set();
for (const e of ev.events) e.lines.forEach((L, i) => {
  if (L.voice) { assert.equal(L.voice, `data/event/${e.id}_${i}.mp3`); assert(fsExists.has(L.voice), L.voice); nEn++; used.add(L.voice); }
  if (L.voiceJa && !L.voice) assert.fail(`ja only line ${e.id}_${i}`);
  if (L.voiceJa) { assert.equal(L.voiceJa, `data/event/ja/${e.id}_${i}.mp3`); assert(fsExists.has(L.voiceJa), L.voiceJa); nJa++; used.add(L.voiceJa); }
});
for (const p of fsExists) assert(used.has(p), 'orphan ' + p);
assert(nEn >= 198 && nJa >= 198, `counts ${nEn}/${nJa}`);
// 2) showEvent: 일본어 기기는 voiceJa → 실패하면 voice, 영어 기기는 voice 만
const i = g.indexOf('function showEvent'), j = g.indexOf('/** 전투 시작 때 미뤄 둔', i); assert(i > 0 && j > i);
const made = [];
class FakeAudio { constructor(src) { this.src = src; this.ev = {}; this.dataset = {}; made.push(this); } addEventListener(e, f) { (this.ev[e] ||= []).push(f); } play() { return Promise.resolve(); } pause() {} }
const mkEl = () => { const el = { innerHTML: '', className: '', textContent: '', style: {}, querySelector: () => ({ innerHTML: '', textContent: '' }), addEventListener() {} }; return el; };
function run(lang) {
  made.length = 0; const layer = mkEl();
  const ctx = vm.createContext({ window: { VRVoice: { lang }, TCG_FAST: false, setTimeout: () => 0 }, document: { createElement: () => mkEl(), body: { appendChild() {} } }, $: () => layer, Audio: FakeAudio, voiceOn: true, voiceVol: 1, voiceCur: null, trackVoice() {}, escHtml: s => s, resetHScroll() {}, FX_OFF: () => false, setTimeout: () => 0, clearTimeout() {}, Promise });
  vm.runInContext(g.slice(i, j) + ';this.f=showEvent', ctx);
  ctx.f({ id: 'x', title: 't', lines: [{ who: 'a', text: 'b', voice: 'data/event/x_0.mp3', voiceJa: 'data/event/ja/x_0.mp3' }] });
  return made.slice();
}
let m = run('ja'); assert.equal(m.length, 1); assert.equal(m[0].src, 'data/event/ja/x_0.mp3', 'ja device plays voiceJa');
m[0].ev.error[0](); assert.equal(m[0].src, 'data/event/x_0.mp3', 'ja load failure falls back to english voice');
m = run('en'); assert.equal(m.length, 1); assert.equal(m[0].src, 'data/event/x_0.mp3', 'en device plays voice'); assert(!m[0].ev.error, 'no fallback listener needed');
// 3) 일본어 줄만 있는 대사(영어 없음)는 영어 기기에서 소리 없음
{ made.length = 0; const layer = mkEl(); const ctx = vm.createContext({ window: { VRVoice: { lang: 'en' }, TCG_FAST: false, setTimeout: () => 0 }, document: { createElement: () => mkEl(), body: { appendChild() {} } }, $: () => layer, Audio: FakeAudio, voiceOn: true, voiceVol: 1, voiceCur: null, trackVoice() {}, escHtml: s => s, resetHScroll() {}, FX_OFF: () => false, setTimeout: () => 0, clearTimeout() {}, Promise });
  vm.runInContext(g.slice(i, j) + ';this.f=showEvent', ctx); ctx.f({ id: 'y', lines: [{ who: 'a', text: 'b', voiceJa: 'data/event/ja/y_0.mp3' }] }); assert.equal(made.length, 0); }
// 4) 미리 받기: 일본어 이벤트 음성은 일본어를 고른 기기만
assert.match(ac, /p\.startsWith\('\/data\/event\/ja\/'\)\) && window\.VRVoice\?\.lang !== 'ja'\) return 99/);
console.log(`event voice OK: en ${nEn}, ja ${nJa}`);
