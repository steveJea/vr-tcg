// ===== 스킬 · 상태이상 · 시너지 엔진 (게임·시뮬레이션 공용) =====
// 스킬 데이터: data/skills.json (카드 id → 스킬 목록), 조합: data/combos.json
// 각 스킬 효과는 '효과 내용' 기준으로 아래 ACTIVE / PASSIVE 표에 스킬 이름별로 구현
import { sigilFor } from './gear-core.js';
import { critRate, RULES, elementMultiplier, cardElemMult, statusResistHalf, calcDamage, gainXp, heroLocked, killXp, levelDown, levelUpOnce, genderMult, baseEvade, fieldCount } from './rules.js';
import { poolCard, makeUnit } from './rules.js';
const YURI_AWAKE_ID = '10326';   // [각성] 임유리

export const SK = {
  MP_BASE: 50, MP_PER_MEN: 1,           // 최대 MP = 50 + MEN (51~150)
  MP_REGEN_BASE: 4, MP_REGEN_PER_MOR: 0.16, // 턴당 MP 회복 = 4 + MOR × 0.16 (약 4~20)
  MP_START_RATIO: 0.5,                  // 소환 시 MP 50%로 시작
  MP_ABSORB_RATIO: 0.2, MP_ABSORB_MIN: 3, // 처치 시 상대가 가진 현재 MP의 20% 흡수 (최소 3)
  SYNERGY: { 2: 0.10, 3: 0.15, 4: 0.20, 5: 0.30 }, // 같은 속성 필드 장수별 ATK·DEF 보너스
};

let SKILL_DB = {}, COMBOS = [];
export function setSkillData(skills, combos) { SKILL_DB = skills || {}; COMBOS = combos || []; }
export const skillsOf = id => SKILL_DB[String(id)] || [];
export const combos = () => COMBOS;
/** AI keeps judging by the old type when a skill's displayed type was reclassified. */
export const aiType = s => s?.aiType || s?.type;

// ---- 이벤트 (UI 로그·연출, 시뮬 통계) ----
let emitFn = () => {};
export function setEmitter(fn) { emitFn = fn || (() => {}); }
export function getEmitter() { return emitFn; }
export const emit = ev => emitFn(ev);
let rng = Math.random;
export function setRng(f) { rng = f; }

// ---- 플레이어 / 유닛 초기화 ----
let uidSeq = 1;
/** 범용 증표 59종 유닛 보정 (gear-core.js applyGear → card.gsx). 없으면 null */
export const GX = u => u?.base?.gsx || u?.card?.gsx || null;
/** 범용 증표: 지속 피해(출혈·화상·중독·HP 고갈) 배율 — 거는 쪽 src 의 보정. 없으면 {} */
export const gdotData = (src, kind) => { const g = GX(src); if (!g) return {}; const k = kind === 'dot' ? 'poison' : kind, x = (g.dotAll || 0) + (g[k] || 0); return x ? { gdot: 1 + x / 100 } : {}; };
/** first: 선공 플레이어. 시작 배치(0턴) 때 생기는 상태는 선공 쪽이면 '자기 턴 진행 중'으로 보고 +1턴 (자기 턴 종료에 바로 꺼져 상대 턴을 못 막던 문제) */
export function initPlayers(a, b, first) {
  for (const [p, f] of [[a, b], [b, a]]) Object.assign(p, { foe: f, grave: [], once: {}, st: {}, actionLock: 0, activeSyn: [], activeCombos: [] });
  if (first !== undefined) TURN.p = first;
}
/** 필드에 카드 배치 (소환). 게임·시뮬 공용 */
/** front=true: 새로 소환한 카드를 필드 맨 앞(왼쪽)에 놓음 (턴 중 소환). 스토리 시작 배치는 출전 순서 유지(false) */
export function placeUnit(p, card, makeUnit, front = false) {
  const u = makeUnit(card, uidSeq++);
  initUnit(u, p);
  front ? p.field.unshift(u) : p.field.push(u);
  gsxOnPlace(u);
  refreshAll(p);
  onUnlockCheck(u);
  return u;
}
/** 범용 증표: 소환(출전) 직후 — 처음 N턴 피해 면역 · 처음 N턴 디버프 면역 */
function gsxOnPlace(u) {
  const g = GX(u); if (!g) return;
  if (g.dmgImm) addStatus(u, 'immune', g.dmgImm, { label: '증표: 피해 면역' }, 'immune');
  if (g.debImmT) addStatus(u, 'debuffImmune', g.debImmT, { label: '증표: 디버프 면역' }, 'debuffImmune');
}
export function initUnit(u, p) {
  u.owner = p;
  u.maxMp = Math.round(SK.MP_BASE + (u.base.MEN || 0) * SK.MP_PER_MEN) + (GX(u)?.mp | 0);   // 범용 증표: MP +N
  u.mp = Math.round(u.maxMp * SK.MP_START_RATIO);
  u.mpRegen = Math.round(SK.MP_REGEN_BASE + (u.base.MOR || 0) * SK.MP_REGEN_PER_MOR);
  const g = u.base.gear;   // 장비 (gear-core.js): 시작 MP·MP 회복
  if (g?.mpStart) u.mp = Math.min(u.maxMp, u.mp + Math.round(u.maxMp * g.mpStart / 100));
  if (g?.mpRegen) u.mpRegen = Math.round(u.mpRegen * (1 + g.mpRegen / 100));
}

// ---- 상태이상 ----
export const STATUS = {
  bleed:   { icon: '🩸', img: 'bleed', label: '출혈', debuff: true, desc: 'ATK·DEF -5%, 걸릴 때 최대 HP 5% 손실, 매 턴 시작 시 HP -3%' },
  para:    { icon: '⚡', img: 'st_para', label: '마비', debuff: true, desc: '행동 불가 (연속 2턴 마비 불가)' },
  confuse: { icon: '💫', img: 'st_confuse', label: '혼란', debuff: true, desc: '자기 턴에 아군을 강제 공격' },
  disrupt: { icon: '🌀', img: 'st_disrupt', label: '교란', debuff: true, desc: '자기 턴에 자기 본진을 강제 공격' },
  immune:  { icon: '🔰', img: 'immune', label: '피해 면역', desc: '모든 피해 무효' },
  debuffImmune: { icon: '✳️', img: 'st_debuff_immune', label: '디버프 면역', desc: '디버프에 걸리지 않음' },
  bleedCounter: { icon: '🩸', img: 'bleed', label: '반격 출혈', desc: '반격한 상대에게 1턴 출혈' },
  taunt:   { icon: '🎯', img: 'taunt', label: '도발', desc: '상대는 이 카드부터 공격해야 함' },
  esoteric:{ icon: '☠️', img: 'st_esoteric', label: 'Esoteric', debuff: true, desc: '매 턴 HP -10%, ATK -3% 누적' },
  poison:  { icon: '🧪', img: 'st_dot', label: '중독', debuff: true, desc: '매 턴 시작 시 최대 HP 15% 감소' },
  dot:     { icon: '🩻', img: 'st_dot', label: 'HP 고갈', debuff: true, desc: '매 턴 시작 시 HP 감소' },
  regen:   { icon: '💚', img: 'heal', label: '재생', desc: '매 턴 시작 시 HP 회복' },
  noheal:  { icon: '🚫', img: 'st_noheal', label: '회복 불가', debuff: true, desc: 'HP가 회복되지 않음' },
  decoy:   { icon: '🪞', img: 'st_decoy', label: '대신 맞기', desc: '이 카드를 향한 기본 공격을 상대 카드가 대신 맞음' },
  pleading:{ icon: '🛡️', img: 'st_pleading', label: '꼭 이래야해?', desc: '피해 50% 감면, 반격 250%, 종료 시 HP 30% 회복' },
  seed:    { icon: '🌱', img: 'st_seed', label: '쾌락의 씨앗', desc: '종료 시 HP 5% 회복' },
  '존재의 증명': { icon: '⌛', img: 'st_dot', label: '존재의 증명', debuff: true, desc: '다음 턴 시작 시 최대 HP 80% 제거 (HP 80% 미만이면 즉사)' },
  provoked:{ icon: '🎯', img: 'taunt', label: '도발당함', debuff: true, desc: '도발한 카드만 공격할 수 있고 스킬을 쓸 수 없음' },
  notweak: { icon: '😤', img: 'taunt', label: '나는 약하지 않아', desc: '도발 효과가 끝나면 최대 HP 30% 회복' },
  vow:     { icon: '🛡️', img: 'def', label: '지킨다', desc: '이영아가 같은 필드에 있는 동안 매 턴 DEF +0.4% 누적, 최대 HP 2% 회복' },
  thorns:  { icon: '🌵', img: 'st_thorns', label: '반격 강화', desc: '받는 피해 감소·반격 배율 증가 (반격으로는 공격자가 쓰러지지 않음)' },
  freeze:  { icon: '🧊', label: '동결', debuff: true, desc: '다음 자기 턴 행동 불가 (공격·스킬 X, 반격은 함). 풀린 뒤 1턴은 다시 안 얼음 (얼음 속성 일반 공격 10%)' },
  burn:    { icon: '🔥', label: '화상', debuff: true, desc: '주는 피해 -5%, 매 턴 시작 시 HP -3% (불 속성 기본 공격, 2턴)' },
  blind:   { icon: '🌫️', label: '명중 저하', debuff: true, desc: '기본 공격이 확률로 빗나감 (스킬은 영향 없음)' },
  wingSummon: { icon: '🪽', label: '소환됨', desc: '[암흑 소환]으로 나온 카드. 지속이 끝나면 사라짐 (처치 보상·XP 없음)' },
  sisterSwap: { icon: '🔄', label: '선미영 교체', desc: '선나영 대신 선미영이 전투 (끝나면 선나영 HP 100% 회복, 선미영이 쓰러지면 선나영도 쓰러짐)' },
  evade:   { icon: '💨', img: 'st_evade', label: '회피', desc: '기본 공격을 확률로 회피 (회피 시 피해·반격 없음, 스킬은 회피 불가)' },
  endure:  { icon: '💢', img: 'st_endure', label: '불사', desc: 'HP가 1 아래로 내려가지 않음 (즉사 포함)' },
  stagger: { icon: '💫', label: '흔들림!', debuff: true, desc: '수비대장이 큰 피해를 맞아 흔들림: ATK·DEF -20%, 받는 피해 50%가 진영 HP로' },
  guard:   { icon: '🛡️', img: 'def', label: '대신 맞기', desc: '지정한 아군을 향한 기본 공격을 대신 맞음' },
  soulsteal:{ icon: '👻', img: 'st_soulsteal', label: '영혼 강탈', desc: '이 카드를 기본 공격한 상대의 MP 20% 제거' },
  seal:    { icon: '🔒', img: 'st_noheal', label: '기술 봉인', debuff: true, desc: '액티브 스킬을 쓸 수 없음 (기본 공격은 가능)' },
  lifesteal: { icon: '🩸', img: 'heal', label: '흡혈', desc: '공격 시 준 피해의 일부만큼 HP 회복' },
  mod:     { icon: '', label: '' },
};
const MOD_ICON = (atk, def) => (atk > 0 || def > 0) ? '🔺' : '🔻';
const MOD_IMG = (atk, def) => (atk > 0 || def > 0) ? 'buff_up' : 'buff_down';

/** 상태 부여. turns: '자기 턴' 기준 지속. 대상 소유자의 턴 중에 걸리면 현재 턴은 세지 않음 */
export function addStatus(u, key, turns, data = {}, kind = key) {
  if (SKC && (typeof data.atk === 'number' || typeof data.def === 'number')) data = { ...data, ...(typeof data.atk === 'number' ? { atk: skScale(data.atk) } : {}), ...(typeof data.def === 'number' ? { def: skScale(data.def) } : {}) };   // 스킬 레벨
  const def = STATUS[kind] || {};
  const g = SKC && ACTOR === SKC.u ? SKC.g : null;
  if (g && Object.keys(g).length) {   // 증표 v2 (시전 중인 스킬의 개조값)
    const foe = u.owner !== SKC.u.owner;
    if (turns < 50) turns = Math.max(1, turns + (g.dur | 0) + (g.durK?.[kind] | 0));
    data = { ...data };
    if (foe) { if (g.dAtk && data.atk < 0) data.atk -= g.dAtk; if (g.dDef && data.def < 0) data.def -= g.dDef; if (g.dotAdd && kind === 'dot' && typeof data.pct === 'number') data.pct += g.dotAdd; }
    else {
      if (g.bDef && data.def > 0) data.def += g.bDef;
      if (g.heal && kind === 'regen' && typeof data.pct === 'number') data.pct *= g.heal;
      if (g.eh && typeof data.endHeal === 'number') data.endHeal += g.eh;
      if (kind === 'decoy') { if (g.subDmg) data.subDmg = g.subDmg; if (g.subBleed) data.subBleed = g.subBleed; }
      if (kind === 'pleading' || kind === 'thorns') { const P = kind === 'pleading';
        if (g.red) data.red = (data.red ?? (P ? 0.5 : 0)) + g.red; if (g.cm) data.cm = (data.cm ?? (P ? 2.5 : 1)) + g.cm; if (g.cmKill) data.canKill = true; }
    }
  }
  if (kind === 'taunt' && turns < 50 && GX(u)?.tauntDur && (!ACTOR || ACTOR === u)) turns += GX(u).tauntDur;   // 범용 증표: 도발 +N턴
  if (ACTOR && ACTOR.owner !== u.owner && (kind === 'bleed' || kind === 'burn' || kind === 'poison' || kind === 'dot') && data.gdot == null) { const gd = gdotData(ACTOR, kind); if (gd.gdot) data = { ...data, ...gd }; }   // 범용 증표: 지속 피해 +%
  const isDebuff = def.debuff || (data.atk < 0 || data.def < 0);
  if (isDebuff && (u.st.debuffImmune || hasPassive(u, '반야') || GX(u)?.debImm)) { emit({ type: 'resist', unit: u, text: '디버프 면역' }); return false; }
  if (isDebuff && u.base?.gear?.debRes && chance(u.base.gear.debRes / 100)) { emit({ type: 'resist', unit: u, text: '장비 저항' }); return false; }
  // 디버프 반사 패시브 (장서현·장서아): 모든 디버프 면역 + 시전자(스킬 사용 중인 카드)에게 그대로 반환
  if (isDebuff && REFLECT_PASSIVES.some(n => hasPassive(u, n))) {
    emit({ type: 'resist', unit: u, text: '디버프 반사' });
    const c = ACTOR;
    if (c && c !== u && c.owner && c.owner !== u.owner && c.owner.field.includes(c) && !reflecting) { reflecting = true; try { if (addStatus(c, key, turns, data, kind)) stats.count('디버프 반사'); } finally { reflecting = false; } }
    return false;
  }
  // BALANCE·UNLIMITED: 상태이상 발동 확률 절반 (걸릴 때 50%로 저항)
  if (isDebuff && statusResistHalf(u.base || u.card) && chance(0.5)) { emit({ type: 'resist', unit: u, text: '상태이상 저항' }); return false; }
  if (kind === 'para' && !data.force && (u.paraBlock || u.st.para)) return false;   // data.force: 연속 마비 금지 예외 (장서현 [안타까운 거죠!])
  const t = turns + (u.owner === TURN.p ? 1 : 0);
  u.st[key] = { ...(u.st[key] || {}), ...data, kind, t: Math.max(t, u.st[key]?.t || 0) };
  emit({ type: 'status', unit: u, kind, key, text: data.label || def.label, atk: data.atk, def: data.def });
  return true;
}
export const TURN = { p: null };
export const REFLECT_PASSIVES = ['뭐하는 건디...', '시도는 좋았어요'];
let reflecting = false;
/** 즉사. 12/14 형님: 모든 즉사는 피해 면역·불사 등 버프를 무시하고 통함. 반사 패시브 카드(패시브)는 즉사 면역 (force 면 무시). 스토리 보스 '쓰러지지 않음'(u.undying, 버프 아님)은 checkDeath 에서 그대로 유지 */
function instaKill(t, src, force = false) {
  if (!force && REFLECT_PASSIVES.some(n => hasPassive(t, n))) { emit({ type: 'resist', unit: t, text: '즉사 면역' }); return false; }
  delete t.st.immune; delete t.st.endure;
  t.hp = 0; emit({ type: 'dmg', unit: t, dmg: '즉사' }); return checkDeath(t, src);
}   // 현재 턴 플레이어

export function statusIcons(u) {
  const out = [];
  for (const [k, s] of Object.entries(u.st)) {
    if (s.kind === 'mod') out.push({ icon: MOD_ICON(s.atk || 0, s.def || 0), img: MOD_IMG(s.atk || 0, s.def || 0), title: `${s.label || k} (${s.t}턴)` });
    else if (STATUS[s.kind]) out.push({ kind: s.kind, t: ['dot', 'esoteric', 'poison', 'regen', 'bleed', 'burn', 'freeze', 'blind', 'wingSummon'].includes(s.kind) ? s.t : 0, icon: STATUS[s.kind].icon, img: STATUS[s.kind].img, title: s.kind === 'vow' ? `지킨다: DEF +${(s.def * 100).toFixed(1)}% (이영아와 함께)` : s.kind === 'provoked' ? `도발당함: ${s.by?.card?.name || ''}만 공격 · 스킬 불가 (${s.t}턴)` : `${STATUS[s.kind].label} (${s.t}턴)` });
  }
  if (u.card?.blindP) out.push({ kind: 'blind', icon: STATUS.blind.icon, img: STATUS.blind.img, title: `명중 저하: 기본 공격 ${Math.round(u.card.blindP * 100)}% 빗나감 (전투 내내)` });
  if (u.pairShield) out.push({ icon: '🛡️', title: `자매의 가호: 피해 무효 (${u.pairShield}턴까지)` });
  if (u.cry) out.push({ icon: '😇', img: 'st_cry', title: `천사의 절규 ×${u.cry}` });
  return out;
}

// ---- 스탯 재계산 (레벨·아이템·강화는 raw, 시너지·조합·상태는 배율) ----
const hasPassive = (u, name) => u.sk?.some(s => s.name === name && s.mode === 'passive' && u.level >= s.unlock);
const sideHasPassive = (p, name) => p.field.some(u => hasPassive(u, name));
const foeHasPassive = (p, name) => p?.foe ? sideHasPassive(p.foe, name) : false;
const findPassiveUnit = (p, name) => p.field.find(u => hasPassive(u, name));
/** 걸린 상태들의 수치 합 (crit: 치명타 +, evd: 회피 -) */
const stSum = (u, k) => { let x = 0; for (const s of Object.values(u?.st || {})) x += s?.[k] || 0; return x; };
/** 화면 연출용 이벤트 (맞는 순간 연출: cleanse·cdDown·strip·debuffUp·counterKill). 전투 결과에는 영향 없음 */
const fxEv = (u, fx) => emit({ type: 'fx', unit: u, fx });
/** 임철영 [맹수의 표식] (시트 12/14 신캐): 상대 필드에 있으면 기본 공격 명중 -5% */
export const accDown = u => foeHasPassive(u?.owner, '맹수의 표식') ? 0.05 : 0;

export function refreshAll(p) { if (!p) return; refreshSide(p); if (p.foe) refreshSide(p.foe); }
function refreshSide(p) {
  const cnt = {};
  p.field.forEach(u => { cnt[u.card.class] = (cnt[u.card.class] || 0) + 1; });
  p.activeSyn = Object.entries(cnt).filter(([, n]) => n >= 2).map(([cls, n]) => ({ cls, n, pct: SK.SYNERGY[Math.min(5, n)] }));
  const ids = new Set(p.field.map(u => String(u.base.id)));
  p.activeCombos = COMBOS.filter(c => c.cards.every(id => ids.has(id)));
  const tough = foeHasPassive(p, '쉽게 보면 죽을 걸?'), beast = foeHasPassive(p, '맹수의 표식'), iceBomb = foeHasPassive(p, '약품은...이렇게 하면 터진단다.');
  const lvAura = (side, name, base) => side.field.filter(x => hasPassive(x, name)).reduce((t, x) => t + base + 0.002 * (x.level - 1), 0);
  const auraA = lvAura(p, '비오는 밤', 0.03) - (p.foe ? lvAura(p.foe, '응? 어쩌라고?', 0.02) : 0);
  const auraD = (p.foe ? lvAura(p.foe, '마지막 바람', 0.02) : 0) - (foeHasPassive(p, '넌 안 된다니까?') ? 0.05 : 0) - (foeHasPassive(p, 'Noli spem tibi erigere') ? 0.1 : 0);   // 김성진 Noli: 상대 필드 DEF -10%
  // 스토리 리더 스킬: 리더가 내 필드에 있는 동안 아군 ATK·DEF·HP %, 상대 리더의 적 전체 감소(eAtk·eDef)는 여기서 뺌
  const lsOn = side => side && side.leaderSkill && side.field.some(x => x.isLeader) ? side.leaderSkill : null;
  const ls = lsOn(p), fls = lsOn(p.foe);
  const lA = (ls?.atk || 0) - (fls?.eAtk || 0), lD = (ls?.def || 0) - (fls?.eDef || 0), lH = ls?.hp || 0;
  for (const u of p.field) {
    let a = lA, d = lD, h = lH;
    const syn = p.activeSyn.find(s => s.cls === u.card.class); if (syn) { const e = (GX(u)?.elem || 0) / 100; a += syn.pct + e; d += syn.pct + e; }   // 범용 증표: 속성 버프 +%
    for (const c of p.activeCombos) if (c.scope === 'all' || c.cards.includes(String(u.base.id))) { if (c.atk) a += c.value; if (c.def) d += c.value; if (c.hp) h += c.value; }
    for (const s of Object.values(u.st)) { a += s.atk || 0; d += s.def || 0; }
    if (u.st.esoteric) a -= 0.03 * (u.st.esoteric.stack || 0);
    a += auraA; d += auraD;
    if (u.cry) { const c = 0.05 + (sigM(u, idxOf(u, '천사의 절규'))?.cryStat || 0); a += c * u.cry; d += c * u.cry; }   // 증표 v2: 상승 +%p
    if (hasPassive(u, '부덕의 괴력')) a += 0.1;   // 서태우
    if (hasPassive(u, '마르쉐')) d += 0.05;       // 유아리
    if (tough) { a -= 0.1; d -= 0.1; }   // 천혜영 [쉽게 보면 죽을 걸?]: 적 전체 ATK·DEF -10%
    if (beast) d -= 0.1;   // 임철영 [맹수의 표식]: 적 전체 DEF -10%
    if (iceBomb && u.st.freeze) d -= 0.4;   // 김현지 [약품은...이렇게 하면 터진단다.]: 동결된 적 DEF -40%
    if (u.tjAtk && hasPassive(u, '단단하게 간다')) a += 0.02 * u.tjAtk;   // 조태진: 매 턴 ATK +2% (최대 20%)
    u.mods = { atk: a, def: d, hp: h };
    u.card.ATK = Math.max(1, Math.round(u.raw.ATK * Math.max(0.1, 1 + a)));
    u.card.DEF = Math.max(0, Math.round(u.raw.DEF * Math.max(0, 1 + d)));
    const wantHp = Math.round(u.base.HP * h);
    if (wantHp !== u.comboHp) { const dlt = wantHp - u.comboHp; u.comboHp = wantHp; u.maxHp += dlt; u.hp = Math.max(1, u.hp + dlt); }
    u.card.HP = u.maxHp;
  }
}

// ---- 피해 / 회복 / 사망 ----
let noCounter = 0;
/** 스킬 타격: pct = 공격력 배율. DEF는 배율만큼 비례 차감 (10회×20% = 1회×200%) */
export function skillDamage(src, target, pct, { ignoreDef = 0, extra = 1 } = {}) {
  const g = SKC && SKC.u === src ? SKC.g : null;   // 증표 v2: 배율 +%p · 방어 무시 +%p · 추가 피해 +%p
  if (g) { if (g.pa) pct += g.pa; if (g.ign) ignoreDef = Math.min(1, ignoreDef + g.ign); if (g.xa && extra > 1) extra += g.xa; }
  { const gi = GX(src)?.ign; if (gi) ignoreDef = Math.min(1, ignoreDef + gi / 100); }   // 범용 증표: 방어 N% 무시
  const mult = target ? cardElemMult(src.card, target.card) : 1;
  const def = target ? target.card.DEF * (1 - ignoreDef) : 0;
  return Math.max(1, Math.floor(src.card.ATK * pct * RULES.DAMAGE_MULT * mult * extra - def / 2 * pct));
}
/** 유닛에 피해 (면역·흡혈 처리). 반환: 실제 피해 */
// ===== 스킬 레벨 (E-6): 스토리·탑·소탕의 내 카드만. card.skillLv = { "1": 3 } (스킬 순번 1부터). 아케이드·적 카드는 Lv1 =====
export const SKILL_LV_MAX = 10, SKILL_LV_STEP = 0.03, SKILL_LV_PSTEP = 0.01;   // 레벨당 효과 +3% · 확률 +1%p (Lv10 +9%p)
export const skillLvMult = lv => 1 + SKILL_LV_STEP * (Math.min(SKILL_LV_MAX, Math.max(1, lv | 0 || 1)) - 1);
export const skillLvProb = lv => SKILL_LV_PSTEP * (Math.min(SKILL_LV_MAX, Math.max(1, lv | 0 || 1)) - 1);
export const skillCdAt = (cd, lv) => cd <= 0 ? cd : Math.max(1, cd - (lv >= 5 ? 1 : 0) - (lv >= 10 ? 1 : 0));
/** 유닛의 스킬 레벨 (액티브만, 패시브는 항상 1) */
export function skillLvOf(u, s) {
  if (!s || s.mode !== 'active') return 1;
  const i = (u.sk || []).indexOf(s), m = u.base?.skillLv || u.card?.skillLv;
  return i < 0 || !m ? 1 : Math.min(SKILL_LV_MAX, Math.max(1, m[i + 1] | 0 || 1));
}
/** 증표 v2: 유닛 u 의 스킬 번호 i(1~4) 개조값 (gear-core sigilMods). 없으면 null */
export const sigM = (u, i) => { const g = u?.base?.sigil || u?.card?.sigil; return g?.v2 && i ? (g.mods?.[i] || null) : null; };
/** 스킬 s 의 번호 (1부터, u.sk 순서 = 시트 스킬 순서) */
export const skIdx = (u, s) => { const l = u?.sk || []; let i = l.indexOf(s); if (i < 0 && s) i = l.findIndex(x => x.name === (s.name || s)); return i + 1; };
export const skillCd = (u, s) => { const sg = sigilFor(u, s.name), v2 = sigM(u, skIdx(u, s)), c = skillCdAt(sg?.cooldown ?? s.cooldown, skillLvOf(u, s)); if (c <= 0) return c; const r = Math.max(sg ? 2 : 1, c - (u.base?.gear?.cd || 0)); return v2?.cd ? Math.max(1, r - v2.cd) : r; };   // 증표 쿨타임 최소 2 · 장비 쿨타임 -1 · 증표 v2 쿨타임 -N (최소 1)
/** 스킬 MP (증표가 바꾼 값 우선, 증표 v2 MP -N) */
export const skillMp = (u, s) => { const m = sigilFor(u, s.name)?.mp ?? s.mp, v2 = sigM(u, skIdx(u, s)); return v2?.mp ? Math.max(0, m - v2.mp) : m; };
/** 스킬 실행 중 배율 ({ u: 시전자, m: 배율 }). 시전자가 주는 피해·자기 편 회복·ATK/DEF 버프/디버프 수치에만 적용 */
let SKC = null;
let TICK = null;
let CRIT_HOOK = null;   // 조태진 [터프한 사나이다]: 스킬 중 치명타 맞은 대상 기록 ({ u, hit:Set })   // 지속 피해 틱 종류 (poison·curse) → 'dmg' 이벤트에 실어 화면 연출 구분
const skScale = v => SKC ? v * SKC.m : v;
/** 실행 중인 스킬의 증표 v2 개조값 (시전자가 src 일 때만) */
const SG = src => SKC && src && SKC.u === src ? SKC.g : null;
/** 증표 v2 타격 횟수 +N */
const NH = (src, n) => n + (SG(src)?.hits | 0);
/** 스킬 실행 맥락: 스킬 레벨(액티브) + 증표 v2 (스킬 번호 i). 둘 다 없으면 null */
function mkSKC(u, s, i) {
  const slv = s ? skillLvOf(u, s) : 1, g = sigM(u, i || (s ? skIdx(u, s) : 0));
  if (slv <= 1 && !g && !GX(u)) return null;
  return { u, m: skillLvMult(slv), p: skillLvProb(slv) + (g?.prob || 0) / 100, g: g || {} };
}
/** 패시브·반격 등 스킬 밖 발동을 그 스킬 번호의 증표 맥락으로 실행 */
function withSig(u, i, fn) {
  const k = mkSKC(u, null, i); if (!k) return fn();   // 증표 없으면 예전과 똑같이
  const prevS = SKC, prevA = ACTOR; SKC = k; ACTOR = u;
  try { return fn(); } finally { SKC = prevS; ACTOR = prevA; }
}
const idxOf = (u, name) => skIdx(u, { name });
/** 흡혈 비율: 김신현 [우습네요] (시트 12/14 액티브로 변경 → 쓰면 전투 끝까지 흡혈 상태) · 예전 패시브 */
const lsPct = u => u?.st?.lifesteal ? (u.st.lifesteal.pct || 0) : hasPassive(u, '우습네요') ? 0.3 + (sigM(u, idxOf(u, '우습네요'))?.lifesteal || 0) : 0;
/** 맞을 때 반응 패시브 (시트 12/14 신캐): 이찬주 → 공격자 1턴 화상 · 김혜진 → 공격자 40% 동결 */
function hitReact(t, src) {
  if (hasPassive(t, '바쁘게 살아봐야 남는 건 뭘까요?') && !src.st.burn && addStatus(src, 'burn', 1, {}, 'burn')) stats.count('바쁘게 살아봐야 남는 건 뭘까요?');
  if (hasPassive(t, '정말로 얼어붙는다!') && !src.freezeBlock && !src.st.freeze && !src.undying && !src.boss && chance(0.4) && addStatus(src, 'freeze', 1, {}, 'freeze')) { src.freezeBlock = 2; stats.count('정말로 얼어붙는다!'); }
}

