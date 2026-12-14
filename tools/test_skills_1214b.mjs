// 12/14 후속: splash→shatter · 강준식 지속 · 진하린/장은비 대신 맞기 70% · THE HERMIT 즉사 검사 (면역·불사 무시로 변경): node tools/test_skills_1214b.mjs
import { readFileSync } from 'fs';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, refreshAll, useSkill, TURN, addStatus, redirectAttack, onLevelChange } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool, resolveAttack } from '../js/rules.js';
import { skillKillKind } from '../js/kill-fx.js';
const rd = f => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
const pool = [...parseCSV(rd('cards.csv')), ...parseCSV(rd('npc_cards.csv'))];
const SK = JSON.parse(rd('skills.json'));
const NEW = JSON.parse(readFileSync(new URL('./fixtures/skills_1214_newchars.json', import.meta.url), 'utf8')).cards;
const SKX = { ...SK }; for (const c of NEW) SKX[c.id] = c.skills;
setCardPool(pool); setSkillData(SKX, JSON.parse(rd('combos.json'))); setEmitter(() => {});
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const C = id => pool.find(c => String(c.id) === String(id));
let R = 0.5; setRng(() => R);
const M = pool.find(c => c.gender === 'MALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
const NC = name => ({ ...M, id: NEW.find(x => x.name === name).id, name });
function fresh(card, foes = [M], allies = []) {
  const A = { name: 'A', hp: 99999, maxHp: 99999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 99999, maxHp: 99999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A); TURN.p = A;
  const u = placeUnit(A, typeof card === 'string' ? C(card) : card, makeUnit); u.level = 10; onLevelChange(u); u.canAttack = true;
  const as = allies.map(c => { const a = placeUnit(A, typeof c === 'string' ? C(c) : c, makeUnit); a.level = 10; return a; });
  const fs = foes.map(c => { const t = placeUnit(B, { ...c, HP: 99999 }, makeUnit); t.level = 10; return t; });
  refreshAll(A); refreshAll(B); return { A, B, u, fs, as };
}
const use = (u, name) => { u.canAttack = true; u.mp = 999; u.cd = {}; return useSkill(u, u.sk.find(s => s.name === name)); };

for (const [id, i] of [['10053', 0], ['10053', 2], ['10054', 2], ['10060', 0], ['10060', 2]]) ok(skillKillKind({ card: { id }, sk: SK[id] }, SK[id][i]) === 'shatter', id + ' S' + (+i + 1) + ' shatter');

{ const g = fresh(NC('강준식'), [M], [M]); const a = g.as[0]; use(g.u, '우리 이거 교환할까요?');
  ok(a.st['우리 이거 교환할까요?']?.t === 3 && a.st.endure?.t === 2, '강준식: 공방 2턴, 불사 1턴');
  const round = () => { turnEnd(g.A); TURN.p = g.B; turnStart(g.B); turnEnd(g.B); TURN.p = g.A; turnStart(g.A); };
  turnEnd(g.A); ok(a.st.endure && a.st['우리 이거 교환할까요?'], '강준식: 쓴 턴이 끝날 때는 둘 다 유지');
  TURN.p = g.B; turnStart(g.B); turnEnd(g.B); TURN.p = g.A; turnStart(g.A); turnEnd(g.A);
  ok(!a.st.endure && a.st['우리 이거 교환할까요?'], '강준식: 다음 내 턴이 끝나면 불사 끝, 공방은 유지');
  round();
  ok(!a.st['우리 이거 교환할까요?'], '강준식: 그다음 내 턴이 끝나면 공방 끝'); }

{ const g = fresh('10399', [M], ['10442']); const hw = g.as[0]; hw.level = 10; onLevelChange(g.u);
  const rd = redirectAttack(g.fs[0], hw); ok(rd.target === g.u && rd.ratio === 0.7 && !rd.noCounter, '진하린: 한겨울 대신 맞기 ratio=' + rd.ratio + ', 반격 ' + !rd.noCounter);
  const h1 = fresh(NC('장은비'), [M], [{ ...M, name: '장호' }]);
  const rd2 = redirectAttack(h1.fs[0], h1.as[0]); ok(rd2.target === h1.u && rd2.ratio === 0.7 && !rd2.noCounter, '장은비: 장호 대신 맞기 ratio=' + rd2.ratio);
  const hit = guard => { const x = fresh('10399', [M], ['10442']); const atk = x.fs[0]; atk.canAttack = true; TURN.p = x.B;
    const tgt = guard ? x.as[0] : x.u; const d0 = tgt.hp; resolveAttack(x.B, x.A, atk, tgt); return { dmg: d0 - tgt.hp, x }; };
  const a1 = hit(true), a2 = hit(false);
  const gd = a1.x.u.maxHp - a1.x.u.hp; ok(a1.x.as[0].hp === a1.x.as[0].maxHp && gd > 0 && Math.abs(gd / a2.dmg - 0.7) < 0.06, '진하린: 대신 맞은 피해 ' + gd + ' ≈ 직접 ' + a2.dmg + '의 70%'); }

const LO = pool.find(c => (c.cost || 0) <= 45 && c.HP > 0);
const hermit = mut => { const g = fresh(NC('김도현'), [LO]); const t = g.fs[0]; mut?.(t); use(g.u, 'THE HERMIT'); return g.B.field.includes(t); };
ok(!hermit(), 'HERMIT: 보통 대상 즉사');
ok(!hermit(t => addStatus(t, 'immune', 2, {}, 'immune')), 'HERMIT: 피해 면역이어도 즉사 (12/14 즉사 통일)');
ok(!hermit(t => addStatus(t, 'endure', 1, {}, 'endure')), 'HERMIT: 불사여도 즉사 (12/14 즉사 통일)');
ok(!hermit(t => { addStatus(t, 'immune', 2, {}, 'immune'); delete t.st.immune; }), 'HERMIT: 피해 면역이 해제되면 즉사');
ok(!hermit(t => { addStatus(t, 'endure', 1, {}, 'endure'); delete t.st.endure; }), 'HERMIT: 불사가 해제되면 즉사');

if (fails) { console.log(fails + ' FAIL'); process.exit(1); } else console.log('all ok');
