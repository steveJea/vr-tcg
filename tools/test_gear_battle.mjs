// 장비·증표 전투 반영 검증 (PR3): node tools/test_gear_battle.mjs
import './seed_rng.mjs';
import fs from 'fs';
import { parseCSV, makeUnit, RULES, calcDamage, resolveAttack } from '../js/rules.js';
RULES.GENDER_ON = false; RULES.EVADE_ON = false; RULES.CRIT_ON = false; RULES.EL_PASSIVE_ON = false;
import { setSkillData, initPlayers, placeUnit, skillsOf, useSkill, skillState, skillCd, skillMp, TURN, refreshAll, setRng, evadeChance, damageUnit, addStatus, turnStart, turnEnd, counterMult, gdotData, heal, rollEvade, GX } from '../js/skills.js';
import { applyGear, GEAR_MODE, SIGIL_V2, SIGIL_GEN, sigilMods, sigilStats, genFxSum, sigilLvBonus, SIGIL_LV_MAX } from '../js/gear-core.js';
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
// 4) 범용 증표 59종 (12/5): 공·방·체 = 그 단계 값, 부가효과 = LV1~지금 단계 합
{ const c = C('10051'), g = applyGear(c, { gsig: { id: 'gs36', plus: 5 } }, 'story'), p = applyGear(c, { gsig: { id: 'gs36', plus: 5 } }, 'pvp');
  ok('새하얀 죽음 LV6 치명 1+1+3+3+3 = 11%p (스토리)', Math.abs(g.gear.crit - 0.11) < 1e-9 && g.sigil.gen === 'gs36', `${g.gear?.crit}`);
  ok('새하얀 죽음 LV6 공 = LV6 값 14% (더하지 않음)', g.ATK === Math.round(c.ATK * 1.14), `${c.ATK}→${g.ATK}`);
  ok('새하얀 죽음 PvP LV4 치명 (1+1+3)×0.5 = 2.5%p', Math.abs(p.gear.crit - 0.025) < 1e-9 && p.sigil.lv === 3, `${p.gear?.crit}`);
  const b = applyGear(c, { gsig: { id: 'gs01', plus: 5 } }, 'story');
  ok('맹수의 발톱 LV6 공 = 5% + 부가 5%×3 = 20%', b.ATK === Math.round(c.ATK * 1.2) && b.HP === Math.round(c.HP * 1.01), `${b.ATK}/${b.HP}`);
  ok('sigilStats 범용', JSON.stringify(sigilStats(SIGIL_GEN.gs01, 5)) === JSON.stringify({ atk: 20, def: 1, hp: 1 }) && sigilStats(SIGIL_GEN.gs01, 2).atk === 4);
  ok('genFxSum 누적·최대값', genFxSum(SIGIL_GEN.gs57, 5).g_bBlind === 30 && genFxSum(SIGIL_GEN.gs57, 5).g_cBlind === 30 && genFxSum(SIGIL_GEN.gs57, 5).g_accDown === 3);
  ok('다정한 처형인 LV6 스킬 피해 +9% · 쿨 -1 (누적)', sigilMods(SIGIL_GEN.gs44, 5)[1].dmg === 9 && sigilMods(SIGIL_GEN.gs44, 5)[3].cd === 1 && sigilMods(SIGIL_GEN.gs44, 4)[1].cd === undefined);
  ok('전용 증표가 있으면 범용 무시', !applyGear(C(MIN), { sigil: 0, gsig: { id: 'gs01', plus: 5 } }, 'story').sigil.gen);
  ok('전용 증표 카드라도 미제작이면 범용', applyGear(C(MIN), { sigil: null, gsig: { id: 'gs01', plus: 5 } }, 'story').sigil.gen === 'gs01');
  ok('아케이드: 범용 없음', !applyGear(c, { gsig: { id: 'gs01', plus: 5 } }, 'arcade').sigil && !applyGear(c, { gsig: { id: 'gs50', plus: 5 } }, 'arcade').gsx);
  ok('범용 59종', Object.keys(SIGIL_GEN).length === 59 && Object.values(SIGIL_GEN).every(d => d.abs && ['N', 'R', 'HR', 'SR', 'UR'].includes(d.rarity)));
  setRng(() => 0.99);
  const hit = gs => { const { A, B } = sides([applyGear(C(MIN), { gsig: gs }, 'story')], FOE); const h = B.map(x => x.hp); cast(A[0], '무답무용'); return B.reduce((a, x, i) => a + h[i] - x.hp, 0); };
  ok('다정한 처형인 LV6 > 없음', hit({ id: 'gs44', plus: 5 }) > hit(null) * 1.1, `${hit(null)} → ${hit({ id: 'gs44', plus: 5 })}`);
}
// 4-2) 범용 증표 부가효과 하나씩
{ setRng(() => 0.99);
  const G = (id, lv = 5, card = C('10051')) => applyGear(card, { gsig: { id, plus: lv } }, 'story');
  const one = (id, lv = 5) => sides([G(id, lv)], FOE);
  { const { A, B } = one('gs50'); const t = B[0], h = t.hp; damageUnit(t, 100, A[0]); ok('눈부신 암흑: 피해 +30', h - t.hp === 130, `${h - t.hp}`);
    const x = G('gs50'), y = C('10051'), tc = { ...C('10074'), DEF: 200 }; ok('눈부신 암흑: 방어 30% 무시 (기본 공격)', calcDamage({ ...x, ATK: y.ATK }, tc) > calcDamage(y, tc)); }
  { const { A } = one('gs46'); ok('얼어붙은 화염 LV6: 디버프 면역', addStatus(A[0], 'bleed', 2, { atk: -0.05 }, 'bleed') === false && !A[0].st.bleed); }
  { const { A } = one('gs46', 4); ok('얼어붙은 화염 LV5: 아직 면역 아님', addStatus(A[0], 'bleed', 2, { atk: -0.05 }, 'bleed') === true); }
  { const { A } = one('gs51', 3); ok('부서진 왕관 LV4: 처음 2턴 피해 면역', !!A[0].st.immune); }
  { const { A } = one('gs52', 3); ok('거짓 없는 가면 LV4: 처음 3턴 디버프 면역', !!A[0].st.debuffImmune); }
  { const { a, A, B } = one('gs39'); TURN.p = null; turnStart(a); const n = B.filter(x => x.st.seal).length, s0 = B.find(x => x.st.seal);
    ok('고통의 협주곡 LV6: 적 3명 기술 봉인', n === 3 && skillState(s0, s0.sk.find(x => x.mode === 'active') || { mode: 'active', unlock: 0 }).reason === '기술 봉인', `${n}`);
    turnStart(a); ok('봉인은 한 번만', B.filter(x => x.st.seal).length === 3); }
  { const { A, B } = one('gs56'); A[0].hp = 1; damageUnit(B[0], 200, A[0]); ok('웃음을 잃은 삐에로 LV3+: 모든 공격 흡혈 5%', A[0].hp === 11, `${A[0].hp}`); }
  { const { A, B } = one('gs43'); ok('포위당한 성녀 LV6: 반격 +15%', Math.abs(counterMult(A[0], B[0]) - 1.15) < 1e-9); }
  { const { A } = one('gs45'); addStatus(A[0], 'taunt', 1, {}, 'taunt'); ok('녹슬지 않는 후회: 도발 +1턴', A[0].st.taunt.t >= 2, `${A[0].st.taunt.t}`); }
  { const { a, A } = one('gs45'); addStatus(A[0], 'taunt', 1, {}, 'taunt'); A[0].hp = 1; turnEnd(a); turnEnd(a); turnEnd(a); ok('녹슬지 않는 후회 LV6: 도발 끝 체력 +15%', !A[0].st.taunt && A[0].hp === 1 + Math.round(A[0].maxHp * 0.15), `${A[0].hp}`); }
  { setRng(() => 0); const { A, B } = one('gs58'); damageUnit(B[0], 50, A[0]); ok('꺼지지 않는 촛불: 모든 공격 화상', !!B[0].st.burn); setRng(() => 0.99); }
  { const { A } = one('gs54'); ok('고요한 폭풍의 서약 LV6: 중독 피해 ×1.12', Math.abs(gdotData(A[0], 'poison').gdot - 1.12) < 1e-9 && Math.abs(gdotData(A[0], 'bleed').gdot - 1.06) < 1e-9); }
  { const { a, A } = sides([C('10074'), G('gs55', 4), C('10080')], FOE); A.forEach(x => x.hp = 10); TURN.p = null; turnStart(a);
    ok('잠들지 않는 묘지 LV5: 자신·양옆 5% 회복', A.every(x => x.hp === 10 + Math.round(x.maxHp * 0.05)), A.map(x => x.hp).join('/')); }
  { const { A } = one('gs05'), { A: Z } = sides([C('10051')], FOE); ok('사기꾼의 언변 LV6: MP +75', A[0].maxMp - Z[0].maxMp === 75, `${A[0].maxMp - Z[0].maxMp}`); }
  { const c = C('10051'); ok('고요한 공간 LV6: 품성 +15%', G('gs07').MOR === Math.round(c.MOR * 1.15), `${c.MOR}→${G('gs07').MOR}`); }
  { const { A } = one('gs49'); A[0].hp = 1; heal(A[0], 100); ok('굶주린 성찬 LV4+: 받는 회복 +10%', A[0].hp === 111, `${A[0].hp}`); }
  { RULES.EVADE_ON = true; setRng(() => 0.05); const { A, B } = one('gs50'); B[0].card.gear = { evade: 0.04 }; const ev = evadeChance(B[0]);
    ok('눈부신 암흑: 명중 +10% → 회피 못 함', !rollEvade(B[0], A[0]) && ev > 0); const { A: P, B: Q } = sides([G('gs57', 3)], FOE);
    setRng(() => 0.06); ok('길을 잃은 나침반 LV4: 적 명중 -3%', rollEvade(P[0], Q[0]) === (evadeChance(P[0]) + 0.03 > 0.06)); RULES.EVADE_ON = false; setRng(() => 0.99); }
  { const { a, A } = sides([G('gs30'), C('10051')], FOE), { a: a2, A: A2 } = sides([C('10051'), C('10051')], FOE);
    ok('노래하는 무덤: 속성 버프 +4%', A[0].card.ATK > A2[0].card.ATK, `${A2[0].card.ATK}→${A[0].card.ATK}`); }
  { const { A } = one('gs38'); ok('풍족한 빈곤 LV6: 회복력 +5% (스킬 회복)', GX(A[0]).healOut === 5); }
  { setRng(() => 0); const { a, b, A, B } = one('gs59'); resolveAttack(a, b, A[0], B[0]); ok('깨지지 않은 얼음: 일반 공격 동결', !!B[0].st.freeze); setRng(() => 0.99); }
  { setRng(() => 0); const { a, b, A, B } = one('gs56'); resolveAttack(a, b, A[0], B[0]); ok('웃음을 잃은 삐에로: 일반 공격 혼란', !!B[0].st.confuse); setRng(() => 0.99); }
  { setRng(() => 0); const { a, b, A, B } = one('gs57'); resolveAttack(a, b, A[0], B[0]); ok('길을 잃은 나침반: 일반 공격 실명 2턴 · 반격 시 실명', !!B[0].st.blind); setRng(() => 0.99); }
}
// 5) 장비 부옵션: 회피·시작 MP
{ const { A } = sides([applyGear(C(MIN), { gear: [{ stat: 'evade', pct: 5, plus: 0 }, { stat: 'mp', pct: 5, plus: 0 }] }, 'story')], FOE);
  RULES.EVADE_ON = true; ok('회피 +5%p', Math.abs(evadeChance(A[0]) - (RULES.EVADE_BASE[C(MIN).class] ?? RULES.EVADE_DEFAULT) - 0.05) < 1e-9); RULES.EVADE_ON = false; }