export function damageUnit(target, dmg, src = null, { silent = false } = {}) {
  if (!target.owner.field.includes(target)) return 0;
  if (target.noDamage) { emit({ type: 'immune', unit: target }); return 0; }   // 스토리 규칙: 피해를 입지 않음 (챕터 4 각성 이민채)
  if (SKC && src === SKC.u && src.owner !== target.owner && dmg > 0) { dmg = Math.max(1, Math.round(skScale(dmg))); const g = SKC.g; if (g.fixed) dmg += g.fixed; if (g.dmg) dmg = Math.max(1, Math.round(dmg * (1 + g.dmg / 100))); }   // 스킬 레벨 · 증표 v2 (고정 +N, 피해 +%)
  if (target.st.immune) { emit({ type: 'immune', unit: target }); return 0; }
  if (src && src.owner !== target.owner && dmg > 0 && GX(src)?.flat) dmg += GX(src).flat;   // 범용 증표: 피해 +N (기본 공격·스킬·반격)
  // 성별 간 피해 (모든 모드·기본 공격·스킬·반격 공통): 남→여 85%, 여→남 105%
  if (src?.card && src.owner !== target.owner && dmg > 0) { const gm = genderMult(src.card, target.card); if (gm !== 1) dmg = Math.max(1, Math.round(dmg * gm)); }
  if (src?.card && src.owner !== target.owner && dmg > 0) {
    const sg = src.card.gear, tg = target.card?.gear;
    if (sg?.elem && cardElemMult(src.card, target.card) > 1) dmg = Math.round(dmg * (1 + sg.elem / 100));   // 장비: 속성 피해
    if (chance(critRate(src.card) + (sg?.crit || 0) + stSum(src, 'crit'))) { dmg = Math.round(dmg * (RULES.CRIT_MULT + (sg?.critDmg || 0) / 100)); emit({ type: 'crit', unit: target, src }); stats.count('치명타'); if (CRIT_HOOK && CRIT_HOOK.u === src) CRIT_HOOK.hit.add(target); }   // 치명타: 기본 공격·스킬·반격
    if (src.st?.burn) dmg = Math.max(1, Math.round(dmg * (1 - RULES.BURN_DOWN)));   // 화상: 주는 피해 -5%
    if (tg?.dr) dmg = Math.max(1, Math.round(dmg * (1 - tg.dr / 100)));   // 장비: 피해 감소
    if (RULES.EL_PASSIVE_ON && target.card?.class === 'ICE' && chance(RULES.ICE_GUARD_P)) { dmg = Math.max(1, Math.round(dmg * RULES.ICE_GUARD_MULT)); emit({ type: 'elfx', unit: target, kind: 'guard' }); }   // 얼음 방어
  }
  if (target.st.pleading) dmg = Math.round(dmg * (1 - (target.st.pleading.red ?? 0.5)));
  if (target.st.thorns?.red) dmg = Math.round(dmg * (1 - target.st.thorns.red));   // 이게 프로야·에메랄드 쇼크
  target.hp -= dmg;
  if (target.undying && target.hp < 1) target.hp = 1;   // 스토리 보스: 쓰러지지 않음
  if (target.st.endure && target.hp < 1) target.hp = 1;   // 불사 (언니니까!·카르밀라...사랑해)
  if (src && dmg > 0 && src.owner !== target.owner) emit({ type: 'dealt', src, dmg });
  if (src?.card && dmg > 0 && src.owner !== target.owner && src.hp > 0 && src.owner?.field?.includes(src)) hitReact(target, src);
  if (!silent) emit(TICK ? { type: 'dmg', unit: target, dmg, tick: TICK } : { type: 'dmg', unit: target, dmg });
  if (target.guard && src && src.owner && src.owner !== target.owner && dmg > 0 && target.owner.field.includes(target)) staggerHit(target, dmg, src);
  if (src && src.hp > 0 && lsPct(src) && heal(src, Math.round(dmg * lsPct(src)), '흡혈')) stats.count('우습네요');
  { const g = SG(src); if (g?.drain && dmg > 0 && src.hp > 0 && src.owner !== target.owner) heal(src, Math.round(dmg * g.drain), '증표 흡수'); }
  { const g = src && src.owner !== target.owner && dmg > 0 ? GX(src) : null;   // 범용 증표: 모든 공격 흡혈 N% · 모든 공격 화상 확률
    if (g?.ls && src.hp > 0) heal(src, Math.round(dmg * g.ls / 100), '증표 흡혈');
    if (g?.aBurn && target.hp > 0 && target.owner.field.includes(target) && chance(g.aBurn / 100)) addStatus(target, 'burn', RULES.BURN_TURNS, gdotData(src, 'burn'), 'burn'); }
  if (src && src.hp > 0 && src.owner !== target.owner && hasPassive(src, '플레쉬') && heal(src, Math.round(dmg * 0.1), '플레쉬')) stats.count('플레쉬');
  return dmg;
}
export function heal(u, amt, why = '') {
  if (!u.owner.field.includes(u) || amt <= 0 || u.st.noheal) return 0;
  if (SKC && u.owner === SKC.u.owner) { amt = skScale(amt); if (SKC.g.heal) amt *= SKC.g.heal; }   // 스킬 레벨 · 증표 v2 회복 배율
  { const hs = SKC?.u || ACTOR, o = hs && hs.owner === u.owner ? GX(hs)?.healOut : 0, i = GX(u)?.healIn; if (o) amt *= 1 + o / 100; if (i) amt *= 1 + i / 100; }   // 범용 증표: 회복력 (줄 때 · 받을 때)
  const h = Math.min(u.maxHp - u.hp, Math.round(amt)); if (h <= 0) return 0;
  u.hp += h; emit({ type: 'heal', unit: u, amt: h, why }); return h;
}
export function healHero(p, amt) { if (SKC && p === SKC.u.owner) { amt = skScale(amt); if (SKC.g.heal) amt *= SKC.g.heal; } const b = p.hp; p.hp = Math.min((p.maxHp || RULES.HERO_HP), p.hp + Math.round(amt)); if (p.hp > b) emit({ type: 'heroHeal', p, amt: p.hp - b }); return p.hp - b; }

/** 수비대장 흔들림: 큰 한 방 → 1턴 ATK·DEF 감소 (수비대장마다 쿨타임), 흔들리는 동안 받는 피해 일부가 진영 HP로 */
function staggerHit(t, dmg, src) {
  const o = t.owner, now = o.turnsTaken || 0;
  if (!t.st.stagger && dmg >= t.maxHp * RULES.STAGGER_HIT_PCT && now >= (t.staggerReady || 0)) {
    const d = -RULES.STAGGER_DOWN;
    if (addStatus(t, 'stagger', RULES.STAGGER_TURNS, { atk: d, def: d }, 'stagger')) { t.staggerReady = now + RULES.STAGGER_TURNS + RULES.STAGGER_CD; refreshAll(o); emit({ type: 'stagger', unit: t }); }
  }
  if (t.st.stagger && !o.noBase) damageHero(o, Math.max(1, Math.round(dmg * RULES.STAGGER_PASS)), src.owner, 'stagger', src);
}

/** 본진 피해. srcOwner가 자기 첫 N턴이면 차단 (자기 본진 강제 공격은 예외) */
export function damageHero(p, dmg, srcOwner, kind = 'hit', srcUnit = null) {
  if (p.noBase) {   // 스토리 일반전: 진영 없음. 진영을 노린 피해는 상대 카드(HP 가장 낮은 카드)에게, 초과·자기 피해는 무효
    if (kind === 'overflow' || kind === 'self' || !srcOwner || srcOwner === p) return 0;
    const t = p.field.filter(u => u.hp > 0 && !u.undying).sort((a, b) => a.hp - b.hp)[0];
    if (t) { damageUnit(t, Math.round(dmg), srcUnit); checkDeath(t, srcUnit); }
    return 0;
  }
  if (srcOwner && srcOwner !== p && heroLocked(srcOwner)) return 0;
  if (p.st.heroInvuln) { emit({ type: 'heroImmune', p }); return 0; }
  if (SKC && srcOwner === SKC.u.owner && srcOwner !== p && kind !== 'self' && dmg > 0) { dmg = Math.max(1, Math.round(skScale(dmg))); if (srcUnit === SKC.u && SKC.g.dmg) dmg = Math.max(1, Math.round(dmg * (1 + SKC.g.dmg / 100))); }   // 스킬 레벨 (보스 진영) · 증표 v2 피해 +%
  if (srcUnit && srcOwner && srcOwner !== p && srcUnit.card?.grade === 'MYTHIC RARE') dmg = Math.max(1, Math.round(dmg * RULES.MR_HERO_DMG_RATIO));
  if (p.st.heroShield) dmg = Math.max(1, Math.round(dmg / (1 + p.st.heroShield.def)));
  p.hp -= dmg;
  if (srcUnit && dmg > 0 && srcUnit.owner !== p) emit({ type: 'dealt', src: srcUnit, dmg });
  if (kind !== 'attack' && kind !== 'overflow') emit({ type: 'hero', p, dmg, kind });
  if (srcUnit && srcUnit.hp > 0 && lsPct(srcUnit)) heal(srcUnit, Math.round(dmg * lsPct(srcUnit)), '흡혈');
  if (srcUnit && srcUnit.hp > 0 && hasPassive(srcUnit, '플레쉬')) heal(srcUnit, Math.round(dmg * 0.1), '플레쉬');
  if (p.hp <= 0) {
    const zen = !p.once['참선'] && findPassiveUnit(p, '참선');
    if (zen) {
      p.once['참선'] = 1; stats.count('참선'); p.hp = Math.min((p.maxHp || RULES.HERO_HP), Math.max(0, p.hp) + 300);
      p.st.heroInvuln = { t: 1 + (TURN.p === p ? 1 : 0) };
      emit({ type: 'passive', unit: zen, name: '참선', text: '본진 붕괴 직전! 1턴 무적 + HP 300 회복' });
    } else p.hp = 0;
  }
  return dmg;
}
/** HP 0 이하 유닛 정리 → 무덤, 사망 트리거, 처치 보상 */
export function checkDeath(u, killer = null) {
  const p = u.owner;
  if (u.hp > 0 || !p.field.includes(u)) return false;
  if (u.undying) { u.hp = 1; return false; }   // 스토리 보스: 즉사·스킬로도 쓰러지지 않음
  if (u.st.endure) { u.hp = 1; emit({ type: 'resist', unit: u, text: '불사' }); return false; }
  // 하지은 나는 쓰러지지 않아: 사망 시 1회 즉시 부활 (HP 50%), 1턴 피해 면역
  if (hasPassive(u, '나는 쓰러지지 않아') && !u.fired['나는 쓰러지지 않아:rev']) {
    u.fired['나는 쓰러지지 않아:rev'] = 1; stats.count('나는 쓰러지지 않아');
    u.hp = Math.max(1, Math.round(u.maxHp * JIEUN_REVIVE_HP));
    addStatus(u, 'immune', 1, {}, 'immune');
    emit({ type: 'passive', unit: u, name: '나는 쓰러지지 않아', text: `부활! HP ${JIEUN_REVIVE_HP * 100}% · 1턴 피해 면역` });
    emit({ type: 'heal', unit: u, amt: u.hp, why: '나는 쓰러지지 않아' }); refreshAll(p);
    return false;
  }
  // [염원] 최윤정 너무너무 사랑해 (자신) · 절대 무너지지 마 ([염원] 최윤아): 사망 시 1회 즉시 부활 (HP 50%). 각 패시브 한 게임 1회
  { const wj = hasPassive(u, '너무너무 사랑해') && !u.fired['너무너무 사랑해:rev'] ? u : null;
    const wa = !wj && String(u.base?.id) === WISH_YUNA_ID ? p.field.find(x => x !== u && x.hp > 0 && hasPassive(x, '절대 무너지지 마') && !x.fired['절대 무너지지 마:rev']) : null;
    const src = wj || wa, nm = wj ? '너무너무 사랑해' : '절대 무너지지 마';
    if (src) { src.fired[nm + ':rev'] = 1; stats.count(nm); u.hp = Math.max(1, Math.round(u.maxHp * WISH_REVIVE_HP));
      emit({ type: 'passive', unit: src, name: nm, text: `${u.card.name} 부활! HP ${WISH_REVIVE_HP * 100}%` }); emit({ type: 'heal', unit: u, amt: u.hp, why: nm }); refreshAll(p); return false; } }
  // 제발…그만 (문유선): 사망 시 1회 부활, HP 100%, 디버프 제거, 1턴 면역 + 도발
  if (hasPassive(u, '제발…그만') && (u.fired['제발…그만'] | 0) < 1 + (sigM(u, idxOf(u, '제발…그만'))?.revive | 0)) {   // 증표 v2: 부활 횟수 +N
    u.fired['제발…그만'] = (u.fired['제발…그만'] | 0) + 1; stats.count('제발…그만');
    emit({ type: 'passive', unit: u, name: '제발…그만', skill: (u.sk || []).find(s => s.name === '제발…그만') });
    for (const [k, s] of Object.entries(u.st)) if (STATUS[s.kind]?.debuff || s.atk < 0 || s.def < 0) delete u.st[k];
    u.curse = 0; u.hp = u.maxHp;
    addStatus(u, 'immune', 1 + (sigM(u, idxOf(u, '제발…그만'))?.reviveImm | 0), {}, 'immune'); addStatus(u, 'taunt', 1, {}, 'taunt');
    emit({ type: 'heal', unit: u, amt: u.maxHp, why: '제발…그만' }); refreshAll(p);
    return false;
  }
  if (u.summoned) { unsummon(u); return true; }   // 암흑 소환 카드: 무덤·처치 보상·XP 없음
  if (u.swap) unswap(u, false);   // 선미영이 쓰러지면 선나영이 쓰러진 것으로 처리
  p.field.splice(p.field.indexOf(u), 1);
  p.grave.push(u.base);
  // 문지철 너..는..데리고..갈게: 사망 시 품성 최저 적 250 고정 피해, 처치하면 양 옆 80
  if (p.foe && hasPassive(u, '너..는..데리고..갈게')) {
    const f = p.foe, t = by(live(f).filter(x => !x.undying), x => x.base.MOR || 0);
    if (t) {
      emit({ type: 'passive', unit: u, name: '너..는..데리고..갈게', text: `${t.card.name}에게 250 고정 피해` }); stats.count('너..는..데리고..갈게');
      const nb = sides(f, t);
      damageUnit(t, 250, null);
      if (checkDeath(t, null)) { nb.forEach(x => damageUnit(x, 80, null)); nb.forEach(x => checkDeath(x, null)); }
    }
  }
  p.lastDead = u.base;
  // 유가을 [도저히 용서 못해!]: 민유연이 쓰러지면 (전투당 1회, 유가을이 필드에 있을 때) 상대 전체 2턴 DEF -20% + 1턴 출혈
  if (p.foe && String(u.base.id) === '10115' && !p.gaeulRage) {
    const g = p.field.find(x => x !== u && x.hp > 0 && hasPassive(x, '도저히 용서 못해!'));
    if (g) { p.gaeulRage = true; emit({ type: 'passive', unit: g, name: '도저히 용서 못해!' }); stats.count('도저히 용서 못해!'); debuffAll(p.foe, '도저히 용서 못해!', 2, { def: -0.2, label: 'DEF -20%' }); live(p.foe).forEach(t => bleedOn(t, g, 1)); }
  }
  if (p.foe && hasPassive(u, '지아는 약하지 않아!')) { emit({ type: 'passive', unit: u, name: '지아는 약하지 않아!' }); stats.count('지아는 약하지 않아!'); live(p.foe).forEach(t => addStatus(t, '지아는 약하지 않아!', 1, { atk: -0.7, label: 'ATK -70%' }, 'mod')); }
  if (p.foe && hasPassive(u, '나는 멈춘다')) { emit({ type: 'passive', unit: u, name: '나는 멈춘다' }); stats.count('나는 멈춘다'); live(p.foe).forEach(t => addStatus(t, 'para', 1, {}, 'para')); }
  // 민유연 [이젠 안녕] (시트 11/26 299행): 사망 시 아군 전체 2턴 피해 면역
  if (hasPassive(u, '이젠 안녕')) { const al = p.field.filter(a => a.hp > 0); if (al.length) { emit({ type: 'passive', unit: u, name: '이젠 안녕', text: '아군 전체 2턴 피해 면역' }); stats.count('이젠 안녕'); al.forEach(a => addStatus(a, 'immune', 2, {}, 'immune')); } }
  // ===== 시트 11/27 사망 패시브 =====
  // 강나빛 [저희는 버려진 게 아니에요!]: 필드 아군 전체 배틀레벨 +1 (MAX 는 효과 없음)
  if (hasPassive(u, '저희는 버려진 게 아니에요!')) { const al = p.field.filter(a => a.hp > 0 && a.level < RULES.LEVEL_MAX); if (al.length) { emit({ type: 'passive', unit: u, name: '저희는 버려진 게 아니에요!', text: '아군 전체 배틀레벨 +1' }); stats.count('저희는 버려진 게 아니에요!'); al.forEach(a => { levelUpOnce(a); onLevelChange(a); }); } }
  // 나윤아 [제가 사라져도 꼭 이기세요.]: 아군 디버프 전부 해제 + 1턴 DEF +10%
  if (hasPassive(u, '제가 사라져도 꼭 이기세요.')) { const al = p.field.filter(a => a.hp > 0); if (al.length) { emit({ type: 'passive', unit: u, name: '제가 사라져도 꼭 이기세요.', text: '아군 디버프 해제 · 1턴 DEF +10%' }); stats.count('제가 사라져도 꼭 이기세요.'); al.forEach(a => { cleanseAll(a); addStatus(a, '제가 사라져도 꼭 이기세요.', 1, { def: 0.1, label: 'DEF +10%' }, 'mod'); }); } }
  // 나윤영 [제가 드릴 수 있는 건 이게 전부입니다.]: 아군 디버프 전부 해제 + 최대 HP 20% 회복
  if (hasPassive(u, '제가 드릴 수 있는 건 이게 전부입니다.')) { const al = p.field.filter(a => a.hp > 0); if (al.length) { emit({ type: 'passive', unit: u, name: '제가 드릴 수 있는 건 이게 전부입니다.', text: '아군 디버프 해제 · HP 20% 회복' }); stats.count('제가 드릴 수 있는 건 이게 전부입니다.'); al.forEach(a => { cleanseAll(a); heal(a, a.maxHp * 0.2, '제가 드릴 수 있는 건 이게 전부입니다.'); }); } }
  if (p.foe && hasPassive(u, '더는 나를 밀지마')) { emit({ type: 'passive', unit: u, name: '더는 나를 밀지마' }); stats.count('더는 나를 밀지마'); live(p.foe).forEach(t => bleedOn(t, u, 2)); }
  // 2026-11-02 시트 신규 사망 패시브 (지유현·예유나)
  if (p.foe && hasPassive(u, '이렇게 사라질 수는 없어..')) { emit({ type: 'passive', unit: u, name: '이렇게 사라질 수는 없어..', text: '저주: 마비 1턴 · DEF -40% 2턴' }); stats.count('이렇게 사라질 수는 없어..');
    live(p.foe).forEach(t => { addStatus(t, 'para', 1, {}, 'para'); addStatus(t, '이렇게 사라질 수는 없어..', 2, { def: -0.4, label: 'DEF -40%' }, 'mod'); }); }
  // 류태연 [제가...잘못한 게 맞아요.] (시트 11/21): 사망 시 HR 이하 적 전체 최대 HP 50% 고정 피해 → HP 50% 이하이던 적은 사망 (피해 면역·불사는 뚫지 않음)
  if (p.foe && hasPassive(u, '제가...잘못한 게 맞아요.')) { emit({ type: 'passive', unit: u, name: '제가...잘못한 게 맞아요.', text: 'HR 이하 적 HP -50% (최대 HP 기준)' }); stats.count('제가...잘못한 게 맞아요.');
    const ts = live(p.foe).filter(t => gradeIdx(t) <= gradeIdx('HIGH RARE'));
    ts.forEach(t => damageUnit(t, Math.ceil(t.maxHp * 0.5), null)); ts.forEach(t => checkDeath(t, null)); }
  if (p.foe && hasPassive(u, '더 이상은 싫어!')) { emit({ type: 'passive', unit: u, name: '더 이상은 싫어!', text: 'SR 미만 적 HP -70%' }); stats.count('더 이상은 싫어!');
    for (const t of live(p.foe)) { if (gradeIdx(t) >= gradeIdx('SUPER RARE') || t.hp <= 1) continue;   // 현재 HP 70% 고정 피해 (피해 면역·불사는 뚫지 않음, 이 효과로는 죽지 않음)
      damageUnit(t, Math.floor(t.hp * 0.7), null); } }
  emit({ type: 'destroy', unit: u });
  // 이명진 지킨다: 맹세 중 이영아가 쓰러지면 쿨타임 전부 초기화 + 3턴 ATK +60%
  if (String(u.base.id) === YOUNGA_ID) for (const a of p.field) if (a.st.vow) vowBroken(a);
  // MP 흡수: 처치한 카드가 상대의 현재 MP 20% 흡수 (최소 3)
  if (killer && killer.owner !== p && killer.hp > 0 && killer.owner.field.includes(killer)) gainMp(killer, Math.max(SK.MP_ABSORB_MIN, Math.round((u.mp || 0) * SK.MP_ABSORB_RATIO)), '흡수');
  if (killer?.base?.gear?.killMp && killer.owner !== p && killer.hp > 0 && killer.owner.field.includes(killer)) gainMp(killer, killer.maxMp * killer.base.gear.killMp / 100, '장비');   // 장비: 처치 시 MP
  // 표식: 사망 시 시전자 MP 회복
  for (const s of Object.values(u.st)) if (s.mpOnDeath && s.caster && s.caster.owner.field.includes(s.caster)) gainMp(s.caster, s.caster.maxMp * s.mpOnDeath, s.label);
  // 천사의 절규: 아군 사망마다
  for (const a of p.field) if (hasPassive(a, '천사의 절규')) { stats.count('천사의 절규'); a.cry++; heal(a, a.maxHp * (0.2 + (sigM(a, idxOf(a, '천사의 절규'))?.cryHeal || 0)), '천사의 절규'); emit({ type: 'passive', unit: a, name: '천사의 절규' }); }
  if (killer && killer.owner !== p) {
    const o = killer.owner, before = o.mana || 0;
    o.mana = Math.min(o.manaPool ? o.maxMana : RULES.MANA_MAX, before + Math.round(u.card.cost * RULES.KILL_MANA_RATIO));   // 제한 마나: 시작 마나까지
    const refund = o.mana - before;
    o.killMana = (o.killMana || 0) + refund;
    emit({ type: 'refund', owner: o, killer, refund });
    gainXp(killer, killXp(u));
  }
  if (u.isLeader && !p.once.leaderDown) leaderDown(p, u);
  refreshAll(p);
  return true;
}
/** 스토리 리더가 쓰러짐 (1전투 1번): 아군 진영 HP −(최대의 30%). 진영이 없는 스토리 내 진영은 남은 아군 카드 전체가 각자 최대 HP의 30%를 잃음 (쓰러질 수 있음) */
function leaderDown(p, u) {
  p.once.leaderDown = 1;
  const pct = p.leaderSkill?.deathPenalty ?? 0.3;
  if (!p.noBase) {
    const dmg = Math.round((p.maxHp || RULES.HERO_HP) * pct);
    p.hp = Math.max(0, p.hp - dmg);
    emit({ type: 'leaderDown', p, unit: u, dmg, pct, base: true });
    return;
  }
  const hit = p.field.filter(a => a.hp > 0 && !a.noDamage).map(a => { const dmg = Math.max(1, Math.round(a.maxHp * pct)); a.hp -= dmg; emit({ type: 'dmg', unit: a, dmg }); return [a, dmg]; });
  emit({ type: 'leaderDown', p, unit: u, pct, dmg: hit.reduce((t, [, d]) => t + d, 0), n: hit.length });
  for (const [a] of hit) checkDeath(a, null);
}
export function gainMp(u, amt, why = '') { const b = u.mp; u.mp = Math.min(u.maxMp, Math.round(u.mp + amt)); if (u.mp > b) emit({ type: 'mp', unit: u, amt: u.mp - b, why }); }

// ---- 레벨 변화 → 해금 패시브 발동 ----
export function onLevelChange(u) { if (u.owner) { emit({ type: 'levelup', unit: u, level: u.level }); refreshAll(u.owner); onUnlockCheck(u); } }
/** 효과가 계속 켜져 있어 따로 발동 이벤트가 없는 패시브: 해금(또는 해금된 채 소환)될 때 한 번 연출 */
export const AURA_PASSIVES = new Set(['쉽게 보면 죽을 걸?', '뭐하는 건디...', '시도는 좋았어요', '우습네요', '넌 안 된다니까?', '검은 늪', '비오는 밤', '응? 어쩌라고?', '마지막 바람', '이게 반격이야', '마르쉐', '플레쉬', '부덕의 괴력', '내가 지켜준다', '너도 언젠간 죽어', '나는 쓰러지지 않아']);
function onUnlockCheck(u) {
  for (const s of u.sk || []) {
    if (s.mode === 'passive' && u.level >= s.unlock && AURA_PASSIVES.has(s.name) && !u.fired['aura:' + s.name]) {
      u.fired['aura:' + s.name] = 1; emit({ type: 'passive', unit: u, name: s.name, skill: s, text: '활성화' });
    }
    if (s.mode !== 'passive' || u.level < s.unlock || !PASSIVE_ONCE[s.name]) continue;
    const onceGame = /최초|게임 당/.test(s.note);
    if (u.fired[s.name] || (onceGame && u.owner.once[s.name])) continue;
    u.fired[s.name] = 1; if (onceGame) u.owner.once[s.name] = 1;
    emit({ type: 'passive', unit: u, name: s.name, skill: s });
    withSig(u, skIdx(u, s), () => PASSIVE_ONCE[s.name](u, u.owner, u.owner.foe, s));   // 증표 v2 (본투킬 지속 +N 등)
    stats.count(s.name);
    refreshAll(u.owner);
  }
}

// ---- 시뮬 통계 ----
export const stats = { counts: {}, count(n) { this.counts[n] = (this.counts[n] || 0) + 1; } };

