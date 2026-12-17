// 2-8 「이상한 여인」: 보유하지 않은 필수 카드(게스트 김신현 10062)를 화면은 리더 카드 레벨로, 서버 스냅샷은 플레이어 레벨로 싸워서
// v7 재계산이 '패배'(incomplete)로 끝나던 문제. 화면 전투는 서버 스냅샷 레벨을 쓴다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { verifyDirect } from '../supabase/functions/story-direct-verify-v7/engine.mjs';
const rd = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const story = rd('../js/story.js');
// 1) 게스트 기본 레벨 = 플레이어 레벨 (서버 battle_session_start_v2 의 lv 와 같음)
assert.match(story, /const plv = serverMode \? \+\(window\.VRPlayer\?\.now\?\.\(\)\?\.level \|\| 0\) : 0;/);
// 2) 전투 카드는 서버 스냅샷 레벨로 (boosted 전에)
assert.match(story, /const snapLv = new Map\(\(serverMode && Array\.isArray\(storySession\?\.snapshot\?\.cards\)/);
assert.match(story, /\.map\(atSnap\)\.map\(o => gearOn\(mul\(\{ \.\.\.boosted\(o\)/);
// 디버그 91b: 게스트 = 스테이지가 정한 레벨(fixedLevel/loanLevel/levels)이 있으면 그 레벨, 없으면 플레이어 레벨(lv), 단 등급 한도 레벨까지
const sql = rd('../supabase/security_phase2_clears.sql');
assert.match(sql, /debug 91b: story guest card level/);
assert.match(sql, /\(pp->'levels'->>cid\)::int,greatest\(1,least\(lv,public\._story_cap\(/);
assert.doesNotMatch(sql, /story floorLv \(js\/story\.js partyOf\)/);
// 게스트 기본 레벨은 등급 한도 레벨을 넘지 않음
assert.match(story, /g\.level = Math\.max\(1, Math\.min\(lvCap\(g\), plv > 0/);
// 보유 필수 카드는 시트 레벨로 올리지 않음
assert.doesNotMatch(story, /floorLv\(/);

// 3) 엔진: 같은 행동 기록이라도 게스트 레벨이 다르면 결과가 갈림 → 레벨을 맞추면 같음
const html = rd('../index.html'), ctx = vm.createContext({ window: {} });
for (const [, p] of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) vm.runInContext(rd('../' + p), ctx);
const b = ctx.window.STORY_DATA.chapters.find(c => c.id === 2), o = b.byRoute['10081'];
const stage = JSON.parse(JSON.stringify({ ...b.phases.find(p => p.no === 8), ...o.phases[8] })); delete stage.lines;
assert.deepEqual(stage.party.forced, ['10081', '10062']);
const session = (lv62, seed) => ({ mode: 'story', target: '2:8', seed, snapshot: { stage, mana: Number(stage.mana), leader: 'u10081',
  cards: [{ uid: 'u10081', id: '10081', level: 40, boost: {}, ex: 0, exb: 0 }, { uid: 'guest:10062', id: '10062', guest: true, level: lv62 }] } });
const run = (s, a) => { try { return verifyDirect(s, a); } catch (e) { return { err: e.message }; } };
const skills = JSON.parse(rd('../data/skills.json'));
function play(lv62, seed) {   // 탐욕 플레이: 소환 → 스킬/공격 → 턴 종료. 서버 엔진으로 유효한 행동만 기록
  const s = session(lv62, seed), acts = [];
  const add = a => { const r = run(s, [...acts, a]); if (r.err) return null; acts.push(a); return r; };
  for (let t = 1; t <= 20; t++) {
    for (const id of ['10081', '10062']) add({ t, k: 'summon', id });
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 5; i++) {
      const r = run(s, acts); if (r.win || !r.debug) return { acts, r };
      const u = r.debug.me.units[i]; if (!u) continue;
      if ((skills[u.id] || []).filter(x => x.mode === 'active' && x.name !== '우습네요').some(sk => add({ t, k: 'skill', i, s: sk.name }))) continue;   // 12/14: 김신현 [우습네요](흡혈 도발)는 빼고 — 쓰면 게스트 레벨과 상관없이 이겨 레벨 차이 검사가 안 됨
      r.debug.ai.units.some((f, g) => f.hp > 0 && add({ t, k: 'atk', i, g }));
    }
    const r = run(s, acts); if (r.win) return { acts, r };
    const e = add({ t, k: 'end' }); if (!e || e.win || (e.reason && e.reason !== 'incomplete')) return { acts, r: e || run(s, acts) };
  }
  return { acts, r: run(s, acts) };
}
const c = play(70, 8);
assert.equal(c.r.win, true, 'client-side fight (guest Lv70) wins');
assert.notEqual(run(session(20, 8), c.acts).win, true, 'server snapshot at another guest level does not reproduce the win');
assert.equal(run(session(70, 8), c.acts).win, true, 'same snapshot level reproduces the win');
console.log('story guest level parity ok');