// 6) 전투 끝까지 (증표 덱 PvP 한 판)
{ const deck = [MIN, YUN, YURI, '10051', '10060'].map(id => snapCard({ id, level: 30, gear: [W4, A5], sigil: 5, gsig: { id: 'gs59', plus: 5 } }, C, 'pvp'));
  const foe = ['10074', '10080', '10445', '10375', '10404'].map(id => snapCard({ id, level: 30 }, C, 'pvp'));
  let r; try { r = runMatch(deck, foe, 12345); } catch (e) { r = { err: e.message }; } ok('PvP 한 판 오류 없음', r && !r.err, r?.err || `win=${r.win}`); }
// 7) 증표 레벨 (12/5): 레벨마다 구간 % + 20·40·60 달성 · 80 치확·명중 · 100 회피·명중·체, 등급 최대 레벨까지만
{ const b = sigilLvBonus;
  ok('Lv1 = 공방체 0.1%', b(1, 'MR').atk === 0.1 && b(1, 'MR').hp === 0.1);
  ok('Lv20 = 2% + 1%', b(20, 'MR').atk === 3 && b(20, 'MR').def === 3);
  ok('Lv40 = 2 + 3 + 1 + 3', b(40, 'MR').atk === 9);
  ok('Lv80 = 공 30 · 치확 3 · 명중 3', b(80, 'UR').atk === 2 + 3 + 5 + 8 + 9 && b(80, 'UR').crit === 3 && b(80, 'UR').acc === 3 && b(80, 'UR').evade === 0);
  ok('Lv100 = 공 39 · 체 47 · 명중 8 · 회피 3', b(100, 'MR').atk === 39 && b(100, 'MR').hp === 47 && b(100, 'MR').acc === 8 && b(100, 'MR').evade === 3);
  ok('등급 최대 레벨 넘으면 최대 레벨 값', JSON.stringify(b(100, 'N')) === JSON.stringify(b(30, 'N')) && SIGIL_LV_MAX.UR === 80);
  const c = C(MIN), base = applyGear(c, { sigil: 2 }, 'story'), L = applyGear(c, { sigil: 2, sigLv: 60 }, 'story'), P = applyGear(c, { sigil: 2, sigLv: 60 }, 'pvp'), P0 = applyGear(c, { sigil: 2 }, 'pvp');
  const ss = sigilStats(SIGIL_V2[MIN], 2), lb = b(60, SIGIL_V2[MIN].rarity);
  ok('레벨 없음(예전 스냅샷) = 예전 값', JSON.stringify(applyGear(c, { sigil: 2, sigLv: null }, 'story')) === JSON.stringify(base));
  ok('스토리 100%', L.ATK === Math.round(c.ATK * (1 + (ss.atk + lb.atk) / 100)), `${L.ATK}`);
  ok('PvP 50%', P.ATK === Math.round(c.ATK * (1 + (ss.atk + lb.atk) * 0.5 / 100)) && P.ATK > P0.ATK && P.ATK < L.ATK, `${P.ATK}`);
  ok('아케이드 0', JSON.stringify(applyGear(c, { sigil: 5, sigLv: 60, gear: [W4] }, 'arcade')) === JSON.stringify(c));
  const g = applyGear(C(YURI), { gsig: { id: 'gs01', plus: 0, lv: 30 } }, 'story'), g0 = applyGear(C(YURI), { gsig: { id: 'gs01', plus: 0 } }, 'story');
  ok('범용 증표 레벨 (gsig.lv)', g.HP > g0.HP && g.DEF > g0.DEF);
  const u = applyGear(C('10060'), { sigil: 5, sigLv: 100 }, 'story'), u0 = applyGear(C('10060'), { sigil: 5 }, 'story');
  ok('MR Lv100 명중·회피·치확 → gsx.acc · gear', (u.gsx?.acc || 0) - (u0.gsx?.acc || 0) === 8 && Math.abs((u.gear?.evade || 0) - (u0.gear?.evade || 0) - 0.03) < 1e-9
    && Math.abs((u.gear?.crit || 0) - (u0.gear?.crit || 0) - 0.03) < 1e-9 && u.sigil.slv === 100);
  ok('SR 은 Lv60 까지만 (명중 없음)', !applyGear(C(MIN), { sigil: 5, sigLv: 100 }, 'story').gsx?.acc);
  const s1 = snapCard({ id: MIN, level: 30, sigil: 3, sigLv: 40 }, C, 'pvp'), s0 = snapCard({ id: MIN, level: 30, sigil: 3 }, C, 'pvp');
  ok('스냅샷 sigLv → 전투 카드', s1.ATK > s0.ATK); }
// 8) 아케이드: 내 장비·증표·인재 레벨이 안 들어감 (아케이드 엔진은 applyGear 를 부르지 않고 카드 원본만 씀)
{ const src = fs.readFileSync('js/arcade-core.js', 'utf8'), eng = fs.readFileSync('supabase/functions/_shared/arcade-engine-v5.mjs', 'utf8');
  ok('arcade-core: applyGear·snapCard·보유 레벨 안 씀', !/applyGear|snapCard|VRGear|VRStory|\.level\b|skillLv/.test(src));
  ok('arcade 엔진: applyGear 호출 없음', (eng.match(/applyGear\(/g) || []).length === 1);
  ok('GEAR_MODE.arcade = 장비 0 · 증표 없음', GEAR_MODE.arcade.gear === 0 && GEAR_MODE.arcade.sigilMax === -1); }
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
