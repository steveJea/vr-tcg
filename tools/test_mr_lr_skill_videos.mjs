// 2026-12-25 MR·LR 3:4 스킬 영상 31편: 슬롯 매핑 + 모든 전투 모드에서 정지 이미지 없이 영상 선택 검증
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const game = fs.readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../css/main-screen.css', import.meta.url), 'utf8');
const skills = JSON.parse(fs.readFileSync(new URL('../data/skills.json', import.meta.url), 'utf8'));
const cards = fs.readFileSync(new URL('../data/cards.csv', import.meta.url), 'utf8') + fs.readFileSync(new URL('../data/npc_cards.csv', import.meta.url), 'utf8');
const gradeOf = id => { const line = cards.split(/\r?\n/).find(l => l.startsWith(id + ',')); return line ? line.split(',')[5] : null; };
function section(src, from, to) { const a = src.indexOf(from), b = src.indexOf(to, a); assert(a >= 0 && b > a, from); return src.slice(a, b); }

const WANT = { 10060: ['김성진', 4], 10062: ['김신현', 4], 10311: ['이지영', 4], 10326: ['[각성] 임유리', 4], 10334: ['장서아', 6], 10335: ['장서현', 5], 10546: ['[각성] 임나리', 4] };
let mapped = 0;
for (const [id, [name, n]] of Object.entries(WANT)) {
  const list = skills[id];
  assert.equal(list.length, n, id + ' 스킬 수');
  assert.ok(['MYTHIC RARE', 'LEGENDARY RARE'].includes(gradeOf(id)), id + ' 등급 MR/LR: ' + gradeOf(id));
  for (let i = 0; i < n; i++) {
    const slot = i + 1, file = new URL('../data/fx/mr/' + id + '_' + slot + '.mp4', import.meta.url);
    assert.equal(list[i].fx, id + '_' + slot + '.webp', id + ' 슬롯 ' + slot + ' 컷인 이미지 번호 일치');
    assert.ok(fs.existsSync(file), file.pathname + ' 존재');
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,pix_fmt', '-of', 'json', file.pathname], { encoding: 'utf8' }));
    assert.equal(probe.streams.length, 1, '무음(영상 스트림만)');
    const v = probe.streams[0];
    assert.equal(v.codec_name, 'h264'); assert.equal(v.width, 544); assert.equal(v.height, 720); assert.equal(v.pix_fmt, 'yuv420p');
    const b = fs.readFileSync(file); assert.ok(b.indexOf('moov') < b.indexOf('mdat'), 'faststart');
    mapped++;
  }
}
assert.equal(mapped, 31);
assert.equal(fs.readdirSync(new URL('../data/fx/mr/', import.meta.url)).filter(f => f.endsWith('.mp4')).length, 31, 'data/fx/mr 에 31편');
const sizes = JSON.parse(fs.readFileSync(new URL('../worker/media-sizes.json', import.meta.url), 'utf8'));
for (const [id, [, n]] of Object.entries(WANT)) for (let s = 1; s <= n; s++) assert.equal(sizes['/data/fx/mr/' + id + '_' + s + '.mp4'], fs.statSync(new URL('../data/fx/mr/' + id + '_' + s + '.mp4', import.meta.url)).size, 'media-sizes ' + id + '_' + s);
console.log('PASS 31/31 slot mapping (<id>_<slot>.mp4 = skills.json 순서 = 컷인 이미지 번호), 544x720 H.264 yuv420p 무음 faststart, media-sizes');

