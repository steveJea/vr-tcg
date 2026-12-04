// 장비·증표 전투 반영 검증 (PR3): node tools/test_gear_battle.mjs
import './seed_rng.mjs';
import fs from 'fs';
import { parseCSV, makeUnit, RULES } from '../js/rules.js';
RULES.GENDER_ON = false; RULES.EVADE_ON = false; RULES.CRIT_ON = false; RULES.EL_PASSIVE_ON = false;
import { setSkillData, initPlayers, placeUnit, skillsOf, useSkill, skillState, skillCd, skillMp, TURN, refreshAll, setRng, evadeChance } from '../js/skills.js';
import { applyGear, GEAR_MODE, SIGIL_V2, sigilMods, sigilStats } from '../js/gear-core.js';
import { snapCard, runMatch } from '../js/pvp-core.js';
setSkillData(JSON.parse(fs.readFileSync('data/skills.json')), JSON.parse(fs.readFileSync('data/combos.json')));
const cards = parseCSV(fs.readFileSync('data/cards.csv', 'utf8')); const C = id => cards.find(c => String(c.id) === id);
const mk = (c, uid) => { const u = makeUnit(c, uid); u.sk = skillsOf(c.id); return u; };
let fails = 0; const ok = (n, c, extra = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' — ' + extra : '')); if (!c) { fails++; process.exitCode = 1; } };
const sides = (aCards, bIds) => {
  const a = { name: 'A', field: [], hand: [], deck: [], mana: 99, hp: 3000, maxHp: 3000, turnsTaken: 9 }, b = { name: 'B', field: [], hand: [], deck: [], mana: 99, hp: 3000, maxHp: 3000, turnsTaken: 9 };
  initPlayers(a, b); TURN.p = a;
  const A = aCards.map(c => placeUnit(a, c, mk)), B = bIds.map(id => placeUnit(b, { ...C(id), HP: 20000 }, mk));
  [...A, ...B].forEach(u => { u.level = 10; u.mp = u.maxMp; u.canAttack = true; }); refreshAll(a);
  return { a, b, A, B };
};
const sk = (u, n) => u.sk.find(s => s.name === n);
const cast = (u, n) => { u.canAttack = true; u.mp = u.maxMp; u.cd = {}; return useSkill(u, sk(u, n)); };
const MIN = '10118', YUN = '10415', YURI = '10325';
const FOE = ['10074', '10080', '10445'];
const W4 = { stat: 'atk', pct: 8, plus: 0, opts: [{ opt: 'crit', v: 2 }] }, A5 = { stat: 'hp', pct: 10, plus: 5, opts: [{ opt: 'dmg_reduce', v: 5 }] };

