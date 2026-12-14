// ===== 조직 토벌 「균열 토벌」 전투 코어 (화면 없음 · 브라우저/노드 공용) =====
// 서버(raid_start)가 준 seed + 내 덱 스냅샷 + 보스 정보로 자동 전투(auto-ai.js). 같은 입력이면 결과가 항상 같아 tools/raid_verify.mjs 로 재검증.
// 보스는 쓰러지지 않음(즉사 시 되돌림). 매 행동 뒤 입힌 피해를 세고(행동 1번당 상한 hitCap) HP 를 다시 채운다 → 즉사·%피해 스킬도 상한까지만.
// 턴 시작·끝에 들어가는 출혈·중독·화상·저주 등 지속 피해(보스 HP 막대 1,000만의 % 라 원래 수십만~수백만)는 따로 tickCap 까지만 센다.
import { initPlayers, placeUnit, turnStart, turnEnd, useSkill, refreshAll } from './skills.js';
import { applyEnemyMr } from './enemy-mr.js';
import { makeUnit, resolveAttack, refillMana, clearBuff, endTurnXp } from './rules.js';
import { autoNext, noteUsed } from './auto-ai.js';
import { rngOf, stepper, replay, resolveAct } from './pvp-core.js';

export const RAID_TURNS = 15;              // 내 턴 15번 (보스 턴 포함 30)
export const BOSS_BAR = 1e7;               // 보스 HP 막대 (실제 공유 HP 는 서버)
// 단계 → 보스 (5단계 뒤 다시 1번부터, HP 는 계속 ×1.35). 서버 _raid_boss_of 와 같음
export const RAID_BOSSES = [
  { id: '10325', name: '임유리', weak: 'CHARGE', icon: '🖤' },
  { id: '10326', name: '[각성] 임유리', weak: 'DEFENSE', icon: '🌑' },
  { id: '10062', name: '김신현', weak: 'CRUSH', icon: '⛓️' },
  { id: '10060', name: '김성진', weak: 'SUPPORT', icon: '🔥' },
  { id: '10311', name: '이지영', weak: 'DISTURB', icon: '👁️' },
];
export const RAID_DIFF = { normal: { label: '일반', atk: 1, def: 1 }, hard: { label: '어려움', atk: 1.6, def: 1.3 }, abyss: { label: '심연', atk: 2.4, def: 1.7 } };
export const WEAK_MULT = 1.25;
export const bossOf = stage => RAID_BOSSES[(Math.max(1, stage) - 1) % RAID_BOSSES.length];
// 피해 상한 (서버 _raid_numbers_v4 의 hit_cap · tick_cap · hit_cap_growth 와 같은 값)
export const HIT_CAP = 30000, TICK_CAP = 6000, CAP_GROWTH = 1.1;
/** 행동 1번(일반 공격·스킬) 직접 피해 상한: 1단계 30,000, 단계마다 ×1.1 */
export const hitCap = stage => Math.round(HIT_CAP * Math.pow(CAP_GROWTH, Math.max(0, stage - 1)));
/** 턴 시작·끝 지속 피해(출혈·중독·화상·저주 등 최대 HP 비율 틱) 상한: 1단계 6,000, 단계마다 ×1.1 */
export const tickCap = stage => Math.round(TICK_CAP * Math.pow(CAP_GROWTH, Math.max(0, stage - 1)));
/** 보스 전투 카드 */
export function bossCard(stage, diff, cardById) {
  const b = bossOf(stage), raw = cardById(b.id || b.stand); if (!raw) return null;
  const c = applyEnemyMr(raw);
  const D = RAID_DIFF[diff] || RAID_DIFF.normal, up = 1 + 0.12 * (Math.max(1, stage) - 1);
  return { ...c, id: c.id, name: b.name, HP: BOSS_BAR, ATK: Math.round(c.ATK * 0.8 * D.atk * up), DEF: Math.round(c.DEF * 0.2 * D.def * up) };
}
/** 한 판 (제너레이터). manual=true 면 내 턴마다 yield { ask:true, A, B, A0, B0, t, damage } (pvp-core 의 수동 입력과 같은 형식) */
export function* raidGen(deck, stage, diff, r, cardById, rec = null, manual = false, acts = null, opt = {}) {
    const view = !!opt.view;
    const mk = name => ({ name, hp: 1, maxHp: 1, deck: [], hand: [], field: [], mana: 0, maxMana: 0, noBase: true, raid: true, once: {}, grave: [] });
    const A = mk('A'), B = mk('B');
    initPlayers(A, B, A);
    deck.forEach(c => placeUnit(A, { ...c }, makeUnit));
    const bc = bossCard(stage, diff, cardById), boss = placeUnit(B, bc, makeUnit);
    refreshAll(A); refreshAll(B);
    const A0 = [...A.field], B0 = [boss];
    const weak = bossOf(stage).weak, cap = hitCap(stage), tcap = tickCap(stage);
    let damage = 0, hits = 0;
    // lim = 이번 정산 상한: 행동 뒤 = cap (직접 피해), 턴 시작·끝 = tcap (출혈·중독 등 지속 피해)
    const settle = (lim = cap) => {
      if (!B.field.includes(boss)) B.field.push(boss);
      let d = Math.max(0, BOSS_BAR - boss.hp); boss.hp = BOSS_BAR;
      if (!d) return 0;
      d = Math.min(lim, d); hits++; damage += d; return d;
    };
    const hpOf = p => Object.fromEntries(p.field.map(u => [u.uid, u.hp]));
    const push = rec ? (x = {}) => rec.push({ ...x, A: hpOf(A), dmg: damage }) : () => {};
    if (rec) { rec.roster = { A: A.field.map(u => ({ uid: u.uid, id: u.base.id, max: u.maxHp })), boss: { uid: boss.uid, id: bc.id } }; push({ k: 'start' }); }
    const live = () => A.field.filter(u => u.hp > 0).length;
    let t = 0;
    for (; t < RAID_TURNS * 2; t++) {
      const cur = t % 2 === 0 ? A : B, op = cur.foe;
      clearBuff(op); refillMana(cur); cur.field.forEach(u => u.canAttack = true); turnStart(cur); settle(tcap);
      if (cur === A) push({ k: 'turn', t: t / 2 + 1 });
      if (view) yield { anim: { k: 'turn', side: cur === A ? 'A' : 'B', t: Math.floor(t / 2) + 1 }, A, B, A0, B0, damage };
      if (!live()) break;
      const turn = { used: new Set(), scopes: new Set() };
      for (let k = 0; k < 40; k++) {
        let a;
        if (manual && cur === A) {
          if (!A.field.some(u => u.hp > 0 && u.canAttack)) break;
          const inp = yield { ask: true, A, B, A0, B0, t: t / 2 + 1, damage, last: rec?.[rec.length - 1] };
          a = resolveAct(inp, A, B, A0, B0, turn, autoNext);
          if (a === null || a?.none) { acts?.push({ k: 'end' }); break; }
          if (a === false) { if (opt.strict) throw new Error('illegal action'); k--; continue; }
          acts?.push(a.rec);
        } else { a = autoNext(cur, op, turn); if (!a) break; }
        // 약점 속성: 내 카드 공격력 +25% (행동하는 동안만). resolveAttack·useSkill 이 refreshAll 로 card.ATK 를 raw.ATK 에서 다시 계산하므로
        // 원본 공격력(raw.ATK)에 보너스를 더했다가 행동 뒤 그만큼 뺀다 (행동 중 레벨업으로 오른 공격력은 그대로 유지).
        const wk = cur === A && a.u.card.attribute === weak, raw = a.u.raw, wkAdd = wk && raw ? Math.round(raw.ATK * (WEAK_MULT - 1)) : 0;
        if (wkAdd) { raw.ATK += wkAdd; refreshAll(cur); }
        let hits = null;
        try { if (a.kind === 'skill') { noteUsed(turn, a.s); useSkill(a.u, a.s); } else if (a.t) hits = resolveAttack(cur, op, a.u, a.t); }
        finally { if (wkAdd) { raw.ATK -= wkAdd; refreshAll(cur); } }
        a.u.canAttack = false;
        const d = settle();
        push({ k: a.kind === 'skill' ? 'skill' : 'atk', side: cur === A ? 'A' : 'B', u: a.u.uid, to: a.t?.uid, d, s: a.kind === 'skill' ? (a.s?.label || a.s?.name || '') : '' });
        if (view) yield { anim: { k: a.kind === 'skill' ? 'skill' : 'atk', side: cur === A ? 'A' : 'B', u: a.u, t: a.t || null, s: a.s || null, hits, d, weak: wk }, A, B, A0, B0, damage };
        if (!live()) break;
      }
      endTurnXp(cur); turnEnd(cur); { const d = settle(tcap); if (view) yield { anim: { k: 'end', side: cur === A ? 'A' : 'B', d }, A, B, A0, B0, damage }; }
      if (!live()) break;
    }
    return { damage, hits, turns: Math.min(RAID_TURNS, Math.ceil((t + 1) / 2)), alive: live() };
}
/** 한 판. actions 없으면 자동, 있으면 그 기록대로(수동 판 재검증). 반환 { damage, hits, turns, alive } */
export function runRaid(deck, stage, diff, seed, cardById, rec = null, actions = null) {
  const r = rngOf(seed), st = stepper(raidGen(deck, stage, diff, r, cardById, rec, !!actions), r);
  return actions ? replay(st, actions) : st.next().value;
}
/** 수동 한 판 세션: s.next(입력) 으로 진행, s.acts 가 기록 */
export function manualRaid(deck, stage, diff, seed, cardById, rec = null, opt = {}) {
  const r = rngOf(seed), acts = [], st = stepper(raidGen(deck, stage, diff, r, cardById, rec, true, acts, opt), r, opt.view ? [] : null); st.acts = acts; return st;
}
