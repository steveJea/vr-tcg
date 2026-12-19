// 12/15 아케이드 전용 신규 캐릭터 43명 (10556~10598): node tools/test_arcade_chars1215.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, refreshAll, useSkill, TURN, ACTIVE } from '../js/skills.js';
import { createArcade, arcadePool } from '../js/arcade-core.js';
import { verifyBattle } from '../supabase/functions/_shared/arcade-engine-v5.mjs';
import { fixture } from './phase5_fixture.mjs';
import { KILL_FX_SKILL } from '../js/kill-fx.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const base = parseCSV(rd('data/cards.csv')), npc = parseCSV(rd('data/npc_cards.csv')), extra = parseCSV(rd('data/arcade_cards.csv'));
const SK = JSON.parse(rd('data/skills.json')), ASK = JSON.parse(rd('data/arcade_skills.json')), combos = JSON.parse(rd('data/combos.json'));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const IDS = Array.from({ length: 43 }, (_, i) => String(10556 + i));

// ---- 데이터 ----
ok(extra.length === 43 && extra.every((c, i) => c.id === IDS[i]), '아케이드 신규 카드 43장 10556~10598');
ok(extra.every(c => !c.npc && c.HP > 0 && c.cost > 0 && c.power > 0 && ['MALE', 'FEMALE'].includes(c.gender)), '필수 값 · NPC 칸 비어 있음');
ok(extra.every(c => !base.some(b => b.id === c.id) && !npc.some(b => b.id === c.id) && !SK[c.id]), '일반 카드·NPC·skills.json 에는 없음 (인재 소환·탑·스토리·도감에 안 나옴)');
ok(extra.every(c => Number(c.age) === 0 || Number(c.age) >= 18), '나이 18세 미만 없음');
const nSk = Object.values(ASK).reduce((a, v) => a + v.length, 0);
ok(Object.keys(ASK).length === 41 && nSk === 69 && Object.keys(ASK).every(id => IDS.includes(id)), '스킬 69개 (41명)');
ok(Object.entries(ASK).every(([id, v]) => v.every((s, i) => s.fx === id + '_' + (i + 1) + '.webp' && existsSync(new URL('../data/fx/' + s.fx, import.meta.url)))), '스킬 연출 그림 전부 있음');
ok(IDS.every(id => existsSync(new URL('../data/fx/' + id + '_0.webp', import.meta.url))), '등장 연출(_0) 그림 43장');
// 등장 컷인: 전용 등장 그림(data/fx/<id>_0.webp)을 events.json entry.fx 에 등록해야 등급과 상관없이 전용 그림으로 뜬다 (12/15 누락 수정)
const EFX = new Set((JSON.parse(rd('data/events.json')).entry?.fx || []).map(String));
ok(IDS.every(id => EFX.has(id)), '등장 컷인 목록(events.json entry.fx)에 43명 등록');
ok(IDS.every(id => statSync(new URL('../data/fx/' + id + '_0.webp', import.meta.url)).size <= 100 * 1024), '등장 연출 그림 100KB 이하');
ok(IDS.every(id => existsSync(new URL('../img/npc/' + id + '.webp', import.meta.url)) && existsSync(new URL('../img/thumb/' + id + '.webp', import.meta.url))), '카드 그림 · 썸네일 43장');
ok(IDS.every(id => statSync(new URL('../img/npc/' + id + '.webp', import.meta.url)).size <= 100000), '카드 그림 100KB 이하');
const fb = rd('js/img-fallback.js');
ok(IDS.every(id => fb.includes(id + ',') || fb.includes(id + "'")) && IDS.every(id => fb.includes("'" + id + "'")), '그림 대체 경로 표에 등록');
ok(Object.entries(KILL_FX_SKILL).filter(([id]) => IDS.includes(id)).length === 16, '피니시 스타일 16명');

