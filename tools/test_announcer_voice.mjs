// 아나운서 보이스 남성·여성 각 44키(각 88개 MP3) 에셋·자막·훅·재생 엔진·남녀 전환 검증
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const annDir = path.join(root, 'data/voice/announcer');
const koPath = path.join(annDir, 'ko.json');
const ko = JSON.parse(fs.readFileSync(koPath, 'utf8'));

// 1. 44키 자막 + 길이 + tier 검증
const keys = Object.keys(ko.t || {});
assert.equal(keys.length, 44, `expected 44 announcer keys, got ${keys.length}`);
for (const k of keys) {
  assert.ok(typeof ko.t[k] === 'string' && ko.t[k].trim().length > 0, `empty ko subtitle for ${k}`);
  assert.ok(Array.isArray(ko.d?.[k]) && ko.d[k].length === 2 && ko.d[k][0] > 0 && ko.d[k][1] > 0, `invalid duration for ${k}`);
  assert.ok(['S', 'A', 'B'].includes(ko.tier?.[k]), `invalid tier for ${k}`);
  for (const lang of ['en', 'ja']) {
    const fp = path.join(annDir, lang, `${k}.mp3`);
    assert.ok(fs.existsSync(fp), `missing MP3: ${lang}/${k}.mp3`);
    assert.ok(fs.statSync(fp).size > 2000, `too small MP3: ${lang}/${k}.mp3`);
  }
}
const enFiles = fs.readdirSync(path.join(annDir, 'en')).filter(f => f.endsWith('.mp3'));
const jaFiles = fs.readdirSync(path.join(annDir, 'ja')).filter(f => f.endsWith('.mp3'));
assert.equal(enFiles.length, 44, 'EN MP3 count must be 44');
assert.equal(jaFiles.length, 44, 'JA MP3 count must be 44');

// 2. js/voice.js VM 로드 및 재생 엔진 동작 검증
const voiceSrc = fs.readFileSync(path.join(root, 'js/voice.js'), 'utf8');
const store = new Map([['vrTcgVoiceOn', '1'], ['vrTcgVoiceVol', '0.75'], ['vrTcgVoiceLang', 'en']]);
const audioInstances = [];
let duckCalls = [];
let charVoiceActive = 0;

class FakeEl {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.className = '';
    this.innerHTML = '';
    this.parentNode = null;
    this.isConnected = false;
    this.attrs = {};
    this.classList = {
      add: (...cs) => { for (const c of cs) if (!this.className.split(/\s+/).includes(c)) this.className = (this.className + ' ' + c).trim(); },
      remove: (...cs) => { this.className = this.className.split(/\s+/).filter(x => x && !cs.includes(x)).join(' '); },
      contains: c => this.className.split(/\s+/).includes(c),
    };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  appendChild(ch) { ch.parentNode = this; ch.isConnected = true; return ch; }
  remove() { this.parentNode = null; this.isConnected = false; }
  get offsetWidth() { return 100; }
  querySelector() { return { textContent: '' }; }
}

class FakeAudio {
  constructor(src) {
    this.src = src;
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
    this.volume = 1;
    this.defaultPlaybackRate = 1;
    this.playbackRate = 1;
    this.duration = 1.5;
    this._ls = {};
    audioInstances.push(this);
  }
  addEventListener(ev, fn) { (this._ls[ev] ||= []).push(fn); }
  emit(ev) { for (const fn of this._ls[ev] || []) fn(); }
  play() {
    this.paused = false; this.ended = false;
    this.emit('play');
    this.emit('playing');
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.emit('pause');
  }
}

const body = new FakeEl('body');
const doc = {
  readyState: 'complete',
  hidden: false,
  body,
  createElement: tag => new FakeEl(tag),
  getElementById: () => null,
  addEventListener: () => {},
};
let fakeNow = 10000;
const win = {
  document: doc,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  },
  Audio: FakeAudio,
  MutationObserver: class { observe() {} },
  performance: { now: () => fakeNow },
  fetch: url => {
    if (String(url).includes('announcer/ko.json')) return Promise.resolve({ ok: true, json: () => Promise.resolve(ko) });
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  },
  VRSound: { duck: on => duckCalls.push(!!on) },
  TCG: { get voiceActive() { return charVoiceActive; } },
  addEventListener: () => {},
  setTimeout: (fn) => { fn(); return 1; },
  clearTimeout: () => {},
  VR_SWEEPING: false,
  TCG_FAST: false,
};
win.window = win;
vm.runInNewContext(voiceSrc, win);

