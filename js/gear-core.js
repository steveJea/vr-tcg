// ===== 장비·증표 전투 반영 (PR3) — 스토리·탑·토벌·PvP·세력전 공통 =====
// applyGear(card, { gear, sigil }, mode) → 장비 스탯이 들어간 카드 복사본. card.gear = 유닛 보정값, card.sigil = 증표 현재 단계(스킬 개조)
// 모드별 배율·증표 상한은 GEAR_MODE (사용자 조절값, gear_mode_config 와 같은 값)
export const GEAR_MODE = {
  story: { gear: 1, sigilMax: 5 }, tower: { gear: 1, sigilMax: 5 }, raid: { gear: 1, sigilMax: 5 },
  pvp: { gear: 0.5, sigilMax: 3 }, war: { gear: 0.5, sigilMax: 3 }, arcade: { gear: 0, sigilMax: -1 },
};
export const PLUS_MULT = [1, 1.10, 1.20, 1.35, 1.50, 1.70];
export const STAT_CAP = 45;   // 장비로 오르는 HP·ATK·DEF 각각 상한 (퍼센트, 모드 배율 적용 전)
// 증표 v2 (40종 · LV1~6, js/sigil-v2.js). 예전 3종 단계표(무답무용·제발 그냥 가줘·피어난 키스)는 v2 로 교체 — 같은 카드 id·보유 단계 그대로
import { SIGIL_V2, SIGIL_GEN } from './sigil-v2.js';
export const SIGILS = {};   // (예전 형식, 비어 있음) sigilFor 는 예전 형식만 읽음
export { SIGIL_V2, SIGIL_GEN };
// 범용 증표 유닛 보정 키 (g_*) → card.gear (예전 장비 보정과 같은 자리, 모드 배율 적용) · card.gsx (범용 증표 12/5 효과, js/skills.js · js/rules.js 가 읽음)
const GEN_GEAR = { g_crit: 'crit', g_evade: 'evade', g_critDmg: 'critDmg', g_dr: 'dr', g_mpStart: 'mpStart', g_mpRegen: 'mpRegen', g_killMp: 'killMp', g_debRes: 'debRes' };
const GEN_STAT = { g_atk: 'atk', g_def: 'def', g_hp: 'hp' };
/** 범용 증표 card.gsx 키. max: 여러 단계에 있어도 가장 큰 값 하나 (켜짐·턴 수·중복 안 되는 것), 나머지는 더함 */
const GSX_MAX = new Set(['seal', 'debImm', 'dmgImm', 'debImmT', 'accDown']);
/** 범용 증표 부가효과 문구 (누적 합계 표시용) */
export const GEN_FX_TXT = { g_atk: '공 +{}%', g_def: '방 +{}%', g_hp: '체 +{}%', g_crit: '치명 +{}%', g_evade: '회피 +{}%', g_mp: 'MP +{}', g_mpRegen: 'MP 회복 +{}%',
  g_mor: '품성 +{}%', g_healOut: '회복력(줄 때) +{}%', g_healIn: '회복력(받을 때) +{}%', g_flat: '피해 +{}', dmg: '스킬 피해 +{}%', cd: '스킬 쿨타임 -{}', prob: '디버프 확률 +{}%',
  g_elem: '속성 버프 +{}%', g_acc: '명중 +{}%', g_seal: '처음 {}턴 적 3명 기술 봉인', g_tauntDur: '도발 +{}턴', g_tauntHeal: '도발 끝 체력 +{}%', g_dotAll: '지속 피해 +{}%',
  g_counter: '반격 피해 +{}%', g_debImm: '디버프 면역', g_bleed: '출혈 피해 +{}%', g_burn: '화상 피해 +{}%', g_poison: '중독 피해 +{}%', g_ign: '방어 {}% 무시',
  g_dmgImm: '처음 {}턴 피해 면역', g_debImmT: '처음 {}턴 디버프 면역', g_regen: '매 턴 체력 {}% 회복', g_regenSide: '매 턴 자신·양옆 체력 {}% 회복', g_ls: '흡혈 {}%',
  g_bConfuse: '공격 시 혼란 {}%', g_bBlind: '공격 시 실명 {}%', g_cBlind: '반격 시 실명 {}%', g_accDown: '적 전체 명중 -{}%', g_aBurn: '모든 공격 화상 {}%', g_bFreeze: '공격 시 동결 {}%' };