// ---- 전투 규칙: 모든 액티브 구현 · 실행 ----
const pool = [...arcadePool(base), ...extra];
setCardPool(pool); setSkillData({ ...SK, ...ASK }, combos);
let EV = []; setEmitter(e => EV.push(e)); let R = 0.5; setRng(() => R);
{ const miss = Object.values(ASK).flatMap(v => v.filter(s => s.mode === 'active' && !ACTIVE[s.name]).map(s => s.card + ':' + s.name)); ok(!miss.length, '액티브 전부 구현 ' + miss.join(', ')); }
const M = base.find(c => c.gender === 'MALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS'), F = base.find(c => c.gender === 'FEMALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
function fresh(card, foes = [M, F], allies = [F]) {
  const A = { name: 'A', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A); TURN.p = A;
  const u = placeUnit(A, card, makeUnit); u.level = 10; u.mp = 999; u.canAttack = true;
  const as = allies.map(c => { const a = placeUnit(A, c, makeUnit); a.level = 10; return a; });
  const fs = foes.map(c => { const t = placeUnit(B, { ...c, HP: 99999 }, makeUnit); t.level = 10; return t; }); refreshAll(A); refreshAll(B);
  EV = []; return { A, B, u, fs, as };
}
{ const bad = [];
  for (const c of extra) for (const s of (ASK[c.id] || [])) { if (s.mode !== 'active') continue; const g = fresh(c); g.u.canAttack = true; g.u.mp = 999; g.u.cd = {}; try { const r = useSkill(g.u, g.u.sk.find(x => x.name === s.name)); if (!r.ok) bad.push(c.name + ':' + s.name + '(' + r.reason + ')'); } catch (e) { bad.push(c.name + ':' + s.name + ' ' + e.message); } }
  ok(!bad.length, '신규 캐릭터 액티브 69개 중 실제 사용 가능 ' + bad.join(', ')); }
{ R = 0; const g = fresh(extra.find(c => c.name === '박하나')); const r = useSkill(g.u, g.u.sk[0]); ok(r.ok && g.fs.every(t => t.st.freeze) && g.fs.every(t => t.maxHp - t.hp > 0), '박하나: 10% 1회 타격 + 40% 동결 (시트 12/15)');
  R = 0.99; const h = fresh(extra.find(c => c.name === '박하나')); useSkill(h.u, h.u.sk[0]); ok(h.fs.every(t => !t.st.freeze && !t.st.dot), '박하나: 확률 밖이면 상태이상 없음 (중독 아님)'); R = 0.5; }

// ---- 아케이드 엔진: 새 카드가 덱에 나오고, 브라우저·서버 재생이 같다 ----
const opts = { grades: null, turns: 40, clearFirst: false };
{ let seen = new Set(); for (let seed = 1; seed <= 60; seed++) { const c = createArcade(seed, opts, pool); for (const p of [c.state.me, c.state.ai]) for (const x of [...p.deck, ...p.hand]) if (IDS.includes(String(x.id))) seen.add(String(x.id)); }
  ok(seen.size >= 15, '아케이드 덱에 신규 카드가 나옴 (60판 중 ' + seen.size + '종)'); }
{ let n = 0, skills = 0; for (let seed = 101; seed <= 130; seed++) { const f = fixture(seed, opts); n++; assert.deepEqual(verifyBattle(f, f.actions), f.result, 'seed ' + seed + ' 브라우저·서버 재생 불일치'); }
  ok(n === 30, '아케이드 30판 브라우저·서버 재생 일치'); }
{ // 신규 카드가 실제로 스킬을 쓰는 판이 있는지 (AI 가 둔 수를 그대로 실행)
  let used = 0; const names = new Set();
  for (let seed = 301; seed <= 360; seed++) { const c = createArcade(seed, opts, pool); let n = 0;
    while (!c.result) { if (++n > 5000) throw Error('loop'); if (c.nextWho) c.begin(c.nextWho); if (c.result) break; const who = c.state.turn;
      for (const a of c.plan(who)) { if (c.result) break; if (a.k === 'skill') { const id = String(c.state[who].field[a.i]?.card?.id ?? ''); if (IDS.includes(id)) { used++; names.add(a.s); } } c.act(a, who); } } }
  ok(used >= 10, '신규 카드가 실제로 스킬을 씀 (60판 중 ' + used + '번 · ' + names.size + '종)'); }
if (fails) { console.log(fails + ' FAIL'); process.exit(1); }
console.log('arcade chars 1215 OK');