const Ann = win.VRAnnouncer;
assert.ok(Ann, 'window.VRAnnouncer must be defined');
assert.equal(Ann.RATE, 1, 'Announcer RATE must be 1.0');

// 2a. 모든 44키가 GROUPS에 빠짐없이 포함되었는지 확인
const groupKeys = Object.values(Ann.GROUPS).flatMap(g => g.keys).sort();
assert.deepEqual(groupKeys, [...keys].sort(), 'VRAnnouncer.GROUPS must cover all 44 keys exactly');

// 2b. 모든 32개 그룹이 실제 게임 JS 코드에서 호출되는지 확인
const jsFiles = ['js/game.js', 'js/story.js', 'js/pvp.js', 'js/raid.js', 'js/war.js', 'js/quest.js', 'js/gear.js'];
const allJs = jsFiles.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
for (const g of Object.keys(Ann.GROUPS)) {
  const isSummon = /^summon_(sr|ur|mr|lr)$/.test(g);
  const found = allJs.includes(`'${g}'`) || allJs.includes(`"${g}"`) || (isSummon && allJs.includes("'summon_' + k"));
  assert.ok(found, `Announcer group '${g}' is not hooked in game JS!`);
}

// 2c. 1.0배속, 볼륨, 언어 경로, 덕킹, 자막 검증
await Ann.loadSub();
const k1 = Ann.play('battle_start');
assert.ok(k1 && k1.startsWith('battle_start_'), 'battle_start should play');
const a1 = audioInstances[audioInstances.length - 1];
assert.equal(a1.playbackRate, 1, 'playbackRate must stay 1.0');
assert.equal(a1.volume, 0.75, 'volume should follow vrTcgVoiceVol');
assert.equal(a1.src, `data/voice/announcer/en/${k1}.mp3`);
assert.equal(Ann.active, true, 'announcer should be active');
assert.equal(duckCalls[duckCalls.length - 1], true, 'BGM should duck when announcer plays');

// 2d. 우선순위: 재생 중 Priority 1(critical)은 끼어들지 못함, Priority 3(boss_appear)은 즉시 끼어듦
const blocked = Ann.play('critical');
assert.equal(blocked, null, 'Priority 1 must not interrupt active Priority 2 announcer');
const kBoss = Ann.play('boss_appear');
assert.ok(kBoss && kBoss.startsWith('boss_appear_'), 'Priority 3 must interrupt active announcer');
assert.equal(a1.paused, true, 'previous announcer should pause on higher-prio interrupt');

// 2e. 덕킹 공유: 캐릭터 보이스가 활성 상태면 아나운서 종료 후에도 덕킹 유지
charVoiceActive = 1;
duckCalls = [];
Ann.stop();
assert.equal(duckCalls[duckCalls.length - 1], true, 'BGM must stay ducked while character voice is active');
charVoiceActive = 0;
Ann.play('victory');
duckCalls = [];
Ann.stop();
assert.equal(duckCalls[duckCalls.length - 1], false, 'BGM must unduck when both voices are inactive');

// 2f. 무음 가드: SWEEPING / SKIP / voiceOn=0
win.VR_SWEEPING = true;
assert.equal(Ann.play('victory'), null, 'must stay silent during SWEEPING');
win.VR_SWEEPING = false;
let skipOn = true;
Ann.setSkipCheck(() => skipOn);
assert.equal(Ann.play('victory'), null, 'must stay silent during SKIP');
skipOn = false;
store.set('vrTcgVoiceOn', '0');
assert.equal(Ann.play('victory'), null, 'must stay silent when vrTcgVoiceOn=0');
store.set('vrTcgVoiceOn', '1');

// 2g. 변주 연속 중복 방지
Ann.resetState();
let prev = null;
for (let i = 0; i < 12; i++) {
  fakeNow += 5000;
  const k = Ann.play('victory', { force: true });
  assert.notEqual(k, prev, `variant repeated consecutively: ${k}`);
  prev = k;
  Ann.stop();
}

// 2h. 일본어 전환 시 ja 경로 사용
await win.VRVoice.setLang('ja');
fakeNow += 5000;
const kJa = Ann.play('comeback');
assert.equal(kJa, 'comeback_1');
assert.equal(audioInstances[audioInstances.length - 1].src, 'data/voice/announcer/ja/comeback_1.mp3');