/** 범용 증표 LV1~lv 부가효과 합계 { 키: 값 } (같은 효과는 더함, GSX_MAX 는 가장 큰 값) */
export function genFxSum(def, lv) {
  const t = {};
  for (let i = 0; i <= lv && i < def.steps.length; i++) for (const f of def.steps[i].fx) { const k = f.k, b = k.slice(2); t[k] = GSX_MAX.has(b) ? Math.max(t[k] || 0, f.v) : (t[k] || 0) + f.v; }
  return t;
}
/** 합계 문구 목록 */
export const genFxText = (def, lv) => Object.entries(genFxSum(def, lv)).map(([k, v]) => (GEN_FX_TXT[k] || k + ' {}').replace('{}', +v.toFixed(2)));
/** 증표 v2 단계 lv(0~5)까지의 효과를 스킬 번호(1~4)별로 합침. 숫자는 더하고, durK 는 상태별로 더하고, tgt 는 나중 단계 우선 */
export function sigilMods(def, lv) {
  const out = { 1: {}, 2: {}, 3: {}, 4: {} }, hp = { 1: {}, 2: {}, 3: {}, 4: {} };
  for (let i = 0; i <= lv && i < def.steps.length; i++) for (const f of def.steps[i].fx) {
    const ss = f.s === 0 ? [1, 2, 3, 4] : [].concat(f.s);
    for (const k of ss) {
      const o = out[k]; if (!o || f.k.startsWith('g_')) continue;
      if (f.k === 'healP') { hp[k].b = f.base; hp[k].v = (hp[k].v || 0) + f.v; }
      else if (f.k === 'durK') { o.durK = { ...(o.durK || {}) }; for (const [st, n] of Object.entries(f.v)) o.durK[st] = (o.durK[st] || 0) + n; }
      else if (typeof f.v === 'number' && f.k !== 'cut') o[f.k] = (o[f.k] || 0) + f.v;
      else o[f.k] = f.v;
    }
  }
  for (const k of [1, 2, 3, 4]) if (hp[k].b) out[k].heal = (hp[k].b + hp[k].v) / hp[k].b;
  return out;
}
/** 증표 v2 단계 lv 의 공·방·체 %. 전용 = LV1~lv 더함 · 범용(abs) = 그 단계 값 + LV1~lv 부가효과(공·방·체 +%) 합 */
export function sigilStats(def, lv) {
  const t = { atk: 0, def: 0, hp: 0 };
  if (def.abs) { const s = def.steps[Math.min(lv, def.steps.length - 1)]; for (const k in t) t[k] = +s[k] || 0;
    const fx = genFxSum(def, lv); for (const [g, k] of Object.entries(GEN_STAT)) t[k] += fx[g] || 0; return t; }
  for (let i = 0; i <= lv && i < def.steps.length; i++) for (const k in t) t[k] += +def.steps[i][k] || 0;
  return t;
}
/** 증표 레벨 (스킬 LV = 성급과 별개). 등급별 최대 레벨 · 레벨 보너스 (supabase/sigil_grow_staging.sql 와 같은 값) */
export const SIGIL_LV_MAX = { N: 30, R: 40, HR: 50, SR: 60, UR: 80, MR: 100 };
const LV_STEP = [[20, 0.1], [40, 0.15], [60, 0.25], [80, 0.4], [100, 0.6]];
/** 레벨 lv 보너스 %: 공·방·체 = 레벨마다 구간 값 (LV1 부터) + 20·40·60 달성 보너스 · 80 치확·명중 · 100 회피·명중·체 */
export function sigilLvBonus(lv, rarity) {
  const L = Math.max(0, Math.min(lv | 0, SIGIL_LV_MAX[rarity] || 100)), t = { atk: 0, def: 0, hp: 0, crit: 0, acc: 0, evade: 0 };
  let prev = 0; for (const [top, r] of LV_STEP) { const n = Math.max(0, Math.min(L, top) - prev); const v = n * r; t.atk += v; t.def += v; t.hp += v; prev = top; }
  for (const [at, b] of [[20, 1], [40, 3], [60, 5]]) if (L >= at) { t.atk += b; t.def += b; t.hp += b; }
  if (L >= 80) { t.crit += 3; t.acc += 3; }
  if (L >= 100) { t.evade += 3; t.acc += 5; t.hp += 8; }
  for (const k in t) t[k] = Math.round(t[k] * 1000) / 1000;
  return t;
}
const KISS = ['아름다운 고통의 키스', '더 울어, 예쁘게!'];
/** 유닛 u 가 스킬 name 에 쓰는 증표 개조값 (없으면 null) */
export function sigilFor(u, name) {
  const s = u?.base?.sigil || u?.card?.sigil; if (!s || s.v2) return null;
  if (s.skill === name) return s;
  if (s.also?.skill === name) return s.also;
  if (s.a?.skill === name) return s.a;
  if (s.b && KISS.includes(name)) return s.b;
  return null;
}
const OPTK = { crit: 'crit', evade: 'evade', crit_dmg: 'critDmg', elem_dmg: 'elem', dmg_reduce: 'dr', debuff_resist: 'debRes', mp_regen: 'mpRegen', kill_mp: 'killMp', cooldown: 'cd' };
/** gear: [{ stat, pct, plus, opts:[{opt,v}] }], sigil: 증표 강화 단계(null = 없음), sigLv: 전용 증표 레벨, gsig: 범용 증표 { id, plus, lv } (전용 증표가 있으면 무시)
 *  증표 레벨 보너스는 모드 배율 f (스토리·탑·토벌 100% · PvP·세력전 50% · 아케이드 0). 레벨이 없으면(예전 스냅샷) 보너스 없음 */