// 1) 스탯 반영
{ const c = C(MIN), s = applyGear(c, { gear: [W4, A5] }, 'story'), p = applyGear(c, { gear: [W4, A5] }, 'pvp');
  ok('스토리: ATK +8%', s.ATK === Math.round(c.ATK * 1.08), `${c.ATK}→${s.ATK}`);
  ok('스토리: HP +10%×1.7(+5강)', s.HP === Math.round(c.HP * 1.17), `${c.HP}→${s.HP}`);
  ok('PvP: 절반 (ATK +4%)', p.ATK === Math.round(c.ATK * 1.04), `${p.ATK}`);
  ok('부옵션: 치명 +2%p, 피해 감소 5% (PvP 1%p·2.5%)', s.gear.crit === 0.02 && s.gear.dr === 5 && p.gear.crit === 0.01 && p.gear.dr === 2.5);
  ok('상한 45%', applyGear(c, { gear: [{ stat: 'atk', pct: 14, plus: 5 }, { stat: 'atk', pct: 14, plus: 5 }] }, 'story').ATK === Math.round(c.ATK * 1.45));
  ok('아케이드: 장비 없음', applyGear(c, { gear: [W4], sigil: 5 }, 'arcade').ATK === c.ATK && !applyGear(c, { gear: [W4], sigil: 5 }, 'arcade').sigil);
  ok('PvP 증표 LV6 → LV4로', applyGear(c, { sigil: 5 }, 'pvp').sigil.lv === 3 && applyGear(c, { sigil: 5 }, 'raid').sigil.lv === 5);
  ok('모드 상수', GEAR_MODE.pvp.gear === 0.5 && GEAR_MODE.war.sigilMax === 3);
  const sn = snapCard({ id: MIN, level: 1, gear: [W4], sigil: 4 }, C, 'war'); ok('snapCard(war): 증표 LV4 상한', sn.sigil.lv === 3);
  const sig = SIGIL_V2[MIN], st3 = sigilStats(sig, 2), s3 = applyGear(c, { sigil: 2 }, 'story');
  ok('증표 v2 스탯 누적 (LV3 = LV1+2+3)', st3.atk === 20 && st3.hp === 15 && s3.ATK === Math.round(c.ATK * 1.2) && s3.HP === Math.round(c.HP * 1.15), `${s3.ATK}/${s3.HP}`);
}
// 2) 증표 v2 효과: 민홍기 동생의 머리핀 LV3 데미지 +10%, LV6 쿨 -1
{ setRng(() => 0.99);
  const dmg = sig => { const { A, B } = sides([applyGear(C(MIN), { sigil: sig }, 'story')], FOE); const t = B.reduce((m, x) => x.card.ATK > m.card.ATK ? x : m), h = t.hp; cast(A[0], '무답무용'); return { d: h - t.hp, u: A[0] }; };
  const d0 = dmg(null), d1 = dmg(1), d2 = dmg(2), r5 = dmg(5);
  ok('LV3 데미지 +10% (LV2 대비)', d2.d > d1.d * 1.05, `${d1.d} → ${d2.d}`);
  ok('증표 없음 < LV6', r5.d > d0.d, `${d0.d} → ${r5.d}`);
  ok('LV6 쿨 -1', skillCd(r5.u, sk(r5.u, '무답무용')) === Math.max(1, skillCd(d0.u, sk(d0.u, '무답무용')) - 1));
}
// 3) 최윤희 조각난 쿠키 LV6: 스킬2 데미지 90%
{ const m = sigilMods(SIGIL_V2[YUN], 5); ok('최윤희 LV6 스킬2 cut 0.9 · 쿨 -1', m[2]?.cut === 0.9 && m[1]?.cd === 1); }
// 4) 범용 증표
{ const c = C('10051'), g = applyGear(c, { gsig: { id: 'g04', plus: 5 } }, 'story'), p = applyGear(c, { gsig: { id: 'g04', plus: 5 } }, 'pvp');
  ok('범용 g04 LV6 치명 +8%p (스토리)', Math.abs(g.gear.crit - 0.08) < 1e-9 && g.sigil.gen === 'g04', `${g.gear?.crit}`);
  ok('범용 g04 PvP LV4 치명 1.5%p', Math.abs(p.gear.crit - 0.015) < 1e-9 && p.sigil.lv === 3, `${p.gear?.crit}`);
  ok('전용 증표가 있으면 범용 무시', !applyGear(C(MIN), { sigil: 0, gsig: { id: 'g01', plus: 5 } }, 'story').sigil.gen);
  ok('전용 증표 카드라도 미제작이면 범용', applyGear(C(MIN), { sigil: null, gsig: { id: 'g01', plus: 5 } }, 'story').sigil.gen === 'g01');
  ok('아케이드: 범용 없음', !applyGear(c, { gsig: { id: 'g01', plus: 5 } }, 'arcade').sigil);
  setRng(() => 0.99);
  const hit = gs => { const { A, B } = sides([applyGear(C(MIN), { gsig: gs }, 'story')], FOE); const h = B.map(x => x.hp); cast(A[0], '무답무용'); return B.reduce((a, x, i) => a + h[i] - x.hp, 0); };
  ok('범용 g01 피의 서약 LV6 > 없음', hit({ id: 'g01', plus: 5 }) > hit(null) * 1.1, `${hit(null)} → ${hit({ id: 'g01', plus: 5 })}`);
}
// 5) 장비 부옵션: 회피·시작 MP
{ const { A } = sides([applyGear(C(MIN), { gear: [{ stat: 'evade', pct: 5, plus: 0 }, { stat: 'mp', pct: 5, plus: 0 }] }, 'story')], FOE);
  RULES.EVADE_ON = true; ok('회피 +5%p', Math.abs(evadeChance(A[0]) - (RULES.EVADE_BASE[C(MIN).class] ?? RULES.EVADE_DEFAULT) - 0.05) < 1e-9); RULES.EVADE_ON = false; }
// 6) 전투 끝까지 (증표 덱 PvP 한 판)
{ const deck = [MIN, YUN, YURI, '10051', '10060'].map(id => snapCard({ id, level: 30, gear: [W4, A5], sigil: 5, gsig: { id: 'g09', plus: 5 } }, C, 'pvp'));
  const foe = ['10074', '10080', '10445', '10375', '10404'].map(id => snapCard({ id, level: 30 }, C, 'pvp'));
  let r; try { r = runMatch(deck, foe, 12345); } catch (e) { r = { err: e.message }; } ok('PvP 한 판 오류 없음', r && !r.err, r?.err || `win=${r.win}`); }
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
