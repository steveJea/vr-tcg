// 12/14 즉사 규칙 통일: 모든 즉사는 불사·피해 면역 등 버프 무시. 스토리 보스 '쓰러지지 않음'은 유지. node tools/test_instakill_1214.mjs
import { readFileSync } from 'fs';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, refreshAll, useSkill, TURN, addStatus, onLevelChange } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
const rd = f => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
const pool = [...parseCSV(rd('cards.csv')), ...parseCSV(rd('npc_cards.csv'))];
const SK = JSON.parse(rd('skills.json'));
const NEW = JSON.parse(readFileSync(new URL('./fixtures/skills_1214_newchars.json', import.meta.url), 'utf8')).cards;
for (const c of NEW) SK[c.id] = c.skills;
setCardPool(pool); setSkillData(SK, JSON.parse(rd('combos.json'))); setEmitter(() => {});
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const C = id => pool.find(c => String(c.id) === String(id));
const owner = name => { for (const [id, arr] of Object.entries(SK)) if (arr.some(s => s.name === name) && (C(id) || NEW.some(c => c.id === id))) return id; };
const M = pool.find(c => c.gender === 'MALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
const NC = name => ({ ...M, id: NEW.find(x => x.name === name).id, name });
const cardOf = id => C(id) || NC(NEW.find(c => c.id === id).name);
function fresh(card, foes) {
  const A = { name: 'A', hp: 99999, maxHp: 99999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 99999, maxHp: 99999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A); TURN.p = A;
  const u = placeUnit(A, typeof card === 'string' ? cardOf(card) : card, makeUnit); u.level = 80; onLevelChange(u); u.canAttack = true; u.mp = 9999;
  const fs = foes.map(c => { const t = placeUnit(B, { ...c, HP: 99999 }, makeUnit); t.level = 10; return t; });
  refreshAll(A); refreshAll(B); return { A, B, u, fs };
}
const use = (u, name) => { u.canAttack = true; u.mp = 9999; u.cd = {}; return useSkill(u, u.sk.find(s => s.name === name)); };
const alive = (g, t) => g.B.field.includes(t);
const HI = pool.find(c => (c.cost || 0) >= 53 && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
const LO = pool.find(c => (c.cost || 0) <= 45 && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
const LOCOST = [...pool].filter(c => c.HP > 0).sort((a, b) => a.cost - b.cost)[0];
const REFL = id => (SK[id] || []).some(s => ['뭐하는 건디...', '시도는 좋았어요'].includes(s.name));
const HICOST = [...pool].filter(c => c.HP > 0 && !REFL(c.id)).sort((a, b) => b.cost - a.cost)[0];
for (const n of ['러시안룰렛', 'Maledictio vel benedictio', '마지막 대답', '존재의 증명', '아니야. 그냥 사라지자.', '이게...되네요?', '있으면 안 되잖아?']) console.log('  ', n, '→', owner(n), cardOf(owner(n))?.name);

const cases = {
  immune: t => addStatus(t, 'immune', 3, {}, 'immune'),
  endure: t => addStatus(t, 'endure', 3, {}, 'endure'),
};
// 러시안룰렛: 코스트 최저
{ const id = owner('러시안룰렛');
  const run = mut => { setRng(() => 0); const g = fresh(id, [LOCOST, HICOST]); const t = g.fs[0]; mut?.(t); use(g.u, '러시안룰렛'); return alive(g, t); };
  ok(!run(), '러시안룰렛: 보통 즉사');
  ok(!run(cases.immune), '러시안룰렛: 피해 면역이어도 즉사');
  ok(!run(cases.endure), '러시안룰렛: 불사여도 즉사');
  ok(!run(t => { cases.immune(t); delete t.st.immune; }) && !run(t => { cases.endure(t); delete t.st.endure; }), '러시안룰렛: 해제되면 즉사');
  const sig = setRng(() => 0); void sig;
}
// Maledictio: 코스트 53+ 40%
{ const id = owner('Maledictio vel benedictio');
  const run = mut => { setRng(() => 0); const g = fresh(id, [HI]); const t = g.fs[0]; mut?.(t); use(g.u, 'Maledictio vel benedictio'); return alive(g, t); };
  ok(!run(), 'Maledictio: 보통 즉사');
  ok(!run(cases.immune), 'Maledictio: 피해 면역이어도 즉사');
  ok(!run(cases.endure), 'Maledictio: 불사여도 즉사');
  ok(!run(t => { cases.immune(t); delete t.st.immune; }), 'Maledictio: 면역 해제되면 즉사');
}
// 마지막 대답: 2% 즉사, 코스트 최고
{ const id = owner('마지막 대답');
  const run = mut => { setRng(() => 0); const g = fresh(id, [HICOST, LOCOST]); const t = g.fs[0]; mut?.(t); use(g.u, '마지막 대답'); return alive(g, t); };
  ok(!run(), '마지막 대답: 보통 즉사');
  ok(!run(cases.immune), '마지막 대답: 피해 면역이어도 즉사');
  ok(!run(cases.endure), '마지막 대답: 불사여도 즉사');
  ok(!run(t => { cases.endure(t); delete t.st.endure; }), '마지막 대답: 불사 해제되면 즉사');
}
// 존재의 증명: 다음 턴 시작, HP 80% 미만 즉사 / 이상이면 최대 HP 80% 제거
{ const id = '10062';
  const run = (mut, ratio = 0.5) => { setRng(() => 0.5); const g = fresh(id, [M]); const t = g.fs[0]; t.hp = Math.round(t.maxHp * ratio); mut?.(t); use(g.u, '존재의 증명'); turnEnd(g.A); TURN.p = g.B; turnStart(g.B); return { alive: alive(g, t), hp: t.hp, max: t.maxHp }; };
  ok(!run().alive, '존재의 증명: HP 50% 대상 즉사');
  ok(!run(cases.immune).alive, '존재의 증명: 피해 면역이어도 즉사');
  ok(!run(cases.endure).alive, '존재의 증명: 불사여도 즉사');
  ok(!run(t => { cases.immune(t); delete t.st.immune; }).alive, '존재의 증명: 면역 해제되면 즉사');
  const a = run(cases.immune, 1), b = run(null, 1);
  ok(a.alive && a.hp === a.max && b.hp === b.max - Math.round(b.max * 0.8), '존재의 증명: 80% 제거는 피해 → 면역이면 그대로, 아니면 80% 제거 (' + a.hp + '/' + b.hp + ')');
}
// THE HERMIT
{ const run = mut => { setRng(() => 0.5); const g = fresh(NC('김도현'), [LO]); const t = g.fs[0]; mut?.(t); use(g.u, 'THE HERMIT'); return alive(g, t); };
  ok(!run() && !run(cases.immune) && !run(cases.endure), 'THE HERMIT: 면역·불사여도 즉사');
}
// 예외: 면역·불사 무시
for (const [name, foe] of [['아니야. 그냥 사라지자.', LO], ['이게...되네요?', LO]]) {
  const id = owner(name); if (!id || !C(id)) { console.log('skip', name); continue; }
  for (const k of ['immune', 'endure']) { setRng(() => 0); const g = fresh(id, [foe, HICOST]); const ts = g.fs.filter(t => (t.card.cost || 0) <= 50); ts.forEach(t => cases[k](t)); use(g.u, name); ok(ts.every(t => !alive(g, t)), name + ': ' + k + ' 무시하고 즉사'); }
}
{ const id = owner('있으면 안 되잖아?'); const yu = C('10326');
  for (const k of ['immune', 'endure']) { setRng(() => 0); const g = fresh(id, [yu]); const t = g.fs[0]; cases[k](t); use(g.u, '있으면 안 되잖아?'); ok(!alive(g, t), '있으면 안 되잖아?: ' + k + ' 무시하고 [각성] 임유리 즉사'); } }
// 스토리 보스 '쓰러지지 않음' (버프 아님): 보고용
{ setRng(() => 0); const g = fresh(owner('러시안룰렛'), [LOCOST, HICOST]); const t = g.fs[0]; t.undying = true; use(g.u, '러시안룰렛'); console.log('INFO 스토리 보스 undying 대상 러시안룰렛 후 생존:', alive(g, t), 'hp', t.hp); }
// 부활 패시브 (버프 아님): 보고용
{ const j = pool.find(c => (SK[c.id] || []).some(s => s.name === '나는 쓰러지지 않아')); if (j) { setRng(() => 0); const g = fresh(owner('러시안룰렛'), [j, HICOST]); const t = g.fs.find(x => x.card === j) || g.fs[0]; use(g.u, '러시안룰렛'); console.log('INFO 부활 패시브', j.name, '생존:', alive(g, t), 'hp', t.hp); } }
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } else console.log('all ok');