export function applyGear(c, { gear = [], sigil = null, sigLv = null, gsig = null } = {}, mode = 'story') {
  if (!c) return c;
  const M = GEAR_MODE[mode] || GEAR_MODE.story, f = M.gear;
  const out = { ...c };
  if (f > 0 && gear?.length) {
    const up = { ATK: 0, HP: 0, DEF: 0 }, g = { crit: 0, evade: 0, critDmg: 0, elem: 0, dr: 0, debRes: 0, mpStart: 0, mpRegen: 0, killMp: 0, cd: 0 };
    for (const it of gear) {
      const v = (+it.pct || 0) * (PLUS_MULT[it.plus | 0] || 1);
      if (it.stat === 'atk') up.ATK += v; else if (it.stat === 'hp') up.HP += v; else if (it.stat === 'def') up.DEF += v;
      else if (it.stat === 'crit') g.crit += v; else if (it.stat === 'evade') g.evade += v; else if (it.stat === 'mp') g.mpStart += v;
      for (const o of it.opts || []) { const k = OPTK[o.opt]; if (k) g[k] += +o.v || 0; }
    }
    for (const s of ['ATK', 'HP', 'DEF']) if (up[s] && out[s] != null) out[s] = Math.round(out[s] * (1 + Math.min(STAT_CAP, up[s]) * f / 100));
    const gg = {};
    for (const k in g) if (g[k]) gg[k] = k === 'cd' ? Math.min(1, Math.round(g[k])) : (k === 'crit' || k === 'evade') ? g[k] * f / 100 : g[k] * f;   // crit·evade = 확률(0~1), 나머지 = 퍼센트
    if (Object.keys(gg).length) out.gear = gg;
  }
  const st = SIGILS[String(c.id)], ex = SIGIL_V2[String(c.id)], gd = gsig && SIGIL_GEN[gsig.id];
  const v2 = ex && sigil != null ? ex : gd && gsig.plus != null && !(ex && sigil != null) ? gd : null;
  if (v2 === gd && gd) sigil = gsig.plus;
  if (v2 && M.sigilMax >= 0) {   // 증표 v2: 단계 공·방·체 (모드 배율 f 적용) + 스킬 개조
    const lv = Math.min(sigil | 0, M.sigilMax, 5), ss = sigilStats(v2, lv), slv = v2 === gd ? gsig.lv : sigLv;
    const lb = slv != null && f > 0 ? sigilLvBonus(slv, v2.rarity) : null;
    if (lb) for (const k of ['atk', 'def', 'hp']) ss[k] = (ss[k] || 0) + lb[k];
    if (f > 0) for (const [k, K] of [['atk', 'ATK'], ['hp', 'HP'], ['def', 'DEF']]) if (ss[k] && out[K] != null) out[K] = Math.round(out[K] * (1 + ss[k] * f / 100));
    out.sigil = { v2: 1, lv, mods: sigilMods(v2, lv), ...(v2 === gd ? { gen: gsig.id } : {}) };
    if (f > 0) {   // 범용 증표 장비 보정 (치명타·회피 = 확률, 나머지 = %) — 장비와 같은 모드 배율
      const gg = { ...(out.gear || {}) };
      if (v2.abs) {   // 범용 59종 (12/5): LV1~lv 합계 → card.gear (치명·회피·MP 회복, 모드 배율) · card.gsx (나머지)
        const fx = genFxSum(v2, lv), gx = {};
        for (const [k, v] of Object.entries(fx)) { const G = GEN_GEAR[k]; if (G) gg[G] = (gg[G] || 0) + ((G === 'crit' || G === 'evade') ? v * f / 100 : v * f);
          else if (k.startsWith('g_') && !GEN_STAT[k]) gx[k.slice(2)] = v; }
        if (gx.mor && out.MOR != null) out.MOR = Math.round(out.MOR * (1 + gx.mor / 100));
        if (Object.keys(gx).length) out.gsx = gx;
      } else for (let i = 0; i <= lv; i++) for (const x of v2.steps[i].fx) { const k = GEN_GEAR[x.k]; if (k) gg[k] = (gg[k] || 0) + ((k === 'crit' || k === 'evade') ? x.v * f / 100 : x.v * f); }
      if (lb) { if (lb.crit) gg.crit = (gg.crit || 0) + lb.crit * f / 100; if (lb.evade) gg.evade = (gg.evade || 0) + lb.evade * f / 100;
        if (lb.acc) out.gsx = { ...(out.gsx || {}), acc: (out.gsx?.acc || 0) + lb.acc * f }; out.sigil.slv = slv | 0; }
      if (Object.keys(gg).length) out.gear = gg;
    }
  } else if (st && sigil != null && M.sigilMax >= 0) out.sigil = { ...st[Math.min(sigil | 0, M.sigilMax, 5)] };
  const pw = ((out.ATK || 0) + (out.HP || 0) + (out.DEF || 0)) / Math.max(1, (c.ATK || 0) + (c.HP || 0) + (c.DEF || 0));
  if (c.power && pw > 1) out.power = Math.round(c.power * pw);
  return out;
}
if (typeof window !== 'undefined') window.VRGearCore = { applyGear, sigilLvBonus, SIGIL_LV_MAX, sigilFor, GEAR_MODE, SIGILS, SIGIL_V2, SIGIL_GEN, sigilMods, sigilStats, genFxSum, genFxText };