// 3. 여성 아나운서 44키(88 MP3) 무결성 + 남/여 전환
const femDir = path.join(root, 'data/voice/announcer_female');
for (const lang of ['en', 'ja']) {
  const files = fs.readdirSync(path.join(femDir, lang)).filter(f => f.endsWith('.mp3')).sort();
  assert.deepEqual(files, fs.readdirSync(path.join(annDir, lang)).filter(f => f.endsWith('.mp3')).sort(), `female ${lang} keys must match male`);
  assert.equal(files.length, 44);
  for (const k of keys) {
    const fp = path.join(femDir, lang, `${k}.mp3`);
    assert.ok(fs.statSync(fp).size > 2000, `too small female MP3: ${lang}/${k}.mp3`);
    assert.ok(Array.isArray(ko.df?.[k]) && ko.df[k].length === 2 && ko.df[k][0] > 0 && ko.df[k][1] > 0, `missing female duration df for ${k}`);
  }
}
const sizes = JSON.parse(fs.readFileSync(path.join(root, 'worker/media-sizes.json'), 'utf8'));
for (const lang of ['en', 'ja']) for (const k of keys) {
  const p = `/data/voice/announcer_female/${lang}/${k}.mp3`;
  assert.equal(sizes[p], fs.statSync(path.join(root, p)).size, `media-sizes stale for ${p}`);
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.match(html, /data-ann-gender="male">남성</, 'settings must offer 남성');
assert.match(html, /data-ann-gender="female">여성</, 'settings must offer 여성');
assert.match(fs.readFileSync(path.join(root, 'js/game.js'), 'utf8'), /A\.setGender\(b\.dataset\.annGender\)/, 'settings must wire announcer gender');
assert.equal(Ann.gender, 'male', 'default announcer gender must be male');

// 3a. 여성 전환 → female 경로, 저장
Ann.resetState();
assert.equal(Ann.setGender('female'), 'female');
assert.equal(store.get('vrTcgAnnouncerVoice'), 'female');
await win.VRVoice.setLang('en');
fakeNow += 5000;
const kF = Ann.play('battle_start_1', { force: true });
assert.equal(kF, 'battle_start_1');
assert.equal(audioInstances[audioInstances.length - 1].src, 'data/voice/announcer_female/en/battle_start_1.mp3');
Ann.stop();
await win.VRVoice.setLang('ja');
fakeNow += 5000;
Ann.play('victory_1', { force: true });
assert.equal(audioInstances[audioInstances.length - 1].src, 'data/voice/announcer_female/ja/victory_1.mp3');
Ann.stop();

// 3b. 여성에서도 보이스 OFF·SKIP·소탕 무음 유지
store.set('vrTcgVoiceOn', '0');
assert.equal(Ann.play('victory'), null, 'female must stay silent when vrTcgVoiceOn=0');
assert.equal(Ann.preview(), null, 'preview must stay silent when voice is off');
store.set('vrTcgVoiceOn', '1');
win.VR_SWEEPING = true;
assert.equal(Ann.play('victory'), null, 'female must stay silent during SWEEPING');
win.VR_SWEEPING = false;
const kPrev = Ann.preview();
assert.equal(kPrev, 'battle_start_1', 'preview plays battle_start_1 when voice is on');
assert.equal(audioInstances[audioInstances.length - 1].src, 'data/voice/announcer_female/ja/battle_start_1.mp3');
Ann.stop();

// 3c. 남성 복귀 → 기존 경로
assert.equal(Ann.setGender('male'), 'male');
assert.equal(store.get('vrTcgAnnouncerVoice'), 'male');
await win.VRVoice.setLang('en');
fakeNow += 5000;
Ann.play('comeback_1', { force: true });
assert.equal(audioInstances[audioInstances.length - 1].src, 'data/voice/announcer/en/comeback_1.mp3');
Ann.stop();
assert.equal(Ann.setGender('bogus'), 'male', 'invalid gender falls back to male');

// 3d. 저장된 여성 설정으로 새로 로드하면 여성으로 시작
{
  store.set('vrTcgAnnouncerVoice', 'female');
  const w2 = { ...win, localStorage: win.localStorage };
  w2.window = w2;
  vm.runInNewContext(voiceSrc, w2);
  assert.equal(w2.VRAnnouncer.gender, 'female', 'saved female setting must persist across reload');
  store.set('vrTcgAnnouncerVoice', 'male');
}

console.log(`아나운서 보이스 검증 완료: 남성 44키(88 MP3) + 여성 44키(88 MP3) · 32그룹 훅 · 1.0x/덕킹/자막/우선순위/무음가드/언어전환/남녀전환 전부 OK`);