// ===== 패시브: 해금 시 1회 발동 =====
const PASSIVE_ONCE = {
  '본투킬': u => { addStatus(u, 'taunt', 2, {}, 'taunt'); addStatus(u, 'immune', 2, {}, 'immune'); },
  // 이민채: 해금(소환) 후 2턴 간 쓰러지지 않음
  '카르밀라...사랑해': u => addStatus(u, 'endure', 2, { label: '불사 2턴' }, 'endure'),
  // 10/25 신규·변경 패시브 (출전·해금 시 1회)
  '미쳐간다': u => addStatus(u, 'evade', 2, { p: 0.2, def: 0.2, label: '회피·DEF +20%' }, 'evade'),   // 조윤하 (시트 12/14: DEF +20% 추가)
  '잔상': (u, p) => { for (const a of p.field) addStatus(a, 'endure', 2, { label: '잔상: 사망하지 않음 (즉사 포함)' }, 'endure'); },   // 이영아
  '언니는 강해요!': (u, p) => immuneAllies(p, a => a !== u && a.base.gender === 'FEMALE' && a.card.cost < u.card.cost, 2, '언니는 강해요!'),   // 정지선
  '몸은 약해요. 하지만 정신은 그렇지 않아!': u => { addStatus(u, 'taunt', 1, {}, 'taunt'); addStatus(u, 'endure', 1, { label: '최소 HP 1 유지' }, 'endure'); },   // 예유진
  '제가 희생양인가요?': u => { addStatus(u, 'taunt', 1, {}, 'taunt'); addStatus(u, 'endure', 1, { label: '최소 HP 1 유지' }, 'endure'); },   // 하지연 (시트 11/21, 예유진과 같은 효과)
  '반야': u => { for (const [k, s] of Object.entries(u.st)) if (STATUS[s.kind]?.debuff || s.atk < 0 || s.def < 0) delete u.st[k]; u.curse = 0; },
};

// ===== 액티브 스킬 =====
// 대상 제외 (스토리): SPARE = { 공격자 카드id: [보호 카드id...] } → 그 공격자는 기본 공격·스킬·반격·광역 모두 그 카드를 대상으로 삼지 않음
let SPARE = null, ACTOR = null;
export function setSpare(m) { SPARE = m && Object.keys(m).length ? m : null; }
export function spares(a, t) { if (!SPARE || !a || !t || a.owner === t.owner) return false; const l = SPARE[String(a.card?.id)]; return !!l && l.includes(String(t.card?.id)); }
/** 보호 규칙 때문에 칠 수 있는 상대가 하나도 없음 → 이번 턴 행동 없음 */
export function spareBlocked(u) { if (!SPARE || !SPARE[String(u?.card?.id)] || !u.owner?.foe) return false; const fs = u.owner.foe.field.filter(x => x.hp > 0); return fs.length > 0 && fs.every(x => spares(u, x)); }
const live = p => ACTOR ? p.field.filter(x => !spares(ACTOR, x)) : [...p.field];
const by = (arr, f, dir = 1) => arr.slice().sort((a, b) => dir * (f(a) - f(b)))[0];
const GRADE_ORDER = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'];
const gradeIdx = x => GRADE_ORDER.indexOf(typeof x === 'string' ? x : x.base.grade);
const immuneAllies = (p, pred, turns) => { for (const a of live(p)) if (pred(a)) addStatus(a, 'immune', turns, {}, 'immune'); };
// 선나영 [언니...도와줘요.]: 2턴 간 선미영(같은 레벨)으로 교체. 끝나면 선나영으로 돌아와 HP 100%. 선미영이 쓰러지면 선나영도 쓰러짐
export const MIYOUNG_ID = '10186';
const LV_RATE = { 'NORMAL': 0.01, 'RARE': 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06, 'LEGENDARY RARE': 0.05 };
function swapSister(u) {
  const mc = poolCard(MIYOUNG_ID); if (!mc || u.swap) return;
  const L = Math.max(1, u.base.slv || u.base.qLevel || 1), m = 1 + (LV_RATE[mc.grade] || 0.01) * (L - 1);
  const nb = { ...mc, HP: Math.round(+mc.HP * m), ATK: Math.round(+mc.ATK * m), DEF: Math.round(+mc.DEF * m), slv: L };
  u.swap = { base: u.base, card: u.card, raw: u.raw, sk: u.sk, maxHp: u.maxHp, hp: u.hp, comboHp: u.comboHp };
  Object.assign(u, { base: nb, card: { ...nb }, raw: { ATK: nb.ATK, DEF: nb.DEF }, sk: skillsOf(MIYOUNG_ID), maxHp: nb.HP, hp: nb.HP, comboHp: 0 });
  addStatus(u, 'sisterSwap', 2, {}, 'sisterSwap');
  emit({ type: 'log', text: `${u.swap.base.name} → ${nb.name} 교체 (Lv.${L}, 2턴)` });
  refreshAll(u.owner); onUnlockCheck(u);
}
function unswap(u, healFull = true) {
  const o = u.swap; if (!o) return; u.swap = null; delete u.st.sisterSwap;
  Object.assign(u, { base: o.base, card: o.card, raw: o.raw, sk: o.sk, maxHp: o.maxHp, comboHp: o.comboHp });
  u.hp = healFull ? u.maxHp : Math.min(u.hp, 0);
  if (healFull) { emit({ type: 'heal', unit: u, amt: u.maxHp, why: '언니...도와줘요.' }); refreshAll(u.owner); }
}
export const chance = p => rng() < p;
/** 스킬 효과 확률: 스킬 레벨당 +1%p (실행 중인 스킬만, 치명타·회피 등 일반 확률은 그대로) */
const sChance = p => chance(SKC && p > 0 ? Math.min(1, p + SKC.p) : p);
/** 자기 디버프 1개 해제 (빛 정화). 해제했으면 true */
export function cleanseOne(u) {
  for (const [k, s] of Object.entries(u.st)) { const d = STATUS[s.kind]; if (d?.debuff || (s.kind === 'mod' && ((s.atk || 0) < 0 || (s.def || 0) < 0))) { delete u.st[k]; if (u.owner) refreshAll(u.owner); return true; } }
  return false;
}
/** 디버프인 상태인가 (cleanseOne 과 같은 기준) */
const isDebuffSt = s => !!STATUS[s.kind]?.debuff || (s.kind === 'mod' && ((s.atk || 0) < 0 || (s.def || 0) < 0));
/** 버프·회복 상태인가 (채예린 [하아...정말 정말 귀찮아!] 제거 대상). 도발·대신 맞기·소환·교체 같은 구조 상태는 제외 */
const BUFF_KINDS = new Set(['immune', 'debuffImmune', 'regen', 'thorns', 'pleading', 'seed', 'endure', 'evade', 'bleedCounter', 'soulsteal', 'vow', 'lifesteal']);
const isBuffSt = s => BUFF_KINDS.has(s.kind) || (s.kind === 'mod' && !isDebuffSt(s) && ((s.atk || 0) > 0 || (s.def || 0) > 0 || s.endHeal > 0 || s.grow > 0));
/** 디버프 전부 해제. 해제한 개수 */
function cleanseAll(u) { let n = 0; for (const [k, s] of Object.entries(u.st)) if (isDebuffSt(s)) { delete u.st[k]; n++; } if (n && u.owner) refreshAll(u.owner); if (n) fxEv(u, 'cleanse'); return n; }
/** 다회 타격: 대상 하나에 n회. 반환: 죽였는지 */
function multiHit(src, t, n, pct, opt = {}) {
  n = NH(src, n);
  if (SG(src)?.sides) {   // 증표 v2: 대상 확대 (양 옆도 같은 타격)
    const f = t.owner, nb = sides(f, t).filter(x => !spares(src, x));
    for (let i = 0; i < n; i++) { if (f.field.includes(t) && t.hp > 0) damageUnit(t, skillDamage(src, t, pct, opt), src); for (const x of nb) if (f.field.includes(x) && x.hp > 0) damageUnit(x, skillDamage(src, x, pct, opt), src); }
    nb.forEach(x => checkDeath(x, src));
    return checkDeath(t, src);
  }
  for (let i = 0; i < n; i++) { if (!t.owner.field.includes(t) || t.hp <= 0) break; damageUnit(t, skillDamage(src, t, pct, opt), src); }
  return checkDeath(t, src);
}
/** 적 전체 n회 타격. 반환: 사망자 수 */
function hitAll(src, f, n, pct, opt = {}) {
  const targets = live(f); let dead = 0; n = NH(src, n);
  for (let i = 0; i < n; i++) for (const t of targets) if (f.field.includes(t) && t.hp > 0) damageUnit(t, skillDamage(src, t, pct, opt), src);
  for (const t of targets) if (checkDeath(t, src)) dead++;
  return dead;
}
/** 조건에 맞는 적만 n회 타격. 반환: 사망자 수 */
function hitAllWhere(src, f, n, pct, pred) {
  const targets = live(f).filter(pred); let dead = 0; n = NH(src, n);
  for (let i = 0; i < n; i++) for (const t of targets) if (f.field.includes(t) && t.hp > 0) damageUnit(t, skillDamage(src, t, pct), src);
  for (const t of targets) if (checkDeath(t, src)) dead++;
  return dead;
}
/** 적 전체 n회 타격, 대상별 옵션(optFn(t) → { extra, ignoreDef }). 반환: 사망자 수 */
function hitAllBy(src, f, n, pct, optFn) {
  const targets = live(f); let dead = 0; n = NH(src, n);
  for (let i = 0; i < n; i++) for (const t of targets) if (f.field.includes(t) && t.hp > 0) damageUnit(t, skillDamage(src, t, pct, optFn(t)), src);
  for (const t of targets) if (checkDeath(t, src)) dead++;
  return dead;
}
const heroHit = (src, f, pct) => damageHero(f, skillDamage(src, null, pct), src.owner, 'skill', src);
/** 진영을 칠 수 없는가 (첫 N턴 잠금 · 진영 없는 전투) */
const heroBlocked = (src, f) => !!f.noBase || heroLocked(src.owner);
/** 본진 타격 공통 대체: 진영을 못 치면 HP가 가장 높은 적(수비대장·보스 제외)에게 같은 배율. 반환: 피해 */
const heroHitOr = (src, f, pct) => {
  if (!heroBlocked(src, f)) return heroHit(src, f, pct);
  const t = by(live(f).filter(x => x.hp > 0 && !x.undying), x => x.hp, -1); if (!t) return 0;
  const d = damageUnit(t, skillDamage(src, t, pct), src); checkDeath(t, src); return d;
};
/** 적 전체의 버프·회복 효과 제거 (김수진 [하지만 넌 안 될 거야]·하승진 [그게...최선인가?]·[힘들면...죽어]). 제거 개수 */
function stripBuffs(f) { let n = 0; for (const t of live(f)) { let k0 = 0; for (const [k, st] of Object.entries(t.st)) if (isBuffSt(st)) { delete t.st[k]; n++; k0++; emit({ type: 'expire', unit: t, key: k }); } if (k0) fxEv(t, 'strip'); } if (n) refreshAll(f); return n; }
const debuffAll = (f, key, turns, data) => live(f).forEach(t => addStatus(t, key, turns, data, data.kind || 'mod'));
export const bleedOn = (t, src, turns = 1, pct = 0.05, extra = null) => { if (addStatus(t, 'bleed', turns, { atk: -0.05, def: -0.05, ...(ACTOR ? {} : gdotData(src, 'bleed')), ...(extra || {}) }, 'bleed')) { damageUnit(t, Math.max(1, Math.round(t.maxHp * pct)), null); checkDeath(t, src); } };

// ===== 2026-11-11 신규 카드 (10511~10532) 공통 =====
const paraOn = (t, extra) => addStatus(t, 'para', 1, extra || {}, 'para');
const confOn = t => addStatus(t, 'confuse', 1, {}, 'confuse');
const freezeOn = t => { if (!t.freezeBlock && !t.st.freeze && !t.undying && !t.boss && addStatus(t, 'freeze', 1, {}, 'freeze')) t.freezeBlock = 2; };
/** 살아 남은 대상마다 확률 판정 후 apply */
const ccEach = (f, ts, p, apply) => ts.forEach(t => { if (f.field.includes(t) && t.hp > 0 && sChance(p)) apply(t); });
/** 지정 대상 n회 타격 (extra(t): 대상별 피해 배율). 반환 { dead, dmg, ts } */
function hitSet(src, f, ts, n, pct, opt = {}, extra = null) {
  let dead = 0, dmg = 0; n = NH(src, n);
  for (let i = 0; i < n; i++) for (const t of ts) if (f.field.includes(t) && t.hp > 0) dmg += damageUnit(t, skillDamage(src, t, pct, extra ? { ...opt, extra: extra(t) } : opt), src);
  for (const t of ts) if (checkDeath(t, src)) dead++;
  return { dead, dmg, ts };
}
/** 적 전체 n회 + 준 피해의 r 회복 */
const drainAll = (u, f, n, pct, r, why) => { const o = hitSet(u, f, live(f), n, pct); if (o.dmg > 0 && u.hp > 0) heal(u, o.dmg * r, why); return o; };
/** 천기철: HP 가장 낮은 남성 적부터, 쓰러지면 남은 타격은 무작위 적 */
const tiredHits = (u, f, n, pct) => { let t = by(males(f), x => x.hp); for (let i = 0; i < n; i++) { if (!t || !f.field.includes(t) || t.hp <= 0) { const pool = live(f).filter(x => x.hp > 0); t = pool.length ? pool[Math.floor(rng() * pool.length)] : null; } if (!t) break; damageUnit(t, skillDamage(u, t, pct), u); if (checkDeath(t, u)) t = null; } };
const LIM_DAUGHTERS = new Set(['10322', '10324', '10325', '10326']);   // 임규리·임예리·임유리·[각성] 임유리
const YEJI_FRIENDS = new Set(['10324', '10341', '10117']);             // 임예리·장초롱·민지은
/** 어린 임예리·민지은·장초롱 방어 스킬 대상: 품성(MOR) 75 이상 아군 여성 */
const youngGuard = a => a.base.gender === 'FEMALE' && (a.base.MOR || 0) >= 75;
/** 현재 HP의 pct 제거 (카드당 최대 cap) */
const hpCut = (u, f, pct, cap) => { const ts = live(f); ts.forEach(t => damageUnit(t, Math.min(cap, Math.max(1, Math.round(t.hp * pct))), u)); ts.forEach(t => checkDeath(t, u)); };
/** 필드 양 옆 카드 */
const sides = (side, t) => { const i = side.field.indexOf(t); return [side.field[i - 1], side.field[i + 1]].filter(Boolean); };
/** 도발 + DEF 상승 (+ 종료 시 회복) */
const tauntSelf = (u, name, turns, def, endHeal = 0) => { addStatus(u, 'taunt', turns, {}, 'taunt'); addStatus(u, name, turns, { def, endHeal, label: `${name}: ${def ? `DEF +${Math.round(def * 100)}%` : '도발'}${endHeal ? `, 종료 시 HP ${endHeal * 100}% 회복` : ''}` }, 'mod'); };
/** 고정 피해 + 양 옆 고정 피해, 사망자 있으면 MP 회복 */
const fixedBlast = (u, f, t, main, side, mp) => { if (!t) return; const nb = sides(f, t); damageUnit(t, main, u); nb.forEach(x => damageUnit(x, side, u)); let d = 0; [t, ...nb].forEach(x => { if (checkDeath(x, u)) d++; }); if (d) gainMp(u, u.maxMp * mp, '사망자 발생'); };
/** 주 대상 피해 + 양 옆에 그 피해의 r */
const splash = (u, f, t, pct, r) => { if (!t) return; r += SG(u)?.split || 0; const nb = sides(f, t); const d = damageUnit(t, skillDamage(u, t, pct), u); nb.forEach(x => damageUnit(x, Math.max(1, Math.round(d * r)), u)); [t, ...nb].forEach(x => checkDeath(x, u)); };
/** 주 대상 n회 타격, 매 타격마다 양 옆에 그 피해의 r. 반환 { dead, ts } (주 대상+양 옆) */
function multiSplash(u, f, t, n, pct, r) {
  if (!t) return { dead: true, ts: [] };
  n = NH(u, n); r += SG(u)?.split || 0;   // 증표 v2: 타격 +N · 분산율 +%p
  for (let i = 0; i < n; i++) {
    if (!t.owner.field.includes(t) || t.hp <= 0) break;
    const d = damageUnit(t, skillDamage(u, t, pct), u);
    sides(f, t).forEach(x => { if (f.field.includes(x) && x.hp > 0) damageUnit(x, Math.max(1, Math.round(d * r)), u); });
  }
  const ts = [t, ...sides(f, t)];
  const dead = checkDeath(t, u);
  ts.slice(1).forEach(x => checkDeath(x, u));
  return { dead, ts };
}
const burnOn = t => addStatus(t, 'burn', 1, {}, 'burn');
/** 적 전체 1회 타격, 처치된 카드의 초과 피해는 본진으로 (본진 공격 불가 턴·일반전은 무효) */
function hitAllOverflow(src, f, pct) {
  let over = 0; const ts = live(f);
  for (const t of ts) { if (!f.field.includes(t)) continue; const before = t.hp, d = damageUnit(t, skillDamage(src, t, pct), src); if (t.hp <= 0) over += Math.max(0, d - before); }
  ts.forEach(t => checkDeath(t, src));
  if (over > 0) { const d = damageHero(f, over, src.owner, 'overflow', src); if (d > 0) emit({ type: 'log', text: `${src.card.name} 초과 피해 ${d} → ${f.name || '상대'} 진영` }); }
}
/** 다회 타격 + 중간에 대상이 쓰러지면 다음 대상으로 (전이마다 남은 횟수 -1) */
function retargetHits(src, f, n, pct, pick) {
  let t = pick(live(f)), left = NH(src, n);
  while (t && left > 0) {
    damageUnit(t, skillDamage(src, t, pct), src); left--;
    if (checkDeath(t, src)) { left--; t = pick(live(f)); if (t && left > 0) emit({ type: 'log', text: `${src.card.name}: ${t.card.name}에게 전이 (남은 ${left}회)` }); }
  }
}
/** 적 전체 고정 피해 */
const fixedAll = (u, f, n) => { const ts = live(f); ts.forEach(t => damageUnit(t, n, u)); ts.forEach(t => checkDeath(t, u)); };
/** 하지혜 [죽지 않으려면 죽여] 1회분: 대상들에게 30%×4, 그 뒤 HP 50% 미만이면 1턴 출혈 */
function jihyeStrike(u, ts) {
  for (let i = 0, n = NH(u, 4); i < n; i++) ts.forEach(t => { if (t.owner.field.includes(t) && t.hp > 0) damageUnit(t, skillDamage(u, t, 0.3), u); });
  ts.forEach(t => { if (!checkDeath(t, u) && t.owner.field.includes(t) && t.hp < t.maxHp * 0.5) bleedOn(t, u, 1); });
}
const pickRandom = arr => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
/** MP r 제거 */
const mpCut = (t, r) => { const m = Math.round((t.mp || 0) * r); if (m > 0) { t.mp -= m; emit({ type: 'mp', unit: t, amt: -m }); } };
/** 토벌전 진영인가 (raid-core mk 의 raid 표시) */
const isRaid = side => !!side?.raid;
/** 장은비 2·3스킬 피해 배율: 남성 +15% · 품성 50 미만 +15% */
const eunbiX = t => 1 + (t.base.gender === 'MALE' ? 0.15 : 0) + ((t.base.MOR || 0) < 50 ? 0.15 : 0);
/** 패시브 발동 표시 */
const pv = (u, nm, text) => { emit({ type: 'passive', unit: u, name: nm, ...(text ? { text } : {}) }); stats.count(nm); };
// 임유리 키스: 혼란·교란 확률은 대상마다 따로 판정 (10/31). 고유기술 봉인(actionLock)은 판정과 상관없이 항상
const yuriKiss = (u, f, prob, kind, thenBleed) => { live(f).forEach(t => { if (!sChance(prob)) { emit({ type: 'miss', unit: t, text: '확률 실패' }); return; } if (addStatus(t, kind, 1, {}, kind) && thenBleed) bleedOn(t, u); }); f.actionLock = Math.max(f.actionLock, 1); emit({ type: 'log', text: `${f.name || '상대'}: 다음 턴 고유기술(셔플·보강·강화·필드 회복) 봉인` }); };

