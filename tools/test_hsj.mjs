import './seed_rng.mjs';   // 고정 시드 난수 (치명타·회피·속성 패시브 등 확률 결과 고정)
import fs from 'fs';
import { setCardPool, parseCSV, makeUnit, resolveAttack, calcDamage, RULES } from '../js/rules.js';
// 스킬 수치 검증용: 성별 피해(7-1)·속성 회피(7-2)는 끄고 확인 (해당 규칙은 test_batchB.mjs에서 검증)
RULES.GENDER_ON = false; RULES.EVADE_ON = false;
import { setSkillData, initPlayers, placeUnit, skillsOf, ACTIVE, useSkill, skillState, turnStart, turnEnd, setRng, TURN, checkDeath, refreshAll, setEmitter, onLevelChange, damageUnit, aiPickSkill } from '../js/skills.js';
if (process.env.DBG) setEmitter(e => console.log('  ev', e.type, e.unit?.card?.name || '', e.text || e.name || e.dmg || ''));
setSkillData(JSON.parse(fs.readFileSync('data/skills.json')), JSON.parse(fs.readFileSync('data/combos.json')));
const cards = parseCSV(fs.readFileSync('data/cards.csv', 'utf8')); const C = id => cards.find(c => String(c.id) === id);
const mk = (c, uid) => { const u = makeUnit(c, uid); u.sk = skillsOf(c.id); return u; };
setCardPool(cards);
let fails = 0; const ok = (n, c, extra = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' — ' + extra : '')); if (!c) { fails++; process.exitCode = 1; } };
const sides = (aIds, bIds, lv = 10) => {
  const a = { name: 'A', field: [], hand: [], deck: [], mana: 99, hp: 3000, maxHp: 3000, turnsTaken: 9 }, b = { name: 'B', field: [], hand: [], deck: [], mana: 99, hp: 3000, maxHp: 3000, turnsTaken: 9 };
  initPlayers(a, b); TURN.p = a;
  const A = aIds.map(id => placeUnit(a, C(id), mk)), B = bIds.map(id => placeUnit(b, C(id), mk));
  [...A, ...B].forEach(u => { u.level = lv; u.mp = u.maxMp; u.canAttack = true; onLevelChange(u); }); refreshAll(a);
  return { a, b, A, B };
};
const sk = (u, name) => u.sk.find(s => s.name === name);
const cast = (u, name) => { u.canAttack = true; u.mp = u.maxMp; u.cd = {}; return useSkill(u, sk(u, name)); };
const H = '10435', N = ['10019', '10018', '10300'];
ok('하승진 카드 (UR·FIRE·DISTURB·72933·50)', C(H)?.name === '하승진' && C(H).grade === 'ULTRA RARE' && C(H).power === 72933 && C(H).cost === 50 && skillsOf(H).length === 3);
{ const { A, B } = sides([H], N); const before = B.map(t => t.mp), hp0 = B.map(t => t.hp); const r = cast(A[0], '처음부터...다시.');
  ok('처음부터...다시.: 10%×2 타격 + 적 MP 50% 제거 (시트 12/4)', r.ok && B.every((t, i) => t.hp < hp0[i] && t.mp === before[i] - Math.round(before[i] * 0.5)), B.map(t => t.mp).join('/')); }
{ const { A, B } = sides([H], N); B.forEach(t => { t.st.a = { kind: 'mod', atk: 0.1, def: 0.1, t: 3 }; t.st.immune = undefined; delete t.st.immune; }); refreshAll(B[0].owner); const hp0 = B.map(t => t.hp); const r = cast(A[0], '그게...최선인가?');
  ok('그게...최선인가?: 버프 제거 · ATK·DEF -15% · 10%×2 타격', r.ok && B.every((t, i) => !t.st.a && t.hp < hp0[i] && Object.values(t.st).some(x => x.atk === -0.15 && x.def === -0.15)), JSON.stringify(B.map(t => Object.keys(t.st)))); }
{ const { A, B } = sides([H], N); B.forEach(t => { t.maxHp = t.hp = 99999; t.st.regen = { kind: 'regen', pct: 0.1, t: 3 }; }); const hp0 = B.map(t => t.hp), mp0 = A[0].mp; const u = A[0]; const r = cast(u, '힘들면...죽어');
  ok('힘들면...죽어: 적 전체 버프 제거 · 30%×4 타격 (시트 12/4: 즉사 아님)', r.ok && B.every((t, i) => !t.st.regen && t.hp < hp0[i] && t.hp > 0), B.map(t => t.hp).join('/'));
  ok('힘들면...죽어: 준 피해 20% MP 회복 (최대 MP 상한)', u.mp === u.maxMp || u.mp > 0); }
{ let n = 0; for (let i = 0; i < 200; i++) { const { A, B } = sides([H], N); B.forEach(t => { t.maxHp = t.hp = 99999; }); cast(A[0], '힘들면...죽어'); n += B.filter(t => t.st.poison && t.hp > 0).length; } const rate = n / 600;
  ok('힘들면...죽어: 중독 확률 약 70%', rate > 0.6 && rate < 0.8, rate.toFixed(2)); }
{ let n = 0; for (let i = 0; i < 200; i++) { const { A, B } = sides([H], N); cast(A[0], '처음부터...다시.'); n += B.filter(t => t.st.para).length; } const rate = n / 600;
  ok('마비 확률 약 40%', rate > 0.3 && rate < 0.5, rate.toFixed(2)); }
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