// 실제 game.js 의 mrVideo/playMrVideo/passiveCutIn 을 최소 DOM 으로 실행
const tick = () => new Promise(r => setImmediate(r));
function harness({ missing = false } = {}) {
  const videos = [], shown = [], voices = [], plain = [];
  class Node { handlers = {}; setAttribute() {} prepend() {} addEventListener(k, fn) { this.handlers[k] = fn; } remove() { const i = shown.indexOf(this); if (i >= 0) shown.splice(i, 1); } }
  class Video extends Node { pause() {} play() { this.onplaying?.(); return Promise.resolve(); } load() { queueMicrotask(() => missing ? this.onerror?.() : this.oncanplay?.()); } }
  const ctx = vm.createContext({
    S: {}, FX_OFF: () => false, SWEEPING: () => false, skillsOf: id => skills[String(id)] || [],
    escHtml: String, playVoice: (u, name) => voices.push(u.card.id + ':' + name), passiveCutInPlain: (u, name) => plain.push(name),
    setTimeout, clearTimeout, window: { setTimeout },
    document: { createElement: tag => { const el = tag === 'video' ? new Video() : new Node(); if (tag === 'video') videos.push(el); return el; }, body: { appendChild: el => shown.push(el) } },
  });
  vm.runInContext("let vidGate = Promise.resolve(), mrCancel = null; const vidWait = () => vidGate;" + section(game, 'function passiveCutIn(', 'async function passiveCutInPlain(') + section(game, 'function mrVideo(', 'async function castSkill('), ctx);
  return { ctx, videos, shown, voices, plain };
}
const MODES = { '스토리 챕터0': { story: { chapter: 0 } }, '스토리': { story: { chapter: 5 } }, '스페셜': { story: { chapter: 'sp1' } }, '시련의 탑': { story: { quest: true } }, '대전 뷰': { story: { view: true }, view: {} }, '아케이드': { story: null, arcade: {} }, '실시간 PvP': { story: null, arcade: {}, rt: {} } };
let checks = 0;
for (const [mode, st] of Object.entries(MODES)) {
  for (const [id, [, n]] of Object.entries(WANT)) {
    const h = harness(); h.ctx.S = { ...st, fxSeen: new Set() };
    const u = { uid: id, card: { id: Number(id), grade: gradeOf(id) }, sk: skills[id] };
    for (let i = 0; i < n; i++) {
      const s = skills[id][i];
      if (s.mode === 'passive') {
        h.ctx.passiveCutIn(u, s.name); await tick(); await tick();
      } else {
        const p = h.ctx.mrVideo(u, s); await tick(); await tick();
        assert.equal(h.shown.length, 1, mode + ' ' + id + '_' + (i + 1) + ' 영상 표시');
        assert.ok(h.shown[0].className.includes('mr-vid-portrait'), '3:4 세로 클래스');
        h.videos.at(-1).onended();
        assert.equal(await p, true, mode + ' ' + id + '_' + (i + 1) + ' 영상 재생 → 컷인 생략');
      }
      assert.equal(h.videos.at(-1).src, 'data/fx/mr/' + id + '_' + (i + 1) + '.mp4', mode + ' ' + id + ' 슬롯 ' + (i + 1) + ' 영상 경로');
      if (s.mode === 'passive') { h.videos.at(-1).onended?.(); await tick(); await tick(); }
      checks++;
    }
    // 같은 스킬을 다시 써도 영상 (첫 사용 때만 제한 없음)
    const act = skills[id].find(s => s.mode !== 'passive');
    for (let rep = 0; rep < 2; rep++) { const p = h.ctx.mrVideo(u, act); await tick(); await tick(); h.videos.at(-1).onended(); assert.equal(await p, true, mode + ' ' + id + ' 재사용도 영상'); }
    assert.equal(h.plain.length, 0, mode + ' ' + id + ' 패시브 정지 이미지 없음');
    assert.ok(h.voices.length >= n, mode + ' ' + id + ' 스킬 보이스 호출');
  }
}
console.log('PASS ' + checks + ' mode×slot checks: 7 modes × 7 cards, every use plays data/fx/mr/<id>_<slot>.mp4, voice called, no passive still image');

// 로드 실패 때만 기존 컷인 폴백
{ const h = harness({ missing: true }); h.ctx.S = { story: { chapter: 0 } }; const u = { uid: 1, card: { id: 10546, grade: 'MYTHIC RARE' } };
  assert.equal(await h.ctx.mrVideo(u, skills['10546'][0]), false); assert.equal(h.shown.length, 0); }
// 영상이 없는 다른 MR 은 기존 규칙 유지 (스토리에서는 이미지 컷인)
{ const h = harness(); h.ctx.S = { story: { chapter: 3 } }; const u = { uid: 2, card: { id: 10002, grade: 'MYTHIC RARE' }, mrVid: undefined };
  assert.equal(await h.ctx.mrVideo(u, { name: 'x' }), false); }
// 두 스킬 사용 경로(직접 전투 castSkill, 대전 뷰 진행) 모두 mrVideo 실패 시에만 컷인
assert.equal((game.match(/if \(!\(await mrVideo\([^)]*\)\)\) await withTimeout\(cutIn\(/g) || []).length, 2, '스킬 연출 경로 2곳 모두 영상 우선');
assert.match(css, /\.mr-vid\.mr-vid-portrait video\{[^}]*aspect-ratio:3\/4;object-fit:contain/);
assert.match(css, /body:has\(\.mr-vid\) \.vr-sub, body:has\(\.ev-layer\) \.vr-sub\{z-index:95\}/);
console.log('PASS load-failure fallback only, other MR unchanged, both skill paths video-first, portrait CSS + subtitle above overlay');