const WING_R_ID = '10503';
const wingPoison = (t, u, turns) => addStatus(t, 'dot', turns, { pct: RULES.DOT_BB_PCT, caster: u, label: '중독: 매 턴 HP -3%' }, 'dot');
/** 왼쪽 날개 [암흑 소환]: 새 [오른쪽 날개] (HP 100%, 시전자와 같은 레벨)를 2턴 소환. 필드가 꽉 찼거나 이미 있으면 실패 */
function summonRightWing(u, p) {
  const c = poolCard(WING_R_ID);
  if (!c || fieldCount(p) >= RULES.FIELD_MAX || p.field.some(x => String(x.base?.id) === WING_R_ID)) { emit({ type: 'miss', unit: u, text: !c ? '소환 실패' : fieldCount(p) >= RULES.FIELD_MAX ? '필드가 가득 참' : '이미 소환됨' }); return false; }
  const L = Math.max(1, u.base.slv || u.base.qLevel || 1), m = 1 + (LV_RATE[c.grade] || 0.01) * (L - 1);
  const nb = { ...c, HP: Math.round(+c.HP * m), ATK: Math.round(+c.ATK * m), DEF: Math.round(+c.DEF * m), slv: L, summoned: true };
  const a = placeUnit(p, nb, makeUnit);
  while (a.level < Math.min(u.level, RULES.LEVEL_MAX)) levelUpOnce(a);
  a.hp = a.maxHp; a.summoned = true; a.canAttack = true;
  addStatus(a, 'wingSummon', 2, {}, 'wingSummon');
  emit({ type: 'log', text: `${u.card.name} [암흑 소환] → ${a.card.name} (Lv.${a.level}, 2턴)` });
  refreshAll(p); return true;
}
/** 소환 카드 퇴장: 무덤·처치 보상 없이 필드에서 제거 */
function unsummon(a) {
  const p = a.owner; if (!p.field.includes(a)) return;
  p.field.splice(p.field.indexOf(a), 1);
  emit({ type: 'destroy', unit: a }); emit({ type: 'log', text: `${a.card.name} 소환 종료` });
  refreshAll(p);
}
export const ACTIVE = {
  // [각성] 이민채 (NPC, 챕터 4 보스): 랜덤 2인을 공격력 15%로 5회씩 타격
  // [염원] 이민채 (NPC, 챕터 4 보스 분신): 적 전체 공격력 30%
  '이건 사랑이야': (u, p, f) => { hitAll(u, f, 1, 0.3); },
  // CH11 날개 (2026-10-31 캐릭터 시트): 오른쪽 날개 10503 · 왼쪽 날개 10504. 중독·화상·출혈 매 턴 -3%
  '내가 느꼈던 고통': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; if (sChance(0.5)) addStatus(t, 'para', 1, {}, 'para'); else emit({ type: 'miss', unit: u, text: '마비 실패' }); wingPoison(t, u, 2); },
  '네가 느낄 고통': (u, p, f) => live(f).forEach(t => { addStatus(t, 'bleed', 3, { atk: -0.05, def: -0.05 }, 'bleed'); addStatus(t, 'burn', 3, {}, 'burn'); }),
  '모두가 느끼는 지옥': (u, p, f) => live(f).forEach(t => { addStatus(t, 'para', 1, {}, 'para'); wingPoison(t, u, 3); addStatus(t, 'burn', 3, {}, 'burn'); }),
  '내가 느꼈던 어둠': (u, p, f) => live(f).forEach(t => { addStatus(t, 'burn', 3, {}, 'burn'); addStatus(t, 'blind', 1, { p: 0.2, label: '명중률 -20%' }, 'blind'); }),
  '네가 느껴야 하는 고독': (u, p, f) => live(f).forEach(t => { const m = Math.round(t.mp * 0.5); if (m > 0) { t.mp -= m; emit({ type: 'mp', unit: t, amt: -m }); } addStatus(t, 'blind', 2, { p: 0.2, label: '명중률 -20%' }, 'blind'); }),
  '암흑 소환': (u, p) => summonRightWing(u, p),
  // 강보람 10509 (플레이어 카드, 2026-10-31 캐릭터 시트)
  '한 번 맞아봐!': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; if (!multiHit(u, t, 5, 0.15) && sChance(0.2)) addStatus(t, 'para', 1, {}, 'para'); },
  '휴식도 수련이야': u => { addStatus(u, 'regen', 2, { pct: 0.05 }, 'regen'); addStatus(u, '휴식도 수련이야', 2, { def: 0.05, label: '휴식도 수련이야: DEF +5%' }, 'mod'); },
  // ===== 2026-11-11 신규 (캐릭터 시트 스킬 240~283행) =====
  // 최수아 10511
  '더 이상 슬픔은 없어': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen')),
  '제발 떠나지 마': (u, p) => live(p).forEach(a => addStatus(a, 'endure', 1, { label: '불사 1턴' }, 'endure')),
  // 고세연 10512 · [각성] 고세연 10513
  '언니가...미안해': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.2); ccEach(f, o.ts, 0.3, t => bleedOn(t, u, 1)); },
  '언니가...잘할게': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.15, {}, t => t.base.gender === 'MALE' ? 1.1 : 1); ccEach(f, o.ts, 0.2, t => paraOn(t)); },
  '네가...범인이니?': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.2); ccEach(f, o.ts, 0.5, t => bleedOn(t, u, 1)); },
  '네가...그랬니?': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.2); ccEach(f, o.ts, 0.25, t => paraOn(t)); },
  '용서...못해...': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.25, {}, t => t.base.gender === 'MALE' ? 1.1 : 1); ccEach(f, o.ts, 0.4, t => paraOn(t)); },   // 시트 12/14: 적 전체 25%×4 (남성 +10%) + 40% 마비
  // 강두식 10514 (NPC)
  '내가 더 강해!': (u, p, f) => { const t = by(live(f), x => x.card.ATK); if (t && !multiHit(u, t, 5, 0.2) && sChance(0.1)) bleedOn(t, u, 1); },
  // 이예지 10516 (NPC)
  '건드리지 마세요': (u, p) => live(p).forEach(a => { const v = YEJI_FRIENDS.has(String(a.base.id)) ? 0.2 : 0.1; addStatus(a, '건드리지 마세요', 2, { def: v, label: `DEF +${v * 100}%` }, 'mod'); }),
  // 임재만 10517 (NPC)
  '훗...우습군.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.1); ccEach(f, o.ts, 0.3, t => paraOn(t)); },
  '진짜 힘을 아나?': (u, p, f) => { const o = hitSet(u, f, live(f), 5, 0.1); o.ts.forEach(t => f.field.includes(t) && t.hp > 0 && bleedOn(t, u, 1)); },
  // 구정휘 10518 (NPC)
  '제가 모시겠습니다.': (u, p, f) => ccEach(f, live(f), 0.3, t => paraOn(t)),
  // ===== 2026-11-16 신규 NPC (캐릭터 시트 스킬 284~293행, 디버그 64번) =====
  // [상념] 민홍기 10534: 적 전체 10%×3 / ×5, 살아남은 적마다 10% 혼란 1턴
  '용서가...안...되는...데?': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.1); ccEach(f, o.ts, 0.1, confOn); },
  '절대...복수한...다...': (u, p, f) => { const o = hitSet(u, f, live(f), 5, 0.1); ccEach(f, o.ts, 0.1, confOn); },
  // 어린 최국선 10536: 공격력 최고 적 + 양 옆 15%×4
  '아무것도 느낄 수 없어!': (u, p, f) => { const t = by(live(f), x => x.card.ATK, -1); if (t) hitSet(u, f, [t, ...sides(f, t)], 4, 0.15); },
  // 어린 민지은 10537 · 어린 장초롱 10538 · 어린 임예리 10535: 품성 75 이상 아군 여성 2턴 피해 면역 / 적 전체 20%×3
  '이정도는 가뿐하다고요!': (u, p) => immuneAllies(p, youngGuard, 2),
  '예리 언니만 있으면 돼!': (u, p) => immuneAllies(p, youngGuard, 2),
  '어른들이란...': (u, p) => immuneAllies(p, youngGuard, 2),
  '난...버려진 게 아니라고요!': (u, p, f) => hitAll(u, f, 3, 0.2),
  // ===== 2026-11-21 시트 =====
  '나 갈거거든?': (u, p, f) => hitAllWhere(u, f, 2, 0.2, t => gradeIdx(t) <= gradeIdx('SUPER RARE')),   // 황보예 (패시브 '나 가거든' → 액티브)
  '우리는 아직 어린걸요?': (u, p) => immuneAllies(p, () => true, 1),   // 왕유영
  '사실 내가 더 예쁘지?': (u, p) => immuneAllies(p, () => true, 1),   // 허유리
  '이건 너무 불합리해!': (u, p, f) => fixedAll(u, f, 60),   // 주슬기
  // 정연아 10362 (시트 11/26 300행): 적 전체 15%×2, 살아남은 적마다 10% 혼란 1턴
  '내가 그렇게 만만하니?': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.15); ccEach(f, o.ts, 0.1, confOn); },
  // ===== 2026-11-26 신규 카드 (캐릭터 시트 기초stat 545~556행 · 스킬 301~316행, CH20~24) =====
  // [염원] 고세린 10547: 자신 DEF +40% 2턴 / 적 전체 20%×2, 살아남은 적 1턴 출혈
  '내 친구들이...그리워...': u => addStatus(u, '내 친구들이...그리워...', 2, { def: 0.4, label: 'DEF +40%' }, 'mod'),
  '우리 언니...어디있어...?': (u, p, f) => { const ts = live(f); hitAll(u, f, 2, 0.2); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) bleedOn(t, u, 1); }); },
  // [염원] 이로하 10549: 적 전체 10%×2 + 20% 마비 2턴 / 15%×2 + 40% 동결
  '세상은...거짓이었어...': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.1); ccEach(f, o.ts, 0.2, t => addStatus(t, 'para', 2, {}, 'para')); },
  '신부님...살려주세요!!!': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.15); ccEach(f, o.ts, 0.4, freezeOn); },
  // 젊은 금어진 10550: 공격력 최고 적 30%×4 + 1턴 출혈 / 적 전체 20%×3 + 20% 마비 2턴
  '이거 맞으면 3일동안 못일어나!': (u, p, f) => { const t = by(live(f), x => x.card.ATK, -1); if (t && !multiHit(u, t, 4, 0.3) && f.field.includes(t) && t.hp > 0) bleedOn(t, u, 1); },
  '한꺼번에 다 덤벼!': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); ccEach(f, o.ts, 0.2, t => addStatus(t, 'para', 2, {}, 'para')); },
  // 영혼A 10551: 적마다 30% 중독 2턴 (매 턴 최대 HP 15%) · 영혼B 10552: 적마다 30% 마비 2턴
  '이게 바로 죽음의 고통이야': (u, p, f) => ccEach(f, live(f), 0.3, t => addStatus(t, 'poison', 2, { pct: 0.15, caster: u }, 'poison')),
  '너무 아프지 않나요?': (u, p, f) => ccEach(f, live(f), 0.3, t => addStatus(t, 'para', 2, {}, 'para')),
  // 어린 고세린 10553: 자신 불사 2턴 / 적 전체 20%×3 · 어린 정연아 10555: 적 전체 20%×3
  '개구쟁이 친구들이야!': u => addStatus(u, 'endure', 2, { label: '불사 2턴' }, 'endure'),
  '귀염둥이 친구들이야!': (u, p, f) => hitAll(u, f, 3, 0.2),
  '연아는 착한 어린이랍니다!': (u, p, f) => hitAll(u, f, 3, 0.2),
  // 어린 고세연 10554: 아군 전체 재생 2턴 (매 턴 10%)
  '어머, 그러면 다친단다~': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen')),
  // [각성] 임나리 10546 (MR): 적 전체 40%×3 → 살아남은 적 중독 2턴 / 마비 1턴 / MP 95% 제거, 코스트 45 미만 적 무조건 사망
  '쓸데없는 생각은 그만해': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.4); o.ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) addStatus(t, 'poison', 2, { pct: 0.15, caster: u }, 'poison'); }); },
  '살고 싶은거야? 진짜?': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.4); o.ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) paraOn(t); }); },
  '지옥 구경...시켜줄까?': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.4); o.ts.forEach(t => { if (!f.field.includes(t) || t.hp <= 0) return; const m = Math.round(t.mp * 0.95); if (m > 0) { t.mp -= m; emit({ type: 'mp', unit: t, amt: -m }); } }); },
  '아니야. 그냥 사라지자.': (u, p, f) => { const th = 45 + (SG(u)?.costTh || 0); live(f).filter(t => (t.card.cost || 0) < th).forEach(t => instaKill(t, u, true)); },   // 증표 v2: 기준 코스트 +N
  '난 착한 어린이가 아니야!': (u, p, f) => hitAll(u, f, 3, 0.2),
  '빠르고 쉽게 가시죠?': (u, p, f) => hitAll(u, f, 3, 0.2),
  // 어린 임예리 10535: 적 전체 30%×5, 처치 수만큼 쿨타임 -1
  '이게 여러분의 선택인가요?': (u, p, f, s) => { const d = hitAll(u, f, 5, 0.3); if (d) { u.cd[s.name] = Math.max(0, u.cd[s.name] - d); fxEv(u, 'cdDown'); } },
  // 황경민 10520
  '따라오시지?': (u, p, f) => { const t = by(females(f), x => x.card.DEF); if (t && !multiHit(u, t, 5, 0.2) && sChance(0.3)) confOn(t); },
  // 이혜림 10521: 효과가 끝나면 10% 확률 1턴 혼란 (onExpire thenConfuse)
  '그녀를 따라와요': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.15, {}, t => t.base.gender === 'MALE' ? 1.05 : 1); ccEach(f, o.ts, 0.4, t => bleedOn(t, u, 1)); },   // 시트 12/14: 적 전체 15%×4 (남성 +5%) + 40% 출혈
  '그녀가 따라가요': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.25, {}, t => t.base.gender === 'MALE' ? 1.1 : 1); ccEach(f, o.ts, 0.4, t => bleedOn(t, u, 1)); },   // 시트 12/14: 25%×4 (남성 +10%) + 40% 출혈
  // 이수영 10522
  // 시트 12/4: [저를 아시나요?] 2턴 DEF +20% · 즉시 HP 20% / [우리 만난 적 있죠?] 2턴 피해 면역 · 매 턴 HP 10% / [다음에 또 볼까요?] 2턴 피해 면역 · 2턴 간 아군 반격 처치. 면역은 겹치면 시간만 새로 채움(addStatus 가 더 긴 쪽 유지)
  '저를 아시나요?': (u, p) => live(p).forEach(a => { addStatus(a, '저를 아시나요?', 2, { def: 0.2, label: 'DEF +20%' }, 'mod'); heal(a, a.maxHp * 0.2, '저를 아시나요?'); }),
  '우리 만난 적 있죠?': (u, p) => live(p).forEach(a => { addStatus(a, 'immune', 2, {}, 'immune'); addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen'); }),
  '다음에 또 볼까요?': (u, p) => { live(p).forEach(a => { addStatus(a, 'immune', 2, {}, 'immune'); fxEv(a, 'counterKill'); }); p.st.counterKill = { t: Math.max(p.st.counterKill?.t || 0, 2 + (SG(u)?.dur | 0) + (TURN.p === p ? 1 : 0)) }; emit({ type: 'log', text: `${u.card.name}: 2턴 간 아군 반격으로도 상대가 쓰러집니다` }); },
  // 천혜영 10523
  '만만하게 보면 큰일나': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); ccEach(f, o.ts, 0.2, t => bleedOn(t, u, 1)); },
  // 이동주 10524
  '괴팍하지만 친절합니다.': (u, p, f) => { drainAll(u, f, 3, 0.3, 0.05, '괴팍하지만 친절합니다.'); },
  '괴팍하지만 멋집니다.': (u, p, f) => { drainAll(u, f, 3, 0.35, 0.05, '괴팍하지만 멋집니다.'); },
  // 김수진 10525
  // 시트 12/4: 적 전체(성별 무관). S1 35%×3·20% 마비 / S2 40%×3·70% 출혈 1턴 / S3 액티브: 적 전체 버프 해제 후 30%×4·40% 마비 1턴
  '백의의 천사가 꿈이었어': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.35); ccEach(f, o.ts, 0.2, t => paraOn(t)); },
  '꿈은 이룰 수 있어': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.4); ccEach(f, o.ts, 0.7, t => bleedOn(t, u, 1)); },
  '하지만 넌 안 될 거야': (u, p, f) => { const n = stripBuffs(f); emit({ type: 'log', text: `${u.card.name}: 적 버프·회복 효과 ${n}개 제거` }); const o = hitSet(u, f, live(f), 4, 0.3); ccEach(f, o.ts, 0.4, t => paraOn(t)); },
  // 조태진 10526: 치명타가 난 대상에게 1턴 출혈
  '터프한 사나이다': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; const prev = CRIT_HOOK; CRIT_HOOK = { u, hit: new Set() }; let crit; try { multiHit(u, t, 10, 0.15); } finally { crit = CRIT_HOOK.hit.has(t); CRIT_HOOK = prev; } if (crit && f.field.includes(t) && t.hp > 0) bleedOn(t, u, 1); },
  // 김한철 10527
  '가짜는 진짜를 못 이겨': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); ccEach(f, o.ts, 0.8, freezeOn); },
  '가짜는 티가 나지': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.3); ccEach(f, o.ts, 0.8, freezeOn); },
  '진짜가 뭔지 보여줄게': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.3); ccEach(f, o.ts, 0.8, freezeOn); },
  // 김진호 10528
  '범이 내려온다!': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; multiSplash(u, f, t, 3, 0.4, 0.1).ts.forEach(x => { if (f.field.includes(x) && x.hp > 0) burnOn(x); }); },
  '대한 짐승이 내려온다!': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; multiSplash(u, f, t, 3, 0.5, 0.1).ts.forEach(x => { if (f.field.includes(x) && x.hp > 0) burnOn(x); }); },
  '산천이 뒤집힌다!': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; multiSplash(u, f, t, 4, 0.6, 0.1).ts.forEach(x => { if (f.field.includes(x) && x.hp > 0) burnOn(x); }); },
  // 김태희 10529
  '누나가 더 강해요': (u, p, f) => { const t = by(males(f), x => x.card.cost, -1); if (t && !multiHit(u, t, 4, 0.2)) bleedOn(t, u, 1); },
  '누나가 더 멋져요': (u, p, f) => { const t = by(males(f), x => x.card.cost, -1); if (t && !multiHit(u, t, 4, 0.3) && sChance(0.5)) paraOn(t); },
  // 박승규 10530
  '한 번 감당해 볼까?': (u, p, f) => { drainAll(u, f, 1, 0.5, 0.03, '한 번 감당해 볼까?'); },
  '두 번 감당할 수 있겠어?': (u, p, f) => { drainAll(u, f, 2, 0.3, 0.03, '두 번 감당할 수 있겠어?'); },
  // 김경섭 10531
  '영원한 건 없어': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.1); ccEach(f, o.ts, 0.25, confOn); },
  '나만 영원할 걸?': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.2); ccEach(f, o.ts, 0.3, t => paraOn(t)); },
  // 천기철 10532
  '피곤한 아침입니다': (u, p, f) => tiredHits(u, f, 3, 0.4),
  '피곤한 저녁이 왔습니다': (u, p, f) => tiredHits(u, f, 5, 0.4),
  // CH12 NPC (2026-10-31 캐릭터 시트): 안혜진 10505 · 한서린 10506 · 도예나 10507 · 최태석 10508
  '이게 답입니다!': (u, p, f) => { const ts = live(f); hitAll(u, f, 1, 0.3); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0 && sChance(0.3)) bleedOn(t, u, 2); }); },
  '불쌍해라..': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; if (!multiHit(u, t, 3, 0.4) && sChance(0.1)) addStatus(t, 'para', 1, {}, 'para'); },
  '아무렇지 않죠?': (u, p, f) => { const ts = live(f); hitAll(u, f, 2, 0.2); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0 && !t.st.freeze && !t.boss && sChance(0.1)) addStatus(t, 'freeze', 1, {}, 'freeze'); }); },
  '계약 성사': (u, p, f) => live(f).forEach(t => { if (sChance(0.2)) addStatus(t, 'para', 1, {}, 'para'); if (sChance(0.5)) wingPoison(t, u, 2); }),   // 시트 12/14: 중독 100% → 50%
  // CH8~11 NPC (2026-10-29 캐릭터 시트): [염원] 최윤아·최윤정, 안소라, [염원] 안지윤
  '사랑한단말야': (u, p, f) => { const ts = live(f); hitAll(u, f, 1, 0.4); ts.forEach(t => f.field.includes(t) && t.hp > 0 && sChance(0.3) && addStatus(t, 'para', 1, {}, 'para')); },
  '왜 우리야!': (u, p, f) => { const ts = live(f); hitAll(u, f, 1, 0.4); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0 && sChance(0.3)) bleedOn(t, u, 1); }); },
  '건드리지 마!': u => { heal(u, u.maxHp * 0.15, '건드리지 마!'); addStatus(u, '건드리지 마!', 2, { atk: 0.15, def: 0.15, label: 'ATK·DEF +15%' }, 'mod'); },
  '용납할 수 없어!': (u, p, f) => { hitAll(u, f, 1, 0.3, { ignoreDef: 0.2 }); },
  '깨져버린 세상': (u, p, f) => live(f).forEach(t => addStatus(t, 'para', 1, {}, 'para')),
  '더 이상 울기 싫어': (u, p, f) => live(f).forEach(t => { const m = t.mp; if (m > 0) { t.mp = 0; emit({ type: 'mp', unit: t, amt: -m }); } }),
  '아무도 없는 곳에서': u => { heal(u, u.maxHp * 0.2, '아무도 없는 곳에서'); addStatus(u, '아무도 없는 곳에서', 1, { def: 2, label: 'DEF +200%' }, 'mod'); },
  // CH7 빌런 (2026-10-26): 여성 대상 스킬 · 김철민 아군 남성 방어
  '나? 폭격기야~': (u, p, f) => bomberTargets(f).forEach(t => addStatus(t, '나? 폭격기야~', 1, { atk: -0.4, label: '폭격기: ATK -40%' }, 'mod')),   // 이민수: HR 미만 여성 ATK -40% 1턴
  '약해보이냐? 진짜?': (u, p) => lowMorMales(p).forEach(a => addStatus(a, '약해보이냐? 진짜?', 1, { def: 0.3, label: 'DEF +30%' }, 'mod')),   // 김철민: 품성 30 미만 남성 DEF +30% 1턴
  '너한테만 통하는 기술이야': (u, p, f) => { const ts = females(f); ts.forEach(t => damageUnit(t, skillDamage(u, t, 0.4), u)); ts.forEach(t => { if (!checkDeath(t, u) && f.field.includes(t) && t.hp > 0 && sChance(0.2)) addStatus(t, 'para', 1, {}, 'para'); }); },   // 강태안
  '에이스의 힘이다': (u, p, f) => { const ts = females(f); ts.forEach(t => damageUnit(t, skillDamage(u, t, 0.3), u)); ts.forEach(t => { if (!checkDeath(t, u) && f.field.includes(t) && t.hp > 0 && sChance(0.3)) bleedOn(t, u, 1); }); },   // 강태준
  '제발...살려줘...': (u, p, f) => { const ts = live(f); hitAll(u, f, 1, 0.15); ts.forEach(t => f.field.includes(t) && sChance(0.2) && addStatus(t, 'para', 1, {}, 'para')); },   // [염원] 민유연 (CH7 NPC)
  '사랑해!!!': (u, p, f) => { const pool = [...live(f)]; for (let k = 0; k < 2 && pool.length; k++) { const t = pool.splice(Math.floor(rng() * pool.length), 1)[0]; multiHit(u, t, 5, 0.15); } },
  // 김기림
  '절망하라': (u, p, f, s) => { const t = by(live(f), x => x.card.ATK, -1); if (t && multiHit(u, t, 5, 0.3)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },   // 시트 11/17: 공격력 최고 대상
  '아파하라': (u, p, f, s) => { const t = by(live(f), x => x.card.DEF, -1); if (t && multiHit(u, t, 5, 0.4)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },   // 시트 11/17: 방어력 최고 대상
  '강북대장': (u, p, f) => { const ts = live(f); hitAll(u, f, 3, 0.3); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) burnOn(t); }); },
  // 김성진
  'Da nunc': (u, p, f, s) => { const d = hitAll(u, f, 5, 0.05); if (d) { u.cd[s.name] = Math.max(0, u.cd[s.name] - d); fxEv(u, 'cdDown'); } },   // 시트 11/17: 5%×5 (너프)
  // 봉인은 상대의 다음 턴 종료까지. 시전자에게 걸려 있던 별도 봉인은 건드리지 않는다.
  'Tempus est discerpi': (u, p, f) => live(f).forEach(t => addStatus(t, 'disrupt', 1, {}, 'disrupt')),   // 시트 11/17: 100% 교란만 (고유기술 봉인 제거)
  'Nullus Deus est': (u, p, f) => { const d = hitAll(u, f, 1, 1.0, { ignoreDef: 0.4 }); if (d) gainMp(u, 15 * d, '처치'); },
  // 김동욱
  '잘린다': (u, p, f) => { const ts = live(f); hitAll(u, f, 3, 0.2); ts.forEach(t => f.field.includes(t) && sChance(0.4) && bleedOn(t, u)); },
  '러시안룰렛': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t) { if (SG(u)?.pierce) { delete t.st.immune; delete t.st.endure; } instaKill(t, u); }   // 증표 v2: 피해 면역·불사 무시
    if (u.hp > 1) damageUnit(u, Math.floor(u.hp * 0.99), null); },   // 대가: 자신의 현재 HP 99% 하락 (피해 면역·불사는 뚫지 않음, 최소 1 남음)
  // 하승진
  // 시트 12/4 (형님: 크게 버프): S1 10%×2 · MP 50% 제거 · 40% 마비 / S2 버프 제거 · ATK·DEF -15%(1턴) · 10%×2 · 30% 마비 / S3 적 전체 버프 제거 · 30%×4 · 준 피해의 20% MP 회복 · 70% 1턴 중독
  '처음부터...다시.': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.1); for (const t of o.ts) { if (!f.field.includes(t) || t.hp <= 0) continue; const m = Math.round(t.mp * 0.5); if (m > 0) { t.mp -= m; emit({ type: 'mp', unit: t, amt: -m }); } } ccEach(f, o.ts, 0.4, t => addStatus(t, 'para', 1, {}, 'para')); },
  '그게...최선인가?': (u, p, f) => { const n = stripBuffs(f); emit({ type: 'log', text: `${u.card.name}: 적 버프·회복 효과 ${n}개 제거` }); debuffAll(f, '그게...최선인가?', 1, { atk: -0.15, def: -0.15, label: 'ATK·DEF -15%' }); refreshAll(f); const o = hitSet(u, f, live(f), 2, 0.1); ccEach(f, o.ts, 0.3, t => addStatus(t, 'para', 1, {}, 'para')); },
  '힘들면...죽어': (u, p, f) => { const n = stripBuffs(f); emit({ type: 'log', text: `${u.card.name}: 적 버프·회복 효과 ${n}개 제거` }); const o = hitSet(u, f, live(f), 4, 0.3); if (o.dmg > 0 && u.hp > 0) gainMp(u, o.dmg * 0.2, '힘들면...죽어'); ccEach(f, o.ts, 0.7, t => addStatus(t, 'poison', 1, { pct: 0.15, caster: u }, 'poison')); },
  // 장서현 (MR NPC)
  '왜 그러는 건디...': u => { addStatus(u, 'taunt', 2, {}, 'taunt'); addStatus(u, 'bleedCounter', 2, {}, 'bleedCounter'); },
  '안타까운 거죠!': (u, p, f) => live(f).forEach(t => { addStatus(t, 'para', 2, { force: 1 }, 'para'); addStatus(t, 'dot', 2, { pct: 0.1, caster: u, label: '안타까운 거죠: 매 턴 HP -10%' }, 'dot'); addStatus(t, '안타까운 거죠!', 2, { def: -0.2, label: '안타까운 거죠: DEF -20%' }, 'mod'); }),
  '거기 할퀴어도 되나요?': (u, p, f) => { const ts = live(f); hitAll(u, f, 5, 0.3); ts.forEach(t => f.field.includes(t) && t.hp > 0 && bleedOn(t, u, 2)); },
  '이게...되네요?': (u, p, f) => live(f).filter(t => (t.card.cost || 0) <= 50).forEach(t => instaKill(t, u, true)),
  // 장서아 (LR NPC)
  '있으면 안 되잖아?': (u, p, f) => { hitAll(u, f, 3, 0.3, { ignoreDef: 1 }); live(f).filter(t => String(t.base.id) === YURI_AWAKE_ID).forEach(t => instaKill(t, u, true)); },
  '왜 자꾸 가려는 거야?': (u, p) => live(p).forEach(a => { addStatus(a, 'immune', 3, {}, 'immune'); addStatus(a, '왜 자꾸 가려는 거야?', 3, { atk: 0.2, label: '왜 자꾸 가려는 거야: ATK +20%' }, 'mod'); }),
  '무극': (u, p) => {
    const dead = (p.grave || []).filter(c => !owns(p, c));
    for (const c of dead) { if (fieldCount(p) >= RULES.FIELD_MAX) break; p.grave.splice(p.grave.indexOf(c), 1); const a = placeUnit(p, c, makeUnit); if (a) emit({ type: 'log', text: `${c.name} 부활 (무극)` }); }
    for (const a of [...p.field]) { heal(a, a.maxHp, '무극'); addStatus(a, 'immune', 2, {}, 'immune'); }
  },
  // 10/25 신규 액티브
  '핑핑 돌지?': (u, p) => { for (const a of live(p)) addStatus(a, 'evade', 1, { p: 0.1, label: '회피 +10%' }, 'evade'); },   // 서진성
  '무시하지 마세요.': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && gradeIdx(a) <= gradeIdx('RARE'), 2),   // 류하예
  '약육강식? 웃기지 마세요.': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && gradeIdx(a) <= gradeIdx('HIGH RARE'), 2),   // 지세련
  '부드러움은 강함을 이깁니다': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && gradeIdx(a) <= gradeIdx('HIGH RARE'), 2),   // 홍다영
  '당하고만 살진 않아요': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && gradeIdx(a) <= gradeIdx('HIGH RARE'), 2),   // 신아린
  '더 이상의 비극은 없어!': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && gradeIdx(a) <= gradeIdx('HIGH RARE'), 2),   // 이윤이
  '귀족이...전부 악인은 아니랍니다.': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && (a.base.MOR || 0) >= 50, 2),   // 허유희
  '약해 보인다고 무시하지 마!': (u, p) => immuneAllies(p, a => a.base.gender === 'FEMALE' && a.card.cost < 35, 1),   // 남태은
  '내가 누군지 아냐?': u => addStatus(u, 'immune', 2, {}, 'immune'),   // 최국선
  '언니...도와줘요.': u => swapSister(u),   // 선나영 → 선미영 2턴
  // 김대욱
  '웃자!': (u, p, f) => { const t = by(live(f), x => x.card.DEF, -1); if (t) multiHit(u, t, 6, 0.2, { ignoreDef: 0.3 }); },   // 시트 11/17: 방어력 최고 대상 20%×6, 방어 30% 무시
  '나약하네..': (u, p, f) => debuffAll(f, '나약하네..', 2, { def: -0.2, label: 'DEF -20%' }),
  '울자!': (u, p, f) => { const t = by(live(f), x => x.card.ATK, -1); if (t) multiHit(u, t, 5, 0.3, { ignoreDef: 0.5 }); },   // 시트 11/17: 방어 50% 무시
  // 서성민
  '반야': (u, p) => live(p).forEach(a => heal(a, a.maxHp * 0.2)),
  '열반': (u, p) => { live(p).forEach(a => heal(a, a.maxHp * 0.2)); healHero(p, (p.maxHp || RULES.HERO_HP) * 0.2); },
  // 이성호
  'Fiat Lux': (u, p, f) => hitAllBy(u, f, 2, 0.3, t => ({ extra: t.card.cost >= 40 ? 2 : 1 })),   // 시트 11/17: 코스트 40+ 피해 2배
  'Sperandum Est Infestis': (u, p, f) => hitAllBy(u, f, 3, 0.3, t => ({ extra: t.card.cost >= 45 ? 2 : 1 })),   // 시트 11/17: 코스트 45+ 피해 2배
  'Memento Mori': (u, p, f) => { const ts = live(f); hitAllBy(u, f, 3, 0.35, t => ({ extra: t.card.cost >= 45 ? 2 : 1 })); ts.forEach(t => f.field.includes(t) && t.hp > 0 && bleedOn(t, u)); },   // 시트 11/17: 코스트 45+ 2배, 생존자 1턴 출혈 (마비 제거)
  // 임유리
  // 임유리 — 증표 「피어난 키스」(gear-core.js SIGILS): b = 키스 2종(HP%·상한·혼란 확률·MP), a = 천천히 찢는 사랑(배율·횟수·출혈)
  '아름다운 고통의 키스': (u, p, f) => { const m = sigilFor(u, '아름다운 고통의 키스'); hitAll(u, f, 1, 0.15 * (m?.hp_pct?.[0] ?? 8) / 8); yuriKiss(u, f, 0.4 + Math.max(0, (m?.cc_pct ?? 30) - 30) / 100, 'confuse', m?.cc_then_bleed); },   // 시트 11/17: 15%×1, 혼란 40% (증표: 예전 기본 대비 증가분)
  '더 울어, 예쁘게!': (u, p, f) => { const m = sigilFor(u, '더 울어, 예쁘게!'); hitAllBy(u, f, 1, 0.3 * (m?.hp_pct?.[1] ?? 12) / 12, t => ({ extra: t.base.gender === 'FEMALE' ? 2 : 1 })); yuriKiss(u, f, 0.5 + Math.max(0, (m?.cc_pct ?? 30) - 30) / 100, 'confuse', m?.cc_then_bleed); },   // 시트 11/17: 30%×1, 여성 2배, 혼란 50%
  '천천히 찢는 사랑': (u, p, f) => { const m = sigilFor(u, '천천히 찢는 사랑'), pct = 0.3 * (m?.hit_pct ?? 40) / 40, n = m?.hits ?? 2, ts = live(f), bl = ts.filter(t => t.st.bleed);   // 시트 11/17: 30%×2, 여성 2배, 혼란 60% (출혈·봉인 없음)
    hitAllBy(u, f, n, pct, t => ({ extra: t.base.gender === 'FEMALE' ? 2 : 1 })); if (m?.vs_bleed_dmg_pct) { bl.forEach(t => f.field.includes(t) && damageUnit(t, skillDamage(u, t, pct * n * m.vs_bleed_dmg_pct / 100), u)); bl.forEach(t => checkDeath(t, u)); }
    const cc = Math.min(1, 0.6 + Math.max(0, (m?.bleed_pct ?? 50) - 50) / 100); live(f).forEach(t => { if (sChance(cc)) addStatus(t, 'confuse', 1, {}, 'confuse'); else emit({ type: 'miss', unit: t, text: '확률 실패' }); }); },
  // 임나리
  'Seductive Whisper': (u, p, f) => { const d = hitAll(u, f, 3, 0.2); if (d) gainMp(u, 15 * d, '처치'); },
  'Alluring Dance': (u, p, f) => { const d = hitAll(u, f, 5, 0.2, { ignoreDef: 0.15 }); if (d) gainMp(u, 15 * d, '처치'); },
  'Fatal Temptation': (u, p, f) => { const d = hitAll(u, f, 5, 0.3, { ignoreDef: 0.25 }); if (d) gainMp(u, 15 * d, '처치'); },   // 시트 11/17: 본진 타격 → 적 전체 30%×5
  // 임규리
  '천사의 시': (u, p, f) => { const d = hitAll(u, f, 3, 0.2); if (d) heal(u, u.maxHp * 0.05 * d, '천사의 시'); },
  '천사의 자장가': (u, p, f) => { const d = hitAll(u, f, 3, 0.3); if (d) heal(u, u.maxHp * 0.05 * d, '자장가'); },
  // 정아람
  '人鬼相半': (u, p, f) => { const ts = live(f); hitAll(u, f, 3, 0.2); ts.forEach(t => f.field.includes(t) && t.hp > 0 && sChance(0.3) && freezeOn(t)); },   // 시트 11/17: 20%×3, 30% 동결
  '夜不談鬼': (u, p, f) => { const ts = live(f); hitAll(u, f, 6, 0.2); ts.forEach(t => f.field.includes(t) && t.hp > 0 && sChance(0.3) && freezeOn(t)); },   // 시트 11/17: 20%×6, 30% 동결
  // 김신현
  '우습네요': (u, p) => { tauntSelf(u, '우습네요', 1, 0); addStatus(u, 'lifesteal', 99, { pct: 0.3 + (sigM(u, idxOf(u, '우습네요'))?.lifesteal || 0), label: '흡혈' }, 'lifesteal'); },   // 시트 12/14: 패시브 → 액티브 (적 전체 1턴 도발 + 이후 모든 공격 흡혈)
  '신기하네요': (u, p, f, s) => { const t = by(live(f), x => x.card.ATK); if (!t) return; const ts = [t, ...sides(f, t)]; for (let i = 0, n = NH(u, 5); i < n; i++) for (const x of ts) if (f.field.includes(x) && x.hp > 0) damageUnit(x, skillDamage(u, x, 0.2), u); let d = 0; ts.forEach(x => { if (checkDeath(x, u)) d++; }); if (d) { u.cd[s.name] = Math.max(0, u.cd[s.name] - d); fxEv(u, 'cdDown'); } },   // 시트 11/17: 공격력 최저 + 양 옆 20%×5, 처치 수만큼 쿨타임 -1
  '진멸의 여제': (u, p, f) => { const ts = live(f); hitAll(u, f, 2, 0.4); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) bleedOn(t, u, 2); }); },
  '존재의 증명': (u, p, f) => { live(f).forEach(t => { const cls = String(t.card.class || '').toUpperCase(); if (cls === 'ABYSS' || cls === 'LIGHT') return; addStatus(t, '존재의 증명', 99, { proof: 1, caster: u, label: '존재의 증명: 다음 턴 시작 시 최대 HP 80% 제거' }, '존재의 증명'); }); },   // 시트 12/14: 다음 턴 시작 시 최대 HP 80% 제거, 80% 미만이면 즉사 (turnStart)
  // 임예리
  '달빛 속 배신의 속삭임': (u, p, f) => { hitAll(u, f, 2, 0.3); debuffAll(f, '달빛 속 배신의 속삭임', 2, { def: -0.2, label: '달빛: DEF -20%' }); },
  '장미가시의 세레나데': (u, p, f) => { hitAll(u, f, 3, 0.3); debuffAll(f, '장미가시의 세레나데', 2, { atk: -0.4, label: '장미가시: ATK -40%' }); },   // 시트 11/17: 도발·반격 제거
  // 임혜리
  '주님 저희를 구하소서': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen')),   // 시트 11/17: 2턴 간 매 턴 10% (해제 제거)
  '하느님의 영광': (u, p) => live(p).forEach(a => addStatus(a, 'endure', 1, { endHeal: 0.05, label: '하느님의 영광: 불사 1턴, 끝나면 HP 5% 회복' }, 'endure')),   // 시트 11/17: 부활 → 아군 전체 불사
  // 이지영
  'Incipit nunc sic': (u, p, f) => { const d = hitAll(u, f, 3, 0.15); if (d) gainMp(u, 20 * d, '처치'); },
  'Divina tibi poena adveniat': (u, p) => live(p).forEach(a => addStatus(a, 'Divina', 2, { atk: 0.3, def: 0.3, label: 'ATK·DEF +30%' }, 'mod')),   // 시트 11/17: 아군 전체 ATK·DEF +30%
  'Cum amicis meis sacris sum': (u, p, f) => debuffAll(f, 'Cum amicis', 2, { atk: -0.5, def: -0.5, label: 'ATK·DEF -50%' }),
  'Maledictio vel benedictio': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.1); o.ts.filter(t => f.field.includes(t) && t.hp > 0 && (t.card.cost || 0) >= 53).forEach(t => { if (sChance(0.4)) instaKill(t, u); }); },   // 시트 12/14: 10%×2 타격 후 살아남은 코스트 53+ 40% 즉사
  // 이진경
  'My Black Sun': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.1); o.ts.forEach(t => { if (!f.field.includes(t) || t.hp <= 0) return; if (sChance(0.5)) addStatus(t, 'disrupt', 1, {}, 'disrupt'); else emit({ type: 'miss', unit: t, text: '확률 실패' }); }); },   // 시트 12/4: 적 전체 10%×2 + 50% 교란
  'Esoteric Method': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.15); o.ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) addStatus(t, 'poison', 2, { pct: 0.15, caster: u }, 'poison'); }); },   // 시트 12/4: 적 전체 15%×2 + 100% 2턴 중독 (매 턴 최대 HP 15%)
  // 김백중
  '다친다': (u, p, f) => hitAll(u, f, 3, 0.2, { ignoreDef: 0.3 }),
  '죽을지도 몰라': (u, p, f, s) => { const d = hitAll(u, f, 5, 0.2, { ignoreDef: 0.3 }); if (d) { u.cd[s.name] = Math.max(0, u.cd[s.name] - d); fxEv(u, 'cdDown'); } },   // 시트 11/17: 본진 타격·MP 제거, 처치 수만큼 쿨타임 -1
  '죽는다…': (u, p, f) => { const d = hitAll(u, f, 5, 0.2, { ignoreDef: 0.5 }); if (d) gainMp(u, 10 * d, '처치'); },   // 시트 11/17: 본진 타격 → 적 전체 20%×5
  // [각성] 윤진아
  '여기는 뇌입니다': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; let killed = false, heroHits = 0; for (let i = 0, n = NH(u, 3); i < n; i++) { if (!killed) { damageUnit(t, skillDamage(u, t, 0.5, { ignoreDef: 0.3 }), u); killed = checkDeath(t, u); } else { heroHitOr(u, f, 0.5); heroHits++; } } if (killed && !heroHits) heroHitOr(u, f, 0.5); },
  '이게 심장인가요?': (u, p, f) => { const g = SG(u);   // 증표 v2: 대상 랜덤 3인 → 전원 (효과 동일)
    if (g?.tgt) { const pool = live(f), ts = g.tgt === 'all' ? pool : []; if (g.tgt === 'rand3') while (pool.length && ts.length < 3) ts.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]); ts.forEach(t => multiHit(u, t, 4, 0.5, { ignoreDef: 0.3 })); return; }
    let t = by(live(f), x => x.card.cost); for (let i = 0, n = NH(u, 4); i < n && t; i++) { damageUnit(t, skillDamage(u, t, 0.5, { ignoreDef: 0.3 }), u); if (checkDeath(t, u)) t = by(live(f), x => x.card.cost); } },
  '감당…해주세요.': (u, p, f) => { if (SG(u)?.tgt === 'all') { let k = 0; live(f).forEach(t => { if (multiHit(u, t, 5, 0.5, { ignoreDef: 0.3 })) k++; }); if (k) { u.mp = u.maxMp; emit({ type: 'mp', unit: u, amt: 'MAX' }); } return; }   // 증표 v2: 대상 전원
    const t = by(live(f), x => x.card.ATK, -1); if (t && multiHit(u, t, 5, 0.5, { ignoreDef: 0.3 })) { u.mp = u.maxMp; emit({ type: 'mp', unit: u, amt: 'MAX' }); } },
  // [각성] 임유리
  '아름다운 고통의 키스(眞)': (u, p, f) => { fixedAll(u, f, 120); yuriKiss(u, f, 0.7, 'confuse'); },
  '더 울어, 예쁘게!(眞)': (u, p, f) => { fixedAll(u, f, 250); yuriKiss(u, f, 0.7, 'confuse'); },
  '천천히 찢는 사랑(眞)': (u, p, f) => { const ts = live(f); hitAll(u, f, 1, 2.0); ts.forEach(t => f.field.includes(t) && bleedOn(t, u)); },
  // 정석윤
  '분리한다': (u, p, f) => { hitAll(u, f, 3, 0.15); debuffAll(f, '분리한다', 2, { def: -0.15, label: 'DEF -15%' }); },
  '결합한다': (u, p, f) => { hitAll(u, f, 3, 0.15); live(f).forEach(t => { if (sChance(0.4)) addStatus(t, 'disrupt', 1, {}, 'disrupt'); else emit({ type: 'miss', unit: t, text: '확률 실패' }); }); },
  '파괴한다': (u, p, f) => { const g = SG(u), L = 2 + (g?.lvDown | 0), mc = 0.4 + (g?.mpCut || 0); hitAll(u, f, 3, 0.15); live(f).forEach(t => { for (let i = 0; i < L && t.level > 1; i++) levelDown(t); const m = Math.round(t.mp * Math.min(1, mc)); t.mp -= m; emit({ type: 'mp', unit: t, amt: -m }); onLevelChange(t); }); },
  // ===== v2 신규 =====
  // 민홍기 [용서는 없다]: 적 전체 20%×2, 각 30% 확률 1턴 출혈
  '용서는 없다': (u, p, f) => { const ts = live(f); hitAll(u, f, 2, 0.2); ts.forEach(t => { if (f.field.includes(t) && t.hp > 0 && sChance(0.3)) bleedOn(t, u, 1); }); },
  '무답무용': (u, p, f) => { const m = sigilFor(u, '무답무용'), t = by(live(f), x => x.card.ATK, -1); if (!t) return;   // 증표: 배율·횟수·출혈, +5 출혈 대상 피해↑·처치 시 추가 타격
    const pct = (m?.hit_pct ?? 30) / 100 * (m?.vs_bleed_dmg_pct && t.st.bleed ? 1 + m.vs_bleed_dmg_pct / 100 : 1);
    if (!multiHit(u, t, m?.hits ?? 5, pct)) { if (sChance((m?.bleed_pct ?? 30) / 100)) bleedOn(t, u); }
    else if (m?.on_kill_extra_hits) { const t2 = by(live(f), x => x.card.ATK, -1); if (t2) multiHit(u, t2, m.on_kill_extra_hits, (m.hit_pct ?? 30) / 100); } },
  '껌밟기': (u, p, f) => { const t = by(females(f), x => x.card.cost); if (t) multiHit(u, t, 5, 0.3); },
  '되겠냐?': (u, p, f) => { const t = by(females(f), x => x.card.cost, -1); if (t && multiHit(u, t, 5, 0.4)) gainMp(u, u.maxMp * 0.2, '처치'); },
  '고갈될 예정입니다.': (u, p, f) => live(f).forEach(t => { if (sChance(0.2)) addStatus(t, 'confuse', 1, {}, 'confuse'); else emit({ type: 'miss', unit: t, text: '확률 실패' }); }),   // 대상마다 따로 판정
  '이건 내분입니다.': (u, p, f) => debuffAll(f, '이건 내분입니다.', 2, { atk: -0.05, def: -0.05, label: 'ATK·DEF -5%' }),
  '나 좀 내버려둬': u => addStatus(u, 'decoy', sigilFor(u, '나 좀 내버려둬')?.duration ?? 1, { pick: 'cost', male: true, label: '대신 맞기(코스트 최고)' }, 'decoy'),
  '소녀의 거래': u => addStatus(u, 'decoy', 1, { pick: 'hp', male: true, label: '대신 맞기(HP 최고)' }, 'decoy'),
  '영원한 유혹의 굴레': (u, p, f) => { const t = by(live(f).filter(x => x.card.cost < 40), x => x.card.cost, -1); if (t) addStatus(u, 'decoy', 1, { proxy: t, label: `${t.card.name} 대신 맞기` }, 'decoy'); else emit({ type: 'miss', unit: u, text: '대상 없음' }); },
  '배신의 향연': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t) addStatus(u, 'decoy', 1, { proxy: t, healOnKill: 1, label: `${t.card.name} 대신 맞기` }, 'decoy'); },
  '제발 그냥 가줘': (u, p, f) => { const m = sigilFor(u, '제발 그냥 가줘'), ms = males(f).sort((a, b) => b.card.cost - a.card.cost).slice(0, m?.targets ?? 1);   // 증표: 대상 수, 남성 없으면 코스트 최고 적 HP 일부
    if (!ms.length) { const t = m?.fallback_hp_pct && by(live(f), x => x.card.cost, -1); if (t) { damageUnit(t, Math.ceil(t.hp * m.fallback_hp_pct / 100), u); checkDeath(t, u); } return; }
    const cut = SG(u)?.cut ?? 0.8; ms.forEach(t => damageUnit(t, Math.ceil(t.hp * cut), u)); ms.forEach(t => checkDeath(t, u)); },   // 증표 v2: 80% → 90%
  '피눈물': (u, p, f) => { const t = by(males(f), x => x.base.MOR || 0); if (!t) return; const i = f.field.indexOf(t); const nb = [f.field[i - 1], f.field[i + 1]].filter(Boolean); damageUnit(t, Math.round(u.maxHp * 0.4), u); nb.forEach(x => damageUnit(x, Math.max(1, Math.round(u.maxHp * 0.16)), u)); [t, ...nb].forEach(x => checkDeath(x, u)); },
  '너는 몰라': (u, p, f) => debuffAll(f, '너는 몰라', 1, { atk: -0.15, def: -0.15, label: 'ATK·DEF -15%' }),
  '너의 이름은?': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0, -1); if (t && sChance(0.4) && addStatus(t, 'para', 2, {}, 'para')) addStatus(t, '너의 이름은?', 2, { def: -0.15, label: 'DEF -15%' }, 'mod'); else emit({ type: 'miss', unit: u, text: '확률 실패' }); },
  '달빛 아래 파멸의 포옹': (u, p, f) => hitAll(u, f, 2, 0.2),
  '은은한 베일의 재앙': (u, p, f) => { const top = by(live(f), x => x.card.ATK, -1); hitAll(u, f, 2, 0.3); if (top && f.field.includes(top)) { damageUnit(top, skillDamage(u, top, 0.2), u); checkDeath(top, u); } },
  '꼭 이래야해?': u => { addStatus(u, 'taunt', 1, {}, 'taunt'); addStatus(u, 'pleading', 1, {}, 'pleading'); },
  '쾌락의 씨앗': u => { addStatus(u, 'taunt', 1, {}, 'taunt'); addStatus(u, 'immune', 1, {}, 'immune'); addStatus(u, 'seed', 1, {}, 'seed'); },
  '광기의 신음': (u, p, f) => live(f).forEach(t => addStatus(t, 'dot', 3, { pct: 0.05, minOne: true, label: '광기의 신음' }, 'dot')),
  '이리 올래?': (u, p, f) => males(f).forEach(t => sChance(0.4) && addStatus(t, 'para', 1, {}, 'para')),
  '짜릿하니?': (u, p, f) => males(f).forEach(t => addStatus(t, 'dot', 3, { pct: 0.05, caster: u, label: '짜릿하니?' }, 'dot')),
  '드와트': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t && !multiHit(u, t, 3, 0.2) && sChance(0.2)) bleedOn(t, u); },
  '프리즈 드 페르': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t) multiHit(u, t, 3, 0.3, { ignoreDef: 0.2 }); },
  '사랑해': (u, p, f) => live(f).forEach(t => addStatus(t, 'dot', 2, { pct: 0.05, caster: u, label: '사랑해' }, 'dot')),
  '다 괜찮아': (u, p, f) => { const L = 1 + (SG(u)?.lvDown | 0); live(f).forEach(t => { if (t.level > 1) { for (let i = 0; i < L && t.level > 1; i++) levelDown(t); onLevelChange(t); } }); },   // 증표 v2: 배틀 레벨 -N
  '헤에~ 그게 최선이야?': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (!t) return; const i = f.field.indexOf(t); const nb = [f.field[i - 1], f.field[i + 1]].filter(Boolean); damageUnit(t, 150, u); if (checkDeath(t, u)) { nb.forEach(x => damageUnit(x, 40, u)); nb.forEach(x => checkDeath(x, u)); } },
  'variable smash': (u, p, f) => { const ts = live(f).sort((a, b) => a.card.cost - b.card.cost).slice(0, 2); if (ts.length === 1) multiHit(u, ts[0], 4, 0.3); else ts.forEach(t => multiHit(u, t, 2, 0.3)); },
  'deep database': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t) multiHit(u, t, 3, 0.4); addStatus(u, 'immune', 1, {}, 'immune'); },
  '달빛 아래서…': (u, p, f) => live(f).forEach(t => addStatus(t, 'noheal', 1, {}, 'noheal')),
  '마지막 랠리': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.02 }, 'regen')),
  '사라지지 않는 약속': (u, p) => live(p).forEach(a => addStatus(a, 'immune', 1, {}, 'immune')),
  '마지막 대답': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (!t) return; if (sChance(0.02)) instaKill(t, u); else { damageUnit(t, 100, u); checkDeath(t, u); } },
  'Moral Drain': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (!t) return; emit({ type: 'log', text: `${t.card.name} 품성 -30` }); if ((t.base.MOR || 0) - 30 < 0) { damageUnit(t, 100, u); if (!checkDeath(t, u)) addStatus(t, 'para', 1, {}, 'para'); } },
  '귀여운 고문자': (u, p, f, s) => { const t = by(females(f), x => x.card.cost); if (!t) return; if (multiHit(u, t, 3, 0.2)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } else addStatus(t, 'para', 1, {}, 'para'); },
  'WHO AM I': (u, p, f) => hitAll(u, f, 3, 0.15, { ignoreDef: 0.1 }),
  '사랑하는 마음': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 3, { pct: 0.2 / 3 }, 'regen')),
  '쾌락의 착각': (u, p) => live(p).forEach(a => heal(a, a.maxHp * 0.05)),
  '기무라 락': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t) multiHit(u, t, 5, 0.3); },
  '이번만이야': (u, p) => { const c = p.lastDead; if (!c || !p.grave.includes(c)) return; p.grave.splice(p.grave.lastIndexOf(c), 1); p.lastDead = null;
    if (!owns(p, c)) { p.hand.push(c); emit({ type: 'revive', p, card: c }); } },
  '촉촉한가요?': (u, p) => live(p).forEach(a => addStatus(a, 'endure', 1, { endHeal: 0.05, label: '촉촉한가요?: 불사 1턴, 끝나면 HP 5% 회복' }, 'endure')),   // 시트 12/14: 남성 회복 → 아군 전체 불사 1턴
  '이게 공격이야!': (u, p, f) => { const t = by(live(f), x => x.card.DEF); if (t) multiHit(u, t, 5, 0.2, { ignoreDef: 0.1 }); },
  // 안리: 적 전체 10%×5회, 처치 시 아군 전체 1턴 ATK +2%
  '머신건': (u, p, f) => { if (hitAll(u, f, 5, 0.1)) { live(p).forEach(a => addStatus(a, '머신건', 1, { atk: 0.02, label: '머신건: ATK +2%' }, 'mod')); emit({ type: 'log', text: `${u.card.name} [머신건] 처치! 아군 전체 ATK +2% (1턴)` }); } },
  // 이명진: 이영아를 지키는 맹세 (맹세는 이영아가 필드를 떠날 때까지 유지). 사용한 턴에 첫 1회분 바로 적용
  '지킨다': u => { u.st.vow = { kind: 'vow', t: 999, stack: 0, def: 0 }; emit({ type: 'status', unit: u, kind: 'vow', key: 'vow', text: '지킨다' }); vowTick(u); },
  // 김후: 적마다 40% 확률로 2턴 도발당함(김후만 공격·스킬 불가). 2턴(상대 턴 기준) 뒤 김후 HP 30% 회복
  '나는 약하지 않아': (u, p, f) => {
    let n = 0;
    for (const t of live(f)) { if (sChance(NOTWEAK.CHANCE)) { if (addStatus(t, 'provoked', NOTWEAK.TURNS, { by: u }, 'provoked')) n++; } else emit({ type: 'miss', unit: t, text: '도발 저항' }); }
    emit({ type: 'log', text: `${u.card.name}: "나는 약하지 않아!" — 도발 ${n}/${f.field.length}명 성공` });
    f.st['notweak:' + u.uid] = { t: NOTWEAK.TURNS + (TURN.p === f ? 1 : 0), notweak: u };
    u.st.notweak = { kind: 'notweak', t: 99 };
  },
  // ===== SR 스킬 =====
  // 금어진
  '건드리지마!': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t) multiHit(u, t, 3, 0.4); },
  '너는 내가 끝낸다!': (u, p, f) => { const t = live(f).find(x => String(x.base.id) === CHANGWON_ID); if (t && multiHit(u, t, 1, 2.0)) gainMp(u, u.maxMp * 0.5, '김대욱 처치'); },
  // 선우민철
  '한 번 들어와봐': u => tauntSelf(u, '한 번 들어와봐', 1, 0.05, 0.1),
  '이게 프로야.': u => addStatus(u, 'thorns', 2, { red: 0.5, cm: 1.2, label: '이게 프로야: 피해 -50%, 반격 +20%' }, 'thorns'),
  // 민지은
  '감당 못할걸요?': (u, p, f) => { const t = by(live(f), x => x.hp, -1); if (!t) return; for (let i = 0; i < 3 && f.field.includes(t) && t.hp > 0; i++) damageUnit(t, skillDamage(u, t, 0.4, { extra: t.hp < t.maxHp * 0.5 ? 1.1 : 1 }), u); checkDeath(t, u); },
  '이런 경험 있나요?': (u, p, f) => retargetHits(u, f, 5, 0.3, arr => by(arr, x => x.level * 1000 + x.card.cost, -1)),
  // 오설화
  '이게 진짜거든요?': (u, p, f) => { const ts = live(f); ts.forEach(t => damageUnit(t, skillDamage(u, t, Math.max(0.01, (101 - (t.base.MOR || 0)) / 100)), u)); ts.forEach(t => checkDeath(t, u)); },
  // 장무영
  '단 한방에 끝낸다.': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t) multiHit(u, t, 1, 1.5, { ignoreDef: 0.2 }); },
  '이게 연격이야.': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t) multiHit(u, t, 5, 0.35, { ignoreDef: 0.3 }); },
  // 문재
  '으흐흐…반갑다': (u, p, f) => { const t = by(live(f), x => x.hp); if (t) multiHit(u, t, 5, 0.3); },
  '으흐흐흐…잘가라': (u, p, f) => { const t = by(live(f), x => x.hp); if (t && multiHit(u, t, 10, 0.2)) gainMp(u, u.maxMp * 0.1, '처치'); },
  // 양겨울
  '공부만 잘하는 게 아니에요': (u, p, f) => fixedBlast(u, f, by(live(f), x => x.card.ATK, -1), 80, 25, 0.1),
  '저는 다치게 하고싶지 않아요': (u, p, f) => fixedBlast(u, f, by(live(f), x => x.card.ATK, -1), 150, 50, 0.15),
  // 윤믿음
  '자주봐요!': (u, p, f) => splash(u, f, by(live(f), x => x.base.MOR || 0), 0.8, 0.2),
  '느낌이..오나요?': (u, p, f) => splash(u, f, by(live(f), x => x.base.MOR || 0), 1.0, 0.3),
  // 고세린 (2스킬 [아..기분좋아~]는 종료 시 자동 발동)
  '때리지 말라니까!': u => tauntSelf(u, '때리지 말라니까!', 1, 0.2),
  // 김재신
  '아이돌 파워!': (u, p, f) => { if (hitAll(u, f, 2, 0.2)) gainMp(u, u.maxMp * 0.1, '처치'); },
  // 강준철
  '빠르게 돌진': (u, p, f) => { const t = pickRandom(live(f)); if (t && multiHit(u, t, 1, 1.3)) heal(u, u.maxHp * 0.1, '빠르게 돌진'); },
  '전광석화': (u, p, f) => { const t = pickRandom(live(f)); if (t && multiHit(u, t, 5, 0.3, { ignoreDef: 0.2 })) gainMp(u, u.maxMp * 0.1, '처치'); },
  // 김재섭
  '싸이코의 부활': (u, p, f) => hitAll(u, f, 2, 0.2),
  '싸이코의 복수': (u, p, f) => { const top = by(live(f), x => x.card.ATK, -1); hitAll(u, f, 2, 0.3); if (top && f.field.includes(top)) { damageUnit(top, skillDamage(u, top, 0.2), u); checkDeath(top, u); } },
  // 인창수
  // 시트 12/4: 추가 피해 대상 여성 → 남성(의도), 20% 확률 1턴 출혈
  '피를 부른다': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.3, {}, t => t.base.gender === 'MALE' ? 1.1 : 1); ccEach(f, o.ts, 0.2, t => bleedOn(t, u, 1)); },
  '심장이 뛴다': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.4, {}, t => t.base.gender === 'MALE' ? 1.15 : 1); ccEach(f, o.ts, 0.2, t => bleedOn(t, u, 1)); },
  // 선미영
  '에메랄드 쇼크': u => addStatus(u, 'thorns', 2, { red: 0.5, cm: 2, label: '에메랄드 쇼크: 피해 -50%, 반격 ×2' }, 'thorns'),
  '다이아 크래시': u => tauntSelf(u, '다이아 크래시', 1, 0.15),
  // 서태우
  '고릴라 파워': (u, p, f) => { const t = by(live(f), x => x.hp); if (t) multiHit(u, t, 5, 0.3); },
  // 고정태
  '불을 훔친 자': u => addStatus(u, 'thorns', 2, { cm: 2, leech: 0.1, label: '불을 훔친 자: 반격 ×2, 반격 흡혈 10%' }, 'thorns'),
  '불을 꺼뜨린 자': u => tauntSelf(u, '불을 꺼뜨린 자', 1, 0.1),
  // 임창열
  '일격으로!': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t && !multiHit(u, t, 3, 0.2) && sChance(0.2)) bleedOn(t, u); },
  '천재의 일격': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t && !multiHit(u, t, 3, 0.4) && sChance(0.4)) bleedOn(t, u); },
  // 문지철
  '너..는..끝났..어': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t) multiHit(u, t, 1, 1.5); },
  // 정치욱
  '그렇게 약해서 되겠어?': u => tauntSelf(u, '그렇게 약해서 되겠어?', 1, 0.1, 0.1),
  '그렇게 느려도 되겠어?': u => addStatus(u, 'evade', 2, { p: 0.4, label: '회피 40%' }, 'evade'),
  // 김소영
  '이거…마셔볼래?': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.15); ccEach(f, o.ts, 0.5, t => addStatus(t, 'dot', 2, { pct: 0.05, caster: u, label: '이거…마셔볼래?' }, 'dot')); },   // 시트 12/14: 15%×2 후 50% 중독
  '저기…나랑 갈래?': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.15); ccEach(f, o.ts, 1, t => addStatus(t, 'dot', 2, { pct: 0.03, caster: u, mpDrainEnd: 0.3, label: '저기…나랑 갈래?' }, 'dot')); },   // 시트 12/14: 15%×3 후 100% 중독
  // 정다윤
  '영혼을 유혹합니다': u => tauntSelf(u, '영혼을 유혹합니다', 2, 0.1, 0.1),
  '영혼을 강탈합니다': u => { addStatus(u, 'taunt', 1, {}, 'taunt'); addStatus(u, 'soulsteal', 1, { pct: 0.2 }, 'soulsteal'); },
  // 서오성
  '나쁜 남자': (u, p, f) => { const ts = females(f); ts.forEach(t => damageUnit(t, skillDamage(u, t, 0.4), u)); ts.forEach(t => checkDeath(t, u)); },
  '진짜 악당': (u, p, f) => { const ts = live(f); ts.forEach(t => damageUnit(t, skillDamage(u, t, 0.4, { extra: t.base.gender === 'FEMALE' ? 1.3 : 1 }), u)); ts.forEach(t => checkDeath(t, u)); },
  // ===== 2026-10-22 신규 =====
  // 황예영
  '누나니까!': u => tauntSelf(u, '누나니까!', 1, 0.2, 0.2),
  '언니니까!': u => { addStatus(u, 'thorns', 2, { cm: 2.4, label: '언니니까!: 반격 +140%' }, 'thorns'); if (SG(u)?.immSwap) addStatus(u, 'immune', 2, {}, 'immune'); else addStatus(u, 'endure', 2, { label: '언니니까!: 불사' }, 'endure'); },   // 증표 v2: 불사 → 피해 면역
  '내 동생 건드리지마!': (u, p) => addStatus(u, 'guard', 2, { ids: [YEEUN_ID, JUNTAE_ID], heal: { [YEEUN_ID]: 0.1 }, label: '예은·준태 대신 맞기' }, 'guard'),
  // 하지혜
  '죽이지 않으면 죽어': u => { addStatus(u, 'taunt', 2, {}, 'taunt'); addStatus(u, 'thorns', 2, { cm: 2.4, endHeal: 0.3, label: '죽이지 않으면 죽어: 반격 = 피해의 120%, 종료 시 HP 30% 회복' }, 'thorns'); },
  '죽지 않으려면 죽여': (u, p, f) => jihyeStrike(u, live(f)),
  // 하지은
  '너가 할 수 있겠어?': u => { addStatus(u, 'taunt', 2, {}, 'taunt'); addStatus(u, '너가 할 수 있겠어?', 2, { endHeal: 0.2, label: '너가 할 수 있겠어?: 종료 시 HP 20% 회복' }, 'mod'); },
  // 박인영
  '내가 간다': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t) multiHit(u, t, 3, 0.35, { ignoreDef: 0.3 }); },
  '정의는 승리한다': (u, p, f, s) => {
    let t = by(live(f), x => x.base.MOR || 0), left = 5, killed = false;
    while (t && left > 0) {
      const nb = sides(f, t);
      damageUnit(t, skillDamage(u, t, 0.2), u); left--;
      if (checkDeath(t, u)) { killed = true; t = nb.find(x => f.field.includes(x)) || null; if (t && left > 0) emit({ type: 'log', text: `${u.card.name}: 옆의 ${t.card.name}에게 이어서 타격 (남은 ${left}회)` }); }
    }
    if (killed) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); }
  },
  // 정하루
  '드론 폭격!': (u, p, f) => hitAllOverflow(u, f, 0.3),
  '드론 연사!': (u, p, f) => { if (!heroBlocked(u, f)) heroHit(u, f, 1.5); else hitAll(u, f, 1, 0.3); },
  // ===== 2026-11-27 스킬 시트 (카드 30장, 형님 11/28 답변 반영) =====
  // 강철진 10015: 하이레어 중 코스트 최고 30%×4, 살아남으면 20% 출혈 1턴
  '최선을 다해 공격한다!': (u, p, f) => { const t = by(hrFoes(f), x => x.card.cost, -1); if (t && !multiHit(u, t, 4, 0.3) && sChance(0.2)) bleedOn(t, u, 1); },
  // 강철훈 10017: 1턴 도발, 끝나면 HP 30% 회복
  '최선을 다해 방어한다!': u => tauntSelf(u, '최선을 다해 방어한다!', 1, 0, 0.3),   // tauntSelf: 자동 AI 도발 판정(isTauntSkill)이 번들에서도 같게
  // 백천주 10136: 무작위 여성 40%×3, 매 타격 양 옆에 15%
  '이...이게...피....?': (u, p, f) => { const t = pickRandom(females(f)); if (t) multiSplash(u, f, t, 3, 0.4, 0.15); },
  // 송동혁 10205: 무작위 남성 40%×3, 준 피해만큼 상대 본진도 피해 (본진을 칠 수 없는 턴·전투는 카드만)
  '정권지르기!': (u, p, f) => { const t = pickRandom(males(f)); if (!t) return; let sum = 0; for (let i = 0; i < 3; i++) { if (!f.field.includes(t) || t.hp <= 0) break; sum += damageUnit(t, skillDamage(u, t, 0.4), u); } checkDeath(t, u); if (sum > 0 && !heroBlocked(u, f)) damageHero(f, sum, p, 'skill', u); },
  // 장아유 10338: 적 전체 20%×2 + 상대 본진도 같은 피해 / 본진만 남으면 본진 30%×4
  '이거 아무나 휘두르지 못해요!': (u, p, f) => { const ts = live(f); if (ts.length) { hitSet(u, f, ts, 2, 0.2); if (!heroBlocked(u, f)) for (let i = 0; i < 2; i++) heroHit(u, f, 0.2); } else if (!heroBlocked(u, f)) for (let i = 0; i < 4; i++) heroHit(u, f, 0.3); },
  // 장세유 10336: 적 전체 20%×2, 살아남은 적마다 30% 출혈 1턴
  '날카롭게 잘릴 수 있답니다!': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.2); ccEach(f, o.ts, 0.3, t => bleedOn(t, u, 1)); },
  // 곽진영 10035: 적 전체 10% 1회 + 2턴 출혈
  '헤헤...칼이 아주 날카롭네요.': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.1); o.ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) bleedOn(t, u, 2); }); },
  // 곽태우 10036: DEF 최저 30%×5, 살아남으면 10% 출혈 1턴
  '하아...또 시작인가?': (u, p, f) => { const t = by(live(f), x => x.card.DEF); if (t && !multiHit(u, t, 5, 0.3) && sChance(0.1)) bleedOn(t, u, 1); },
  // 권예리 10041: 품성 최저 25%×6. 상대 필드가 비면 본진을 25%×6, 본진 피해 +10%
  '저는 한 곳만 노려요!': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t) multiHit(u, t, 6, 0.25); else if (!heroBlocked(u, f)) for (let i = 0; i < 6; i++) damageHero(f, Math.round(skillDamage(u, null, 0.25) * 1.1), p, 'skill', u); },
  // 길선재 10047: 품성 최저 적 1턴 DEF -70%
  '당신...정말 위험합니다.': (u, p, f) => { const t = by(live(f), x => x.base.MOR || 0); if (t && !multiHit(u, t, 4, 0.4)) bleedOn(t, u, 1); },   // 시트 12/14: 품성 최저 40%×4 + 출혈
  // ===== 시트 12/14 신캐 (350행~, 카드 데이터는 아직 없음 — 캐릭터 추가 때 skills.json 에 넣으면 바로 동작) =====
  '전부 날려드리죠!': (u, p, f) => multiSplash(u, f, by(live(f), x => x.card.ATK, -1), 3, 0.35, 0.7),   // 김태기
  '전부 얼려드리겠습니다.': (u, p, f) => ccEach(f, live(f), 0.5, freezeOn),   // 변성철
  '너 하나는 확실히 끝내줄게!': (u, p, f, s) => { const t = by(live(f).filter(x => !x.boss && !x.undying), x => x.base.MOR || 0); if (t && multiHit(u, t, 1, 1.2)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },   // 강경수: 보스 제외 품성 최저 120%, 처치 시 쿨타임 리셋
  '우리 이거 교환할까요?': (u, p) => live(p).forEach(a => { const c = Math.round(a.hp * 0.05); if (c > 0 && a.hp > c) { a.hp -= c; emit({ type: 'dmg', unit: a, dmg: c }); } addStatus(a, '우리 이거 교환할까요?', 2, { atk: 0.1, def: 0.1, label: 'ATK·DEF +10%' }, 'mod'); addStatus(a, 'endure', 1, {}, 'endure'); }),   // 강준식
  '불 태워 드리죠!': (u, p, f) => ccEach(f, live(f), 0.5, burnOn),   // 강현후
  '이게...나의 대답입니다.': (u, p, f) => { const prev = CRIT_HOOK; CRIT_HOOK = { u, hit: new Set() }; let hit, o; try { o = hitSet(u, f, live(f), 2, 0.2); } finally { hit = CRIT_HOOK.hit; CRIT_HOOK = prev; } o.ts.forEach(t => { if (hit.has(t) && f.field.includes(t) && t.hp > 0) bleedOn(t, u, 1); }); },   // 박세훈: 치명타 맞은 적 출혈
  '내가...당신에게 질 것 같아?': (u, p, f) => { stripBuffs(f); ccEach(f, live(f), 0.1, t => paraOn(t)); },   // 장호
  '음...이번 건은 패스입니다.': (u, p, f) => ccEach(f, live(f), 0.2, t => paraOn(t)),   // 남용한
  '논리적으로 이게 맞거든?': (u, p, f) => { let t = by(live(f), x => x.hp); for (let k = 0; t && k < 8; k++) { if (!multiHit(u, t, 6, 0.2)) break; t = pickRandom(live(f)); } },   // 김승은: 처치하면 무작위 적에게 다시 (최대 8번)
  '당신이 무너질 차례입니다!': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.1); ccEach(f, o.ts, 0.4, freezeOn); },   // 박하나 (시트 12/15: 10% 1회 타격 + 40% 동결, 예전엔 60% 중독)
  '제가 꼭 해야 하는 거죠?': (u, p) => { const a = by(live(p), x => x.hp / x.maxHp); if (a) heal(a, a.maxHp * 0.8, '제가 꼭 해야 하는 거죠?'); },   // 김한선
  '뭐라는 거니? 건방지게...': (u, p, f) => live(f).forEach(t => mpCut(t, 0.3)),   // 이지연
  '이러면 정말 큰일 날 수 있는데...': (u, p, f) => ccEach(f, live(f), 0.2, confOn),   // 박인혜
  '여러분~ 제가 해결해 볼게요!': (u, p) => live(p).forEach(a => cleanseAll(a)),   // 오효정
  '어머, 너희 정말 미쳐버린 거니?': u => tauntSelf(u, '어머, 너희 정말 미쳐버린 거니?', 1, 0.5),   // 박소영
  '당신에게 어울리는 선물입니다.': (u, p, f) => { tauntSelf(u, '당신에게 어울리는 선물입니다.', 1, 0, 0.1); debuffAll(f, '어울리는 선물', 1, { atk: -0.2, label: 'ATK -20%' }); },   // 이미진
  '이게 말이 되는 겁니까?': (u, p, f) => { if (isRaid(f)) return; const ts = live(f); ts.forEach(t => damageUnit(t, Math.max(1, Math.round(t.hp * 0.2)), null)); ts.forEach(t => checkDeath(t, u)); ccEach(f, live(f), 0.1, t => paraOn(t)); },   // 김정대: 현재 HP 4/5 (토벌전 무효)
  '이건 수지타산이 안 맞는데요?': (u, p, f) => { if (isRaid(f)) return; ccEach(f, live(f), 0.5, t => mpCut(t, 0.5)); },   // 김정대: MP 1/2 (토벌전 무효)
  '아...당신, 정말 별로네...': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.7); ccEach(f, o.ts, 0.4, freezeOn); },   // 강형우
  '아...당신, 이게 최선이야?': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.2); ccEach(f, o.ts, 0.5, freezeOn); },
  '내 이름 아래 굴복하시죠?': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.1); ccEach(f, o.ts, 0.25, confOn); },   // 경규성
  '내가..그렇게 만만하냐?!': u => tauntSelf(u, '내가..그렇게 만만하냐?!', 1, 0, 0.2),   // 국성민: 도발 끝나면 HP 20%
  '정말 이런 것밖에 못하나요?': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.15); if (o.dead) gainMp(u, 15 * o.dead, '처치'); },   // 김철
  '이러면 진짜 끝내는 수밖에 없어요.': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.15); if (o.dead) gainMp(u, 15 * o.dead, '처치'); },
  '넌 너무 말이 많네?': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t && !multiHit(u, t, 5, 0.25) && sChance(0.2)) paraOn(t); },   // 김법중
  '넌 너무 관심이 많네?': (u, p, f) => { const t = by(live(f), x => x.card.cost, -1); if (t && !multiHit(u, t, 5, 0.3) && sChance(0.3)) confOn(t); },
  '친구들! 아파보라고!': (u, p, f) => { hitAll(u, f, 3, 0.2); },   // 조재필
  '친구들! 죽어보라고!': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); ccEach(f, o.ts, 0.2, t => paraOn(t)); },
  '한가롭게 산다면...과연 남는 게 있을까요?': u => tauntSelf(u, '한가롭게 산다면...과연 남는 게 있을까요?', 1, 0.1, 0.3),   // 이찬주: 도발 끝나면 HP 30%
  '활기찬 아침에는 진군입니다!': (u, p) => live(p).forEach(a => addStatus(a, '활기찬 아침에는 진군입니다!', 2, { atk: 0.15, crit: 0.05, label: 'ATK +15%, 치명타 +5%' }, 'mod')),   // 한세진
  '밤에도 활기찬 우리는 승리합니다!': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.1, cleanse: 1 }, 'regen')),   // 한세진: 매 턴 10% + 디버프 1개 해제
  '안녕? 오늘도 좋은 하루 보내렴!': (u, p, f) => { const o = hitSet(u, f, live(f), 15, 0.05); ccEach(f, o.ts, 0.1, t => paraOn(t)); },   // 장지형
  '안녕? 오늘은 꼭 살길 바랄게~': (u, p, f) => { const o = hitSet(u, f, live(f), 20, 0.05); ccEach(f, o.ts, 0.2, t => paraOn(t)); },
  '한 줌의 불꽃을 당신에게 드립니다.': (u, p, f) => { const t = by(live(f), x => x.card.cost); if (t && !multiHit(u, t, 3, 0.4) && sChance(0.5)) burnOn(t); },   // 김영경
  '약품은....이렇게 만들면 된단다.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.05); ccEach(f, o.ts, 0.7, freezeOn); },   // 김현지
  '얼음은 단단하다고!': u => tauntSelf(u, '얼음은 단단하다고!', 1, 0.4),   // 김혜진
  '대장을 향해 돌격~': (u, p, f) => { const t = by(live(f), x => x.card.ATK, -1); if (t && !multiHit(u, t, 1, 1.5) && sChance(0.2)) bleedOn(t, u, 1); },   // 이미애
  '적을 무찔렀다!': (u, p, f) => { const t = by(live(f), x => x.card.ATK, -1); if (t && !multiHit(u, t, 1, 2.0) && sChance(0.5)) bleedOn(t, u, 1); },
  'THE FOOL': (u, p, f) => debuffAll(f, 'THE FOOL', 2, { atk: -0.1, def: -0.1, evd: 0.4, label: 'ATK·DEF -10%, 회피 -40%' }),   // 김도현
  'THE MAGICIAN': (u, p, f) => { hitSet(u, f, live(f), 3, 0.15); live(f).forEach(t => mpCut(t, 0.6)); },
  'THE HERMIT': (u, p, f) => { hitSet(u, f, live(f), 3, 0.15); const t = by(live(f).filter(x => x.hp > 0 && (x.card.cost || 0) <= 45), x => x.hp); if (t) instaKill(t, u); },   // 코스트 45 이하 HP 최저 즉사 (보스 포함)
  '맹수의 사냥법': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.2); ccEach(f, o.ts, 0.5, t => bleedOn(t, u, 1)); },   // 임철영
  '분노한 맹수': (u, p, f, s) => { const d = hitAll(u, f, 5, 0.2); if (d) { u.cd[s.name] = Math.max(0, u.cd[s.name] - d); fxEv(u, 'cdDown'); } },
  '모두들 힘내주세요.': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.2); if (o.dmg > 0) live(p).forEach(a => heal(a, o.dmg, '모두들 힘내주세요.')); },   // 유택근: 준 피해만큼 아군 회복
  '모두들 집중해주세요.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); if (o.dmg > 0) live(p).forEach(a => heal(a, o.dmg, '모두들 집중해주세요.')); },
  '모두들 살아주세요.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2); live(p).forEach(a => { if (o.dmg > 0) heal(a, o.dmg * 0.5, '모두들 살아주세요.'); addStatus(a, 'endure', 1, {}, 'endure'); }); },
  '만나서 정말 반가워~': (u, p, f) => { const o = hitSet(u, f, live(f), 5, 0.15); ccEach(f, o.ts, 0.8, t => addStatus(t, 'poison', 1, { pct: 0.15, caster: u }, 'poison')); },   // 김솔지
  '아, 혹시 내 이름 알아?': (u, p, f) => { const o = hitSet(u, f, live(f), 6, 0.17); ccEach(f, o.ts, 0.8, t => addStatus(t, 'blind', 2, { p: 0.4, label: '명중률 -40%' }, 'blind')); },
  '제가 좀 봐드릴까요?': (u, p, f) => { hitSet(u, f, live(f), 3, 0.2, {}, t => t.base.gender === 'MALE' ? 1.1 : 1); },   // 장은비
  '제가 좀 더 보살피겠습니다.': (u, p, f) => { hitSet(u, f, live(f), 3, 0.2, {}, eunbiX); },
  '제가 좀 과분한 사랑을 받았습니다.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.2, {}, eunbiX); if (o.dead) { for (const k of Object.keys(u.cd)) u.cd[k] = Math.max(0, u.cd[k] - o.dead); fxEv(u, 'cdDown'); } },
  'THE STAR': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.15); ccEach(f, o.ts, 0.4, confOn); },   // 김희원
  'THE MOON': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.2); ccEach(f, o.ts, 0.5, t => paraOn(t)); },
  'THE SUN': (u, p, f) => { const o = hitSet(u, f, live(f), 1, 0.5); ccEach(f, o.ts, 0.9, confOn); },   // 시트는 패시브지만 MP·쿨타임이 있어 액티브로 구현
  '야! 네가 그렇게 잘났니?': (u, p, f) => { const t = pickRandom(live(f)); if (t && !multiHit(u, t, 5, 0.2) && sChance(0.4)) confOn(t); },   // 공지현
  // 김재량 10065: 아군 디버프 전부 해제 + 1턴 ATK +15%
  '하아...귀족은 피곤하네요.': (u, p) => p.field.forEach(a => { cleanseAll(a); addStatus(a, '하아...귀족은 피곤하네요.', 1, { atk: 0.15, label: 'ATK +15%' }, 'mod'); }),
  // 김한별 10078: 자신 2턴 피해 면역 + 디버프 면역
  '예쁜 여자는 강하면 안 될까요?': u => { addStatus(u, 'immune', 2, {}, 'immune'); addStatus(u, 'debuffImmune', 2, {}, 'debuffImmune'); },
  // 류하늬 10102: 적 전체 10%×3, 살아남은 적마다 20% 마비 (시트 지속 2턴)
  '가난한 것들이 제일 싫어.': (u, p, f) => { const o = hitSet(u, f, live(f), 3, 0.1); ccEach(f, o.ts, 0.2, t => addStatus(t, 'para', 2, {}, 'para')); },
  // 박성관 10123 · 복광훈 10138: 코스트 최저 여성 30%×4, 처치 시 쿨타임 리셋
  '수금은 정말 즐겁다!': (u, p, f, s) => { const t = by(females(f), x => x.card.cost); if (t && multiHit(u, t, 4, 0.3)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },
  '으히...으히히....다....끝내...자...': (u, p, f, s) => { const t = by(females(f), x => x.card.cost); if (t && multiHit(u, t, 4, 0.3)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },
  // 복광준 10137: HP 최저 여성 30%×4, 처치 시 쿨타임 리셋
  '혀...형....나....잘했....지....?': (u, p, f, s) => { const t = by(females(f), x => x.hp); if (t && multiHit(u, t, 4, 0.3)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },
  // 정태진 10371: HP 최저 남성 35%×3, 처치 시 쿨타임 리셋
  '창수형님의 명령입니다.': (u, p, f, s) => { const t = by(males(f), x => x.hp); if (t && multiHit(u, t, 3, 0.35)) { u.cd[s.name] = 0; fxEv(u, 'cdDown'); } },
  // 윤은별 10288: 아군 전체 스킬 쿨타임 -1 (방금 쓴 이 스킬은 제외)
  '우리언니 못 봤나요?': (u, p, f, s) => { for (const a of p.field) for (const k in a.cd) if (a.cd[k] > 0 && !(a === u && k === s.name)) a.cd[k]--; },
  // 정한서 10374: 2턴 간 아군 반격으로도 상대가 쓰러짐 (진영 상태, 상대 턴 2번)
  '이게 반격입니다!': (u, p) => { live(p).forEach(a => fxEv(a, 'counterKill')); p.st.counterKill = { t: 2 + (TURN.p === p ? 1 : 0) }; emit({ type: 'log', text: `${u.card.name}: 2턴 간 아군 반격으로도 상대가 쓰러집니다` }); },
  // 손혜연 10203 · 양유영 10239: 아군 전체 최대 HP 회복 + 본진 회복 (본진 없는 전투는 카드만)
  '배척지의 꽃': (u, p) => { p.field.forEach(a => heal(a, a.maxHp * 0.1, '배척지의 꽃')); if (!p.noBase) healHero(p, 150); },
  '많이 아프죠? 제가 치료해 드릴게요.': (u, p) => { p.field.forEach(a => heal(a, a.maxHp * 0.15, '많이 아프죠? 제가 치료해 드릴게요.')); if (!p.noBase) healHero(p, 100); },
  // 채예린 10400: 적 전체의 버프·회복 효과 전부 제거 (ATK·DEF 상승, 피해 면역, 디버프 면역, 재생, 반격 강화, 불사, 회피 등)
  '하아...정말 정말 귀찮아!': (u, p, f) => { let n = 0; for (const t of live(f)) for (const [k, st] of Object.entries(t.st)) if (isBuffSt(st)) { delete t.st[k]; n++; emit({ type: 'expire', unit: t, key: k }); fxEv(t, 'strip'); } emit({ type: 'log', text: `${u.card.name}: 적 버프·회복 효과 ${n}개 제거` }); refreshAll(f); },
  // 윤샛별 10282: 적 전체에 걸린 디버프마다 지속 +1턴
  '이러면 더 즐거워지나요?': (u, p, f) => { let n = 0; for (const t of live(f)) { let k = 0; for (const st of Object.values(t.st)) if (isDebuffSt(st)) { st.t++; k++; } if (k) fxEv(t, 'debuffUp'); n += k; } emit({ type: 'log', text: `${u.card.name}: 적 디버프 ${n}개 지속 +1턴` }); },
  // ===== 오픈 이벤트(파우스트) 신규 NPC 10599~10617 (2026-12-24) =====
  // 하지혜(과거) 10599
  '저는 고통에 익숙해요. 그래도 아프네요.': u => { addStatus(u, 'taunt', 2, {}, 'taunt'); addStatus(u, '저는 고통에 익숙해요. 그래도 아프네요.(방어)', 1, { def: 0.4, label: 'DEF +40% (1턴)' }, 'mod'); addStatus(u, '저는 고통에 익숙해요. 그래도 아프네요.', 2, { endHeal: 0.15, label: '2턴 종료 시 HP 15% 회복' }, 'mod'); },
  '제발 평온하길 바라고 있어요.': (u, p) => live(p).forEach(a => { addStatus(a, '제발 평온하길 바라고 있어요.', 2, { atk: 0.15, def: 0.15, label: 'ATK·DEF +15%' }, 'mod'); addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen'); }),
  '저는 죽고 싶지 않아요...제발': (u, p) => live(p).forEach(a => addStatus(a, 'endure', 1, { endHeal: 0.05, label: '저는 죽고 싶지 않아요...제발: 불사 1턴, 끝나면 HP 5% 회복' }, 'endure')),
  // 봉인된 메피스토 10600
  '우리...같이 놀아볼랭?': u => addStatus(u, '우리...같이 놀아볼랭?', 2, { def: 0.1, label: 'DEF +10%' }, 'mod'),
  // 메피스토 10601
  '인간...너무 나약하군요.': (u, p, f) => { const o = hitSet(u, f, live(f), 4, 0.1); o.ts.forEach(t => { if (f.field.includes(t) && t.hp > 0) bleedOn(t, u, 1); }); },
  '인간...벌레와 차이점이 뭐죠?': (u, p, f) => { const cast = () => { let ok = false; for (const t of live(f)) { if (sChance(0.2)) { if (paraOn(t)) ok = true; } else emit({ type: 'miss', unit: t, text: '확률 실패' }); } return ok; }; if (cast()) cast(); },
  '인간...벌써 죽어버렸나요?': (u, p, f) => live(f).forEach(t => addStatus(t, 'poison', 2, { pct: 0.15, caster: u, killHeal: 0.05 }, 'poison')),
  // 메피스토의 핵 10602
  '더 이상 봉인될 수 없습니다.': (u, p) => { addStatus(u, '더 이상 봉인될 수 없습니다.', 2, { def: 0.1, label: 'DEF +10%' }, 'mod'); if (!p.noBase) p.st.heroShield = { t: 2 + (TURN.p === p ? 1 : 0), def: 0.1 }; },
  '더 이상 간과할 수 없습니다.': (u, p) => { if (!p.noBase) healHero(p, (p.maxHp || RULES.HERO_HP) * 0.1); },
  // 배척지 약탈자 G 10609
  '전부 부서버리겠다!!': (u, p, f) => hitAll(u, f, 2, 0.15),
  // 망령 A~E 10610~10614
  '제 존재의 증명은...이렇게 합니다!': (u, p, f) => { const t = by(live(f), x => x.card.DEF, -1); if (!t) return; addStatus(t, '제 존재의 증명은...이렇게 합니다!', 1, { def: -0.05, label: 'DEF -5%' }, 'mod'); refreshAll(f); multiHit(u, t, 1, 1.2); if (f.field.includes(t) && t.hp > 0 && sChance(0.5)) bleedOn(t, u, 1); },
  '에헤~ 다들 너무 약해보여서 좋아~': (u, p, f) => { const o = hitSet(u, f, live(f), 2, 0.2); ccEach(f, o.ts, 0.5, t => bleedOn(t, u, 1)); },
  '허공을 가르는 기분이죠?': u => tauntSelf(u, '허공을 가르는 기분이죠?', 1, 0, 0.15),
  '어둠의 그림자는 우리의 자양분이에요': (u, p) => live(p).forEach(a => addStatus(a, 'regen', 2, { pct: 0.1 }, 'regen')),
  '미래를...알고 싶으신가요? 정말?': (u, p, f, s) => { let ok = false; ccEach(f, live(f), 0.3, t => { if (confOn(t)) ok = true; }); if (ok && u.cd[s.name] > 0) { u.cd[s.name]--; fxEv(u, 'cdDown'); } },
  // 정찰병 A·B 10615~10616 · ESPP 대원 A 10617
  '공격...들어갑니다!': (u, p, f) => hitAll(u, f, 2, 0.2),
  '방어...하겠습니다!': (u, p) => live(p).forEach(a => addStatus(a, '방어...하겠습니다!', 2, { def: 0.1, label: 'DEF +10%' }, 'mod')),
  '제 공격을 받아보세요!': (u, p, f) => hitAll(u, f, 2, 0.25),
};
export const CHANGWON_ID = '10053';
export const WISH_YUNA_ID = '10490', WISH_REVIVE_HP = 0.5;   // [염원] 최윤아 · 염원 자매 부활 HP
export const YEEUN_ID = '10466', JUNTAE_ID = '10469', JIEUN_REVIVE_HP = 0.5;
const owns = (p, c) => [...p.deck, ...p.hand, ...p.field.map(u => u.base)].some(x => String(x.id) === String(c.id));
const females = side => live(side).filter(x => x.base.gender === 'FEMALE');
const males = side => live(side).filter(x => x.base.gender === 'MALE');
const bomberTargets = side => females(side).filter(x => gradeIdx(x) < gradeIdx('HIGH RARE'));
const lowMorMales = side => males(side).filter(x => (+x.base.MOR || 0) < 30);
function cleanse(a) { let n = 0; for (const [k, s] of Object.entries(a.st)) if (STATUS[s.kind]?.debuff || s.atk < 0 || s.def < 0) { delete a.st[k]; n++; } a.curse = 0; if (n) fxEv(a, 'cleanse'); }
// ---- 이명진 [지킨다] · 김후 [나는 약하지 않아] ----
export const YOUNGA_ID = '10306';
export const VOW = { DEF_STEP: 0.004, HEAL: 0.02, RAGE_ATK: 0.6, RAGE_TURNS: 3 };
export const NOTWEAK = { CHANCE: 0.4, TURNS: 2, HEAL: 0.3 };
const younga = side => side.field.find(x => String(x.base.id) === YOUNGA_ID);
/** 맹세 1회분: DEF +0.4% 누적, 최대 HP 2% 회복 */
function vowTick(u) {
  const v = u.st.vow; if (!v) return;
  v.stack = (v.stack || 0) + 1; v.def = VOW.DEF_STEP * v.stack;
  emit({ type: 'log', text: `${u.card.name} [지킨다] DEF +${(v.def * 100).toFixed(1)}% (누적 ${v.stack})` });
  heal(u, u.maxHp * VOW.HEAL, '지킨다');
}
function vowBroken(u) {
  delete u.st.vow;
  for (const k in u.cd) u.cd[k] = 0;
  addStatus(u, '지킨다 분노', VOW.RAGE_TURNS, { atk: VOW.RAGE_ATK, label: `지킨다: ATK +${VOW.RAGE_ATK * 100}%` }, 'mod');
  emit({ type: 'passive', unit: u, name: '지킨다', text: `이영아가 쓰러졌다! 쿨타임 초기화 · ${VOW.RAGE_TURNS}턴 ATK +${VOW.RAGE_ATK * 100}%` });
  stats.count('지킨다 분노');
}
/** 도발당한 카드가 공격해야 하는 대상 (도발한 카드가 상대 필드에 살아 있고 보스가 아닐 때) */
export function provoker(u) {
  const b = u?.st?.provoked?.by;
  return b && b.hp > 0 && u.owner?.foe?.field.includes(b) && !b.undying ? b : null;
}
/** 대상 조건이 있는 스킬 (상대 필드에 해당 성별이 없으면 비활성) */
const REQ = { '너 하나는 확실히 끝내줄게!': f => live(f).filter(x => !x.boss && !x.undying).length, '따라오시지?': f => females(f).length, '누나가 더 강해요': f => males(f).length, '누나가 더 멋져요': f => males(f).length, '피곤한 아침입니다': f => males(f).length, '피곤한 저녁이 왔습니다': f => males(f).length,
  '나? 폭격기야~': f => bomberTargets(f).length, '약해보이냐? 진짜?': (f, u) => lowMorMales(u.owner).length, '너한테만 통하는 기술이야': f => females(f).length, '에이스의 힘이다': f => females(f).length,
  '껌밟기': f => females(f).length, '나쁜 남자': f => females(f).length, '진짜 악당': f => females(f).length,
  '너는 내가 끝낸다!': f => f.field.some(x => String(x.base.id) === CHANGWON_ID), '되겠냐?': f => females(f).length, '귀여운 고문자': f => females(f).length,
  '지킨다': (f, u) => younga(u.owner) && !u.st.vow,
  '내 동생 건드리지마!': (f, u) => u.owner.field.some(x => [YEEUN_ID, JUNTAE_ID].includes(String(x.base.id))),
  '나 좀 내버려둬': f => males(f).length, '제발 그냥 가줘': (f, u) => males(f).length || !!sigilFor(u, '제발 그냥 가줘')?.fallback_hp_pct, '소녀의 거래': f => males(f).length, '피눈물': f => males(f).length, '이리 올래?': f => males(f).length, '짜릿하니?': f => males(f).length };

/** 하이레어 적 (강철진) */
const hrFoes = side => live(side).filter(x => x.base.grade === 'HIGH RARE');
// 시트 11/27: 상대 필드에 대상(하이레어·여성·남성)이 있을 때만 활성화
Object.assign(REQ, { '최선을 다해 공격한다!': f => hrFoes(f).length, '이...이게...피....?': f => females(f).length, '정권지르기!': f => males(f).length,
  '수금은 정말 즐겁다!': f => females(f).length, '으히...으히히....다....끝내...자...': f => females(f).length, '혀...형....나....잘했....지....?': f => females(f).length, '창수형님의 명령입니다.': f => males(f).length });

/** 남성 기본 공격 유도: [나 좀 내버려둬]/[소녀의 거래] 시전 중(decoy.male)인 카드 중 코스트 최고. 마비·혼란 시 미발동 */
export function maleLure(attacker, side) {
  if (attacker.base.gender !== 'MALE') return null;
  const c = side.field.filter(x => x.st.decoy?.male && !x.st.para && !x.st.freeze && !x.st.confuse);
  return c.length ? by(c, x => x.card.cost, -1) : null;
}
/** 기본 공격 대상 재지정: 대신 맞기(decoy) → 수호(사랑하는 친구거든!·튀 므 망크). 반환 { target, ratio, proxyOf } */
const GUARD = { '사랑하는 친구거든!': '10115', '튀 므 망크': '10442', '내가 오빠잖아.': '10012' };   // 내가 오빠잖아: 강준철 → 강재아
export function redirectAttack(attacker, target) {
  const tp = target.owner;
  const dc = target.st.decoy;
  if (dc && (!dc.male || attacker.base.gender === 'MALE')) {
    const side = attacker.owner;
    let proxy = dc.proxy && side.field.includes(dc.proxy) ? dc.proxy : null;
    if (!proxy && dc.pick) proxy = by(live(side).filter(x => x !== attacker), x => dc.pick === 'cost' ? x.card.cost : x.hp, -1) || null;
    if (proxy) { emit({ type: 'passive', unit: target, name: '대신 맞기', text: `${proxy.card.name}이(가) 대신 맞음` }); stats.count('대신 맞기'); return { target: proxy, decoyOf: target }; }
  }
  // 황예영 [내 동생 건드리지마!]: 예은·준태 대신 맞기
  const gd = tp.field.find(x => x !== target && x.st.guard?.ids?.includes(String(target.base.id)) && !x.st.para && !x.st.freeze && !x.st.confuse);
  if (gd) { emit({ type: 'passive', unit: gd, name: '내 동생 건드리지마!', text: `${target.card.name} 대신 피격` }); stats.count('내 동생 건드리지마!'); return { target: gd }; }
  // 하지은 [내가 지켜준다]: 코스트가 가장 낮은 아군 여성을 대신 맞고 MP 20%
  if (target.base.gender === 'FEMALE') {
    const je = tp.field.find(x => x !== target && hasPassive(x, '내가 지켜준다') && !x.st.para && !x.st.freeze && !x.st.confuse);
    const low = je && by(tp.field.filter(x => x !== je && x.base.gender === 'FEMALE'), x => x.card.cost);
    if (je && low === target) { emit({ type: 'passive', unit: je, name: '내가 지켜준다', text: `${target.card.name} 대신 피격` }); stats.count('내가 지켜준다'); gainMp(je, je.maxMp * 0.2, '내가 지켜준다'); return { target: je }; }
  }
  // 장은비 [제 바보 동생을 챙기겠습니다.] (시트 12/14 신캐): 장호 대신 맞기 (피해 70%) + 반격. 카드 id 가 아직 없어 이름으로 찾음
  if (target.base?.name === '장호') {
    const g = tp.field.find(x => x !== target && hasPassive(x, '제 바보 동생을 챙기겠습니다.') && !x.st.para && !x.st.freeze && !x.st.confuse);
    if (g) { emit({ type: 'passive', unit: g, name: '제 바보 동생을 챙기겠습니다.', text: `${target.card.name} 대신 피격 후 반격` }); stats.count('제 바보 동생을 챙기겠습니다.'); return { target: g, ratio: 0.7 }; }
  }
  for (const [name, protectId] of Object.entries(GUARD)) {
    if (String(target.base.id) !== protectId) continue;
    const g = tp.field.find(x => x !== target && hasPassive(x, name) && !x.st.para && !x.st.freeze && !x.st.confuse);
    const nc = name === '사랑하는 친구거든!';   // 유가을: 반격 없음
    if (g) { emit({ type: 'passive', unit: g, name, text: `${target.card.name} 대신 피격${nc ? '' : ' 후 반격'}` }); stats.count(name); return { target: g, ratio: 0.7, noCounter: nc }; }
  }
  return { target };
}
/** 장미가시: 표식된 공격자가 임예리를 기본 공격 → 일반 반격 대신 기본 공격 100% (= 50% × 2) */
export const roseCounter = (target, attacker) => !!attacker?.st?.['장미가시의 세레나데'] && String(attacker.st['장미가시의 세레나데'].rose?.base?.id) === String(target.base.id);
export const counterMult = (target, attacker) => (1 + (GX(target)?.counter || 0) / 100) * (target.st.pleading ? (target.st.pleading.cm ?? 2.5) : 1) * (hasPassive(target, '이게 반격이야') ? 1.5 : 1) * (target.st.thorns?.cm || 1) * (roseCounter(target, attacker) ? 2 : 1);
/** 정치욱 [그렇게 느려도 되겠어?]: 기본 공격 회피 판정 */
export function evadeChance(target) {
  if (target.st?.freeze && foeHasPassive(target.owner, '약품은...이렇게 하면 터진단다.')) return 0;   // 김현지 (시트 12/14 신캐): 동결된 적 회피 0
  return Math.max(0, Math.min(RULES.EVADE_CAP, baseEvade(target.card) + (target.card?.gear?.evade || 0) + (target.st.evade?.p || 0) - stSum(target, 'evd')));   // evd: 김도현 [THE FOOL]
}
/** 기본 공격 회피: 속성 기본 회피(바람 7%, 그 외 4%) + 스킬 회피(정치욱 [그렇게 느려도 되겠어?] 40%), 상한 60% */
export function rollEvade(target, attacker) {
  const p = Math.min(RULES.EVADE_CAP, Math.max(0, evadeChance(target) - (GX(attacker)?.acc || 0) / 100 + (RULES.EVADE_ON !== false && target.owner?.field?.some(x => GX(x)?.accDown) ? 0.03 : 0)));   // 범용 증표: 명중 +N% · 적 전체 명중 -3% (중복 없음)
  if (!p || !chance(p)) return false;
  const sk = !!target.st.evade;
  if (sk) emit({ type: 'passive', unit: target, name: '회피', text: `${attacker.card.name}의 공격을 회피!` });
  else emit({ type: 'evade', unit: target, attacker, p });
  stats.count(sk ? '회피' : '속성 회피');
  return true;
}

// ---- 스킬 사용 가능 여부 ----
export function skillState(u, s) {
  if (s.mode !== 'active') return { ok: false, reason: '패시브' };
  if (u.level < s.unlock) return { ok: false, reason: `Lv${s.unlock} 해금` };
  if (provoker(u)) return { ok: false, reason: '도발당함 (스킬 불가)' };
  if (u.st.seal) return { ok: false, reason: '기술 봉인' };
  if (/게임 당 1회/.test(s.note) && u.owner.once['a:' + s.name]) return { ok: false, reason: '게임 당 1회 (사용함)' };
  if (u.cd[s.name] > 0) return { ok: false, reason: `쿨타임 ${u.cd[s.name]}턴` };
  if (u.mp < skillMp(u, s)) return { ok: false, reason: `MP 부족 (${u.mp}/${skillMp(u, s)})` };
  if (!u.canAttack) return { ok: false, reason: '이번 턴 행동함' };
  if (!ACTIVE[s.name]) return { ok: false, reason: '미구현' };
  if (REQ[s.name] && !REQ[s.name](u.owner.foe, u)) return { ok: false, reason: s.name === '지킨다' ? (u.st.vow ? '맹세 유지 중' : '이영아가 필드에 없음') : s.name === '너는 내가 끝낸다!' ? '상대 필드에 김대욱 없음' : '대상 없음' };
  return { ok: true };
}
/** 액티브 스킬 사용 (그 턴 공격 대신) */
export function useSkill(u, s) {
  const st = skillState(u, s); if (!st.ok) return st;
  const p = u.owner;
  u.mp -= skillMp(u, s); u.cd[s.name] = skillCd(u, s); u.canAttack = false;
  if (/게임 당 1회/.test(s.note)) p.once['a:' + s.name] = 1;
  emit({ type: 'skill', unit: u, skill: s });
  stats.count(s.name);
  refreshAll(p);
  const prevSKC = SKC; SKC = mkSKC(u, s);   // 스킬 레벨 + 증표 v2
  const prevA = ACTOR; ACTOR = u;
  try { ACTIVE[s.name](u, p, p.foe, s); } finally { SKC = prevSKC; ACTOR = prevA; }
  skillEcho(u);
  refreshAll(p);
  return { ok: true };
}

/** 장준영 [제가 힘을 보탭니다.](아군 스킬) · [저들은 후회할 것입니다.](적 스킬) (시트 12/14 신캐): 무작위 적 기본 공격 1회 (반격 없음) */
let ECHO = 0;
function skillEcho(u) {
  if (ECHO || !u.owner) return; ECHO = 1;
  try {
    for (const [side, nm] of [[u.owner, '제가 힘을 보탭니다.'], [u.owner.foe, '저들은 후회할 것입니다.']]) for (const j of [...(side?.field || [])]) {
      if (j === u || j.hp <= 0 || !hasPassive(j, nm) || j.st.para || j.st.freeze || j.st.confuse) continue;
      const t = pickRandom(live(side.foe)); if (!t) continue;
      pv(j, nm); damageUnit(t, Math.max(1, calcDamage(j.card, t.card)), j); checkDeath(t, j);
    }
  } finally { ECHO = 0; }
}
/** 대본 스킬 (스토리 rules.aiScript): 해금·MP·쿨타임 무시하고 바로 사용 (MP·쿨타임 소모 없음) */
export function forceSkill(u, s) {
  const p = u.owner; u.canAttack = false;
  emit({ type: 'skill', unit: u, skill: s }); stats.count(s.name); refreshAll(p);
  const prevA = ACTOR; ACTOR = u;
  try { ACTIVE[s.name](u, p, p.foe, s); } finally { ACTOR = prevA; }
  refreshAll(p); return { ok: true };
}

// ---- 기본 공격 시 반격 패시브 ----
export function afterBasicHit(attacker, target) {
  if (noCounter) return;
  noCounter++;
  try {
    const tp = target.owner;
    // 정아람 水火相剋: 불속성 적이 아군 공격 → 人鬼相半 반격 (MP 30 소모, 30 미만이면 미발동)
    if (attacker.card.class === 'FIRE') for (const a of [...tp.field]) if (hasPassive(a, '水火相剋') && a.mp >= 30 && attacker.owner.field.includes(attacker)) {
      a.mp -= 30; emit({ type: 'passive', unit: a, name: '水火相剋' }); stats.count('水火相剋');
      for (let i = 0, n = 1 + (sigM(a, idxOf(a, '水火相剋'))?.counterN | 0); i < n && attacker.owner.field.includes(attacker); i++) withSig(a, idxOf(a, '人鬼相半'), () => ACTIVE['人鬼相半'](a, tp, tp.foe));   // 증표 v2: 반격 횟수 +N, 1스킬 개조 적용
    }
    // 임예리 장미가시 반격은 resolveAttack의 반격 배율(×2 = 기본 공격 100%)로 처리 — 일반 반격을 대체
    if (roseCounter(target, attacker)) { emit({ type: 'passive', unit: target, name: '장미가시 반격', text: '일반 반격 대신 기본 공격 100%' }); stats.count('장미가시 반격'); }
    // 하지혜 [너도 언젠간 죽어]: 아군 여성이 기본 공격을 받으면 공격자에게 [죽지 않으려면 죽여] (MP·쿨타임 무관)
    if (target.base.gender === 'FEMALE' && attacker.owner.field.includes(attacker)) {
      const jh = tp.field.find(x => x !== target && hasPassive(x, '너도 언젠간 죽어') && !x.st.para && !x.st.freeze && !x.st.confuse);
      if (jh) { emit({ type: 'passive', unit: jh, name: '너도 언젠간 죽어', text: `${attacker.card.name}에게 [죽지 않으려면 죽여] 반격` }); stats.count('너도 언젠간 죽어');
        for (let i = 0, n = 1 + (sigM(jh, idxOf(jh, '너도 언젠간 죽어'))?.counterN | 0); i < n && attacker.owner.field.includes(attacker); i++) withSig(jh, idxOf(jh, '죽지 않으려면 죽여'), () => jihyeStrike(jh, [attacker])); }   // 증표 v2: 반격 횟수 +N, 2스킬 개조 적용
    }
    // 정다윤 영혼을 강탈합니다: 기본 공격한 상대 MP 20% 제거
    const ss = target.st.soulsteal;
    if (ss && attacker.owner.field.includes(attacker) && attacker.mp > 0) { const m = Math.round(attacker.mp * (ss.pct || 0.2)); if (m > 0) { attacker.mp -= m; emit({ type: 'mp', unit: attacker, amt: -m }); emit({ type: 'passive', unit: target, name: '영혼을 강탈합니다', text: `${attacker.card.name} MP -${m}` }); stats.count('영혼 강탈'); } }
  } finally { noCounter--; }
}

// ---- 턴 시작 / 종료 ----
/** 자기 턴 시작 (마나 충전·드로우·canAttack 설정 후 호출) */
export function turnStart(p) {
  TURN.p = p; const f = p.foe;
  const hold = p.cdHold; if (hold) { p.cdHold = 0; emit({ type: 'log', text: '따분한 나날들이네요... · 이번 턴 쿨타임 회복 없음' }); }   // 김혜원 (시트 12/14 신캐)
  for (const u of p.field) {
    if (!hold) for (const k in u.cd) if (u.cd[k] > 0) u.cd[k]--;
    const sp = foeHasPassive(p, '사필귀정 모르세요?') && (u.base.MOR || 0) < 50;   // 장서아: 품성 50 미만 적 MP 회복 50%
    u.mp = Math.min(u.maxMp, u.mp + (sp ? Math.round(u.mpRegen * 0.5) : u.mpRegen));
  }
  // 김신현 [존재의 증명] (시트 12/14): 다음 턴 시작 시 최대 HP 80% 제거, HP 80% 미만이면 즉사
  for (const u of [...p.field]) { const pr = u.st['존재의 증명']; if (!pr?.proof) continue; delete u.st['존재의 증명']; emit({ type: 'expire', unit: u, key: '존재의 증명' });
    const src = pr.caster || null; stats.count('존재의 증명');
    if (u.hp < u.maxHp * 0.8 && !u.boss) instaKill(u, src); else { damageUnit(u, Math.max(1, Math.round(u.maxHp * 0.8)), null); checkDeath(u, src); } }   // 고정 피해 (치명타·흡혈 없음)
  // 김혜리 [어디서 벌레 울음소리가 들리네?] (시트 12/14 신캐, 상대 필드 패시브): 매 턴 시작 시 MP -5%
  { const hr = findPassiveUnit(f, '어디서 벌레 울음소리가 들리네?'); if (hr && p.field.length) { pv(hr, '어디서 벌레 울음소리가 들리네?', '적 전체 MP -5%'); for (const u of p.field) mpCut(u, 0.05); } }
  // 장서아 [사필귀정 모르세요?]·[기체로 돌아가세요.] (상대 필드 패시브): 품성 50 미만 카드 매 턴 30% 마비 · 기체로: HP 20% 감소 + 30% 마비
  for (const nm of ['사필귀정 모르세요?', '기체로 돌아가세요.']) {
    const src = findPassiveUnit(f, nm); if (!src) continue;
    const ts = p.field.filter(u => (u.base.MOR || 0) < 50); if (!ts.length) continue;
    emit({ type: 'passive', unit: src, name: nm }); stats.count(nm);
    for (const u of ts) {
      if (nm === '기체로 돌아가세요.') { damageUnit(u, Math.max(1, Math.round(u.hp * 0.2)), src); if (checkDeath(u, src)) continue; }
      if (chance(0.3)) addStatus(u, 'para', 1, {}, 'para');
    }
  }
  // 시트 11/27 상대 필드 패시브 — 김한결 [세련미가 떨어지는데?]: 매 턴 시작 시 MP 10% 하락 · 남고은 [저런...불쌍한 벌레들...]: 현재 HP 10% 하락, 필드가 비면 본진 현재 HP 10%
  { const hk = findPassiveUnit(f, '세련미가 떨어지는데?');
    if (hk && p.field.length) { emit({ type: 'passive', unit: hk, name: '세련미가 떨어지는데?', text: '적 전체 MP -10%' }); stats.count('세련미가 떨어지는데?'); for (const u of p.field) { const m = Math.round(u.mp * 0.1); if (m > 0) { u.mp -= m; emit({ type: 'mp', unit: u, amt: -m }); } } }
    const ng = findPassiveUnit(f, '저런...불쌍한 벌레들...');
    if (ng) {
      if (p.field.length) { emit({ type: 'passive', unit: ng, name: '저런...불쌍한 벌레들...', text: '적 전체 HP -10%' }); stats.count('저런...불쌍한 벌레들...'); TICK = 'curse'; try { for (const u of [...p.field]) { if (!p.field.includes(u)) continue; damageUnit(u, Math.max(1, Math.round(u.hp * 0.1)), null); checkDeath(u, ng); } } finally { TICK = null; } }
      else if (!p.noBase && p.hp > 0 && !heroLocked(f)) { emit({ type: 'passive', unit: ng, name: '저런...불쌍한 벌레들...', text: '본진 HP -10%' }); stats.count('저런...불쌍한 벌레들...'); damageHero(p, Math.max(1, Math.round(p.hp * 0.1)), f, 'skill', ng); }
    } }
  // 권지아 [세상에 이런 서비스가 있을까요?]: 매 턴 시작 시 아군 전체 MP 최대치의 10% 회복
  for (const u of [...p.field]) if (hasPassive(u, '세상에 이런 서비스가 있을까요?')) { emit({ type: 'passive', unit: u, name: '세상에 이런 서비스가 있을까요?' }); stats.count('세상에 이런 서비스가 있을까요?'); p.field.forEach(a => gainMp(a, a.maxMp * 0.1, '세상에 이런 서비스가 있을까요?')); }
  // 이명진 지킨다: 이영아가 같은 필드에 있으면 매 턴 DEF +0.4% 누적·HP 2% 회복, 없으면(회수 등) 맹세 해제
  for (const u of p.field) if (u.st.vow) { if (younga(p)) vowTick(u); else { delete u.st.vow; emit({ type: 'expire', unit: u, key: 'vow' }); } }
  // 황예영 [내 동생 건드리지마!]: 다음 턴 시작 시 예은 HP 10% 회복
  for (const u of p.field) { const g = u.st.guard; if (g?.heal) for (const a of [...p.field]) { const r = g.heal[String(a.base.id)]; if (r) heal(a, a.maxHp * r, '내 동생 건드리지마!'); } }
  // 임혜리 주님의 기적: 아군 최대 HP 10% 회복, 품성(MOR) 50 이상 +5%p. 본진은 회복하지 않음
  const hy = findPassiveUnit(p, '주님의 기적');
  if (hy) { emit({ type: 'passive', unit: hy, name: '주님의 기적' }); stats.count('주님의 기적'); withSig(hy, idxOf(hy, '주님의 기적'), () => p.field.forEach(a => heal(a, a.maxHp * ((a.base.MOR || 0) >= 50 ? 0.15 : 0.10)))); }
  // [염원] 최윤아 지켜주고 싶어: 매 턴 아군 전체 HP 10% 회복
  const wy = findPassiveUnit(p, '지켜주고 싶어');
  if (wy) { emit({ type: 'passive', unit: wy, name: '지켜주고 싶어' }); stats.count('지켜주고 싶어'); p.field.forEach(a => heal(a, a.maxHp * 0.1, '지켜주고 싶어')); }
  // 왼쪽 날개 [아프지 않아요]: 매 턴 자신 HP 30% 회복
  for (const u of [...p.field]) if (hasPassive(u, '아프지 않아요')) { emit({ type: 'passive', unit: u, name: '아프지 않아요' }); stats.count('아프지 않아요'); heal(u, u.maxHp * 0.3, '아프지 않아요'); }
  // Esoteric Method: 매 턴 HP -10%, ATK -3% 누적
  for (const u of [...p.field]) if (u.st.esoteric) { u.st.esoteric.stack = (u.st.esoteric.stack || 0) + 1; TICK = 'curse'; try { damageUnit(u, Math.max(1, Math.round(u.maxHp * 0.1)), null); } finally { TICK = null; } checkDeath(u, u.st.esoteric.caster || null); }
  // 이진경 Esoteric Method (시트 11/17): 중독 — 매 턴 최대 HP 15%
  for (const u of [...p.field]) { const ps = u.st.poison; if (ps && p.field.includes(u)) { TICK = 'poison'; try { damageUnit(u, Math.max(1, Math.round(u.maxHp * (ps.pct || 0.15) * (ps.gdot || 1))), null); } finally { TICK = null; } if (checkDeath(u, ps.caster || null) && ps.killHeal && ps.caster?.owner?.field.includes(ps.caster) && ps.caster.hp > 0) heal(ps.caster, ps.caster.maxHp * ps.killHeal, '중독 처치'); } }
  // 김성진 Noli spem tibi erigere (시트 11/17): 김성진이 상대 필드에 있는 동안 출혈 유지 (새로 나온 카드 포함). 김성진이 없으면 이 출혈은 풀림
  { const noli = findPassiveUnit(f, 'Noli spem tibi erigere');
    for (const u of [...p.field]) { if (noli && !u.st.bleed) { bleedOn(u, noli, 99, 0.05, { noli: true }); if (u.st.bleed) stats.count('Noli spem tibi erigere'); } else if (!noli && u.st.bleed?.noli) delete u.st.bleed; }
    // 증표 v2 (메피스토의 배회 LV5): 김성진이 있는 동안 중독(매 턴 HP -3%)도 유지
    const np = noli && sigM(noli, idxOf(noli, 'Noli spem tibi erigere'))?.noliPoison;
    for (const u of [...p.field]) { if (np && !u.st.dot) addStatus(u, 'dot', 99, { pct: RULES.DOT_BB_PCT, caster: noli, noli: true, label: '중독: 매 턴 HP -3%' }, 'dot'); else if (!np && u.st.dot?.noli) delete u.st.dot; } }
  // v2: 체력 고갈 / 재생
  for (const u of [...p.field]) {
    const dt = u.st.dot; if (dt) { let d = Math.max(1, Math.round(u.maxHp * dt.pct * (dt.gdot || 1))); if (dt.minOne) d = Math.min(d, u.hp - 1); if (d > 0) { TICK = 'poison'; try { damageUnit(u, d, null); } finally { TICK = null; } checkDeath(u, dt.caster || null); } }
    // 출혈·화상: 매 턴 최대 HP 3% (중독과 같은 타이밍, 최소 1)
    for (const k of ['bleed', 'burn']) if (u.st[k] && p.field.includes(u)) { TICK = k; try { damageUnit(u, Math.max(1, Math.round(u.maxHp * RULES.DOT_BB_PCT * (u.st[k].gdot || 1))), null); } finally { TICK = null; } checkDeath(u, null); }
    const rg = u.st.regen; if (rg && p.field.includes(u)) { heal(u, u.maxHp * rg.pct, '재생'); if (rg.cleanse && cleanseOne(u)) fxEv(u, 'cleanse'); }   // cleanse: 한세진 [밤에도 활기찬 우리는 승리합니다!]
  }
  // 범용 증표: 매 턴 체력 N% 회복 (자신 · 자신과 양 옆) · 처음 내 턴에 적 랜덤 3명 기술 봉인 N턴
  for (const u of [...p.field]) { const g = GX(u); if (!g || !p.field.includes(u)) continue;
    if (g.regen) heal(u, u.maxHp * g.regen / 100, '증표 재생');
    if (g.regenSide) { const i = p.field.indexOf(u); for (const a of [p.field[i - 1], u, p.field[i + 1]]) if (a) heal(a, a.maxHp * g.regenSide / 100, '증표 재생'); }
    if (g.seal && !u.fired['gsx:seal'] && f.field.length) { u.fired['gsx:seal'] = 1; const pool = f.field.filter(x => x.hp > 0), ts = [];
      while (pool.length && ts.length < 3) ts.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
      emit({ type: 'log', text: `${u.card.name} 증표: 기술 봉인 ${ts.length}명` }); for (const t of ts) addStatus(t, 'seal', g.seal, { label: '기술 봉인' }, 'seal'); } }
  // ===== 2026-11-11 신규 패시브 =====
  // 이수영 [다음에 또 볼까요?]: ATK·DEF 매 턴 +3% (효과 끝나면 원래대로)
  for (const u of p.field) for (const s of Object.values(u.st)) if (s.grow) { s.atk = (s.atk || 0) + s.grow; s.def = (s.def || 0) + s.grow; }
  // 조태진 [단단하게 간다]: 매 턴 ATK +2% (최대 10중첩 = 20%)
  for (const u of p.field) if (hasPassive(u, '단단하게 간다') && (u.tjAtk || 0) < 10) { u.tjAtk = (u.tjAtk || 0) + 1; emit({ type: 'passive', unit: u, name: '단단하게 간다' }); stats.count('단단하게 간다'); }
  // 상대 필드 패시브: 임재만 [너...따위가?](딸 4명) · [이게 너와 나의 차이다.](빛 아닌 적)
  // 최대 HP 5% 감소 — 남은 HP가 5% 미만이면 그대로 쓰러짐 (불사·면역은 그대로 적용)
  for (const [nm, pick] of [['너...따위가?', u => LIM_DAUGHTERS.has(String(u.base.id))], ['이게 너와 나의 차이다.', u => u.card.class !== 'LIGHT']]) {
    const src = findPassiveUnit(f, nm); if (!src) continue;
    const ts = p.field.filter(pick); if (!ts.length) continue;
    emit({ type: 'passive', unit: src, name: nm }); stats.count(nm);
    TICK = 'curse';
    try { for (const u of ts) { if (!p.field.includes(u)) continue; damageUnit(u, Math.max(1, Math.round(u.maxHp * 0.05)), null); checkDeath(u, src); } } finally { TICK = null; }
  }
  // 윤진아 검은 늪: 가장 많이 다친 아군 20% 회복
  if (findPassiveUnit(p, '검은 늪') && p.field.length) { const a = by(p.field, x => x.hp / x.maxHp); if (heal(a, a.maxHp * 0.2, '검은 늪')) stats.count('검은 늪'); }
  refreshAll(p);
  // [각성] 임유리 공허의 제왕: 턴 시작 시 적 전체 + 본진 10% 자동 공격 (시트 11/17)
  for (const u of [...p.field]) if (hasPassive(u, '공허의 제왕') && p.field.includes(u)) {
    emit({ type: 'passive', unit: u, name: '공허의 제왕' }); stats.count('공허의 제왕');
    withSig(u, idxOf(u, '공허의 제왕'), () => { hitAll(u, f, 1, 0.1); heroHit(u, f, 0.1); });
  }
  // 시트 12/14 신캐 자기 필드 패시브 (턴 시작)
  for (const u of [...p.field]) { if (!p.field.includes(u) || u.hp <= 0) continue;
    if (hasPassive(u, '이게 내가 내린 결론이야.') && f.field.length) { pv(u, '이게 내가 내린 결론이야.'); hitAll(u, f, 1, 0.05); }   // 경규리
    if (hasPassive(u, '나는 당신과 레벨이 다릅니다.') && f.field.length) { pv(u, '나는 당신과 레벨이 다릅니다.'); const o = hitSet(u, f, live(f), 1, 0.05); ccEach(f, o.ts, 0.4, t => bleedOn(t, u, 1)); }   // 경규성
    if (hasPassive(u, '나는...오늘을 위해 살고있어!') && heal(u, u.maxHp * 0.1, '나는...오늘을 위해 살고있어!')) stats.count('나는...오늘을 위해 살고있어!');   // 국성민
    if (hasPassive(u, '한순간에 타오르세요!') && f.field.length) { pv(u, '한순간에 타오르세요!'); ccEach(f, live(f), 0.25, burnOn); }   // 김영경
    if (hasPassive(u, '그런데...네 이름이 뭐였지?') && f.field.length) { pv(u, '그런데...네 이름이 뭐였지?'); const o = hitSet(u, f, live(f), 1, 0.2); ccEach(f, o.ts, 0.1, t => paraOn(t)); }   // 김솔지
  }
  // 오설화 [이래서 제가 유명해요]·김재신 [리얼 아이돌!]: 턴 시작 시 적 전체 8% 자동 타격
  for (const u of [...p.field]) for (const nm of ['이래서 제가 유명해요', '리얼 아이돌!']) if (hasPassive(u, nm) && p.field.includes(u) && f.field.length) {
    emit({ type: 'passive', unit: u, name: nm }); stats.count(nm);
    if (hitAll(u, f, 1, 0.08) && nm === '리얼 아이돌!') gainMp(u, u.maxMp * 0.1, '처치');
  }
  // 이동주 [친절하고 멋집니다.]: 턴 시작 시 적 전체 10% 타격, 준 피해의 5% 회복
  for (const u of [...p.field]) if (hasPassive(u, '친절하고 멋집니다.') && p.field.includes(u) && f.field.length) { emit({ type: 'passive', unit: u, name: '친절하고 멋집니다.' }); stats.count('친절하고 멋집니다.'); withSig(u, idxOf(u, '친절하고 멋집니다.'), () => drainAll(u, f, 1, 0.1, 0.05, '친절하고 멋집니다.')); }
  // 임예리 [자수정 눈물의 지옥 교향곡] (시트 12/4): 매 턴 시작 시 모든 적을 공격력 10%로 타격, 준 피해는 임예리 체력으로 흡수 (이전: 적 ATK·DEF -2%·HP -5% 누적)
  for (const u of [...p.field]) if (hasPassive(u, '자수정 눈물의 지옥 교향곡') && p.field.includes(u) && f.field.length) { emit({ type: 'passive', unit: u, name: '자수정 눈물의 지옥 교향곡' }); stats.count('자수정 눈물의 지옥 교향곡'); withSig(u, idxOf(u, '자수정 눈물의 지옥 교향곡'), () => drainAll(u, f, 1, 0.1, 1, '자수정 눈물의 지옥 교향곡')); }
  // 이진경 [the incarnation of SATAN] (시트 12/4): 매 턴 시작 시 모든 적을 공격력 10%로 타격, 이 타격으로 쓰러진 적 1명마다 이진경 모든 스킬 쿨타임 -1 (이전: 턴 끝 적 HP 3% 흡수)
  for (const u of [...p.field]) if (hasPassive(u, 'the incarnation of SATAN') && p.field.includes(u) && f.field.length) {
    emit({ type: 'passive', unit: u, name: 'the incarnation of SATAN' }); stats.count('the incarnation of SATAN');
    const d = withSig(u, idxOf(u, 'the incarnation of SATAN'), () => hitAll(u, f, 1, 0.1));
    if (d) { for (const k of Object.keys(u.cd)) u.cd[k] = Math.max(0, u.cd[k] - d); fxEv(u, 'cdDown'); emit({ type: 'log', text: `${u.card.name}: 처치 ${d}명 · 모든 스킬 쿨타임 -${d}` }); }
  }
  // 유나리 [나만의 드와트입니다!] (시트 11/27): 턴 시작 시 적 전체 5% 타격, 살아남은 적마다 10% 출혈 1턴
  for (const u of [...p.field]) if (hasPassive(u, '나만의 드와트입니다!') && p.field.includes(u) && f.field.length) { emit({ type: 'passive', unit: u, name: '나만의 드와트입니다!' }); stats.count('나만의 드와트입니다!'); const o = hitSet(u, f, live(f), 1, 0.05); ccEach(f, o.ts, 0.1, t => bleedOn(t, u, 1)); }
  // 유아리 마르쉐: 매 턴 HP 3% 회복
  for (const u of p.field) if (hasPassive(u, '마르쉐')) heal(u, u.maxHp * 0.03, '마르쉐');
  // 마비 / 혼란 / 교란 → 강제 행동
  for (const u of [...p.field]) {
    if (!p.field.includes(u)) continue;
    if (u.st.freeze) { u.canAttack = false; emit({ type: 'log', text: `${u.card.name} 동결! 행동 불가` }); emit({ type: 'paraSkip', unit: u, freeze: true }); continue; }
    if (u.st.para) { u.canAttack = false; emit({ type: 'log', text: `${u.card.name} 마비! 행동 불가` }); emit({ type: 'paraSkip', unit: u }); continue; }
    if (u.st.confuse || u.st.disrupt) {
      u.canAttack = false;
      const allies = p.field.filter(a => a !== u);
      const toHero = u.st.confuse ? false : (u.st.disrupt.mixed ? (!allies.length || chance(0.5)) : true);
      if (!toHero && allies.length) {
        const t = allies[Math.floor(rng() * allies.length)];
        emit({ type: 'forced', unit: u, target: t, text: `${u.card.name} 혼란! 아군 ${t.card.name} 공격` });
        damageUnit(t, calcDamage(u.card, t.card), u); checkDeath(t, null);
      } else if (toHero) {
        emit({ type: 'forced', unit: u, hero: p, text: `${u.card.name} 교란! 자기 본진 공격` });
        damageHero(p, calcDamage(u.card, null), p, 'self');
      }
    }
  }
  refreshAll(p);
}
/** 상태 종료 시 효과: 종료 회복, MP 하락(저기…나랑 갈래?), 고세린 [아..기분좋아~] */
function onExpire(u, k, s) {
  if (s.kind === 'taunt' && GX(u)?.tauntHeal && u.owner?.field.includes(u) && u.hp > 0) heal(u, u.maxHp * GX(u).tauntHeal / 100, '증표: 도발 종료');   // 범용 증표: 도발 끝 체력 +N%
  if (k === 'sisterSwap') unswap(u, true);
  if (k === 'wingSummon' && u.summoned) unsummon(u);
  if (s.hpCut && u.owner?.field.includes(u) && u.hp > 0) {
    const src = s.caster || null;
    damageUnit(u, Math.max(1, Math.round(u.hp * s.hpCut)), src);
    checkDeath(u, src);
    stats.count('존재의 증명');
  }
  if (s.endHeal) heal(u, u.maxHp * s.endHeal, k);
  if (s.thenConfuse && u.owner?.field.includes(u) && u.hp > 0 && chance(s.thenConfuse)) addStatus(u, 'confuse', 1, {}, 'confuse');   // 이혜림: 마비·출혈 끝나면 혼란
  if (s.mpDrainEnd && u.mp > 0) { const m = Math.round(u.mp * s.mpDrainEnd); if (m > 0) { u.mp -= m; emit({ type: 'mp', unit: u, amt: -m }); emit({ type: 'log', text: `${u.card.name} [${s.label || k}] 종료 · MP -${m}` }); } }
  if (k === '때리지 말라니까!' && hasPassive(u, '아..기분좋아~')) { u.st.regen = { kind: 'regen', pct: 0.07, t: 3 }; emit({ type: 'passive', unit: u, name: '아..기분좋아~', text: '3턴 간 매 턴 HP 7% 회복' }); stats.count('아..기분좋아~'); }
}
/** 자기 턴 종료 (endTurnXp 다음에 호출) */
export function turnEnd(p) {
  const f = p.foe;
  // 김혜원 [따분한 나날들이네요...] (시트 12/14 신캐): 내 턴 종료 시 5% 확률로 상대의 다음 턴 쿨타임 회복 막기
  { const hw = findPassiveUnit(p, '따분한 나날들이네요...'); if (hw && f.field.length && chance(0.05)) { f.cdHold = 1; pv(hw, '따분한 나날들이네요...', '적 쿨타임 회복 저지'); } }
  // 상태 지속 감소 (자기 턴 종료 기준)
  for (const u of p.field) {
    if (u.paraBlock) u.paraBlock--;
    if (u.freezeBlock) u.freezeBlock--;
    for (const [k, s] of Object.entries(u.st)) if (--s.t <= 0) { delete u.st[k]; if (k === 'seed') heal(u, u.maxHp * 0.05, '쾌락의 씨앗'); if (k === 'pleading') heal(u, u.maxHp * 0.3, '꼭 이래야해?'); if (k === 'para') u.paraBlock = 2; emit({ type: 'expire', unit: u, key: k }); onExpire(u, k, s); }
  }
  for (const [k, s] of Object.entries(p.st)) if (--s.t <= 0) {
    delete p.st[k];
    // 김후 나는 약하지 않아: 도발 효과 종료 → HP 30% 회복
    const kh = s.notweak; if (kh) { delete kh.st.notweak; if (heal(kh, kh.maxHp * NOTWEAK.HEAL, '나는 약하지 않아')) { emit({ type: 'passive', unit: kh, name: '나는 약하지 않아', text: `도발 종료 · HP ${NOTWEAK.HEAL * 100}% 회복` }); stats.count('나는 약하지 않아 회복'); } }
  }
  if (p.actionLock > 0) p.actionLock--;
  refreshAll(p);
}

// ===== AI: 스킬 선택 =====
export function aiPickSkill(u) {
  const cands = aiSkillScores(u);
  if (!cands.length) return null;
  // 점수 비례(제곱) 확률 선택: 대체로 최선이지만 다양한 스킬을 섞어 씀
  const tot = cands.reduce((t, [, sc]) => t + sc * sc, 0);
  let r = rng() * tot;
  for (const [s, sc] of cands) if ((r -= sc * sc) <= 0) return s;
  return cands[cands.length - 1][0];
}
/** 스킬 후보 점수 [[skill, score]] — 적 AI(aiPickSkill)·자동 전투(auto-ai.js) 공용. noSave: MP 저축(무작위) 생략 */
export function aiSkillScores(u, { noSave = false } = {}) {
  const p = u.owner, f = p.foe;
  if (spareBlocked(u)) return [];
  const cands = [];
  // MP 저축: 해금된 최상위 액티브가 MP 부족이면 50% 확률로 하위 스킬을 아끼고 기본 공격
  const top = (u.sk || []).filter(s => s.mode === 'active' && u.level >= s.unlock && ACTIVE[s.name]).sort((a, b) => b.unlock - a.unlock)[0];
  const saving = !noSave && top && u.mp < skillMp(u, top) && !(u.cd[top.name] > 0) && rng() < 0.5;
  for (const s of u.sk || []) {
    if (!skillState(u, s).ok) continue;
    if (saving && s !== top) continue;
    const n = f.field.length, lowHp = p.field.filter(a => a.hp < a.maxHp * 0.7).length;
    let sc = 0;
    const heroOk = !heroLocked(p) && !f.noBase;   // 진영을 못 치면 본진 스킬은 대체 효과(가장 HP 높은 적)로 나감 → 점수만 낮게
    // 기본 공격으로 처치 가능한 대상이 있으면 보조 스킬보다 공격 우선
    const canKill = f.field.some(t => calcDamage(u.card, t.card) >= t.hp);   // 처치하면 반격 없음
    switch (s.name) {
      case '반야': case '주님 저희를 구하소서': sc = lowHp >= 2 ? 90 + lowHp * 5 : 0; break;
      case '열반': sc = (lowHp >= 2 || p.hp < (p.maxHp || RULES.HERO_HP) * 0.6) ? 95 : 0; break;
      case '하느님의 영광': case '촉촉한가요?': case '우리 이거 교환할까요?': case '모두들 살아주세요.': sc = n && p.field.length >= 2 && !p.field.some(a => a.st.endure) ? 85 + lowHp * 5 : 0; break;
      case 'Divina tibi poena adveniat': sc = p.field.length >= 2 && n ? 120 : 0; break;
      case 'Tempus est discerpi': case '결합한다': sc = n >= 2 ? 110 + n * 5 : 0; break;
      case 'My Black Sun': sc = n >= 2 ? 100 + n * 5 : 0; break;
      case '아름다운 고통의 키스(眞)': case '더 울어, 예쁘게!(眞)': case 'Cum amicis meis sacris sum': sc = n >= 2 ? 100 + n * 5 : 0; break;
      case '파괴한다': sc = f.field.reduce((a, t) => a + (t.level - 1), 0) >= 3 ? 105 : 0; break;
      case '사라지지 않는 약속': case '쾌락의 씨앗': sc = n >= 2 ? 85 : 0; break;
      case '마지막 랠리': case '사랑하는 마음': case '쾌락의 착각': sc = lowHp >= 2 ? 85 + lowHp * 4 : 0; break;
      case '이번만이야': sc = p.lastDead && p.grave.includes(p.lastDead) ? 90 + p.lastDead.cost : 0; break;
      case '나 좀 내버려둬': case '소녀의 거래': case '영원한 유혹의 굴레': case '배신의 향연': sc = n >= 2 ? 80 : 0; break;
      case '제발 그냥 가줘': sc = 110; break;
      case '이건 사랑이야': sc = n ? 90 + n * 5 : 0; break;
      case '너한테만 통하는 기술이야': case '에이스의 힘이다': { const k = females(f).length; sc = k ? 86 + k * 5 : 0; break; }
      case '나? 폭격기야~': { const k = bomberTargets(f).length; sc = k >= 2 ? 80 + k * 3 : k ? 60 : 0; break; }
      case '약해보이냐? 진짜?': { const k = lowMorMales(p).length; sc = k >= 2 ? 78 + k * 3 : 0; break; }
      case '제발...살려줘...': sc = n ? 88 + n * 5 : 0; break;
      case '용서는 없다': sc = n >= 2 ? 92 + n * 4 : n ? 70 : 0; break;
      case '사랑해!!!': sc = n ? 105 + Math.min(n, 2) * 5 : 0; break;
      case '지킨다': sc = 88; break;   // 조건(이영아 필드·맹세 전)은 skillState에서 확인
      case '나는 약하지 않아': sc = n >= 2 ? 92 + n * 4 : n ? 70 : 0; break;
      case '한 번 들어와봐': case '때리지 말라니까!': case '다이아 크래시': case '불을 꺼뜨린 자': case '그렇게 약해서 되겠어?': case '영혼을 유혹합니다':
        sc = n && p.field.length >= 2 && !canKill ? 78 + p.field.length * 3 : 0; break;
      case '영혼을 강탈합니다': sc = n && !canKill ? 80 + n * 3 : 0; break;
      case '누나니까!': case '죽이지 않으면 죽어': case '너가 할 수 있겠어?':
        sc = n && p.field.length >= 2 && !canKill ? 78 + p.field.length * 3 : 0; break;
      case '내 동생 건드리지마!': sc = n ? 84 : 0; break;
      case '언니니까!': case '이게 프로야.': case '에메랄드 쇼크': case '불을 훔친 자': case '그렇게 느려도 되겠어?': sc = n >= 2 && !canKill ? 82 + n * 3 : 0; break;
      case '이거…마셔볼래?': case '저기…나랑 갈래?': sc = n >= 2 ? 82 + n * 4 : 0; break;
      case '핑핑 돌지?': sc = n && p.field.length >= 2 ? 80 + p.field.length * 3 : 0; break;
      case '무시하지 마세요.': case '약육강식? 웃기지 마세요.': case '부드러움은 강함을 이깁니다': case '당하고만 살진 않아요': case '더 이상의 비극은 없어!': case '귀족이...전부 악인은 아니랍니다.': case '약해 보인다고 무시하지 마!': {
        const k = { '무시하지 마세요.': a => gradeIdx(a) <= 1, '귀족이...전부 악인은 아니랍니다.': a => (a.base.MOR || 0) >= 50, '약해 보인다고 무시하지 마!': a => a.card.cost < 35 }[s.name] || (a => gradeIdx(a) <= 2);
        const c = p.field.filter(a => a.base.gender === 'FEMALE' && !a.st.immune && k(a)).length; sc = n && c >= 2 && !canKill ? 80 + c * 4 : 0; break; }
      case '내가 누군지 아냐?': sc = n && !u.st.immune && u.hp < u.maxHp * 0.7 ? 88 : 0; break;
      case '언니...도와줘요.': sc = n && !u.swap && poolCard(MIYOUNG_ID) ? 92 : 0; break;
      case '이게...되네요?': { const k = f.field.filter(t => (t.card.cost || 0) <= 50).length; sc = k ? 100 + k * 8 : 0; break; }
      case '왜 그러는 건디...': sc = n && !u.st.taunt ? 72 + n * 2 : 0; break;
      case '안타까운 거죠!': sc = n >= 2 ? 86 + n * 3 : 0; break;
      case '있으면 안 되잖아?': sc = n ? 96 + n * 5 + (f.field.some(t => String(t.base.id) === YURI_AWAKE_ID) ? 30 : 0) : 0; break;
      case '왜 자꾸 가려는 거야?': sc = n && p.field.length >= 2 && !canKill ? 80 + p.field.length * 3 : 0; break;
      case '무극': { const dead = (p.grave || []).filter(c => !owns(p, c)).length, hurt = p.field.filter(a => a.hp < a.maxHp * 0.6).length; sc = dead && fieldCount(p) < RULES.FIELD_MAX ? 110 + dead * 5 : hurt >= 2 ? 90 + hurt * 3 : 0; break; }
      case '러시안룰렛': sc = n ? 90 + by(f.field, x => x.card.cost).card.cost : 0; break;
      case '힘들면...죽어': { const c = f.field.reduce((a, t) => a + Object.values(t.st).filter(isBuffSt).length, 0); sc = n ? 96 + n * 6 + c * 3 : 0; break; }
      case '처음부터...다시.': sc = n && !canKill ? 70 + Math.round(f.field.reduce((a, t) => a + t.mp, 0) / 20) : 0; break;
      case '암흑 소환': sc = fieldCount(p) < RULES.FIELD_MAX && !p.field.some(x => String(x.base?.id) === WING_R_ID) && poolCard(WING_R_ID) ? 95 : 0; break;
      case '내가 느꼈던 고통': sc = n ? 84 : 0; break;
      case '불쌍해라..': sc = n ? 82 : 0; break;
      case '한 번 맞아봐!': sc = n ? 82 : 0; break;
      case '휴식도 수련이야': sc = u.hp < u.maxHp * 0.7 ? 80 : 0; break;
      case '이게 답입니다!': case '아무렇지 않죠?': case '계약 성사': sc = n >= 2 ? 86 + n * 3 : n ? 72 : 0; break;
      case '모두가 느끼는 지옥': case '네가 느낄 고통': case '내가 느꼈던 어둠': case '네가 느껴야 하는 고독': sc = n >= 2 ? 88 + n * 3 : n ? 72 : 0; break;
      case '건드리지 마!': case '아무도 없는 곳에서': sc = n && u.hp < u.maxHp * 0.7 ? 86 : 0; break;
      case '깨져버린 세상': case '더 이상 울기 싫어': sc = n >= 2 ? 88 + n * 3 : n ? 70 : 0; break;
      case '그게...최선인가?': sc = n >= 2 && !canKill ? 78 + n * 3 : 0; break;
      case '더 이상 슬픔은 없어': case '저를 아시나요?': sc = lowHp >= 2 ? 85 + lowHp * 4 : 0; break;
      case '우리 만난 적 있죠?': sc = lowHp >= 2 ? 85 + lowHp * 4 : 0; break;
      case '다음에 또 볼까요?': sc = lowHp >= 1 || (n && p.field.length >= 2) ? 88 + lowHp * 4 : 0; break;
      case '제발 떠나지 마': sc = n && p.field.filter(a => a.hp < a.maxHp * 0.4).length >= 1 ? 90 + p.field.length * 3 : 0; break;
      case '건드리지 마세요': sc = n && p.field.length >= 2 ? 80 + p.field.length * 2 : 0; break;
      case '훗...우습군.': case '진짜 힘을 아나?': case '영원한 건 없어': case '나만 영원할 걸?': sc = n >= 2 ? 92 + n * 4 : n ? 74 : 0; break;
      case '제가 모시겠습니다.': sc = n >= 2 && !canKill ? 84 + n * 3 : 0; break;
      case '용서가...안...되는...데?': case '절대...복수한...다...': sc = n >= 2 ? 92 + n * 4 : n ? 74 : 0; break;
      case '이정도는 가뿐하다고요!': case '예리 언니만 있으면 돼!': case '어른들이란...': { const c = p.field.filter(a => youngGuard(a) && !a.st.immune).length; sc = n && c >= 2 && !canKill ? 80 + c * 4 : 0; break; }
      case '나 갈거거든?': { const k = f.field.filter(t => gradeIdx(t) <= gradeIdx('SUPER RARE')).length; sc = k ? 90 + k * 6 : 0; break; }
      case '우리는 아직 어린걸요?': case '사실 내가 더 예쁘지?': { const c = p.field.filter(a => !a.st.immune).length; sc = n && c >= 2 && !canKill ? 80 + c * 4 : 0; break; }
      case '백의의 천사가 꿈이었어': case '꿈은 이룰 수 있어': sc = n ? 95 + n * 6 : 0; break;
      case '하지만 넌 안 될 거야': { const c = f.field.reduce((a, t) => a + Object.values(t.st).filter(isBuffSt).length, 0); sc = n ? 96 + n * 6 + c * 3 : 0; break; }
      case '내 친구들이...그리워...': sc = n && u.hp < u.maxHp * 0.7 ? 86 : 0; break;
      case '개구쟁이 친구들이야!': sc = n && !u.st.endure && u.hp < u.maxHp * 0.6 ? 88 : 0; break;
      case '어머, 그러면 다친단다~': sc = lowHp >= 2 ? 85 + lowHp * 4 : 0; break;
      case '아니야. 그냥 사라지자.': { const k = f.field.filter(t => (t.card.cost || 0) < 45).length; sc = k ? 100 + k * 8 : 0; break; }
      // 시트 11/27
      case '최선을 다해 방어한다!': sc = n && p.field.length >= 2 && !canKill ? 78 + p.field.length * 3 : 0; break;
      case '예쁜 여자는 강하면 안 될까요?': sc = n && !u.st.immune && u.hp < u.maxHp * 0.7 ? 86 : 0; break;
      case '하아...귀족은 피곤하네요.': { const c = p.field.filter(a => Object.values(a.st).some(isDebuffSt)).length; sc = n ? 80 + c * 6 + p.field.length * 2 : 0; break; }
      case '우리언니 못 봤나요?': { const c = p.field.reduce((a, x) => a + Object.entries(x.cd).filter(([k, v]) => v > 0 && !(x === u && k === s.name)).length, 0); sc = c >= 2 ? 80 + c * 4 : 0; break; }
      case '이게 반격입니다!': sc = n && !p.st.counterKill && p.field.length >= 2 ? 82 + n * 3 : 0; break;
      case '배척지의 꽃': case '많이 아프죠? 제가 치료해 드릴게요.': sc = lowHp >= 2 || (!p.noBase && p.hp < (p.maxHp || RULES.HERO_HP) * 0.6) ? 85 + lowHp * 4 : 0; break;
      case '하아...정말 정말 귀찮아!': { const c = f.field.reduce((a, t) => a + Object.values(t.st).filter(isBuffSt).length, 0); sc = c >= 2 ? 84 + c * 4 : 0; break; }
      case '이러면 더 즐거워지나요?': { const c = f.field.reduce((a, t) => a + Object.values(t.st).filter(isDebuffSt).length, 0); sc = c >= 2 ? 82 + c * 4 : 0; break; }
      // 시트 12/14
      case '우습네요': sc = n ? (!u.st.lifesteal ? 90 : !p.field.some(a => a !== u && a.st.taunt) && !canKill ? 72 : 0) : 0; break;
      case '어머, 너희 정말 미쳐버린 거니?': case '당신에게 어울리는 선물입니다.': case '내가..그렇게 만만하냐?!': case '한가롭게 산다면...과연 남는 게 있을까요?': case '얼음은 단단하다고!':
        sc = n && p.field.length >= 2 && !p.field.some(a => a.st.taunt) && !canKill ? 80 + p.field.length * 3 : 0; break;
      case '제가 꼭 해야 하는 거죠?': { const a = by(p.field, x => x.hp / x.maxHp); sc = a && a.hp < a.maxHp * 0.5 ? 92 : 0; break; }
      case '여러분~ 제가 해결해 볼게요!': { const c = p.field.filter(a => Object.values(a.st).some(isDebuffSt)).length; sc = c >= 2 ? 82 + c * 5 : 0; break; }
      case '활기찬 아침에는 진군입니다!': sc = n && p.field.length >= 2 ? 100 : 0; break;
      case '밤에도 활기찬 우리는 승리합니다!': sc = lowHp >= 2 ? 88 + lowHp * 4 : 0; break;
      case '모두들 힘내주세요.': case '모두들 집중해주세요.': sc = n ? 90 + n * 4 + lowHp * 3 : 0; break;
      case '이게 말이 되는 겁니까?': case '이건 수지타산이 안 맞는데요?': sc = n && !isRaid(f) ? 80 + n * 4 : 0; break;
      // 오픈 이벤트(파우스트) NPC 10599~10616: 버프·회복·도발 스킬은 기본 분기(공격·디버프만)에 점수가 없어 적 AI가 한 번도 쓰지 않던 문제 (2026-12-25)
      case '저는 고통에 익숙해요. 그래도 아프네요.': case '허공을 가르는 기분이죠?':
        sc = n && !u.st.taunt && (p.field.length >= 2 || u.hp < u.maxHp * 0.8) ? 76 + n * 2 : 0; break;   // 도발
      case '제발 평온하길 바라고 있어요.':
        sc = p.field.length >= 2 && !p.field.some(a => a.st['제발 평온하길 바라고 있어요.']) ? 82 + p.field.length * 3 : 0; break;
      case '저는 죽고 싶지 않아요...제발':
        sc = lowHp >= 1 && !p.field.some(a => a.st.endure) ? 86 + lowHp * 4 : 0; break;
      case '우리...같이 놀아볼랭?': case '더 이상 봉인될 수 없습니다.':
        sc = n && !u.st[s.name] ? 74 + n * 2 : 0; break;
      case '더 이상 간과할 수 없습니다.':
        sc = !p.noBase && p.hp < (p.maxHp || RULES.HERO_HP) * 0.9 ? 88 : 0; break;
      case '어둠의 그림자는 우리의 자양분이에요':
        sc = p.field.some(a => a.hp < a.maxHp * 0.85) && !p.field.some(a => a.st.regen) ? 82 + lowHp * 4 : 0; break;
      case '방어...하겠습니다!':
        sc = n && !p.field.some(a => a.st['방어...하겠습니다!']) ? 78 + p.field.length * 2 : 0; break;
      // 망령 E 10614 전체 혼란: 기본 디버프 분기는 상대 카드 3장 이상이고 기본 공격으로 처치할 카드가 없을 때만 골라서, 상대 필드가 1~2장이면 스킬이 가능한데도 쓰지 않던 문제 (2026-12-25)
      case '미래를...알고 싶으신가요? 정말?':
        sc = n ? 84 + n * 3 : 0; break;
      default:
        if (aiType(s) === '디버프') sc = n >= 3 && !canKill ? 80 + n * 3 : 0;
        else if (aiType(s) === '공격') sc = n || (/본진/.test(s.desc) && heroOk) ? (/적 전체|전체/.test(s.target + s.desc) ? 95 + n * 6 : 100) : 0;
    }
    // 상대 카드가 없으면 적 카드 대상 스킬은 무의미 (진영을 치는 스킬은 예외)
    if (sc && !n && /적/.test(s.target || '') && !/본진|진영/.test(s.desc || '')) sc = 0;
    if (sc && canKill && aiType(s) !== '공격' && aiType(s) !== '회복' && !/眞|Cum amicis/.test(s.name)) sc -= 30;
    if (sc) sc += s.unlock * 6;
    if (sc > 0) cands.push([s, sc]);
  }
  return cands;
}
/** 자신(또는 아군)에게 도발 상태를 거는 액티브 스킬인지 (자동 전투: 도발은 한 명만) */
export function isTauntSkill(s) { const f = ACTIVE[s?.name]; return !!f && /'taunt'|tauntSelf/.test(String(f)); }
