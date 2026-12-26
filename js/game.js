import {createArcade,arcadePool} from './arcade-core.js';
// 테섭 전용 체험: ?hidden=10335(장서현) / ?hidden=10334(장서아) 이면 아케이드 히든 카드 확정 합류. 실섭에서는 절대 동작하지 않음.
function arcadeHiddenForce(){try{if(window.VRCloud?.isStaging!==true)return null;const h=new URLSearchParams(location.search).get('hidden');return h==='10335'||h==='10334'?h:null;}catch{return null;}}
import {createRtPvp} from './rt-pvp-core.js';
import {startArcadeVerified,finishArcadeVerified,arcadeUserError} from './arcade-session.js';
import { fieldCount, GUARD_GRADES, GUARD_SWAP_TURNS, guardOf, levelUpOnce, RULES, calcPower, skillLvPowerMult, skillCountMult, ELEMENTS, elementMultiplier, calcDamage, canSummon, buildDeck, parseCSV, aiSummonOrder, aiPickTarget, recallCost, canRecall, aiShouldRecall, makeUnit, resolveAttack, refillMana, ACTIONS, canAction, doAction, clearBuff, aiWantShuffle, aiWantBuff, aiWantHeal, aiWantFieldHeal, aiPickItem, endTurnXp, ITEMS, canEquip, equip, attackTargets, canTarget, autoTarget, heroLocked, xpToNext, SKILLS, gainXp, setCardPool, canSacrifice, sacrifice, aiPickSacrifice, aiWantAccel, judgeTimeout, JUDGE_LABEL, genderMult, GRADES, GRADE_SHORT, allowedGrades, baseEvade, swapField } from './rules.js';
import { autoNext, noteUsed } from './auto-ai.js';
import { batchAttackReady, nextBatchAttack, batchTarget } from './battle-view-controls.js';
import { initStatusFx, tickFx, statusApplyFx, paraSkipFx, confuseAllyFx, tauntPullFx, statusClasses, statusDecor, statusIconUrl, isStatusFxKind, impactFx } from './status-fx.js';
/** 상태가 걸리는 순간 연출 종류 (impactFx) */
const impactOf = e => { const k = e.kind; if (k === 'poison' || k === 'dot') return 'poison'; if (k === 'burn' || k === 'bleed' || k === 'confuse') return k; if (k === 'endure') return 'undying'; if (k === 'immune' || k === 'debuffImmune') return 'immune'; if (k === 'blind' || k === '존재의 증명') return 'down';
  if (k === 'mod') return (e.atk || 0) < 0 || (e.def || 0) < 0 ? 'down' : (e.atk || 0) > 0 ? 'atkUp' : (e.def || 0) > 0 ? 'defUp' : null;
  if (k === 'lifesteal' || k === 'evade' || k === 'thorns' || k === 'vow' || k === 'pleading') return 'buff'; return null; };
import { beginSkillKill, endSkillKill, skillKillKind, queueKillFx, takeKillFxWait, killFxWaitMs } from './kill-fx.js';
import { skillCd, skillMp, setSpare, spareBlocked, setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, useSkill, forceSkill, skillState, aiPickSkill, skillLvOf, skillCdAt, skillLvMult, skillLvProb, SKILL_LV_MAX, refreshAll, statusIcons, skillsOf, combos, STATUS, SK, maleLure, checkDeath } from './skills.js';
import { rngOf } from './direct-rng.js';
import './enemy-mr.js';

const IMG = '/img/bt_img/';
const NF = new Intl.NumberFormat('ko-KR');
const fmt = n => NF.format(n);
const $ = id => document.getElementById(id);
// 2배속 없음 (2026-10-30 삭제: 타격감 유지). 예전 저장값(vrTcgSpd2)은 무시
const spdOn = () => false;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ===== 서버 검증 전적 · 게스트 연습 전적 (서로 합치지 않음) =====
// 아케이드 전적: 게스트는 브라우저 기록, 로그인하면 계정별 키(서버 검증 전적으로 채움)라 계정끼리 섞이지 않음
const Stats = {
  get KEY() { const u = window.VRCloud?.user?.id; return u ? `vrTcgStats.v5:${u}` : 'vrTcgStats.v1'; },
  load() { try { return { wins: 0, losses: 0, draws: 0, ...JSON.parse(localStorage.getItem(this.KEY)) }; } catch { return { wins: 0, losses: 0, draws: 0 }; } },
  record(win) { const s = this.load(); win === null ? s.draws++ : win ? s.wins++ : s.losses++; localStorage.setItem(this.KEY, JSON.stringify(s)); return s; },
};

// 카드 그림 대체는 js/img-fallback.js 가 맡는다. 여기선 없는 img/cards/<id>.webp 를 요청하지 않는다.
let POOL = [], NPC = [], ARCADE_X = [];   // NPC: 스토리 적 전용 카드 · ARCADE_X: 아케이드에만 나오는 카드 (data/arcade_cards.csv — 카드 소환·탑·스토리·도감에는 없음)
const arcadeCardById = id => ARCADE_X.find(c => String(c.id) === String(id)) || null;
const isNpc = c => !!c && /^(1|true|npc|y)$/i.test(String(c.npc || '').trim());

// ===== 용병 시스템 =====
// 배틀 중 마나로 HR·SR·UR 카드 고용 (한 판 1명). 고용한 카드는 그 판에서만 쓰고, 판이 끝나면 리셋.
const Merc = {
  KEY: 'vrTcgMercs.v1',
  PRICE: { 'HIGH RARE': 1.2, 'SUPER RARE': 1.5, 'ULTRA RARE': 1.8 },   // N·R·MR은 판매 안 함
  OFFER_N: 3,
  MAX_PER_BATTLE: 1,
  // 판 단위 리셋: 저장 안 함. 예전 영구 보유 데이터는 지움
  clearLegacy() { try { localStorage.removeItem(this.KEY); } catch {} },
  price(c) { return Math.ceil(c.cost * this.PRICE[c.grade]); },
  eligible(c) { return c.grade in this.PRICE; },
  // 보유 여부: 이번 판에 내 덱·손패·필드·무덤에 있는 카드만
  isOwned(c, p) {
    const id = String(c.id);
    return [...p.deck, ...p.hand, ...p.field.map(u => u.base || u.card), ...(p.grave || [])].some(x => String(x.id) === id);
  },
  // 이번 판 용병 목록: 판마다 HR·SR·UR 각 1장씩 랜덤 (부족하면 아무 대상 등급에서 채움)
  roll(pool, p) {
    // 이번 판 내 덱·손패에 이미 있는 카드는 목록에서 빼기 (예전엔 목록에 떠서 '보유 중'으로 막혔음)
    if (p) pool = pool.filter(x => !this.isOwned(x, p));
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const out = [];
    for (const g of Object.keys(this.PRICE)) { const c = pick(pool.filter(x => x.grade === g && !out.includes(x))); if (c) out.push(c); }
    const rest = pool.filter(x => this.eligible(x) && !out.includes(x));
    while (out.length < this.OFFER_N && rest.length) out.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    return out;
  },
  canBuy(c, p) {
    if (S.mercHired === String(c.id)) return { ok: false, reason: '고용됨', hired: true };
    if (S.mercBought >= this.MAX_PER_BATTLE) return { ok: false, reason: '이번 판 고용 완료' };
    if (this.isOwned(c, p)) return { ok: false, reason: '이번 판 덱에 있음' };
    const cost = this.price(c);
    if (p.mana < cost) return { ok: false, reason: '마나 부족' };
    return { ok: true, cost };
  },
};
Merc.clearLegacy();
// ===== 아케이드 게임 설정 (등급 룰 · 라운드 리미트 · 카드 먼저 제거) =====
// 기본값은 기존과 동일: 전 등급, 40턴, 카드 먼저 제거 OFF
const ArcadeOpts = {
  KEY: 'vrTcgArcadeOpts.v1',
  DEF: { grades: null, turns: 40, clearFirst: false },
  TURNS: [10, 40, 0],   // 0 = 무제한
  PRESETS: [
    { k: 'all', label: '전체 등급', grades: null },
    { k: 'n', label: 'N만', grades: ['NORMAL'] },
    { k: 'lehr', label: 'HR 이하', grades: ['NORMAL', 'RARE', 'HIGH RARE'] },
    { k: 'gesr', label: 'SR 이상', grades: ['SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE'] },
    { k: 'nomr', label: 'MR 제외', grades: ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE'] },
  ],
  load() { try { const o = { ...this.DEF, ...JSON.parse(localStorage.getItem(this.KEY) || '{}') }; if (!this.TURNS.includes(o.turns)) o.turns = 40; if (o.grades && !o.grades.length) o.grades = null; return o; } catch { return { ...this.DEF }; } },
  save(o) { localStorage.setItem(this.KEY, JSON.stringify(o)); renderArcadeOptsBtn(); },
  isDefault(o) { return !o.grades && o.turns === 40 && !o.clearFirst; },
  gradeLabel(o) { if (!o.grades) return '전체 등급'; const p = this.PRESETS.find(x => x.grades && x.grades.length === o.grades.length && x.grades.every(g => o.grades.includes(g))); return p ? p.label : o.grades.map(g => GRADE_SHORT[g]).join('·'); },
  summary(o) { return `${this.gradeLabel(o)} · ${o.turns ? o.turns + '턴' : '턴 무제한'}${o.clearFirst ? ' · 카드 먼저 제거' : ''}`; },
};
/** 현재 판의 턴 제한 (스토리는 기존 규칙, 아케이드는 설정. Infinity = 무제한) */
const maxTurns = () => S?.maxTurns ?? RULES.MAX_TURNS;
let S = null;          // 게임 상태
let selected = null;   // 선택된 공격 유닛 uid
const TUT = (ev, d) => { try { window.VRTutorial?.emit(ev, d); } catch {} };   // 튜토리얼 가이드 (js/tutorial.js)
const TUT_LOCK = k => !!window.VRTutorial?.locked(k);
let uidSeq = 1;
// 연출 스킵: 토글(localStorage 저장) 또는 연출 중 클릭으로 현재 연출 빨리 감기
const SKIP_KEY = 'vrTcgSkipFx';
let skipFx = localStorage.getItem(SKIP_KEY) === '1';
let fastForward = false;
const SWEEPING = () => !!window.VR_SWEEPING;   // 탑 소탕 중: 스킬 컷인·보이스·영상 없음
const FX_OFF = () => !!(window.TCG_FAST || skipFx || fastForward || SWEEPING());
// 스킬 컷인 이미지는 '공격 연출 스킵'·탭 빨리감기 중에도 짧게(600ms) 보여 줌. 테스트·탑 소탕에서만 완전히 끔
const CUT_OFF = () => !!(window.TCG_FAST || SWEEPING());
const CUT_QUICK = 600;
// 자동 전투: 스토리·탑(S.story)에서만. 마지막에 고른 값을 다음 층·다시 도전 모두에 쓴다.
const AUTO_STORE = 'vrTcgAuto';
// 새 아케이드 판은 playReady 아니면 시작하지 않음. guest 키는 예전 자동전투 선호만 읽히고, 플레이 경로가 아님.
const AUTO_KEY = () => { const id = window.VRCloud?.user?.id; return id ? `vrTcgAuto:${id}` : 'vrTcgAuto:guest'; };
let autoOn = false, autoRunning = false, autoGen = 0;
function readAuto() {
  try {
    const saved = localStorage.getItem(AUTO_STORE);
    if (saved === '0' || saved === '1') return saved === '1';
    const legacy = localStorage.getItem(AUTO_KEY());
    if (legacy === '0' || legacy === '1') { localStorage.setItem(AUTO_STORE, legacy); return legacy === '1'; }
  } catch {}
  return false;
}
function writeAuto(on) {
  const v = on ? '1' : '0';
  for (const k of [AUTO_STORE, AUTO_KEY(), 'vrTcgAuto:guest']) { try { localStorage.setItem(k, v); } catch {} }
}
function applyAutoPref() {
  autoGen++; autoRunning = false;
  autoOn = readAuto();
}
autoOn = readAuto();
// 자동 전투 해금: 계정 레벨(플레이어 레벨, player_status.level) 5 이상
const AUTO_LV = 5;
const autoLocked = () => { const lv = window.VRPlayer?.now?.()?.level; return lv != null && lv < AUTO_LV; };
// 튜토리얼이 AUTO를 잠갔던 전투(챕0-3 각성 등): 잠금이 풀려도 저장된 AUTO 설정으로 자동 전환하지 않음 — 직접 눌러야 켜짐
const autoHeld = () => { if (S && TUT_LOCK('auto')) S.autoHold = true; return !!S?.autoHold; };
const autoActive = () => !S?.awakenPause && autoOn && !autoLocked() && !!S?.story && !S.over && !S.view && !autoHeld();
function renderAutoBtn() {
  const b = $('auto-btn'); if (!b) return;
  b.classList.toggle('hidden', !S?.story);
  if (S?.view) { const on = S.view.auto; b.classList.toggle('on', on); b.classList.remove('locked'); b.title = '자동 전투'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '⏸ AUTO' : '▶ AUTO'; return; }
  const lk = autoLocked(); b.classList.toggle('locked', lk); b.title = lk ? `자동 전투 · 계정 Lv${AUTO_LV}부터` : '자동 전투';
  const on = autoOn && !lk && !autoHeld(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = lk ? '🔒 AUTO' : on ? '⏸ AUTO' : '▶ AUTO';
  if (window.VRPlayer?.now?.()?.level == null && S?.story && !b.dataset.lvReq) { b.dataset.lvReq = '1'; window.VRPlayer?.status?.().then(() => { delete b.dataset.lvReq; renderAutoBtn(); if (autoActive() && S.turn === 'me' && !S.busy) autoTurn(); }); }
}
/** 조건 안내·스토리 대사 등 화면 위 창이 떠 있으면 자동 진행 대기 */
const autoBlocked = () => [...document.querySelectorAll('#story-cond, #story-dlg, .story-pop')].some(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
async function autoTurn() {
  if (autoRunning) return; autoRunning = true;
  const gen = autoGen, turn = { used: new Set(), scopes: new Set() };
  try {
    for (let guard = 0; guard < 40; guard++) {
      await vidWait();
      if (typeof cutsceneWait === 'function') await cutsceneWait();
      while ((S.busy || autoBlocked()) && !S.over) await sleep(80);
      if (gen !== autoGen || !autoActive() || S.turn !== 'me') return;
      if (S.me.manaPool) {   // 제한 마나 자동: 필수 카드 먼저, 그다음 낼 수 있는 가장 비싼 카드로 빈 칸 채우기
        const can = affordable(), must = mustLeft(), c = can.find(x => must.includes(String(x.id))) || can.sort((a, b) => b.cost - a.cost)[0];
        if (c) { summon('me', c); await sleep(AI_DELAY()); continue; }
      }
      const a = autoNext(S.me, S.ai, turn);
      if (!a) break;
      if (a.kind === 'skill') { noteUsed(turn, a.s); await castSkill('me', a.u, a.s); }
      else { const before = a.u.canAttack; await attack('me', a.u, a.t); if (before && a.u.canAttack) a.u.canAttack = false; }
      await sleep(AI_DELAY());
    }
    while (S.busy && !S.over && gen === autoGen) await sleep(50);
    if (gen === autoGen && autoActive() && S.turn === 'me') endTurn();
  } catch (err) { reportError('autoTurn', err); }
  finally { autoRunning = false; }
}
const AI_DELAY = () => (window.TCG_FAST ? 0 : (skipFx || fastForward) ? 60 : 260);   // 보통 속도 행동 사이 간격 (2026-11-03: 325 → 260)

function newPlayer(name, second, deckOverride = null, hp = RULES.HERO_HP, fieldStart = false, grades = null, fixed = false) {
  const deck = deckOverride ? (fieldStart || fixed ? [...deckOverride] : shuffleArr(deckOverride)) : buildDeck(POOL, Math.random, grades);
  const n = fieldStart ? 0 : RULES.OPENING_HAND + (second ? RULES.SECOND_PLAYER_BONUS_CARDS : 0);
  return { name, hp, maxHp: hp, deck, hand: deck.splice(0, n), field: [], mana: 0, maxMana: 0, second };
}

function log(msg, cls = '') {
  const el = document.createElement('div');
  el.className = 'py-0.5 ' + cls; el.textContent = msg;
  const lg = $('log'), open = !$('log-modal').classList.contains('hidden');   // 닫혀 있으면 스크롤 위치를 읽지 않음 (매 기록마다 화면 재계산 방지)
  const atEnd = open && lg.scrollHeight - lg.scrollTop - lg.clientHeight < 24;
  lg.appendChild(el);
  if (atEnd) lg.scrollTop = lg.scrollHeight;
}

const shuffleArr = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** story: 스토리 모드 전투 설정 { me:[카드], ai:[카드], win:'wipe'|'ko', meHp, aiHp, aiName, first, onEnd(win, reason) }. 없으면 아케이드
 *  at: 아케이드 튜토리얼(유리의 특강, js/arcade-tut.js) — 아케이드 규칙 그대로 + 대본: { arcadeTut:true, tutorial, me:[카드](순서 고정), aiField:[카드], aiGuard:카드, aiDeck:[카드], first, aiHp, meHp,
 *      levels:{id:Lv}(소환 때), fullMp:[id], bonus:{내 N번째 턴: 마나}, mercs:[카드], aiScript:[…], aiSummon, aiSkills, onEnd(win, reason) } · 치명타·회피·속성 확률 끔 · 전적·랭킹·일일 미션 기록 안 함 */
/** 아케이드 튜토리얼: 적 시작 필드·수비대장 */
function atSetup(at) {
  if (at.meHpNow) S.me.hp = Math.min(S.me.maxHp, at.meHpNow);   // 기지 보강 연습: 깎인 채 시작
  for (const c of at.aiField || []) { const u = placeUnit(S.ai, c, makeUnit); atLevel(u); }
  if (at.aiGuard) { const u = placeUnit(S.ai, at.aiGuard, makeUnit); atLevel(u); setGuard(u, S.ai); }
  refreshAll(S.ai);
}
/** 아케이드 튜토리얼: 정해 둔 레벨·MP 가득 (소환·배치 때) */
function atLevel(u) {
  const at = S?.at; if (!at || !u) return;
  const id = String(u.card.id), lv = +(at.levels?.[id] || 0);
  while (u.level < Math.min(lv, RULES.LEVEL_MAX)) levelUpOnce(u);
  if (lv) u.hp = u.maxHp;
  if ((at.fullMp || []).map(String).includes(id)) u.mp = u.maxMp;
  if ((at.haste || []).map(String).includes(id) && !u.guard) u.canAttack = true;   // 난입: 소환한 턴에 바로 행동
}
const RNG_DEF = { CRIT_ON: RULES.CRIT_ON, EVADE_ON: RULES.EVADE_ON, EL_PASSIVE_ON: RULES.EL_PASSIVE_ON };
const rngOn = on => { for (const k of Object.keys(RNG_DEF)) RULES[k] = on ? RNG_DEF[k] : false; };
async function startGame(story = null, at = null) {
  leaveBattleVoices();   // 다시하기는 서버 응답을 기다리는 동안에도 이전 결과 음성을 끊음
  if (story instanceof Event || story && typeof story.then === 'function') story = null;
  // 아케이드(일반·특강) 입장: 서버 응답을 기다리는 동안 메인 화면이 비치지 않게 전체 화면 로딩바 (js/arcade-load.js)
  const arcLoad = !story && window.VRArcadeLoad ? window.VRArcadeLoad.track() : null;
  let arcShown = false;
  try {
    if (!story && !(at && at.arcadeTut) && window.VRCloud && window.VRCloud.playReady === false) return;
    if (window.VRMaint && !await window.VRMaint.ensureOk()) return;
    arcLoad?.step(30);
    let arcadeSession=null;
    // 진행 중·시작 중인 아케이드 전투를 다시 시작하면 서버가 그 판을 포기(패배)로 닫은 뒤,
    // 2초 제한에 걸려 영어 'rate limited'가 뜨고, 화면의 승리는 저장되지 않는다.
    const hiddenForce=story||at?null:arcadeHiddenForce();   // 테섭 체험 주소: 서버 검증 없이 연습 전투로 진행 (강제 합류는 서버 엔진이 모름)
    if (!story && !at && window.VRCloud?.user && !hiddenForce) {
      if (startGame.arcadeBusy || (typeof S !== 'undefined' && S?.arcadeSession && !S.arcadeSettled)) {
        (window.VRGem?.toast || alert)('이미 아케이드 전투가 진행 중이에요.');
        arcLoad?.fail(); return;
      }
      startGame.arcadeBusy = true;
      try { arcadeSession=await startArcadeVerified(ArcadeOpts.load()); }
      catch(e) {
        startGame.arcadeBusy = false;
        if (e?.code === 'account-changed') return;
        (window.VRGem?.toast || alert)(arcadeUserError(e));
        arcLoad?.fail(); return;
      }
    }
    arcLoad?.step(62);
    at = at && at.arcadeTut ? at : null; if (at) story = null; rngOn(!at);
    try { window.VRArcadeHub?.close?.(); } catch {}   // 아케이드 설정 [시작]으로 바로 시작하면 허브 창이 전투 위에 남아 있었음
    applyAutoPref();
    if (story && typeof story.then === 'function' || story instanceof Event) story = null;
    setSpare(story?.spare);   // 스토리 보호 규칙 (없으면 해제)
    const battleRng = story?.rng || (story?.seed ? rngOf(story.seed) : null);
    let first = at?.first || story?.first || (battleRng ? (battleRng() < 0.5 ? 'me' : 'ai') : (Math.random() < 0.5 ? 'me' : 'ai'));   // 선공: 서버 시드. 시드가 없으면 예전 동전
    if (battleRng) setRng(battleRng);
    if (!story) { try { window.VRSound?.setTrack?.('audio/arcade_battle.mp3'); } catch {} }   // 아케이드 전용 BGM (ARCADE_MODE) (나가면 메인으로)
    const fs = !!story;   // 스토리: 손패 없이 출전 카드 전부 필드에서 시작
    const MP = story && Number.isFinite(story.manaPool) ? Math.max(0, Math.round(story.manaPool)) : null;   // 스토리 제한 마나: 전투 시작에 한 번, 다시 차지 않음 (story.js 에서만 줌)
    const ao = story || at ? ArcadeOpts.DEF : (arcadeSession?.options || ArcadeOpts.load()), grades = story || at ? null : allowedGrades(ao);
    const gPool = grades ? POOL.filter(c => grades.has(c.grade)) : null;
    S = { me: newPlayer('나', first !== 'me', at ? at.me : story?.me, at?.meHp || story?.meHp, fs, grades, !!at), ai: newPlayer(story?.aiName || '적군', first !== 'ai', at ? (at.aiDeck || []) : story?.ai, at?.aiHp || story?.aiHp, fs, grades, !!at), opts: ao, at, tutorial: at?.tutorial || null, maxTurns: story ? (story.rules?.maxTurns || RULES.MAX_TURNS) : (ao.turns || Infinity), first, story, turn: first, turnNo: 0, totalTurns: 0, myTurns: 0, over: false, busy: false, fxSeen: new Set(), mercBought: 0, mercHired: null, mercOffer: [], directLog: story?.seed ? [] : null, log: { dmg: new Map(), total: 0, skills: 0, merc: null, played: new Set(), kills: {}, blocks: {} } };
    if (!story && !at) { try { const core=createArcade(arcadeSession?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],arcadeSession?.options || ao,[...POOL,...ARCADE_X],hiddenForce); S=Object.assign(core.state,{arcade:core,arcadeSession,story:null,at:null,busy:false,fxSeen:new Set(),account:arcadeSession?._owner||window.VRCloud?.user?.id||null}); first=S.first; } finally { startGame.arcadeBusy = false; } }
    // 아케이드 일반대전(기본 설정)만 기지 보강·필드 회복·용병 고용 가능. 스토리·퀘스트·아케이드 변형 설정은 공격력 강화만
    S.limitedAids = !!story || !ArcadeOpts.isDefault(ao);
    if (!S.arcade) S.mercOffer = S.limitedAids ? [] : at ? (at.mercs || []) : Merc.roll(gPool || POOL, S.me);
    if (gPool && !S.arcade) S.me.pool = S.ai.pool = gPool;   // 패 섞기도 허용 등급에서만
    S.me.clearFirst = S.ai.clearFirst = !story && !!ao.clearFirst;   // 카드 먼저 제거: 양측 공통 규칙
    // 스토리: 내 진영 없음(일반·보스 공통). 상대 진영은 보스전에만 존재
    S.me.noBase = !!story; S.ai.noBase = story?.win === 'wipe';
    S.ai.heroGuard = story?.heroGuard || 0;   // 진영 방어 장수 덮어쓰기 (탑 보스 층)
    S.guardMode = !story;   // 아케이드(AI 상대): 진영 칸에 수비대장 1명 (HR 이하)
    S.me.noActs = S.ai.noActs = !!story;   // 스토리: 마나 가속기·필드 회복 없음 (공격력 강화는 가능)
    S.me.limitedAids = S.ai.limitedAids = S.limitedAids;
    for (const t of ['accel', 'buff', 'fieldheal', 'heal']) $(`act-${t}`)?.classList.toggle('hidden', t === 'buff' ? false : t === 'accel' ? !!story : S.limitedAids);
    $('act-merc')?.classList.toggle('hidden', S.limitedAids);
    $('story-giveup')?.classList.toggle('hidden', !story);
    for (const w of ['me', 'ai']) { $(`${w}-hp`).classList.toggle('hidden', S[w].noBase); $(`${w}-hpbar`).parentElement.classList.toggle('hidden', S[w].noBase); }
    $('game').classList.toggle('story-field', !!story);
    dockStoryBuff(!!story);
    setBattleBg(story?.win === 'ko' ? 'boss' : 'normal', { story, key: story?.bgKey }); preloadHit();
    $('ai-name').textContent = story ? (story.aiName || '적군') : '';   // 아케이드: 이름·아이콘 없음
    primeBattleMedia(story ? 0 : 4);   // 아케이드: 손패 + 덱 앞 4장씩 등장 그림 미리 디코드 (나머지는 뽑을 때 preloadFx)
    selected = null; $('log').innerHTML = ''; fxQueue.length = 0; mrCancel?.(); vidGate = Promise.resolve();
    $('end-screen').classList.add('hidden'); $('start-screen').classList.add('hidden'); renderAutoBtn(); $('game').classList.remove('hidden', 'bfx-final', 'bfx-lose'); fitBoardSoon();
    arcLoad?.step(70);
    if(!S.arcade) initPlayers(S.me, S.ai, S[first]);   // 0턴 배치 상태(불사·회피 등) 지속 턴 기준 = 선공
    if (at) atSetup(at);
    if (fs) {   // 스토리: 양측 카드 전부 필드에 배치 (최대 FIELD_MAX)
      S.holdPassive = [];   // 0턴 패시브 컷인은 UR 등장 컷인 뒤로 미룸 (아래 onEnter 뒤에 재생)
      for (const who of ['me', 'ai']) {
        const p = S[who];
        if (who === 'me' && MP) { p.hand = p.deck.splice(0); continue; }   // 제한 마나: 출전 카드는 손패로, 코스트 내고 소환
        // 보스(bossId·invuln)는 진영 칸 → 필드 5칸과 따로. 보스가 덱 앞 5장 안에 있으면 부하를 1장 더 꺼냄
        const bossIds = who === 'ai' ? [story.bossId, story.rules?.invuln].filter(x => x != null).map(String) : [];
        const nb = p.deck.slice(0, RULES.FIELD_MAX + bossIds.length).filter(c => bossIds.includes(String(c.id))).length;
        const extra = (who === 'ai' && !bossIds.length) ? Math.max(0, p.deck.length - RULES.FIELD_MAX) : 0;   // wipe 전투에 적 6명(CH16 P11 · CH17 P14)
        for (const c of p.deck.splice(0, RULES.FIELD_MAX + nb + extra)) {
          const u = placeUnit(p, c, makeUnit);
          if (who === 'me') S.log.played.add(String(c.id));
          if (who === 'me') storyMeInit(u, c);
          if (who === 'ai' && story.bossId != null && String(c.id) === String(story.bossId) && !p.field.some(x => x.undying)) { u.undying = true; u.boss = true; }
          if (who === 'ai') { const lv = +(story.enemyLevels?.[String(c.id)] || 0); while (u.level < Math.min(lv, RULES.LEVEL_MAX)) levelUpOnce(u); }   // 페이즈 적 시작 레벨 (enemies.levels)
          if (who === 'ai' && (story.rules?.undying || []).map(String).includes(String(c.id))) u.undying = true;   // 불사 적 (피해는 받지만 쓰러지지 않음)
          if (who === 'ai' && story.rules?.invuln != null && String(c.id) === String(story.rules.invuln) && !p.field.some(x => x.noDamage)) { u.undying = true; u.noDamage = true; u.boss = true; }
        }
        p.deck = [];
        p.fieldCap = Math.max(RULES.FIELD_MAX, p.field.length);
      }
      S.reserve = (story.reserve || []).map(c => ({ card: c, cost: 0 }));   // 소환 대기 (챕터 0). cost: 나중에 '마나 100 고정 · 코스트 소환' 설계에서 쓸 자리 (지금은 0 = 무료)
      { const PS = story.rules?.pairShield;   // 챕터 3 밸런스: 조윤하·조윤이가 둘 다 내 필드에 있으면 조윤하 처음 N턴 피해 무효
        const tgt = PS && S.me.field.find(u => String(u.card.id) === String(PS.id));
        if (tgt && S.me.field.some(u => String(u.card.id) === String(PS.with))) { tgt.noDamage = true; tgt.pairShield = PS.turns; S.pairShield = { u: tgt, turns: PS.turns }; log(`🛡️ 자매의 가호: ${tgt.card.name}은(는) ${PS.turns}턴 동안 피해를 입지 않아요.`, 'text-sky-300'); } }
      refreshAll(S.me); refreshAll(S.ai);
      S.kick = story.kickoff ? kickoffGate(story.kickoff !== 'external') : null;   // story.kickoff: [시작하기] 를 눌러야 등장 연출·첫 턴·가이드 시작 (챕터 0)
      const s0 = S, after = (fn, ms) => (s0.kick || Promise.resolve()).then(() => setTimeout(() => { if (S === s0 && !S.over) fn(); }, ms));
      after(() => { for (const w of ['me', 'ai']) for (const u of S[w].field) onEnter(w, u); flushHeldPassives(); }, 400);
      if (story.tutorial) after(async () => { for (let k = 0; k < 50 && (fxQueueRun || fxQueue.length); k++) await sleep(200); if (S === s0 && !S.over) window.VRTutorial?.start(story.tutorial, { force: !!story.tutorialForce }); }, 900);   // 등장 연출이 끝난 뒤 가이드   // 페이즈의 tutorial id → 가이드 (data/tutorials/<id>.json)   // 출전 카드 등장 컷인·이벤트
      if (S.me.leaderSkill) log(`👑 리더 스킬 [${S.me.leaderSkill.name} · ${S.me.leaderSkill.label}]: ${S.me.leaderSkill.text}. 리더가 쓰러지면 해제되고 아군 진영 HP −${Math.round((S.me.leaderSkill.deathPenalty ?? 0.3) * 100)}%`, 'text-amber-300');
      const kill = (story.rules?.mustKill || []).map(String);
      log(story.win === 'ko' ? '👑 보스전: 보스는 진영 안에서 쓰러지지 않아요. 상대 진영 HP를 0으로!' : kill.length ? '👑 보스를 쓰러뜨리면 승리해요.' : '⚔️ 일반전: 상대 카드를 모두 쓰러뜨리세요!', 'text-amber-300');
    }
    if (MP != null) {
      S.me.manaPool = true; S.me.mana = S.me.maxMana = MP;
      const need = (story.mustSummon || []).map(String).filter(id => S.me.hand.some(c => String(c.id) === id));
      S.mustSummon = need.length ? { ids: need, by: story.mustSummonBy > 0 ? story.mustSummonBy | 0 : need.length >= 2 ? 3 : 2 } : null;   // mustSummonBy: 스페셜 스테이지처럼 시트에 정해진 소환 기한(턴)
      $('game').classList.add('story-pool');
      log(`💧 제한 마나 ${MP} · 회복 없음`, 'text-sky-300');
      if (S.mustSummon) log(`📌 필수 카드 ${S.mustSummon.ids.map(id => S.me.hand.find(c => String(c.id) === id)?.name).join('·')}: 내 ${S.mustSummon.by}번째 턴이 끝나기 전에 소환해야 해요.`, 'text-amber-300');
    } else { $('game').classList.remove('story-pool'); S.mustSummon = null; }
    if (!story && !ArcadeOpts.isDefault(ao)) log(`🎛️ 게임 설정: ${ArcadeOpts.summary(ao)}`, 'text-amber-300');
    if (at) log('📖 특강 · 확률 없음', 'text-fuchsia-300');
    if (!fs) log(first === 'me' ? '🪙 동전 던지기: 내가 선공!' : `🪙 동전 던지기: 컴퓨터가 선공! (나는 후공, 시작 손패 +${RULES.SECOND_PLAYER_BONUS_CARDS})`, 'text-emerald-400');
    $('me-order').textContent = first === 'me' ? '선공' : '후공';
    $('ai-order').textContent = first === 'ai' ? '선공' : '후공';
    if (S.kick) { S.turn = 'wait'; render(); }   // 시작 전: 카드는 보이지만 아무 행동 불가
    const vs = S.kick ? null : vsIntro();
    const annStart = () => { const isBossBattle = !!(S?.story && (S.story.win === 'ko' || S.story.bossId || S.story.rules?.mustKill?.length)); annPlay(isBossBattle ? 'boss_appear' : 'battle_start'); };
    if (S.kick) { const s0 = S; S.kick.then(() => { if (S === s0 && !S.over) annStart(); setTimeout(() => { if (S === s0 && !S.over) { startTurn(first); render(); } }, 1200); }); }
    else if (vs) { const s0 = S; S.turn = 'wait'; render(); vs.then(() => { if (S === s0 && !S.over) { annStart(); startTurn(first); render(); } }); }
    else { annStart(); startTurn(first); }
    if (at?.tutorial) { const s0 = S; setTimeout(() => { if (S === s0 && !S.over) window.VRTutorial?.start(at.tutorial, { force: true }); }, 900); }   // 특강 가이드
    arcShown = true;
  } finally {
    // 성공: 전투 화면이 그려진 뒤 페이드아웃 · 실패·중간 종료·예외: 즉시 걷음
    if (arcShown) arcLoad?.done(); else arcLoad?.fail();
  }
}
/** 3-2 VS 인트로 (BFX): 양쪽 대표 카드(리더 → 가장 강한 카드) 0.85초, 탭하면 바로 넘김. 연출 스킵·모션 줄이기면 없음 */
function vsIntro() {
  if (!BFX() || FX_OFF() || REDUCED() || window.TCG_NO_VS || !S.story || S.story?.tutorial || S.tutorial) return null;   // 아케이드는 끔 (사용자 요청), 탑 등 kickoff 없는 스토리 계열만
  const lead = p => { const all = [...p.field.map(u => u.card), ...p.hand, ...p.deck].filter(Boolean); return p.field.find(u => u.isLeader)?.card || all.reduce((a, c) => (!a || (c.power || 0) > (a.power || 0) ? c : a), null); };
  const a = lead(S.me), b = lead(S.ai); if (!a || !b) return null;
  document.getElementById('bfx-vs')?.remove();
  const ov = document.createElement('div'); ov.id = 'bfx-vs'; ov.className = 'bfx-vs'; ov.setAttribute('role', 'button'); ov.setAttribute('aria-label', 'VS 연출 넘기기');
  const side = (c, w) => `<div class="vs-side vs-${w}"><div class="vs-card"><img src="${IMG}${c.id}.webp" alt="" onerror="this.style.visibility='hidden'"></div><b>${escHtml(c.name)}</b><small>${w === 'me' ? '나' : escHtml(S.ai.name || '상대')}</small></div>`;
  ov.innerHTML = `${side(a, 'me')}<div class="vs-mark">VS</div>${side(b, 'ai')}`;
  document.body.appendChild(ov);
  try { playSe(7); } catch {}
  return new Promise(res => { let done = false; const end = () => { if (done) return; done = true; ov.classList.add('vs-out'); setTimeout(() => ov.remove(), 160); res(); }; ov.addEventListener('pointerdown', end); setTimeout(end, 850); });
}

/** 스토리 내 카드 전투 준비: 리더 표시 · 시작 레벨 · 시작 MP (필드 시작이든 소환이든 공통) */
function storyMeInit(u, c) {
  const story = S.story, p = S.me; if (!story) return;
  if (story.leader && c.uid && c.uid === story.leader.uid && !p.field.some(x => x !== u && x.isLeader)) { u.isLeader = true; p.leaderSkill = story.leader; }
  const lv = +(story.meLevels?.[String(c.id)] || 0); while (u.level < Math.min(lv, RULES.LEVEL_MAX)) levelUpOnce(u); if (story.fullMp) u.mp = u.maxMp;   // 챕터 0: 내 카드 시작 레벨(party.battleLevels) · 시작 MP 가득
}
/** 제한 마나: 남은 필수 카드 (아직 소환 안 함) */
const mustLeft = () => S?.mustSummon ? S.mustSummon.ids.filter(id => !S.log.played.has(id)) : [];
/** 제한 마나: 손패에서 지금 낼 수 있는 카드 */
const affordable = () => (S.me.hand || []).filter(c => { try { return canSummon(c, S.me, S.ai).ok; } catch { return false; } });

// Awakening hands control directly to the player, without turn-start passives.
function awakenPlayerControl() {
  S.turn = 'me'; S.meActed = false; S.undo = null;
  S.me.field.forEach(u => u.canAttack = true);
  selected = null; fastForward = false;
  S.busy = !!(S.awakenPresenting || S.awakenAiPending);
  render();
}
function startTurn(who) {
  if (S?.arcade) { turnScroll(who); for(const e of S.arcade.begin(who)) if(e.type!=='dealt')onEngine(e); render(); if(checkEnd())return; if(who==='me'){ if(myTurnsLeft()===1) lastTurnToast(); else if(S.myTurns>1) annPlay('your_turn'); } if(S.rt) { S.rt.updateHud(); if(who==='ai') S.rt.drainQueue(); else S.meActed=false; return; } if(who==='ai')aiTurn(); else { S.meActed=false; if(autoActive())setTimeout(autoTurn,AI_DELAY()); } return; }
  if (S.awakenPause) { awakenPlayerControl(); return; }
  turnScroll(who);
  const p = S[who];
  S.turn = who; if (who === S.first) S.turnNo++; S.totalTurns++;
  if (S.pairShield && S.turnNo > S.pairShield.turns) { const u = S.pairShield.u; S.pairShield = null; u.noDamage = false; delete u.pairShield; log(`🛡️ 자매의 가호가 사라졌다: ${u.card.name}`, 'text-zinc-400'); }
  if (S.story?.rules && storyTurnRules(who)) return true;
  p.ownTurns = (p.ownTurns || 0) + 1;   // 수비대장 교체 대기(내 턴 기준)
  if (who === 'me') joinAllyCheck();
  if (who === 'me') { S.meActed = false; S.myTurns++; setTimeout(() => TUT('turn_start', { turn: S.turnNo }), 50); if (myTurnsLeft() === 1) lastTurnToast(); else if (S.myTurns > 1) annPlay('your_turn'); }
  clearBuff(opp(who));                   // 지난 턴 강화 해제
  const bonus = refillMana(p);
  { const b = who === 'me' && +(S.at?.bonus?.[S.myTurns] || 0); if (b) { p.mana += b; log(`📖 특강 보너스 마나 +${b}`, 'text-sky-300'); } }
  if (bonus) { log(`${p.name}: 처치 보너스 마나 +${bonus}`, 'text-sky-300'); if (who === 'me') floatText(`${ic('mana')} +${bonus}`, 'text-sky-300', 'me', true); }
  if (S.story) { /* 스토리: 드로우 없음 */ } else if (p.deck.length) p.hand.push(p.deck.shift()); else log(`${p.name}: 덱이 비어 드로우를 건너뛰어요.`, 'text-zinc-500');
  p.field.forEach(u => u.canAttack = true);
  turnStart(p);                           // 쿨타임·MP 회복, 턴 시작 패시브, 마비/혼란/교란 처리
  render();
  if (checkEnd()) return;
  if (who === 'ai') aiTurn();
  else if (autoActive()) setTimeout(autoTurn, AI_DELAY());
}

function arcadeRun(who,a) {
  const r=S.arcade.act(a,who); if(S?.rt && who==='me' && !S.rt.replaying) { if (a.k==='skill' && S.rt.sentSkill) S.rt.sentSkill=null; else S.rt.sendAction(a); }   // 실시간: 스킬은 연출(MR 영상) 전에 이미 서버로 보냄 → 여기서 다시 보내지 않음
  for(const e of r.events||[])if(e.type!=='dealt')onEngine(e); return r;
}
function arcadeSimple(who,a) {
  const held=!S.holdPassive&&['summon','guard'].includes(a.k);if(held)S.holdPassive=[];
  try {const r=arcadeRun(who,a);if(who==='me')S.meActed=true;selected=null;render();if(r.u)onEnter(who,r.u);checkEnd();return r;}
  catch(e){if(!/^(illegal|invalid) arcade/.test(e.message))throw e;return {ok:false,reason:'지금은 사용할 수 없어요'};}
  finally{if(held)flushHeldPassives();}
}
async function arcadeAiTurn() {
 const battle=S; S.busy=true; render();
 try { for(const a of S.arcade.plan()) { if(S!==battle||S.over)break; await (typeof cutsceneWait==='function'?cutsceneWait():vidWait());
   const u=S.ai.field[a.i];
   if(a.k==='atk')await attack('ai',u,a.t<0?null:S.me.field[a.t]);
   else if(a.k==='skill')await castSkill('ai',u,u.sk.find(s=>s.name===a.s));
   else arcadeSimple('ai',a);
   await sleep(AI_DELAY());
 } } catch(e){reportError('arcadeAi',e);} finally { if(S===battle){S.busy=false;fastForward=false;render();if(!checkEnd()&&S.arcade.nextWho)startTurn(S.arcade.nextWho);} }   // 2026-12-17: AI 턴 중 탭 빨리감기가 턴이 끝나도 안 풀려 다음 턴 등장 컷인이 계속 생략되던 문제
}
function useAction(who, type) {
  if(S?.arcade)return arcadeSimple(who,{k:'action',name:type});
  const p = S[who], r = doAction(type, p);
  if (!r.ok) return r;
  if (who === 'me' && type === 'buff') noteAct('buff');
  if (who === 'me') S.undo = null;
  const a = ACTIONS[type];
  const detail = type === 'accel' ? `다음 턴부터 매 턴 마나 +${r.n * RULES.ACCEL_BONUS} (${r.n}/${RULES.ACCEL_MAX})` : type === 'shuffle' ? `전체 카드에서 새 카드 ${r.n}장` : type === 'heal' ? `진영 HP +${fmt(r.healed)}` : type === 'fieldheal' ? `필드 ${r.n}장 HP 총 +${fmt(r.healed)}` : `필드 ${r.n}장 이번 턴 ATK +${Math.round(RULES.BUFF_RATIO * 100)}%`;
  log(`${p.name}: ${a.icon} ${a.label} (마나 ${a.cost()}) — ${detail}`, 'text-violet-300');
  if (type === 'heal') floatText(`+${fmt(r.healed)}`, 'text-emerald-300', who === 'me' ? 'me' : 'ai');
  if (type === 'fieldheal') floatText(`${ic('heal')} +${fmt(r.healed)}`, 'text-emerald-300', who, true);
  if (type === 'buff') floatText(`${ic('atk')} ATK +${Math.round(RULES.BUFF_RATIO * 100)}%`, 'text-violet-300', who, true);
  render();
  if (who === 'me') TUT('action_used', { type });   // 튜토리얼: 공격력 UP 등
  return r;
}

function equipItem(who, unit, type) {
  if(S?.arcade)return arcadeSimple(who,{k:'equip',i:S[who].field.indexOf(unit),item:type});
  const p = S[who], r = equip(type, unit, p);
  if (!r.ok) return r;
  if (who === 'me') S.undo = null;
  const it = ITEMS[type];
  if (who === 'me') setTimeout(() => TUT('equipped', { type }), 0);
  log(`${p.name}: ${unit.card.name}에게 ${it.icon} ${it.label} 장착 (마나 ${it.cost()}) — ${type === 'weapon' ? 'ATK' : 'HP'} +${fmt(r.d)}`, 'text-amber-200');
  render();
  return r;
}

function opp(who) { return who === 'me' ? S.ai : S.me; }

function noteAct(k, extra = {}) {
  if (!S?.directLog || S.view || S.over) return;   // 끝난 뒤 행동은 기록 안 함 (서버 재계산에서 tampered 방지)
  const row = { t: S.myTurns | 0, k };
  for (const [key, value] of Object.entries(extra)) if (value != null) row[key] = value;
  S.directLog.push(row);
}
function summon(who, card) {
  if(S?.arcade)return arcadeSimple(who,{k:'summon',id:String(card.id)});
  const p = S[who], check = canSummon(card, p, opp(who));
  if (!check.ok) return check;
  if (who === 'me') { noteAct('summon', { id: String(card.id) }); S.awakenPause = false; S.meActed = true; }
  p.mana -= card.cost;
  p.hand.splice(p.hand.indexOf(card), 1);
  log(`${p.name}: ${card.name} 소환 (코스트 ${card.cost})`);
  const wasPlayed = S.log.played.has(String(card.id));
  if (who === 'me' && S.story) S.log.played.add(String(card.id));   // 스토리: 참전 카드 기록 (EXP 지급용)
  const ownHold = !S.holdPassive; if (ownHold) S.holdPassive = [];   // 소환 패시브 컷인은 등장 컷인 뒤로 (등장 컷인이 패시브 스킬 이미지를 덮어 프로필이 보이던 문제)
  const u = placeUnit(p, card, makeUnit, true);   // 새로 소환한 카드는 필드 맨 앞
  if (who === 'me' && S.story?.awaken && String(card.id) === String(S.story.awaken.on)) S.seenAwaken = true;   // 서버는 소환 직후 checkEnd 에서 봄 → 소환 즉시 '나왔음' 표시
  if (who === 'me' && p.manaPool) { storyMeInit(u, card); refreshAll(p); }
  if (who === 'me' && S.at) { atLevel(u); refreshAll(p); }
  if (who === 'me') TUT('summoned', { id: String(card.id) });   // 튜토리얼: 손패 소환
  playSe(card.grade === 'MYTHIC RARE' || card.grade === 'LEGENDARY RARE' ? 6 : card.grade === 'ULTRA RARE' ? 5 : 2);
  render();
  onEnter(who, u); if (ownHold) flushHeldPassives();
  if (who === 'me' && !S.view && !S.over) { const must = (S.mustSummon?.ids || []).includes(String(card.id)); if (!must) { S.undo = { u, card, cost: card.cost, wasPlayed, sig: undoSig() }; } }
  return { ok: true };
}
/** 같은 턴 소환 무르기: 소환 직후 상태 서명 (마나·양측 HP/상태·필드 구성). 소환 뒤 무엇이든 바뀌면(패시브·버프 발동, 공격, 스킬 등) 무르기 불가 */
function undoSig() {
  const f = p => p.field.map(x => `${x.uid}:${x.hp}:${x.maxHp}:${x.atk ?? ''}:${x.def ?? ''}:${JSON.stringify(x.st || {}, (k, v) => k && v && typeof v === 'object' && v.uid != null ? `u${v.uid}` : v)}`).join('|');
  return [S.me.mana, S.me.hp, S.ai.hp, S.me.hand.length, f(S.me), f(S.ai), S.turnNo].join('#');
}
function canUndoSummon(unit) {
  if(S?.arcade)return !S.busy&&!S.over&&S.arcade.canUndo(unit);
  const d = S?.undo;
  if (!d || d.u !== unit || S.view || S.over || S.busy || S.turn !== 'me') return false;
  if (unit.boss || unit.guard || !S.me.field.includes(unit)) return false;
  if (undoSig() !== d.sig) { S.undo = null; return false; }
  return true;
}
/** ↩ 회수 (무료): 이번 턴에 소환하고 아무것도 안 한 카드를 손패로, 마나 전액 환불 */
function undoSummon(unit) {
  if(S?.arcade)return arcadeSimple('me',{k:'undo',i:S.me.field.indexOf(unit)});
  if (!canUndoSummon(unit)) return { ok: false };
  noteAct('undo', { id: String(unit.card.id) });
  const d = S.undo; S.undo = null;
  S.me.field = S.me.field.filter(x => x !== unit);
  S.me.hand.push(d.card);
  S.me.mana += d.cost;
  if (!d.wasPlayed) S.log.played.delete(String(d.card.id));   // EXP 지급 대상에서 제외
  (S.undoneIds ||= new Set()).add(String(d.card.id));          // 다시 소환해도 등장 컷인 중복 X
  if (selected === unit.uid) selected = null;
  refreshAll(S.me);
  log(`나: ${d.card.name} 소환 취소 (마나 +${d.cost})`, 'text-sky-300');
  render();
  return { ok: true };
}

// ===== 아케이드 수비대장 =====
/** 손패 → 진영 칸 배치 (소환과 같은 코스트, 턴 소모 없음). HR 이하, 진영 칸이 비어 있을 때만 */
function canGuard(card, p) {
  if (!S?.guardMode) return { ok: false, reason: '아케이드 전용' };
  if (!GUARD_GRADES.has(card.grade)) return { ok: false, reason: '수비대장은 HR 이하만 가능' };
  if (guardOf(p)) return { ok: false, reason: '이미 수비대장이 있어요' };
  if (card.cost > p.mana) return { ok: false, reason: `마나가 부족해요 (${p.mana}/${card.cost})` };
  return { ok: true };
}
function setGuard(u, p) { u.guard = u.boss = u.undying = true; u.guardAt = p.ownTurns || 0; if (u.hp < 1) u.hp = 1; }
function clearGuard(u) { u.guard = u.boss = u.undying = false; delete u.guardAt; }
function placeGuard(who, card) {
  if(S?.arcade)return arcadeSimple(who,{k:'guard',id:String(card.id)});
  const p = S[who], check = canGuard(card, p);
  if (!check.ok) return check;
  if (who === 'me') { S.awakenPause = false; S.meActed = true; }
  p.mana -= card.cost;
  p.hand.splice(p.hand.indexOf(card), 1);
  const ownHold = !S.holdPassive; if (ownHold) S.holdPassive = [];
  const u = placeUnit(p, card, makeUnit);
  setGuard(u, p); refreshAll(p);
  if (who === 'me' && S.at) atLevel(u);
  log(`${p.name}: ${card.name} 수비대장 배치 (코스트 ${card.cost})`, 'text-amber-300');
  if (who === 'me') TUT('guard_set', { id: String(card.id) });
  playSe(2); render(); onEnter(who, u); if (ownHold) flushHeldPassives();
  return { ok: true };
}
/** PvP 보스리그 전투 화면 (엔진 pvp-core 가 진행 · 진영 HP 있음) */
const bossView = () => !!(S?.view && !S.ai?.noBase);
/** 교체할 수 있는 카드(HR 이하 · 살아 있음)가 필드에 있는지 — 없으면 교체 안내를 숨김 */
const guardSwapPool = p => p.field.filter(f => !f.guard && f.hp > 0 && GUARD_GRADES.has((f.base || f.card).grade));
/** 교체까지 남은 내 턴 수 (0 = 지금 가능) */
const guardWait = (g, p) => Math.max(0, GUARD_SWAP_TURNS - ((p.ownTurns || 0) - (g.guardAt || 0)));
function canSwapGuard(p, g, f) {
  if (!(S?.guardMode || bossView()) || !g?.guard || !f || f.guard || f.hp <= 0 || !p.field.includes(f)) return { ok: false, reason: '' };
  const w = guardWait(g, p); if (w) return { ok: false, reason: `수비대장 교체는 ${w}턴 뒤에 가능해요` };
  if (!GUARD_GRADES.has((f.base || f.card).grade)) return { ok: false, reason: '수비대장은 HR 이하만 가능' };
  if (f.st?.para) return { ok: false, reason: '마비 상태에서는 교체할 수 없어요' };
  return { ok: true };
}
/** 수비대장 ↔ 필드 카드 교체: 턴 소모. 빠진 수비대장은 그 자리(필드)로 */
function swapGuard(who, g, f) {
  if(S?.arcade){const r=arcadeSimple(who,{k:'swap',g:S[who].field.indexOf(g),f:S[who].field.indexOf(f)});if(r.ok&&who==='me'&&!S.over)startTurn(S.arcade.nextWho);return {...r,view:true};}
  const p = S[who], r = canSwapGuard(p, g, f); if (!r.ok) return r;
  if (S.view) { if (who === 'me' && S.view.ask) S.view.ask({ k: 'swap', g: S.view.A0.indexOf(g), f: S.view.A0.indexOf(f) }); return { ok: true, view: true }; }   // 보스리그: 엔진에 입력만 (엔진이 교체 후 턴 종료)
  const i = p.field.indexOf(f), j = p.field.indexOf(g);
  p.field[i] = g; p.field[j] = f;
  clearGuard(g); setGuard(f, p); refreshAll(p);
  log(`${p.name}: 수비대장 교체 ${g.card.name} → ${f.card.name} (턴 종료)`, 'text-amber-300');
  if (who === 'me') TUT('guard_swapped', { id: String(f.card.id) });
  playSe(4); render();
  return { ok: true };
}
/** AI: 진영 칸이 비면 HR 이하 중 가장 강한 카드 배치 */
function aiPickGuard(ai) {
  if (!S.guardMode || guardOf(ai)) return null;
  return ai.hand.filter(c => canGuard(c, ai).ok).sort((a, b) => b.power - a.power)[0] || null;
}
/** AI: 수비대장 HP 30% 미만이면 필드의 더 튼튼한 HR 이하 카드와 교체 (턴 소모) */
function aiPickGuardSwap(ai) {
  const g = guardOf(ai); if (!g || g.hp >= g.maxHp * 0.3) return null;
  return ai.field.filter(f => f !== g && canSwapGuard(ai, g, f).ok && f.hp > g.hp * 2).sort((a, b) => b.hp - a.hp)[0] || null;
}

function doSacrifice(who, unit) {
  if(S?.arcade)return arcadeSimple(who,{k:'sacrifice',i:S[who].field.indexOf(unit)});
  const p = S[who], r = sacrifice(unit, p);
  if (!r.ok) return r;
  if (selected === unit.uid) selected = null;
  log(`${p.name}: ${unit.card.name} 희생 — 마나 +${r.gain}`, 'text-rose-300');
  if (who === 'me') TUT('sacrificed', { id: String(unit.card.id) });
  floatText(`${ic('bleed')} 마나 +${r.gain}`, 'text-sky-300', who, true);
  render();
  return r;
}

function recall(who, unit) {
  if(S?.arcade)return arcadeSimple(who,{k:'recall',i:S[who].field.indexOf(unit)});
  const p = S[who], check = S.story ? { ok: false, cost: 0, reason: '스토리 불가' } : canRecall(unit, p);
  if (!check.ok || !p.field.includes(unit)) return check;
  p.mana -= check.cost;
  p.field = p.field.filter(u => u !== unit);
  p.hand.push(unit.base);               // 원본 카드로 복귀: HP·레벨·XP·아이템 초기화
  if (selected === unit.uid) selected = null;
  refreshAll(p);
  log(`${p.name}: ${unit.card.name} 회수 (마나 ${check.cost}) — 레벨·아이템 초기화`, 'text-sky-300');
  if (who === 'me') TUT('recalled', { id: String(unit.card.id) });
  render();
  return { ok: true };
}

async function attackAll() {
  if (S?.view) {   // 화면 전투(토벌·PvP·구역 전쟁): 공격 가능한 내 카드가 차례로 공격 → 행동마다 기록(raid_log 재생 검증)
    if (!S.view.ask || S.turn !== 'me' || S.over || S.busy || !batchAttackReady(S.me, S.ai)) return;
    S.view.batch = S.me.field.filter(u => u.canAttack && u.hp > 0).map(u => u);
    log(`일괄 공격! (${S.view.batch.length}장)`, 'text-emerald-400');
    S.view.nextBatch?.(); return;
  }
  if (S.turn !== 'me' || S.over || S.busy) return;
  const ready = S.me.field.filter(u => u.canAttack && u.hp > 0);
  if (!ready.length) return;
  S.awakenPause = false;
  S.busy = true; selected = null; render();
  log(`일괄 공격! (${ready.length}장)`, 'text-emerald-400');
  try {
    for (const u of ready) {
      if (S.over || S.awakenPause) break;
      await passiveWait(); await vidWait();   // 앞 공격에서 뜬 패시브 컷인(부활 등)이 끝난 뒤 다음 공격
      if (typeof cutsceneWait === 'function') await cutsceneWait();
      if (S.over || !S.me.field.includes(u) || !u.canAttack || u.hp <= 0) continue;
      const t = batchTarget(u, S.me, S.ai, manualBatchFocus());   // 지정 타깃 우선 (AUTO 중엔 null → 기존대로)
      if (t === undefined) continue;          // 공격할 수 있는 대상 없음 (첫 턴 등)
      await attack('me', u, t, true);
      await sleep(fxMs(60));
    }
  } catch (err) { reportError('attackAll', err); }
  resetAnim();
  S.busy = false; fastForward = false;
  if (S.awakenPause) awakenPlayerControl(); else render();
}

function setStartLabel(t) { const b = $('start-btn'), l = b?.querySelector('.main-banner-title'); if (l) l.textContent = t; else if (b) b.textContent = t; }
function renderSkipBtn() {
  const m = $('main-skip'); if (m) { m.textContent = skipFx ? 'ON' : 'OFF'; m.setAttribute('aria-checked', String(skipFx)); m.classList.toggle('on', skipFx); }
  const b = $('fx-skip');
  b.innerHTML = skipFx ? `${ic('skip', { alt: '스킵' }) || '⏩'} 스킵 ON` : `${ic('opening', { alt: '' })} 연출`;
  b.classList.toggle('border-amber-400', skipFx); b.classList.toggle('text-amber-300', skipFx);
}

// ===== 공격 연출 =====
const REDUCED = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const FX_SPEED = 0.4; // 공격·피격·사망 연출 2.5배속 (2026-11-03: 0.5 → 0.4, 약 20% 빠르게). 컷인은 cutinMs로 원래 속도 유지
initStatusFx({ off: () => !!(window.TCG_FAST || SWEEPING()), quick: () => !!(skipFx || fastForward) });
const fxMs = ms => (FX_OFF() ? 0 : REDUCED() ? Math.round(ms * 0.3 * FX_SPEED) : Math.round(ms * FX_SPEED));
const cutinMs = ms => (FX_OFF() ? 0 : REDUCED() ? Math.round(ms * 0.3) : ms);
const unitEl = (who, u) => document.querySelector(`#${who}-field [data-uid="${u.uid}"], #${who}-boss [data-uid="${u.uid}"]`);
/** 아케이드 전투(스토리·PvP 아님): 화면(손패·조작판)은 고정하고 전장 상자(#field-box)만 움직임.
 *  전장이 상자보다 크면 상자 안에서 스크롤, 다 들어가면 위·아래로 살짝 미끄러짐(--pan). 페이지 자체는 스크롤하지 않음 */
/** PC(768px 이상)만 전장만 움직임. 모바일은 예전처럼 페이지 전체 스크롤 (T162) */
const arcadeField = () => { const g = $('game'); return !!(g && innerWidth >= 768 && BFX() && !g.classList.contains('story-field') && !g.classList.contains('hidden')); };
const fieldOver = fb => fb.scrollHeight - fb.clientHeight > 4;
const fieldPan = (px) => { const fb = $('field-box'); if (fb) fb.style.setProperty('--pan', px + 'px'); };
/** 전장을 기본 구도로 되돌림: 넘칠 땐 내 쪽(맨 아래)·상대 턴은 위, 다 보이면 제자리 */
function fieldSettle(side = 'me') {
  const fb = $('field-box'); if (!fb) return;
  fieldPan(0);
  if (fieldOver(fb)) { try { fb.scrollTo({ top: side === 'me' ? fb.scrollHeight : 0, behavior: REDUCED() ? 'auto' : 'smooth' }); } catch {} }
}
/** 턴이 바뀔 때만: 내 턴 = 내 진영 칸(필드) 쪽, 상대 턴 = 상대 진영 칸 쪽으로 부드럽게 스크롤. 화면이 다 보이면 안 움직임 */
function turnScroll(who) {
  peekReset();
  if (window.TCG_FAST) return;
  if (arcadeField()) { setTimeout(() => { try { fieldSettle(who === 'me' ? 'me' : 'ai'); } catch {} }, 60); return; }
  if (document.documentElement.scrollHeight <= window.innerHeight + 40) return;
  if (who === 'me') return scrollBottom();   // 내 턴·상대 공격 = 맨 아래 (내 덱·손패)
  const el = who === 'me' ? $('me-field') : (!$('ai-boss').classList.contains('hidden') ? $('ai-boss') : $('ai-field'));
  setTimeout(() => { try { el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: who === 'me' ? 'center' : 'start' }); } catch {} }, 60);
}
/** 맨 아래(내 덱·손패)로 부드럽게. 단계가 바뀔 때만 호출 */
function scrollBottom() {
  if (window.TCG_FAST) return;
  if (arcadeField()) { fieldSettle('me'); return; }
  if (document.documentElement.scrollHeight <= window.innerHeight + 40) return;
  setTimeout(() => { try { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: REDUCED() ? 'auto' : 'smooth' }); } catch {} }, 60);
}
/** 진영 = 둥근 진영 칸 (보이면). 진영 피해·회복 연출은 진영 칸에, 없으면 위/아래 정보 상자 */
const heroEl = who => {   // 진영 칸: 동그라미가 안 보이면(빈 수비대장 = 얇은 칸) 칸 자체를 목표로 (0×0 → 화면 위쪽으로 돌진하던 문제)
  const b = $(`${who}-boss`); if (!(S && !S[who]?.noBase && b && !b.classList.contains('hidden'))) return $(`${who}-hero`);
  const ring = b.querySelector('.base-ring'); if (ring && ring.getClientRects().length && ring.getBoundingClientRect().width) return ring;
  return b.querySelector('.base-unit') || b;
};
/** 진영 칸 아래 진영 HP 바 */
const baseHpBar = p => { const pct = p.maxHp ? Math.max(0, Math.min(100, p.hp / p.maxHp * 100)) : 0; return `<div class="base-hp" title="진영 HP ${p.hp}/${p.maxHp}"><div class="base-hp-fill" style="width:${pct}%"></div><span>${fmt(Math.max(0, p.hp))}</span></div>`; };

// ===== 아이콘 (js/icons.js) =====
const ic = (n, o) => window.VRIcon?.icon(n, o) || '';
const icOf = d => (d?.img && ic(d.img)) || d?.icon || '';   // 데이터(ELEMENTS·STATUS·ACTIONS·ITEMS)의 img 가 있으면 그림, 없으면 이모지
const escHtml = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 타격 스프라이트: kind 'impact'(일반 타격) | 'blood'(속성 유리·스킬 피해). 대상 카드 위에 확대+페이드. 스킬 컷인(data/fx)과 별개 */
const HIT_IMG = { impact: 'img/ui/hit_impact.webp', blood: 'img/ui/hit_blood.webp' };
/** 양쪽 모두 피격 대상을 먼저 보여 줌: 타격 '전에' 상대 쪽으로 스크롤하고 멈춘 뒤 연출 (연출은 화면 좌표로 그려서, 타격 중에 스크롤하면 이펙트·숫자가 엉뚱한 곳에 남음)
 *  마지막 타격 0.9초 뒤 + 전투 동작 끝나면 맨 아래로 (일괄공격·연쇄 스킬 중엔 위에 머묾) */
let peekOn = false, peekT = 0;
const peekOk = el => !!(el && !window.TCG_FAST && S && !S.over && el.isConnected && el.closest('#ai-field, #ai-boss, #me-field, #me-boss, #ai-hero, #me-hero') && (arcadeField() || document.documentElement.scrollHeight > window.innerHeight + 40));
function peekArm() {
  clearTimeout(peekT);
  const back = () => { if (S?.busy && !S.over && S.turn === 'me') { peekT = setTimeout(back, 300); return; }
    peekOn = false; panDir = 0; if (S && !S.over && S.turn === 'me') scrollBottom(); else if (arcadeField()) fieldPan(0); };
  peekT = setTimeout(back, 900);
}
/** 아케이드: 손패·조작판은 그대로 두고 전장만 맞은 쪽으로 이동 (공격 = 위(상대) 쪽, 피격 = 아래(내) 쪽) */
let panDir = 0;
async function fieldPeek(el) {
  const fb = $('field-box'); if (!fb) return;
  const mine = !!el.closest('#me-field, #me-boss, #me-hero');
  if (fieldOver(fb)) {
    const r = el.getBoundingClientRect(), fr = fb.getBoundingClientRect();
    const inView = r.top >= fr.top + 6 && r.bottom <= fr.bottom - 6;
    if (!inView) {
    peekArm(); fieldPan(0);
    peekOn = true;
    const top = Math.max(0, fb.scrollTop + (r.top - fr.top) - Math.max(6, (fr.height - r.height) / 2));
    try { fb.scrollTo({ top, behavior: REDUCED() ? 'auto' : 'smooth' }); } catch {}
    await new Promise(res => setTimeout(res, REDUCED() ? 30 : 380));
    return;
    }
  }
  const dir = mine ? -1 : 1;   // 상대 쪽을 보면 전장이 아래로, 내 쪽을 보면 위로 살짝
  const same = peekOn && panDir === dir;
  peekArm(); peekOn = true; panDir = dir;
  if (same) return;
  fieldPan(REDUCED() ? 0 : dir * 9);
  await new Promise(res => setTimeout(res, REDUCED() ? 30 : 200));
}
async function peekBefore(el) {
  if (!peekOk(el)) return;
  if (arcadeField()) return fieldPeek(el);
  const r = el.getBoundingClientRect(), dockTop = $('me-dock')?.getBoundingClientRect().top;
  // 아래 고정 패널을 제외한 실제 전장에 피격 대상을 맞춤 (상대 공격도 동일).
  const bottom = Number.isFinite(dockTop) && dockTop > 0 ? Math.min(window.innerHeight, dockTop) : window.innerHeight * 0.6;
  const inView = r.top >= 12 && r.bottom <= bottom - 12;
  if (el.closest('#me-dock')) return;
  if (!peekOn && inView) return;   // 이미 보이면 안 움직임
  peekArm();
  if (inView) return;
  peekOn = true;
  const top = Math.max(0, (window.scrollY || 0) + r.top - (12 + Math.max(0, (bottom - 24 - r.height) / 2)));
  try { window.scrollTo({ top, behavior: REDUCED() ? 'auto' : 'smooth' }); } catch {}
  await new Promise(res => setTimeout(res, REDUCED() ? 30 : 380));   // 스크롤이 멈춘 뒤 타격 연출
}
/** 타격 때: 위에 올라가 있으면 복귀 타이머만 연장 (스크롤 안 함) */
function peekHold(el) { if (peekOn && peekOk(el)) peekArm(); }
function peekReset() { clearTimeout(peekT); peekOn = false; panDir = 0; }
/** 연출 위치 읽기: 한 번 재면 지금 실행 중인 코드가 끝날 때까지(또는 render 전까지) 전장 카드 위치를 재사용.
 *  여러 장을 한꺼번에 때리는 스킬에서 대상마다 '이펙트 붙이기 → 다음 대상 위치 읽기'가 반복되면
 *  읽을 때마다 화면 전체 스타일·배치를 다시 계산해서(카드가 많을수록 오래) 아이폰에서 끊겼음. */
let fxRects = null;
const FX_BOARD = '#ai-field [data-uid], #me-field [data-uid], #ai-boss [data-uid], #me-boss [data-uid], #ai-boss .base-ring, #me-boss .base-ring, #ai-hero, #me-hero';
function fxRectReset() { fxRects = null; }
function fxRect(el) {
  if (fxRects?.has(el)) return fxRects.get(el);
  if (!fxRects) { fxRects = new Map(); queueMicrotask(fxRectReset); }
  const r = el.getBoundingClientRect(); fxRects.set(el, r);
  if (!fxRects.__board) { fxRects.__board = true; for (const x of document.querySelectorAll(FX_BOARD)) if (!fxRects.has(x)) fxRects.set(x, x.getBoundingClientRect()); }   // 한 번 계산한 김에 전장 전체를 같이 재 둠
  return r;
}
if (typeof window.addEventListener === 'function') { window.addEventListener('scroll', fxRectReset, { passive: true }); window.addEventListener('resize', fxRectReset); }
window.VRFxRect = fxRect;
/** 애니메이션 클래스 다시 시작: 안 붙어 있으면 바로 붙임(강제 재계산 없음), 이미 붙어 있으면 떼고 다음 프레임에 붙임 */
function restartCls(el, ...cls) {
  if (!el) return;
  if (!cls.some(c => el.classList.contains(c))) { el.classList.add(...cls); return; }
  el.classList.remove(...cls); requestAnimationFrame(() => { if (el.isConnected) el.classList.add(...cls); });
}
window.VRRestartCls = restartCls;
/** body:has(...) 대신 body 클래스. body 에 :has 가 걸려 있으면 전투 중 DOM 이 바뀔 때마다(타격 숫자·섬광 등)
 *  body 와 그 아래 전체 스타일을 다시 계산해서 카드가 많을수록 끊김. 클래스는 같은 프레임 안(마이크로태스크)에 맞춰짐. */
(function bodyStateSync() {
  try {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function' || !document.body) return;
    const b = document.body, g = document.getElementById('game');
    const syncGame = () => { b.classList.toggle('vr-battle-on', !!g && !g.classList.contains('hidden')); b.classList.toggle('vr-bfx-final', !!g && g.classList.contains('bfx-final')); };
    const syncStory = () => {
      const scr = document.getElementById('story-screen'), pop = document.getElementById('story-pop');
      const dlg = !!document.getElementById('story-dlg'), pick = !!(scr?.querySelector('.story-deckpick') || pop?.querySelector('.story-deckpick'));
      b.classList.toggle('vr-story-dlg', dlg); b.classList.toggle('vr-story-focus', dlg || pick);
      b.classList.toggle('vr-gr-forced', !!(scr?.querySelector('.gr-forced') || pop?.querySelector('.gr-forced')));
    };
    if (g) new MutationObserver(syncGame).observe(g, { attributes: true, attributeFilter: ['class'] });
    const fxOnly = t => !!(t?.closest?.('#game, #fx-host, #ios-hit-layer, #stfx-layer'));   // 전투·연출 안쪽 변화는 이야기 화면과 무관
    new MutationObserver(recs => { if (!recs.every(r => fxOnly(r.target))) syncStory(); }).observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });   // 강제 영입은 class 로 붙음
    syncGame(); syncStory();
  } catch {}
})();
// iOS: 충돌은 화면 전체가 아니라 작은 고정 레이어 안에서만. DOM은 재사용하며 동시 효과 수를 제한.
// body 직계에 효과를 매번 붙였다 떼면 :has()/형제 선택자가 전장까지 다시 계산하게 만듦.
const iosHitPools = new Map();
/** 타격마다 생겼다 사라지는 효과(숫자·입자·스프라이트)는 body 직계가 아니라 이 상자 안에 — 위치·쌓임 순서는 그대로(스타일 없는 상자) */
function fxHost() { let h = document.getElementById('fx-host'); if (!h) { h = document.createElement('div'); h.id = 'fx-host'; h.setAttribute('aria-hidden', 'true'); document.body.appendChild(h); } return h; }
function iosHitPool(kind) {
  let root = document.getElementById('ios-hit-layer');
  if (!root) { root = document.createElement('div'); root.id = 'ios-hit-layer'; root.setAttribute('aria-hidden', 'true'); document.body.appendChild(root); }
  let pool = iosHitPools.get(kind);
  if (!pool) {
    pool = { next: 0, slots: [] }; iosHitPools.set(kind, pool);
    for (let i = 0; i < (kind === 'impact' ? 6 : kind === 'flash' ? 4 : 3); i++) {
      const outer = document.createElement('div'); outer.className = 'ios-hit-slot'; outer.hidden = true;
      const inner = document.createElement(kind === 'impact' ? 'img' : 'div'); inner.className = 'ios-hit-' + kind;
      if (kind === 'impact') { inner.src = HIT_IMG.impact; inner.alt = ''; } else if (kind === 'crit') inner.textContent = 'CRIT';
      outer.appendChild(inner); root.appendChild(outer); pool.slots.push({ outer, inner, anim: null });
    }
  }
  return pool;
}
function iosHitFx(el, kind = 'impact') {
  const r = fxRect(el); if (!r.width) return;
  const pk = kind === 'crit' || kind === 'flash' ? kind : 'impact', pool = iosHitPool(pk);
  const slot = pool.slots.find(s => !s.anim) || pool.slots[pool.next++ % pool.slots.length];
  if (slot.anim) { slot.anim.onfinish = null; slot.anim.cancel(); }
  const { outer, inner } = slot, crit = pk === 'crit', flash = pk === 'flash';
  const size = Math.round(Math.min(crit ? 170 : 128, Math.max(r.width, r.height) * (crit ? 1.25 : 1.1)));
  outer.style.cssText = flash ? `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px`
    : `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${size}px;height:${size}px`;
  if (pk === 'impact') { const src = HIT_IMG[kind] || HIT_IMG.impact; if (inner.getAttribute('src') !== src) inner.src = src; }
  outer.hidden = false;
  const frames = flash ? [
    { transform: 'translate(-50%,-50%)', opacity: .9 },
    { transform: 'translate(-50%,-50%)', opacity: 0 }
  ] : crit ? [
    { transform: 'translate(-50%,-50%) scale(.65) rotate(-8deg)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1, offset: .2 },
    { transform: 'translate(-50%,-60%) scale(1.15) rotate(0deg)', opacity: 0 }
  ] : [
    { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(.9)', opacity: 1, offset: .2 },
    { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 0 }
  ];
  const anim = inner.animate(frames, { duration: crit ? 360 : flash ? 170 : 210, easing: 'ease-out', fill: 'both' }); slot.anim = anim;
  anim.onfinish = () => { if (slot.anim !== anim) return; outer.hidden = true; anim.cancel(); slot.anim = null; };
}
/** iOS HP 바: 폭은 한 번에 새 값, 줄어드는 모습은 transform(scaleX)만 — 매 프레임 배치 계산 없음. 노란 잔상도 같은 방식으로 늦게 따라옴 */
function iosHpBar(f, to) {
  const old = parseFloat(f.style.width), nw = parseFloat(to), g = f.previousElementSibling, ghost = g?.classList.contains('hp-ghost') ? g : null;
  if (!(old >= 0) || old === nw || REDUCED()) { f.style.width = to; if (ghost) ghost.style.width = to; return; }
  f.style.width = to;
  if (nw > 0) f.animate([{ transform: `scaleX(${(old / nw).toFixed(4)})` }, { transform: 'scaleX(1)' }], { duration: 350, easing: 'ease-out' });
  if (!ghost) return;
  if (nw > old) { ghost.style.width = to; return; }   // 회복: 잔상 없음
  const gw = parseFloat(ghost.style.width), from = gw > nw ? gw : old;
  ghost.getAnimations().forEach(x => x.cancel());
  ghost.style.width = from + '%';
  const anim = ghost.animate([{ transform: 'scaleX(1)' }, { transform: `scaleX(${(nw / from).toFixed(4)})` }], { duration: 450, delay: 300, easing: 'ease-out', fill: 'forwards' });
  anim.onfinish = () => { ghost.style.width = to; anim.cancel(); };
}
const iosRecoil = new WeakMap();
function iosCardRecoil(el, up, amp, k) {
  const card = el.querySelector(':scope > .relative') || el;
  const prev = iosRecoil.get(card); if (prev) prev.cancel();
  const dy = (up ? -1 : 1) * Math.min(7, 3 + amp * .3);
  const anim = card.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,${dy}px,0)`, offset: .25 }, { transform: 'translate3d(0,0,0)' }], { duration: Math.round(190*k), easing: 'ease-out' });
  iosRecoil.set(card, anim); anim.onfinish = () => { if (iosRecoil.get(card) === anim) iosRecoil.delete(card); anim.cancel(); };
}
function hitFx(el, kind = 'impact') {
  peekHold(el);
  if (!el || FX_OFF() || REDUCED() || !el.isConnected) return;
  if (IS_IOS()) { iosHitFx(el, kind); return; }
  const r = fxRect(el); if (!r.width) return;
  const img = document.createElement('img');
  img.src = HIT_IMG[kind] || HIT_IMG.impact; img.alt = ''; img.className = `fx-hit ${kind}`; img.setAttribute('aria-hidden', 'true');
  const size = Math.round(Math.min(Math.max(r.width, r.height) * (kind === 'blood' ? 1.25 : 1.1), 340));
  img.style.width = img.style.height = size + 'px';
  img.style.left = (r.left + r.width / 2) + 'px'; img.style.top = (r.top + r.height / 2) + 'px';
  img.style.setProperty('--rot', `${Math.round(Math.random() * 60 - 30)}deg`);
  fxHost().appendChild(img);
  setTimeout(() => img.remove(), 225);
}
/** 1-1 속성 타격 입자 (BFX, CSS 만): 불=불씨 · 얼음=조각 · 바람=칼바람 · 빛=번개 · 어둠=흡수 · 심연=독 거품 · 공허=파문 */
const EL_PART = { FIRE: 'fire', ICE: 'ice', WIND: 'wind', LIGHT: 'light', DARK: 'dark', ABYSS: 'abyss', VOID: 'void', drain: 'drain', poison: 'abyss' };
function elemFx(el, kind) {
  const k = EL_PART[kind]; if (IS_IOS()) return;   // 충돌 그림과 수치는 유지, 타격마다 9개씩 나오는 입자만 생략
  if (!k || !el || !BFX() || FX_OFF() || REDUCED() || !el.isConnected) return;
  const r = fxRect(el); if (!r.width) return;
  const box = document.createElement('div'); box.className = `fx-el fx-el-${k}`; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--s:${Math.round(Math.max(r.width, 60))}px`;
  const n = k === 'light' ? 4 : k === 'void' ? 3 : 9;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, d = 0.35 + Math.random() * 0.35, q = document.createElement('i');
    q.style.setProperty('--dx', (Math.cos(a) * d).toFixed(2)); q.style.setProperty('--dy', (Math.sin(a) * d).toFixed(2)); q.style.setProperty('--i', i); q.style.setProperty('--rot', `${Math.round(a * 57)}deg`); box.appendChild(q); }
  fxHost().appendChild(box); setTimeout(() => box.remove(), 560);
}
let skillElAt = 0, skillEl = null;   // 최근 스킬 시전자의 속성 (스킬 피해 입자용)
let hitPreloaded = false;
function preloadHit() { if (IS_IOS()) { iosHitPool('impact'); iosHitPool('crit'); iosHitPool('flash'); } if (hitPreloaded) return; hitPreloaded = true; for (const src of Object.values(HIT_IMG)) { const i = new Image(); i.src = src; } }

/** 새 전투 연출 (빈 진영 칸 얇게·체력 위기 경고·치명타 섬광/줌/진동·카드 HP 크게). localStorage vrBfx=0 이면 전부 끔 */
const BFX = () => { try { return localStorage.getItem('vrBfx') !== '0'; } catch { return true; } };
/** 상황별 전투 배경: img/battle/bg/{key}_m.webp(세로) · _pc.webp(가로). 파일이 없으면 기존 normal/boss 그림 그대로 (CSS data-bg) */
const BG_DIR = 'img/battle/bg/', bgOk = new Map();
function battleBgKeys(kind, story) {   // 앞에서부터 있는 그림을 씀 (없으면 다음 키 → 끝까지 없으면 CSS data-bg)
  const boss = kind === 'boss';
  if (story) { const ch = story.chapter, c = ch != null && ch !== '' ? `story_ch${ch}` : null; return [c && boss && `${c}_boss`, c, boss && 'boss'].filter(Boolean); }
  const k = { normal: 'arcade', boss: 'boss', war: 'war', raid: 'raid', pvp: 'pvp' }[kind]; return k ? [k] : [];
}
function tryBgArt(bg, keys) {
  if (!keys.length || !BFX()) return;
  const wide = matchMedia('(orientation: landscape)').matches, id = keys.join('|'); bg.dataset.bgKey = id;
  const next = i => {
    if (i >= keys.length || bg.dataset.bgKey !== id) return;
    const src = `${BG_DIR}${keys[i]}_${wide ? 'pc' : 'm'}.webp`, ok = bgOk.get(src);
    if (ok === true) { bg.style.backgroundImage = `url(${src})`; return; }
    if (ok === false) return next(i + 1);
    const im = new Image(); im.onload = () => { bgOk.set(src, true); next(i); }; im.onerror = () => { bgOk.set(src, false); next(i + 1); }; im.src = src;
  };
  next(0);
}
/** 전투 배경: 전투가 시작될 때만 이미지를 받음 (CSS data-bg). 아케이드·스토리 일반 = normal, 스토리 보스 = boss.
 *  o.story(챕터) / o.key 로 상황별 그림을 먼저 시도하고, 없으면 data-bg 그림 */
/** 휴대폰 전투 전체 화면 (BFX): 전투 시작 탭 안에서만 시도, 실패·미지원은 조용히 무시.
 *  한 번 들어가면 전투·로비가 바뀌어도 유지한다. 사용자가 제스처·Esc 로 직접 끌 때만 해제
 *  (판마다 끄면 크롬 하단 전체화면 안내가 다시 뜸). PC·iOS(전체화면 API 없음)는 기존처럼 시도하지 않음. */
let bfxFs = false;
const bfxIsApp = () => {
  try {
    return !!(navigator.standalone
      || matchMedia('(display-mode: fullscreen)').matches
      || matchMedia('(display-mode: standalone)').matches
      || matchMedia('(display-mode: minimal-ui)').matches);
  } catch { return false; }
};
function battleFullscreen(on) {
  try {
    const d = document, el = d.documentElement;
    if (on) {
      // 홈 화면 앱(standalone/fullscreen)으로 이미 열린 경우 브라우저 전체화면을 다시 걸지 않음
      if (!BFX() || bfxFs || bfxIsApp() || d.fullscreenElement || d.webkitFullscreenElement || !el.requestFullscreen || !matchMedia('(pointer: coarse) and (max-width: 767px)').matches) return;
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      const pr = el.requestFullscreen({ navigationUI: 'hide' }); bfxFs = true; pr?.catch?.(() => { bfxFs = false; });
    }
    // on=false 여도 exitFullscreen 하지 않음. 사용자가 끄면 아래 fullscreenchange 가 bfxFs 를 내림.
  } catch { bfxFs = false; }
}
const _bfxFsSync = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement)) bfxFs = false; };
document.addEventListener('fullscreenchange', _bfxFsSync);
document.addEventListener('webkitfullscreenchange', _bfxFsSync);
function setBattleBg(kind, o = {}) {
  const bg = $('battle-bg'); if (!bg) return;
  battleFullscreen(true);
  document.body.classList.toggle('bfx', BFX());
  bg.style.backgroundImage = ''; delete bg.dataset.bgKey;
  bg.dataset.bg = kind; bg.classList.add('on');
  const cosmoBg = (() => { try { return window.VRCosmo?.boardKey?.(); } catch { return null; } })();
  tryBgArt(bg, [cosmoBg, o.key, ...battleBgKeys(kind, o.story)].filter(Boolean));
  if (!bg._watch) { bg._watch = new MutationObserver(() => { const vis = !$('game').classList.contains('hidden'); document.body.classList.toggle('bfx-battle', vis); }); bg._watch.observe($('game'), { attributes: true, attributeFilter: ['class'] }); bg._watch2 = new MutationObserver(() => bg.classList.toggle('on', !$('game').classList.contains('hidden'))); bg._watch2.observe($('game'), { attributes: true, attributeFilter: ['class'] }); }
}

/** 타격감: 히트스톱(피격 순간 정지) → 하얀 섬광 + 넉백(밀려났다 복귀) + 화면 흔들림(피해량 비례).
 *  o = { dmg, crit, big }  big = UR/MR 스킬. 스킵·패스트포워드면 생략, 2배속이면 절반, 모션 줄이기면 섬광만 */
let bigSkillAt = 0;   // 최근 UR/MR 스킬 시전 시각 (스킬 피해 강조용)
const isBigHit = () => performance.now() - bigSkillAt < 2500;
let stopTimer, screenTimer;
function shake(el, o = {}) {
  if (!el || FX_OFF() || !el.isConnected) return;
  const crit = !!o.crit, big = !!o.big, d = typeof o.dmg === 'number' ? Math.max(0, o.dmg) : 0;
  const k = spdOn() ? 0.5 : 1;
  const stop = Math.round((crit || big ? 110 : d >= 1000 ? 85 : 60) * k);   // 히트스톱 ms
  // 흔들림 세기(px): 피해량 로그 스케일 2~7, 치명타 ×1.5, UR/MR ×1.6, 최대 12
  const amp = Math.min(12, (2 + Math.min(5, Math.log10(d + 1) * 1.4)) * (crit ? 1.5 : 1) * (big ? 1.6 : 1));
  if (IS_IOS()) {   // 전체 화면/전장 흔들기·줌·히트스톱·그림자 재도색 대신 피격 카드만 transform
    iosHitFx(el, 'flash');   // 하얀 섬광: 카드 위 고정 레이어의 opacity만
    if (!REDUCED()) iosCardRecoil(el, !!el.closest('#ai-field, #ai-boss, #ai-hero'), amp, k);
    return;
  }
  el.classList.remove('fx-shake', 'fx-knock');   // 섬광은 정지 효과라 다시 시작할 필요 없음, 흔들림은 아래 타이머에서 다시 붙음 (강제 재계산 X)
  el.classList.add('fx-hitflash');
  if (REDUCED()) { setTimeout(() => el.classList.remove('fx-hitflash'), 120); return; }
  const root = document.querySelector('main') || document.body;
  // 히트스톱: 전장 애니메이션 잠깐 정지 (데미지 숫자·컷인 제외)
  root.classList.add('fx-stop'); clearTimeout(stopTimer);
  stopTimer = setTimeout(() => root.classList.remove('fx-stop'), stop);
  const up = !!el.closest('#ai-field, #ai-boss, #ai-hero');
  el.style.setProperty('--kb', `${(up ? -1 : 1) * Math.round(4 + amp)}px`);
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('fx-knock', 'fx-shake');
    setTimeout(() => el.classList.remove('fx-knock', 'fx-shake', 'fx-hitflash'), Math.round(200 * k));
    if (BFX() && (crit || big || d >= 1000)) bigHitFx(crit || big);
    if (amp >= 3.5 || crit || big) {   // 약한 잔타는 화면까지 흔들지 않음
      const sh = crit || big ? root : (document.getElementById('field-box') || root);   // #8 보통 타격은 전장만, 치명타·궁극기(UR/MR)만 화면 전체
      if (sh !== root) root.classList.remove('fx-screen'); else document.getElementById('field-box')?.classList.remove('fx-screen');
      sh.style.setProperty('--amp', `${amp.toFixed(1)}px`);
      restartCls(sh, 'fx-screen');
      clearTimeout(screenTimer); screenTimer = setTimeout(() => sh.classList.remove('fx-screen'), Math.round((crit || big ? 260 : 180) * k));
    }
  }, stop);
}

/** 치명타·큰 피해: 화면 가장자리 섬광 + 전장 살짝 줌 + 휴대폰 짧은 진동. CSS 애니메이션만 (턴 길이 그대로).
 *  PC 아케이드(비모바일, #game 에 story-field 없음)는 줌인·줌아웃 없이 구도를 처음부터 유지 */
let bigHitTimer;
function bigHitFx(strong) {
  if (IS_IOS()) return;   // iOS 치명타는 작은 CRIT 링만 (전체 화면 flash/zoom 없음)
  const g = $('game'), fb = $('field-box'); if (!g) return;
  g.classList.toggle('bfx-hit-strong', !!strong); restartCls(g, 'bfx-hit');
  const pcArcade = !g.classList.contains('story-field') && matchMedia('(min-width: 768px)').matches;
  if (!pcArcade) restartCls(fb, 'bfx-zoom');
  clearTimeout(bigHitTimer); bigHitTimer = setTimeout(() => { g.classList.remove('bfx-hit', 'bfx-hit-strong'); fb?.classList.remove('bfx-zoom'); }, 320);
  try { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(strong ? 35 : 20); } catch {}
}

/** 치명타 연출: 노란 섬광 + 방사선 링 (속성 유리 피 튀김과 별개, 짧게) */
const critSet = new Set();
function critFx(el) {
  if (!el || FX_OFF() || !el.isConnected) return;
  if (IS_IOS()) { iosHitFx(el, 'crit'); return; }
  const r = fxRect(el); if (!r.width) return;
  const d = document.createElement('div'); d.className = 'fx-crit'; d.setAttribute('aria-hidden', 'true');
  const size = Math.round(Math.min(Math.max(r.width, r.height) * 1.5, 380));
  d.style.width = d.style.height = size + 'px'; d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px';
  d.innerHTML = '<i></i><b>CRIT</b>';
  fxHost().appendChild(d); setTimeout(() => d.remove(), REDUCED() ? 250 : 520);
}
const critNum = (el, n, unit) => { const c = critSet.delete(unit); dmgNumber(el, `-${fmt(n)}`, c ? '#fde047' : undefined, false, c ? 'fx-dmg-crit' : ''); };
const EL_FX = { guard: ['🛡️', '#7dd3fc', '얼음 방어: 피해 절반'], drain: ['🩸', '#f0abfc', '어둠 흡혈'], cleanse: ['✨', '#fef08a', '빛 정화: 디버프 해제'], darkCounter: ['🌑×2', '#c4b5fd', '어둠 반격 2배'], nullCounter: ['🚫', '#fef9c3', '빛: 반격 무효'] };
/** 2-4 PC 가로 화면: 남는 세로 공간만큼 필드 카드를 키우고(최대 1.35배), 넘치면 줄여서(최소 0.8배) 손패가 잘리지 않게 */
let fitTimer = 0;
function fitBoard() {
  const g = $('game'), fb = $('field-box'); if (!g || !fb) return;
  const on = BFX() && innerWidth >= 1024 && innerWidth > innerHeight && !g.classList.contains('hidden');
  if (!on) { g.classList.remove('bfx-fit'); g.style.removeProperty('--bz'); return; }
  // PC 아케이드: 화면 높이에 딱 맞게 고정된 레이아웃 (손패·조작판 고정, 전장만 움직임). 전장이 쓸 수 있는 높이(위·아래 고정 영역을 뺀 나머지)에
  // 카드 크기를 맞춤: 남으면 키우고(최대 1.35배) 넘치면 줄임(최소 0.8배). 1턴 빈 필드와 카드가 있을 때가 같은 크기
  if (!g.classList.contains('story-field')) {
    g.classList.add('bfx-fit');
    const cs = getComputedStyle(g), gap = parseFloat(cs.rowGap) || 0;
    const others = [...g.children].filter(e => e !== fb && e.getClientRects().length && !/^(fixed|absolute)$/.test(getComputedStyle(e).position));
    const avail = innerHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - gap * others.length - others.reduce((t, e) => t + e.getBoundingClientRect().height, 0);
    const FIXED = 70;   // 카드 크기에 비례하지 않는 부분(안쪽 여백·칸 사이·턴 표시)
    let z = +g.style.getPropertyValue('--bz') || 1;
    for (let i = 0; i < 4; i++) {
      const n = fb.scrollHeight + 2;
      if (Math.abs(n - avail) <= 2 && z <= 1.35) break;
      const nz = Math.max(0.8, Math.min(1.35, z * (avail - FIXED) / Math.max(40, n - FIXED)));
      if (Math.abs(nz - z) < 0.003) break;
      z = nz; g.style.setProperty('--bz', z.toFixed(3));
    }
    return;
  }
  const z0 = +g.style.getPropertyValue('--bz') || 1;
  g.classList.add('bfx-fit');
  const kids = [...g.children].filter(e => e.getClientRects().length && getComputedStyle(e).position !== 'fixed');
  const bottom = Math.max(...kids.map(e => e.getBoundingClientRect().bottom)) + scrollY, top = g.getBoundingClientRect().top + scrollY;
  const units = fb.querySelectorAll('.unit'); if (!units.length) return;
  const rows = new Set([...units].map(u => Math.round(u.getBoundingClientRect().top))).size || 1, uh = units[0].getBoundingClientRect().height;
  const free = innerHeight - (bottom - top) - 16;
  const z = Math.max(0.8, Math.min(1.35, z0 * (1 + free / (uh * rows))));
  if (Math.abs(z - z0) > 0.02) g.style.setProperty('--bz', z.toFixed(3));
}
function fitBoardSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(() => { try { fitBoard(); } catch {} }, 120); }
addEventListener('resize', fitBoardSoon);

/** 1-3 겹침 정리 (BFX): 같은 대상 위 글자는 위로 차례로 쌓고, 0.9초 안에 같은 글자가 또 나오면 '×n' 으로 합침 */
const fxStacks = new Map();
function fxStackSlot(key, text, repeat = 'times') {
  const now = performance.now(), st = (fxStacks.get(key) || []).filter(x => x.d.isConnected && now - x.t < 900);
  fxStacks.set(key, st);
  for (const k of fxStacks.keys()) if (k !== key && !(fxStacks.get(k) || []).some(x => x.d.isConnected)) fxStacks.delete(k);
  const same = text && st.find(x => x.text === text && x.repeat === repeat);
  if (same) { same.n++; same.t = now; same.d.dataset.n = repeat === 'hits' ? `${same.n}타` : `×${same.n}`; restartCls(same.d, 'fx-merged'); return { merged: true }; }
  return { merged: false, i: st.length, push: d => st.push({ d, text, repeat, n: 1, t: now }) };
}
function dmgNumber(el, text, color, html = false, extra = '') {
  if (!el || FX_OFF()) return;
  const r = fxRect(el);
  const slot = BFX() ? fxStackSlot(el, html ? null : text, extra.split(/\s+/).includes('fx-dmg-raid') ? 'hits' : 'times') : null;
  if (slot?.merged) return;
  const d = document.createElement('div');
  d.className = 'fx-dmg' + (extra ? ' ' + extra : ''); if (html) d.innerHTML = text; else d.textContent = text;
  if (color) d.style.color = color;
  d.style.left = (r.left + r.width / 2 + (slot ? 0 : (Math.random() - 0.5) * 16)) + 'px';
  d.style.top = (r.top + r.height * 0.4 - (slot ? Math.min(slot.i, 4) * 26 : 0)) + 'px';
  slot?.push(d);
  fxHost().appendChild(d);
  d.addEventListener('animationend', () => d.remove(), { once: true }); setTimeout(() => d.remove(), 1800);   // 천천히 사라짐 (CSS fxDmg 1.3s · 크리 1.5s)
}

/** 공격자를 대상 쪽으로 돌진(getBoundingClientRect 차이 → translate3d). back()으로 제자리 복귀.
 *  CSS transition+setTimeout 중간 갈아끼우기는 아이폰에서 1~2프레임만 나와 워프처럼 보임
 *  → Web Animations(translate3d)로 한 번에, 아이폰은 최소 시간 보장. */
const IS_IOS = () => document.documentElement.classList.contains('ios');
const lungeMs = ms => {
  const v = fxMs(ms);
  // 아이폰: FX_SPEED(0.4)만 쓰면 돌진 ~60ms → 프레임 거의 없음. 설계값의 75%는 확보
  return IS_IOS() ? Math.max(v, Math.round(ms * 0.75)) : v;
};
function lungeAnim(el, from, to, ms, easing) {
  const dur = Math.max(1, ms | 0);
  if (typeof el.animate === 'function') {
    const anim = el.animate(
      [{ transform: from }, { transform: to }],
      { duration: dur, easing, fill: 'forwards' }
    );
    return anim.finished.then(
      () => { try { anim.commitStyles(); } catch { el.style.transform = to; } try { anim.cancel(); } catch {} },
      () => { try { el.style.transform = to; anim.cancel(); } catch { el.style.transform = to; } }
    );
  }
  el.style.transition = `transform ${dur}ms ${easing}`;
  el.style.transform = to;
  return sleep(dur);
}
async function lunge(el, targetEl) {
  if (!el || !targetEl || FX_OFF()) return { back: async () => {} };
  const a = el.getBoundingClientRect(), b = targetEl.getBoundingClientRect();
  const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
  const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
  const k = 0.78;
  const pull = REDUCED() ? 0.06 : 0.13, ps = REDUCED() ? 1.06 : 0.96;
  const wind = lungeMs(90), dash = lungeMs(150), backMs = lungeMs(160);
  const id0 = 'translate3d(0px, 0px, 0) scale(1)';
  const prep = `translate3d(${(dx * -pull).toFixed(1)}px, ${(dy * -pull).toFixed(1)}px, 0) scale(${ps})`;
  const hit = `translate3d(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px, 0) scale(1.1)`;
  el.classList.add('fx-attacker');
  el.style.willChange = 'transform';
  el.style.transition = 'none';
  // 선택 해제 때 -translate-y-2 가 빠지며 살짝 뛰어 보이는 것 방지: 현재 합성 transform에서 시작
  const cur = getComputedStyle(el).transform;
  const from0 = (!cur || cur === 'none') ? id0 : cur;
  await lungeAnim(el, from0, prep, wind, 'ease-out');
  if (!el.isConnected) return { back: async () => {} };
  await lungeAnim(el, prep, hit, dash, 'cubic-bezier(.5, 0, 1, 1)');
  return {
    back: async () => {
      if (!el.isConnected) return;
      await lungeAnim(el, hit, id0, backMs, 'ease-out');
      el.classList.remove('fx-attacker');
      el.style.transition = ''; el.style.transform = ''; el.style.willChange = '';
    }
  };
}

/** 연출(돌진→충돌→복귀) 후 상태 반영. 전투 결과는 resolveAttack 그대로라 로직은 동일.
 *  예외가 나도 finally에서 연출·busy를 되돌려 게임이 멈추지 않게 함 */
/** 공격 거절 사유를 짧게 (보스리그 안내) */
const rejectText = r => /첫 \d+턴/.test(r || '') ? `첫 ${RULES.HERO_LOCK_TURNS}턴 진영 공격 불가` : /장 이상 있으면/.test(r || '') ? `카드가 ${RULES.HERO_GUARD_FIELD}장 이상이면 카드만 공격` : (r || '지금은 공격할 수 없어요');
async function attack(who, unit, target, fromBatch = false) {
  if (S?.view) { if (who === 'me' && S.view.ask && (target || !S.ai.noBase) && !canTarget(S.me, S.ai, target, unit)) { const r = rejectText(attackTargets(S.me, S.ai, unit).reason); log(r, 'text-red-400'); floatText(r, 'text-red-400 text-sm', 'ai'); return; }
    if (who === 'me' && S.view.ask && (target || !S.ai.noBase)) S.view.ask({ k: 'atk', i: S.view.A0.indexOf(unit), t: target ? S.view.B0.indexOf(target) : -1 }); return; }   // target 없음 = 진영 공격 (보스리그)
  const o = opp(who), p = S[who];
  if (!unit.canAttack || S.over) return;
  if (!fromBatch && who === 'me' && (S.busy || S.turn !== 'me')) return;
  if (who === 'me') S.undo = null;
  if (!canTarget(p, o, target, unit)) { if (who === 'me') { const r = attackTargets(p, o, unit).reason; log(r, 'text-red-400'); floatText(r, 'text-red-400 text-sm', 'ai'); if (!target) TUT('hero_blocked'); } return; }
  if (unit.hp <= 0) return;
  const atkI = p.field.indexOf(unit), atkG = target ? o.field.indexOf(target) : -1;
  if (atkI < 0 || (target && atkG < 0)) return;
  if (who === 'me') noteAct('atk', { i: atkI, g: atkG });
  const prevBusy = S.busy;
  if (who === 'me') { S.awakenPause = false; S.meActed = true; }
  S.busy = true; selected = null;
  const oWho = who === 'me' ? 'ai' : 'me';
  let aEl = null;
  try {
    if (typeof cutsceneWait === 'function') await cutsceneWait();
    if (S.over || unit.hp <= 0 || !p.field.includes(unit)) return;
    if (!FX_OFF()) render();
    aEl = unitEl(who, unit);
    // 남성 공격 유도(최윤희·이혜경): 진영을 노려도 유도 카드 쪽으로 돌진하도록 미리 계산
    const lure = maleLure(unit, o);
    const shown = lure && lure !== target ? lure : target;
    const tEl = shown ? (unitEl(oWho, shown) || heroEl(oWho)) : heroEl(oWho);
    await peekBefore(tEl);
    playSe(7);
    if (shown?.st?.taunt) tauntPullFx(aEl, tEl);
    const hit = await withTimeout(lunge(aEl, tEl), 750);

    const cls = who === 'me' ? 'text-emerald-300' : 'text-red-300';
    pendingDying = [];
    for (const e of (S.arcade ? arcadeRun(who,{k:'atk',i:p.field.indexOf(unit),t:target?o.field.indexOf(target):-1}).hits : resolveAttack(p, o, unit, target))) {
      playSe(e.type === 'hit' ? 1 : (e.type === 'hero' || e.type === 'overflow') ? 3 : 0);
      if (e.type === 'hero') { log(`${unit.card.name} → ${o.name} 진영 ${fmt(e.dmg)} 피해`, cls); shake(tEl, { dmg: e.dmg }); hitFx(tEl); dmgNumber(tEl, `-${fmt(e.dmg)}`); }
      else if (e.type === 'hit') {
        const real = e.target || shown;
        const rEl = (real && (unitEl(oWho, real) || unitEl(who, real))) || tEl;
        const orig = shown || null;
        log(`${unit.card.name} → ${real?.card?.name ?? '?'}${orig && real !== orig ? ` (${orig.card.name} 대신)` : (!orig ? ' (진영 공격 유도)' : '')} ${fmt(e.d1)} 피해${e.mult !== 1 ? ` (속성 ×${e.mult})` : ''}${real?.card && genderMult(unit.card, real.card) !== 1 ? ` (성별 ×${genderMult(unit.card, real.card)})` : ''}${e.killed ? ', 처치 (반격 없음)' : `, 반격 ${fmt(e.d2)}${e.survived ? ' (HP 1로 버팀)' : ''}`}`, cls);
        shake(rEl, { dmg: e.d1, crit: critSet.has(real) }); hitFx(rEl, e.mult > 1 ? 'blood' : 'impact'); elemFx(rEl, unit?.card?.class); critNum(rEl, e.d1, real);   // 속성 유리 = 피 튀김, 치명타 = 노란 숫자
        if (e.d2) { shake(aEl, { dmg: e.d2, crit: critSet.has(unit) }); hitFx(aEl); if (critSet.delete(unit)) dmgNumber(aEl, `-${fmt(e.d2)}`, '#fde047', false, 'fx-dmg-crit'); else dmgNumber(aEl, `-${fmt(e.d2)}`, '#fca5a5'); }
      }
      else if (e.type === 'evade') { const rEl = unitEl(oWho, e.target) || tEl; log(`${unit.card.name} → ${e.target.card.name} 공격 회피! (피해·반격 없음)`, cls); dmgNumber(rEl, 'MISS', '#e0f2fe'); annPlay('evade'); }
      else if (e.type === 'overflow') { log(`초과 피해 ${fmt(e.dmg)} → ${o.name} 진영`, 'text-orange-300'); const h = heroEl(oWho); shake(h, { dmg: e.dmg }); hitFx(h); dmgNumber(h, `💥 -${fmt(e.dmg)}`, '#fdba74'); annPlay('overflow'); }
    }
    critSet.clear();
    renderHero(oWho); renderHero(who);
    await withTimeout(hit?.back?.() ?? Promise.resolve(), 750);
    await vidWait();
    await withTimeout(fadeDying(), fadeDyingLimit());
  } catch (err) {
    reportError('attack', err);
  } finally {
    resetAnim(aEl);
    unit.canAttack = false;
    S.busy = prevBusy;
    if (!prevBusy) fastForward = false;
    render();
    checkEnd();
    if (who === 'me') TUT('attack_done');
  }
}

/** 안전장치: 연출 promise 타임아웃, 남은 연출 정리, 오류 기록 */
function withTimeout(pr, ms) { return Promise.race([pr, new Promise(r => setTimeout(r, ms))]); }
function resetAnim(el) {
  for (const x of [el, ...document.querySelectorAll('.fx-attacker')]) if (x) {
    try { x.getAnimations?.().forEach(a => a.cancel()); } catch {}
    x.classList.remove('fx-attacker'); x.style.transform = ''; x.style.transition = ''; x.style.willChange = '';
  }
}
function reportError(where, err) {
  console.error(`[TCG] ${where}`, err);
  (window.TCG_ERRORS ||= []).push(`${where}: ${err?.message || err}`);
  try { window.VRErrors?.capture?.(where, err); } catch {}
}

/** 작은 떠오르는 글자 연출 */
function floatText(text, cls, side = 'me', html = false) {
  const anchor = $(side === 'me' ? 'me-field' : 'ai-field');
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-text fixed z-30 pointer-events-none font-black text-lg drop-shadow ${cls}`;
  if (html) el.innerHTML = text; else el.textContent = text;
  const slot = BFX() ? fxStackSlot('side-' + side, html ? null : text) : null;
  if (slot?.merged) return;
  el.style.left = (r.left + r.width / 2 + (slot ? 0 : (Math.random() - 0.5) * 80)) + 'px';
  el.style.top = (r.top + r.height / 2 - (slot ? Math.min(slot.i, 4) * 28 : 0)) + 'px';
  slot?.push(el);
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

/** 3-3 승패 연출 (BFX): 마지막 일격 슬로모션(전장 확대·밝기) → 결과 화면. 패배는 흑백. 모션 줄이기·연출 스킵이면 바로 */
const endFx = () => BFX() && !FX_OFF() && !REDUCED();
function finishFx(win) {
  if (!BFX()) return 0;
  $('game').classList.toggle('bfx-lose', win === false);
  if (!endFx()) return 0;
  $('game').classList.add('bfx-final'); return 600;
}
function countUp(root) {
  if (!endFx()) return;
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count || 0, suf = el.dataset.suf || '', t0 = performance.now(), dur = 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = fmt(v) + suf; if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    el.textContent = '0' + suf; requestAnimationFrame(step);
  });
}
function finish(win, reason) {
  if(S?.arcadeSession&&!S.arcadeSettled){
   if(S.arcadeSaving)return true;const battle=S, view=battleViewEpoch;S.arcadeSaving=true;S.arcadeError=null;S.over=true;S.busy=true;
   $('end-title').textContent='';for(const id of ['end-text','end-mvp-wrap','end-stats','end-share-msg'])$(id).textContent='';S.endShare=null;$('share-btn').disabled=true;$('restart-btn').disabled=true;$('end-screen').classList.remove('end-win','end-lose','end-draw','end-verr');$('end-screen').classList.add('end-pending','hidden');setArcadeWait(true);$('end-screen').setAttribute('aria-busy','true');if($('gal-end'))$('gal-end').textContent='';
   finishArcadeVerified(S.arcadeSession,S.arcade.result?S.arcade.actions:null).then(r=>{if(S!==battle)return;S.arcadeSettled=true;S.arcadeSaving=false;S.arcadeReceipt=r;S.log.total=r.damage;S.log.skills=r.skills;S.turnNo=r.turns;S.busy=false;if(view!==battleViewEpoch||$('game').classList.contains('hidden'))return;finish(r.result==='draw'?null:r.result==='win',r.reason);}).catch(e=>{if(S!==battle)return;if(e?.code==='account-changed'){S.arcadeSettled=true;S.arcadeSaving=false;S.busy=false;$('game').classList.add('hidden');$('end-screen').classList.add('hidden');setArcadeWait(false);S=null;return;}S.arcadeSaving=false;S.busy=false;S.arcadeError={message:e.message,trace:e.trace};if(view!==battleViewEpoch||$('game').classList.contains('hidden'))return;setArcadeWait(false);$('end-screen').classList.remove('hidden');$('end-screen').setAttribute('aria-busy','false');$('end-screen').classList.remove('end-pending');$('end-screen').classList.add('end-verr');$('end-title').textContent='검증을 완료하지 못했어요';const msg=document.createElement('div');msg.className='end-verr-msg';msg.textContent=arcadeUserError(e)||'다시 시도해 주세요.';const code=[e?.detail,e?.trace&&String(e.trace).slice(0,8),S.arcade?.actions&&('기록 '+S.arcade.actions.length+'개')].filter(Boolean).join(' · ')||'서버 사유 없음';const b=document.createElement('button');b.className='end-verr-btn';b.type='button';b.textContent='다시 시도';b.onclick=()=>finish(win,reason);$('end-text').replaceChildren(msg,b);if(code){const sm=document.createElement('div');sm.className='end-verr-code';sm.textContent='확인 코드 '+code;$('end-text').appendChild(sm);}(window.VRGem?.toast||console.warn)(arcadeUserError(e));});return true;
  }

  $('share-btn').disabled=false;$('restart-btn').disabled=false;$('end-screen').setAttribute('aria-busy','false');
  S.over = true; hideModal('detail'); TUT('battle_end', { win: !!win });
  const fxWait = finishFx(win);
  if (!S.rt) try { window.dispatchEvent(new CustomEvent('vr:daily', { detail: { k: 'battle', win: !!win, mode: S.at ? null : S.story ? (S.story.tutorial || S.story.view ? null : S.story.dailyMode || 'story') : 'arcade' } })); } catch {}   // 📅 일일 미션 (js/daily.js)
  try { window.VRSound?.jingle?.(win === null ? 'draw' : win ? 'victory' : 'defeat'); } catch {}   // 전투 종료 징글 (전 모드, 1회)
  annBattleEnd(win);
  if (S.at) {   // 아케이드 튜토리얼: 전적·랭킹·갤러리 기록 없이 결과만 넘김
    rngOn(true); render();
    const cb = S.at.onEnd;
    setTimeout(() => { $('game').classList.add('hidden'); try { cb?.(win, reason, { totalTurns: S.totalTurns, myTurns: S.myTurns, skills: S.log.skills }); } catch (err) { reportError('atEnd', err); } }, (fxWait || 0) + 1600);
    return true;
  }
  if (S.story) {   // 스토리 모드: 아케이드 전적·랭킹·갤러리에 기록하지 않고 스토리 화면으로 결과 전달
    render();
    const cb = S.story.onEnd;
    setTimeout(() => { dockStoryBuff(false); $('game').classList.add('hidden'); try { cb?.(win, reason, { turns: S.turnNo, totalTurns: S.totalTurns, skills: S.log.skills, myTurns: S.myTurns, mana: S.me.manaPool ? S.me.mana : null, maxMana: S.me.manaPool ? S.me.maxMana : null, damage: S.log.total, played: [...S.log.played], kills: { ...S.log.kills }, blocks: { ...(S.log.blocks || {}) }, actions: S.directLog || [] }); } catch (err) { reportError('storyEnd', err); } }, FX_OFF() ? 0 : 900);
    return true;
  }
  if (S.rt) {
    S.rt.stopTimer();
    if (!S.rt.serverFinished) {
      const hp0 = Math.max(0, Math.round(S.rt.session.mySeat === 0 ? S.me.hp : S.ai.hp));
      const hp1 = Math.max(0, Math.round(S.rt.session.mySeat === 1 ? S.me.hp : S.ai.hp));
      S.rt.session.onFinish?.(win, reason, { hp0, hp1 });
    }
    $('end-text').innerHTML = '';
    try { showEnding(win, reason); } catch (err) { reportError('rtEnding', err); }
    $('share-btn').classList.add('hidden');
    $('restart-btn').classList.add('hidden');
    $('home-btn').textContent = '로비로';
    const battle = S, view = battleViewEpoch;
    const showEnd = () => { if (S !== battle || view !== battleViewEpoch || !S.over || $('game').classList.contains('hidden')) return; $('end-screen').classList.remove('hidden'); countUp($('end-screen')); };
    if (fxWait) setTimeout(showEnd, fxWait); else showEnd();
    render();
    return true;
  }
  $('share-btn').classList.remove('hidden'); $('restart-btn').classList.remove('hidden'); $('home-btn').textContent = '처음으로';
  if(!window.VRCloud?.user) Stats.record(win);
  $('end-text').innerHTML = '';
  try { showEnding(win, reason); } catch (err) {
    reportError('ending', err);
    // A cosmetic render failure must not leave an already-settled game on 검증 중.
    $('end-screen').classList.remove('end-pending','end-verr','end-win','end-lose');$('end-screen').classList.add('end-draw');
    $('end-title').textContent='결과 표시 오류';$('end-text').textContent='처음으로 돌아가 다시 시작해 주세요.';
    $('end-mvp-wrap').textContent='';$('end-stats').textContent='';S.endVoice=null;S.endShare=null;$('share-btn').disabled=true;
  }
  try { const mvp = pickMvp(); window.dispatchEvent(new CustomEvent('vr:match', { detail: { result: win === null ? 'draw' : win ? 'win' : 'lose', reason, turns: S.turnNo, damage: S.log.total, skills: S.log.skills, mvpId: mvp?.card.id, mvpName: mvp?.card.name, mercId: S.log.merc?.id, fieldIds: S.me.field.map(u => (u.base || u.card).id) } })); } catch {}
  const battle = S, view = battleViewEpoch;
  const showEnd = () => { if (S !== battle || view !== battleViewEpoch || !S.over || $('game').classList.contains('hidden')) return; setArcadeWait(false); $('end-screen').classList.remove('hidden'); countUp($('end-screen')); queueEndingVoice(S.endVoice); };
  if (fxWait) setTimeout(showEnd, fxWait); else showEnd();
  render();
  return true;
}

// Verification is not a result screen: keep the battlefield behind a textless spinner.
function setArcadeWait(on) {
  const el = $('arcade-verifying');
  el?.classList[on ? 'remove' : 'add']('hidden');
  $('game')?.setAttribute('aria-busy', String(on));
}

const STORY_LV_RATE = { NORMAL: 0.01, RARE: 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06, 'LEGENDARY RARE': 0.05 };
function storyScaled(c, lv) {
  if (!c || c.storyBoost || c.storyLv) return c;
  const n = Math.max(1, Number(lv) || 1);
  if (n <= 1) return c;
  const m = 1 + (STORY_LV_RATE[c.grade] || 0.01) * (n - 1);
  const o = { ...c, HP: Math.round(c.HP * m), ATK: Math.round(c.ATK * m), DEF: Math.round(c.DEF * m), storyLv: n, storyBoost: true };
  o.power = calcPower(o, skillsOf(o.id));
  return o;
}
function storyCardById(id) { return id == null ? null : (window.TCG?.cardById?.(id) || POOL.find(c => String(c.id) === String(id)) || NPC.find(c => String(c.id) === String(id)) || arcadeCardById(id) || null); }
function storyIntrusionCard(spec, fallback) {
  const raw = spec?.card || storyCardById(spec?.become) || storyCardById(spec?.id) || fallback || null;
  return storyScaled(raw, spec?.storyLevel);
}

// ===== 스토리 페이즈 규칙 (story.rules) =====
// mustLive: [카드 id] 내 카드가 쓰러지면 패배 · revive: [{ id, level: 1|'keep', times, delay }] 적 카드가 쓰러지면 적의 delay 번째 턴 시작에 부활 (times 없으면 무제한)
// 승리 판정: 그 순간 적 카드가 모두 쓰러져 있으면 승리 (부활 대기는 막지 않음)
// invuln: 적 카드 id (피해 없음·쓰러지지 않음) · expire: invuln 카드가 이 라운드 수가 지나면 자동 사망 (부활 대기·부활 카드도 함께 소멸)
function storyOnDeath(u) {
  const R = S.story.rules, id = String(u.card.id);
  if (u.owner === S.me && (R.mustLive || []).map(String).includes(id)) { S.mustLiveDown = u.card.name; log(`💔 ${u.card.name} 카드가 쓰러졌다! 이 페이즈는 ${u.card.name} 카드가 살아 있어야 해요`, 'text-red-400'); }
  if (u.owner === S.ai && (R.mustKill || []).map(String).includes(id)) { S.mustKillDown = u.card.name; log(`👑 ${u.card.name}을(를) 쓰러뜨렸다!`, 'text-amber-300'); }
  if (u.owner === S.ai && !S.expired) {
    const r = (R.revive || []).find(x => String(x.id) === id); if (!r) return;
    const used = (S.reviveUsed ||= {}), k = id + ':' + (u.reviveSlot ?? u.uid);
    if (r.times && (used[k] | 0) >= r.times) return;
    used[k] = (used[k] | 0) + 1;
    const delay = (r.delay == null || r.delay === '') ? 1 : Math.max(0, r.delay | 0);
    const card0 = r.become ? storyIntrusionCard(r, u.base) : (r.card || u.base);
    const level = r.become ? (r.battleLevel || 1) : (r.level === 'keep' ? u.level : 1);
    (S.ai.reviveQ ||= []).push({ card: card0, level, slot: u.reviveSlot ?? u.uid, key: k, wait: delay, become: !!r.become });
    if (delay === 0) { log(`⚡ ${card0.name} 등장!`, 'text-fuchsia-300'); storyTurnRules('ai'); }
    else log(`🩸 ${u.card.name}: ${delay}턴 후 부활해요 (그 전에 적을 모두 쓰러뜨리면 승리)`, 'text-fuchsia-300');
  }
}
/** 턴 시작 규칙. true 를 돌려주면 전투가 끝남 */
function storyTurnRules(who) {
  const R = S.story.rules, p = S[who];
  if (R.expire && R.invuln != null && !S.expired && S.turnNo > R.expire) {
    S.expired = true; S.ai.reviveQ = [];
    for (const u of [...S.ai.field]) {
      const isBoss = String(u.card.id) === String(R.invuln);
      u.undying = false; u.noDamage = false; delete u.st.endure; (u.fired ||= {})['나는 쓰러지지 않아:rev'] = 1; u.hp = 0; checkDeath(u);   // 불사·부활 효과 무시하고 강제 소멸
      if (isBoss) log(`🔥 ${R.expire}턴 경과: ${u.card.name}의 각성이 다 타 버렸다!`, 'text-amber-300');
    }
    render(); if (checkEnd()) return true;
  }
  if (p.reviveQ?.length) {
    const q = p.reviveQ.splice(0);
    for (const r of q) {
      if (--r.wait > 0 || fieldCount(p) >= (p.fieldCap || RULES.FIELD_MAX)) { p.reviveQ.push(r); continue; }
      const u = placeUnit(p, { ...r.card }, makeUnit); u.reviveSlot = r.slot;
      while (u.level < r.level) { const need = xpToNext(u.level) - (u.xp | 0); if (!isFinite(need) || !gainXp(u, Math.max(1, need))) break; }
      log(`🩸 ${u.card.name} 부활! (Lv${u.level})`, 'text-fuchsia-300');
      annPlay('revive');
    }
    refreshAll(p); render();
  }
  return false;
}
/** 스페셜 스테이지 rules.mustLiveAll: [카드 id] 내 필수 카드가 '모두' 쓰러졌으면 true (한 장이라도 필드·손패·덱에 살아 있으면 false) */
function storyMustLiveAllDown() {
  const ids = [...new Set((S.story?.rules?.mustLiveAll || []).map(String))];
  if (!ids.length) return false;
  const me = S.me, alive = id => me.field.some(u => String(u.card?.id) === id && u.hp > 0) || [...me.hand, ...me.deck].some(c => String(c.id) === id);
  if (!ids.every(id => !alive(id))) return false;
  if (!S.mustLiveDown) { S.mustLiveDown = ids.map(id => [...me.grave, ...(me.dead || [])].find(c => String(c.id ?? c.card?.id) === id)?.name).filter(Boolean).join('·'); log(`💔 필수 카드가 모두 쓰러졌다!`, 'text-red-400'); }
  return true;
}
function checkEnd() {
  if(S?.arcade?.result&&!S.arcadeShown){S.arcadeShown=true;const r=S.arcade.result;return finish(r.result==='draw'?null:r.result==='win',r.reason);}
  if (S.over) return true;
  if (S.view) return false;   // Only the canonical session stepper may finish a view battle.
  if (S.ai.hp <= 0 || S.me.hp <= 0) return finish(S.ai.hp <= 0, 'ko');
  if (S.at?.wipe && !S.ai.field.length && !S.ai.hand.length && !S.ai.deck.length) return finish(true, 'wipe');   // 특강: 적 전멸 = 승리
  if (S.story) {   // 스토리: 내 필드 카드 전멸 시 패배 / 일반전은 상대 카드 전멸 시 승리 (보스전은 진영 HP 0)
    const gone = p => !p.field.length && !p.hand.length && !p.deck.length;
    if (S.mustLiveDown) return finish(false, 'mustlive');
    if (storyMustLiveAllDown()) return finish(false, 'mustlive');   // 스페셜 스테이지: 필수 카드가 모두 쓰러지면 패배
    awakenCheck();
    if (S.mustKillDown) return finish(true, 'mustkill');
    if (S.story.win === 'wipe' && gone(S.ai)) return finish(true, 'wipe');   // 그 순간 적 카드가 모두 쓰러져 있으면 승리 (부활 대기 중이어도)
    if (S.me.manaPool ? !S.me.field.length && !affordable().length : gone(S.me)) return finish(false, 'wipe');   // 제한 마나: 필드가 비고 낼 수 있는 손패도 없으면 패배
  }
  return false;
}
/** 챕터 0 P3: story.awaken.on 카드가 필드에서 사라지면 각성 카드 난입 (한 번) — 전멸 판정보다 먼저 */
function awakenCheck() {
  const A = S.story?.awaken;
  if (!A || S.awakened) return;
  // 서버 재계산(js/direct-battle-core.js awaken)과 같게: A.on 카드가 필드에 한 번이라도 살아 있었던 뒤에 사라져야 난입.
  // 제한 마나 전투(CH17 P14 윤진아)처럼 A.on 이 손패에서 시작하면, 소환 전에 난입하던 문제 → 저장 때 '전투 기록이 맞지 않아요'
  if (S.me.field.some(u => u.hp > 0 && String(u.card.id) === String(A.on))) { S.seenAwaken = true; return; }
  if (!S.seenAwaken) return;
  const awakenCard = storyIntrusionCard(A);
  if (!awakenCard) return;
  S.awakened = true;
  if (A.pauseOnEntrance) {
    S.awakenPause = true; S.awakenPresenting = true;
    S.awakenAiPending = S.turn === 'ai';
    S.autoHold = true; S.meActed = false;
    clearTimeout(autoEndTimer); autoEndTimer = null;
    S.busy = true;
  }
  const u = placeUnit(S.me, { ...awakenCard }, makeUnit, true);
  while (u.level < Math.min(A.battleLevel || 1, RULES.LEVEL_MAX)) levelUpOnce(u);
  u.hp = u.maxHp; u.mp = u.maxMp; u.canAttack = true;
  S.log.played.add(String(awakenCard.id));
  log(`⚡ ${awakenCard.name} 난입!`, 'text-fuchsia-300');
  annPlay('awaken');
  render(); playSe(6);
  const battle = S;
  fxQueue.push(async () => {
    try {
      const t = document.createElement('div'); t.className = 'awaken-toast'; if (A.image) t.style.backgroundImage = `linear-gradient(rgba(30,0,50,.35),rgba(30,0,50,.75)),url(${A.image})`; t.innerHTML = `<b>⚡ ${escHtml(A.label || '각성')}</b><span>${escHtml(A.line || awakenCard.name)}</span>`;
      document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
      await withTimeout(cutIn(u, A.label || '각성', null), 2500);
      TUT('awaken', { id: awakenCard.id });
    } finally {
      if (A.pauseOnEntrance && S === battle) {
        S.awakenPresenting = false;
        awakenPlayerControl();
      }
    }
  });
  runFxQueue();
}
/** 턴 난입 아군 (story.joinAlly = { id, card, afterTurn, battleLevel, line }): 내 턴 afterTurn 번이 지난 뒤 내 턴 시작에 내 필드로 합류 (한 번).
 *  필드가 가득 차면 다음 내 턴에 다시 시도. 손패·출전 조건·필수 카드와 무관, 플레이 기록(played)에 넣지 않음 */
function joinAllyCheck() {
  const J = S.story?.joinAlly;
  if (!J || S.allyJoined || S.myTurns < (J.afterTurn || 1)) return;
  const allyCard = storyIntrusionCard(J);
  if (!allyCard) return;
  if (fieldCount(S.me) >= RULES.FIELD_MAX) { if (!S.allyWait) { S.allyWait = true; log(`⏳ ${allyCard.name} 난입 대기 (필드가 가득 참)`, 'text-zinc-400'); } return; }
  S.allyJoined = true;
  const u = placeUnit(S.me, { ...allyCard }, makeUnit, true);
  while (u.level < Math.min(J.battleLevel || 1, RULES.LEVEL_MAX)) levelUpOnce(u);
  u.hp = u.maxHp; u.canAttack = true; u.joinedAlly = true;
  log(`⚡ ${allyCard.name} 난입! 아군으로 합류`, 'text-fuchsia-300');
  annPlay('ally_join');
  render(); playSe(6);
  fxQueue.push(async () => {
    const t = document.createElement('div'); t.className = 'awaken-toast'; t.innerHTML = `<b>⚡ 난입</b><span>${escHtml(J.line || allyCard.name)}</span>`;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
    await withTimeout(cutIn(u, '난입', null), 2500);
  });
  runFxQueue();
}
/** [시작하기] 버튼: 누르면 resolve. 전투 화면 위 가운데 */
function kickoffGate(overlay = true) {
  return new Promise(res => {
    document.getElementById('kickoff-ov')?.remove();
    const s0 = S; s0.kickGo = () => { if (s0.kickGo) { s0.kickGo = null; document.getElementById('kickoff-ov')?.remove(); res(); } };   // 'external': 다른 화면(스토리 조건 창 [전투 시작])이 TCG.kickoff() 로 시작
    if (!overlay) return;
    const ov = document.createElement('div'); ov.id = 'kickoff-ov'; ov.className = 'kickoff-ov';
    ov.innerHTML = '<button type="button" class="kickoff-btn">⚔️ 시작하기</button>';
    ov.querySelector('button').onclick = () => { playSe(4); s0.kickGo?.(); };
    document.body.appendChild(ov);
  });
}
/** 소환 대기 카드(S.reserve) 소환 — 내 턴에 버튼. 지금은 무료(cost 0); 마나 코스트 설계가 오면 cost 만 채우면 됨 */
function summonReserve() {
  const r = S?.reserve?.[0];
  if (!r || S.turn !== 'me' || S.over || S.busy) return;
  if ((r.cost || 0) > S.me.mana) return;
  const id = String(r.card.id);
  // 0-2: 0-1 클리어로 오유나를 이미 보유하면 서버가 snap.cards 에 넣어 시작 필드에 배치한다.
  // 클라이언트는 예비 칸에서 소환하므로, 같은 행동을 기록하면 서버 필드에 한 장 더 올라가 '전투 기록이 맞지 않아요'가 난다.
  // 마나 풀이 아닌 전투에서 서버 시작 필드에 이미 있는 예비 카드는 화면에서만 소환하고 기록은 생략한다.
  const snapCards = S.story?.snapshotCards;
  const alreadyOnServerField = !S.me.manaPool && Array.isArray(snapCards)
    && snapCards.some(c => String(c.id) === id);
  if (!alreadyOnServerField) noteAct('reserve', { id });
  S.me.mana -= r.cost || 0; S.reserve.shift();
  const ownHold = !S.holdPassive; if (ownHold) S.holdPassive = [];
  const u = placeUnit(S.me, { ...r.card }, makeUnit);
  u.canAttack = true; S.log.played.add(String(r.card.id));
  log(`${S.me.name}: ${r.card.name} 소환`, 'text-violet-300');
  playSe(2); render(); onEnter('me', u); if (ownHold) flushHeldPassives(); TUT('summoned', { id: r.card.id });
}
/** 턴 종료 후: 전체 턴 제한 도달 시 판정 */
function checkTimeout() {
  const sv = S.story?.rules?.survive;   // 스토리 rules.survive = N: 양쪽이 N턴씩 버티면 승리 (CH12 P20)
  if (!S.over && sv && S.totalTurns >= sv * 2) return finish(true, 'survive');
  if (S.over || S.totalTurns < Math.min(maxTurns(), 400)) return S.over;   // 무제한도 400턴에서 안전 판정
  if (S.story) return finish(false, 'timeout');   // 스토리(일반·보스): 턴 제한 도달 = 패배
  const j = judgeTimeout(S.me, S.ai);
  return finish(j.winner === null ? null : j.winner === S.me, j.reason);
}

/** 필수 카드 소환 기한 초과: 내 by번째 턴이 끝났는데 아직 소환하지 않은 필수 카드가 있으면 패배 */
function mustSummonMissed() {
  if (!S.mustSummon || S.myTurns < S.mustSummon.by || !mustLeft().length) return false;
  S.mustSummonMiss = mustLeft().map(id => S.me.hand.find(c => String(c.id) === id)?.name).filter(Boolean).join('·'); log(`📌 필수 카드 ${S.mustSummonMiss}을(를) ${S.mustSummon.by}턴 안에 소환하지 못했다!`, 'text-red-400'); return true;
}
function endTurn() {
  if(S?.arcade){if(S.turn!=='me'||S.over||S.busy)return;arcadeRun('me',{k:'end'});selected=null;render();if(!checkEnd()&&S.arcade.nextWho)startTurn(S.arcade.nextWho);return;}
  if (S?.view) { S.view.ask?.({ k: 'end' }); return; }
  if (S.turn !== 'me' || S.over || S.busy) return;
  if (S.directLog && !S.view) S.directLog.push({ t: S.myTurns | 0, k: 'end' });
  S.awakenPause = false;
  selected = null; S.undo = null;
  endTurnXp(S.me); turnEnd(S.me);
  render();
  if (checkEnd()) return;   // 턴 종료 처리로 승패가 이미 났으면(적 전멸 승리 등) 그대로
  if (mustSummonMissed()) return finish(false, 'mustsummon');   // 아직 승패가 없을 때만 필수 카드 소환 기한 초과 패배
  if (checkTimeout()) return;
  startTurn('ai');
}

// ===== 엔딩 =====
/** MVP = 이번 판 상대에게 가장 많은 피해를 준 내 카드. 피해 기록이 없으면 필드→손패 중 등급·코스트 높은 카드 */
function pickMvp() {
  const best = [...S.log.dmg.values()].sort((a, b) => b.dmg - a.dmg)[0];
  if (best) return best;
  const pool = [...S.me.field.map(u => u.card), ...S.me.hand];
  pool.sort((a, b) => (GRADE_RANK[b.grade] ?? 0) - (GRADE_RANK[a.grade] ?? 0) || b.cost - a.cost);
  return pool[0] ? { card: pool[0], dmg: 0 } : null;
}
function mvpVoice(card) {
  try {
    if (!voiceOn || !voiceSet || !card) return;
    // 승리 보이스: <id>_9 가 있으면 우선, 없으면 기존처럼 스킬 보이스
    if (voiceSet.has(`${card.id}_9`)) return playVoiceKey(`${card.id}_9`) ? `${card.id}_9` : undefined;
    const n = skillsOf(card.id).length;
    for (let i = 1; i <= Math.max(n, 3); i++) { const k = `${card.id}_${i}`; if (voiceSet.has(k)) {
      if (voiceCur) { try { voiceCur.pause(); } catch {} }
      const a = voiceAudio(k); a.volume = voiceVol; a.currentTime = 0; voiceCur = a;
      const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); return k; } }
  } catch {}
}
function showEnding(win, reason) {
  const receipt=S.arcadeReceipt;const mvp=receipt ? receipt.mvp_id ? {card:POOL.find(c=>String(c.id)===receipt.mvp_id)||arcadeCardById(receipt.mvp_id)||{id:receipt.mvp_id,name:receipt.mvp_name},dmg:0} : null : pickMvp(), L = S.log;
  const kind = win === null ? 'draw' : win ? 'win' : 'lose';
  const title = { win: 'VICTORY', lose: 'DEFEAT', draw: 'DRAW' }[kind];
  const sub = { win: '승리!', lose: '패배...', draw: '무승부' }[kind];
  const box = $('end-screen');
  box.className = `end-${kind} hidden fixed inset-0 flex items-center justify-center z-50 p-3 overflow-y-auto`;
  const mvpHTML = mvp ? `<div class="end-mvp ${kind === 'win' ? 'end-mvp-big' : ''}${endFx() ? ' bfx-flip' : ''}">
      <img src="${IMG}${mvp.card.id}.webp" alt="${mvp.card.name}" onerror="this.style.visibility='hidden'">
      <div class="end-mvp-tag">MVP · ${mvp.card.name}${mvp.dmg ? ` · 피해 ${fmt(mvp.dmg)}` : ''}</div></div>` : '';
  const row = (k, v) => `<div class="flex justify-between gap-3 py-1 border-b border-white/10"><span class="text-zinc-400">${k}</span><span class="font-bold text-zinc-100">${v}</span></div>`;
  $('end-title').innerHTML = `<div class="end-slash"><div class="end-big">${title}</div></div>`;
  // 서버가 다시 돌려본 아케이드 승리의 MVP만 도감에 등록됨 (receipt.gallery). 새로 등록된 카드면 한 줄 안내
  const galNew = receipt?.gallery?.new === true && mvp ? `<div class="gal-promo vip-yellow end-gal-new">📖 ${escA(mvp.card.name)} 도감에 새로 등록됐어요!</div>` : '';
  $('end-mvp-wrap').innerHTML = mvpHTML + galNew;
  $('end-stats').innerHTML = row('진행 턴', `${S.myTurns || S.turnNo}턴 (${S.turnNo}라운드)`) + row('준 피해 합계', BFX() ? `<span data-count="${L.total || 0}">${fmt(L.total)}</span>` : fmt(L.total)) + row('사용한 스킬', BFX() ? `<span data-count="${L.skills || 0}" data-suf="회">${L.skills}회</span>` : `${L.skills}회`)
    + row('고용한 용병', L.merc ? `${ic('merc')} ${L.merc.name}` : '없음') + row('진영 HP', `나 ${fmt(Math.max(0, S.me.hp))} : ${fmt(Math.max(0, S.ai.hp))} 상대`);
  S.endShare = `Violence Royale : The Abyss Gate에서 ${sub}${mvp ? ` MVP는 ${mvp.card.name}!` : ''} (${S.turnNo}라운드, 피해 ${fmt(L.total)})`;
  S.endVoice = kind === 'win' && mvp ? () => mvpVoice(mvp.card) : kind === 'lose' && mvp && voiceSet?.has(`${mvp.card.id}_8`) ? () => playVoiceKey(`${mvp.card.id}_8`) : null;   // 패배 보이스 <id>_8
}
async function shareResult() {
  const url = 'https://ag.violenceroyale.com/', text = S?.endShare || 'Violence Royale : The Abyss Gate';
  const msg = $('end-share-msg');
  try { if (navigator.share) { await navigator.share({ title: 'Violence Royale : The Abyss Gate', text, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); msg.textContent = '링크를 복사했어요!'; }
  catch { msg.textContent = `${text} ${url}`; }
}

// 결과 화면을 떠난 뒤 지연 음성/검증 응답이 이전 화면을 되살리지 않도록 분리.
let battleViewEpoch = 0, endingVoiceTimer = 0;
function leaveBattleVoices() {
  setArcadeWait(false);
  battleViewEpoch++;
  clearTimeout(endingVoiceTimer); endingVoiceTimer = 0;
  window.VRVoice?.stopAll();
  window.VRAnnouncer?.stop?.();
  if (voiceCur) { try { voiceCur.pause(); voiceCur.currentTime = 0; } catch {} }
}
function queueEndingVoice(play) {
  clearTimeout(endingVoiceTimer);
  if (!play) return;
  const battle = S, view = battleViewEpoch;
  endingVoiceTimer = setTimeout(() => {
    endingVoiceTimer = 0;
    if (S !== battle || view !== battleViewEpoch || !S.over || $('game').classList.contains('hidden') || $('end-screen').classList.contains('hidden')) return;
    play();
  }, FX_OFF() ? 0 : 500);
}

// ===== 스킬 =====
const whoOf = p => (p === S.me ? 'me' : 'ai');
let pendingDying = [];
/** 사망 파편: 카드 자리에서 작은 조각 8개가 흩어짐 (화면 고정 층 · 끝나면 삭제 · 연출만) */
function deathShards(el) {
  const r = el.getBoundingClientRect(); if (!r.width) return;
  const box = document.createElement('div'); box.className = 'fx-shards'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3, d = 26 + (i % 3) * 12; const b = document.createElement('i'); b.style.setProperty('--dx', `${Math.round(Math.cos(a) * d)}px`); b.style.setProperty('--dy', `${Math.round(Math.sin(a) * d + 14)}px`); b.style.setProperty('--rot', `${i * 47}deg`); box.appendChild(b); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 700);
}
function dyingItem(x) { return x && x.el !== undefined ? x : { el: x, kind: null }; }
const fadeDyingLimit = () => { const w = !FX_OFF() ? killFxWaitMs() : 0; return w ? Math.max(750, w + 250) : 750; };
async function fadeDying() {
  const items = pendingDying.map(dyingItem).filter(x => x.el); pendingDying = [];
  const specialWait = takeKillFxWait();
  const normal = items.filter(x => !x.kind);
  if (normal.length && !FX_OFF()) {
    normal.forEach(({ el }) => { el.classList.add('fx-dying'); if (!REDUCED() && el.isConnected) deathShards(el); });   // #6 기본 사망: 붉은 섬광 → 흑백 → 가라앉음 + 파편
  }
  let wait = 0;
  if (!FX_OFF() && specialWait) wait = REDUCED() ? 160 : specialWait;
  else if (normal.length && !FX_OFF()) wait = fxMs(300);   // fxMs 라서 FX_SPEED 따라 같이 빨라짐
  if (wait) await sleep(wait);
}
const TYPE_COLOR = { '공격': 'bg-red-600', '도발': 'bg-orange-500', '회복': 'bg-emerald-600', '버프': 'bg-sky-600', '디버프': 'bg-purple-600', '보호': 'bg-teal-600' };


/** 스킬 보이스: data/voice/<카드id>_<스킬번호>.mp3 (index.json에 있는 것만). 실패해도 게임은 그대로 진행 */
const VOICE_ON_KEY = 'vrTcgVoiceOn', VOICE_VOL_KEY = 'vrTcgVoiceVol';
let voiceOn = localStorage.getItem(VOICE_ON_KEY) !== '0';
let voiceVol = Math.min(1, Math.max(0, parseFloat(localStorage.getItem(VOICE_VOL_KEY) ?? '0.8') || 0));
let voiceSet = null, voiceCur = null;
const voiceCache = new Map(), voicePending = new Map();
// 재생 중인 보이스 집합: 하나라도 재생 중이면 BGM 덕킹, 모두 끝나면(ended/error/pause) 복구
const voiceActive = new Set();
function voiceDuckSync() { try { window.VRSound?.duck?.(voiceActive.size > 0 || !!window.VRAnnouncer?.active); } catch {} }
try { window.VRAnnouncer?.setSkipCheck?.(() => !!(S?.view?.skip || SWEEPING())); } catch {}
function annState() { return S ? (S.ann ||= { hadCrisis: false, crisisSaid: false, firstKill: false, lastStand: false, lastTurnSaid: false, myLoss: 0, actKills: 0, actKillTimer: 0 }) : null; }
function annPlay(group) { try { return window.VRAnnouncer?.play?.(group) || null; } catch { return null; } }
function annOnDestroy(unit) {
  if (!S || !unit || unit.summoned) return;
  const st = annState(); if (!st) return;
  if (unit.owner === S.me) {
    st.myLoss++;
    if (!st.lastStand && !S.over && S.me.field.filter(u => u !== unit && u.hp > 0).length === 1) {
      st.lastStand = true; annPlay('last_stand');
    }
  } else if (unit.owner === S.ai) {
    st.actKills++;
    clearTimeout(st.actKillTimer);
    const battle = S;
    st.actKillTimer = setTimeout(() => {
      st.actKillTimer = 0;
      if (S !== battle) return;
      const n = st.actKills; st.actKills = 0;
      if (n >= 5) { st.firstKill = true; annPlay('penta_kill'); }
      else if (n === 4) { st.firstKill = true; annPlay('quadra_kill'); }
      else if (n === 3) { st.firstKill = true; annPlay('triple_kill'); }
      else if (n === 2) { st.firstKill = true; annPlay('double_kill'); }
      else if (n === 1 && !st.firstKill) { st.firstKill = true; annPlay('first_kill'); }
    }, 45);
  }
}
function annBattleEnd(win) {
  if (!S) return;
  const st = annState();
  if (win === null) { annPlay('draw'); return; }
  if (!win) { annPlay('defeat'); return; }
  if (st?.hadCrisis) { annPlay('comeback'); return; }
  const perfect = (st?.myLoss || 0) === 0 && (S.me.noBase || S.me.hp >= S.me.maxHp);
  annPlay(perfect ? 'perfect' : 'victory');
}
function trackVoice(a) {
  window.VRVoice?.track(a);
  if (a._duckTracked) return; a._duckTracked = true;
  a.addEventListener('playing', () => { voiceActive.add(a); voiceDuckSync(); });
  const off = () => { voiceActive.delete(a); setTimeout(voiceDuckSync, 60); }; // 60ms 유예: 보이스 교체 시 BGM 출렁임 방지
  ['ended', 'pause', 'error', 'abort', 'emptied'].forEach(ev => a.addEventListener(ev, off));
}
fetch('data/voice/index.json').then(r => r.ok ? r.json() : []).then(a => { voiceSet = new Set(a); const cards = [...voicePending.values()]; voicePending.clear(); preloadVoice(cards); if (S && !S.story) warmEntries(cards); }).catch(() => { voiceSet = new Set(); voicePending.clear(); });
function voiceKey(u, name) {
  try { const i = skillsOf(u.card.id).findIndex(x => x.name === name); return i < 0 ? null : `${u.card.id}_${i + 1}`; } catch { return null; }
}
// 보이스 캐시: 최근에 쓴 순서(LRU)로 최대 VOICE_CACHE_MAX개만 유지. 오래 안 쓴 것은 연결을 끊어 메모리 반환
// (재생 중이거나 5초 안에 쓴 것은 남김 → 한 화면에서 동시에 필요한 보이스가 많아도 다시 받는 일 없음)
const VOICE_CACHE_MAX = 60, VOICE_KEEP_MS = 5000;
function trimVoiceCache() {
  if (voiceCache.size <= VOICE_CACHE_MAX) return;
  const now = performance.now();
  for (const [k, a] of voiceCache) {
    if (voiceCache.size <= VOICE_CACHE_MAX) break;
    if (a === voiceCur || !a.paused || now - (a._vUsed || 0) < VOICE_KEEP_MS) continue;
    voiceCache.delete(k);
    try { a.removeAttribute('src'); a.load(); } catch {}
  }
}
// 보이스 파일 경로: js/voice.js 의 VRVoice.path 하나로 (보이스 언어 설정 반영, 일본어 없으면 기본 파일)
function voicePath(k) { return globalThis.VRVoice?.path ? globalThis.VRVoice.path(k) : `data/voice/${k}.mp3`; }
// 언어를 바꾸면 받아 둔 보이스(다른 언어 파일)를 전부 버림 → 다음 재생부터 새 언어로
function clearVoiceCache() {
  try { if (voiceCur) voiceCur.pause(); } catch {}
  voiceCur = null;
  for (const a of voiceCache.values()) { try { a.pause(); a.removeAttribute('src'); a.load(); } catch {} }
  voiceCache.clear();
}
globalThis.VRVoice?.onLang?.(() => { clearVoiceCache(); renderVoiceLang(); });
function voiceAudio(k) {
  let a = voiceCache.get(k);
  if (a) voiceCache.delete(k);   // 맨 뒤(가장 최근)로 옮김
  else { a = new Audio(); a.preload = 'auto'; a.src = voicePath(k); trackVoice(a); }
  a._vUsed = performance.now(); voiceCache.set(k, a); trimVoiceCache();
  return a;
}
/** 전투 미리 받기: 등장 보이스(<id>_0)만. 스킬 보이스는 내 손패·필드에 올라온 카드만 preloadSkillVoice 로 */
function preloadVoice(cards) {
  if (!voiceSet) { for (const c of cards) voicePending.set(String(c.id), c); return; }
  for (const c of cards) { const entry = `${c.id}_0`; if (voiceSet.has(entry)) voiceAudio(entry); }
}
function preloadSkillVoice(cards) {
  if (!voiceSet) return;
  for (const c of cards) {
    if (c?.id == null) continue;
    skillsOf(c.id).forEach((s, i) => { const k = `${c.id}_${i + 1}`; if (voiceSet.has(k)) voiceAudio(k); });
  }
}
function playVoice(u, name) {
  try {
    if (!voiceOn || !voiceSet || !u || SWEEPING()) return;
    const k = voiceKey(u, name); if (!k || !voiceSet.has(k)) return;
    if (voiceCur) { try { voiceCur.pause(); voiceCur.currentTime = 0; } catch {} }
    const a = voiceAudio(k); a.volume = voiceVol; a.currentTime = 0; voiceCur = a;
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  } catch {}
}
let voiceUnlocked = false;
function unlockVoice() {
  if (voiceUnlocked) return; voiceUnlocked = true;
  try { const a = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq'); a.volume = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch {}
}
document.addEventListener('pointerdown', unlockVoice, { capture: true, once: true });
function renderVoiceBtn() {
  const b = document.getElementById('voice-toggle'), r = document.getElementById('voice-vol');
  if (b) { b.innerHTML = ic(voiceOn ? 'sound_on' : 'sound_off'); b.title = voiceOn ? '스킬 보이스 끄기' : '스킬 보이스 켜기'; }
  if (r) { r.value = String(Math.round(voiceVol * 100)); r.disabled = !voiceOn; }
  const m = document.getElementById('main-voice'), mr = document.getElementById('main-voice-vol');
  if (m) { m.textContent = voiceOn ? 'ON' : 'OFF'; m.setAttribute('aria-checked', String(voiceOn)); m.classList.toggle('on', voiceOn); }
  if (mr) { mr.value = String(Math.round(voiceVol * 100)); mr.disabled = !voiceOn; }
  renderVoiceLang();
}
// 게임설정 → 설정 → 보이스 언어 (영어 = 지금 보이스 / 일본어). localStorage vrTcgVoiceLang
function renderVoiceLang() {
  const cur = window.VRVoice?.lang || 'en';
  document.querySelectorAll('[data-voice-lang]').forEach(b => { const on = b.dataset.voiceLang === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
}
// ===== 효과음 (SE 시트: 코드 → audio/se/00코드_0n.mp3, 변형 중 무작위) =====
// 1 맞는 소리 · 2 카드 소환 · 3 본진 타격 · 4 버튼 클릭 · 5 UR 소환 · 6 MR 소환 · 7 공격하는 소리 · 8 서걱 · 9 바사삭 · 10 얼음 · 11 불 · 12 감전
const SE_FILES = { 1: 4, 2: 2, 3: 4, 4: 3, 5: 1, 6: 1, 7: 3, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1 };
const SE_ON_KEY = 'vrTcgSe', SE_VOL = { 1: 0.1125, 2: 0.15, 3: 0.15, 4: 0.0875, 5: 0.1875, 6: 0.2, 7: 0.1125, 8: 0.15, 9: 0.15, 10: 0.15, 11: 0.15, 12: 0.15 };   // 효과음 음량: 다시 50% (2026-10-22 2차, 처음 값의 25%). 보이스·BGM 은 그대로. 8서걱 9바사삭 10얼음 11불 12감전
let seOn = localStorage.getItem(SE_ON_KEY) !== '0';
const seCache = new Map(), seLast = {};
function playSe(code) {
  try {
    if (!seOn || !code || !SE_FILES[code] || window.TCG_FAST) return;
    const now = performance.now(); if (now - (seLast[code] || 0) < 90) return; seLast[code] = now;
    const k = `${String(code).padStart(3, '0')}_${String(1 + Math.floor(Math.random() * SE_FILES[code])).padStart(2, '0')}`;
    let base = seCache.get(k); if (!base) { base = new Audio(`audio/se/${k}.mp3`); base.preload = 'auto'; seCache.set(k, base); }
    const a = base.paused || base.ended ? base : base.cloneNode();   // 겹쳐 재생 허용
    a.volume = (SE_VOL[code] || 0.125) * (voiceVol || 0.8); a.currentTime = 0;
    const pr = a.play(); if (pr?.catch) pr.catch(() => {});
  } catch {}
}
/** 뽑기 등급 스팅어(gacha_sr/ur): 효과음 취급 — 효과음 토글·음량 규칙(원래 값의 25%) 적용, 재생 중 BGM 덕킹으로 들리게 */
function playStinger(url) {
  try {
    if (!seOn || !url || window.TCG_FAST) return null;
    const a = new Audio(url); a.volume = 0.25 * (voiceVol || 0.8);
    const S2 = window.VRSound; S2?.duck?.(true);
    const off = () => S2?.duck?.(false); a.addEventListener('ended', off); a.addEventListener('error', off);
    a.play().catch(off); return a;
  } catch { return null; }
}
function setSeOn(on) { seOn = !!on; localStorage.setItem(SE_ON_KEY, seOn ? '1' : '0'); renderSeBtn(); }
function renderSeBtn() {
  const b = $('se-toggle'); if (b) { b.innerHTML = ic(seOn ? 'se_on' : 'se_off', { alt: '' }) || (seOn ? '🔔' : '🔕'); b.title = seOn ? '효과음 끄기' : '효과음 켜기'; b.setAttribute('aria-pressed', String(seOn)); }
  const m = $('main-se'); if (m) { m.textContent = seOn ? 'ON' : 'OFF'; m.setAttribute('aria-checked', String(seOn)); m.classList.toggle('on', seOn); }
}
// 버튼 클릭음: 모든 화면의 버튼 (연타는 90ms 간격으로 묶음)
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('button'); if (b && !b.disabled && b.id !== 'se-toggle' && b.id !== 'main-se') playSe(4); }, true);
/** 스킬 컷인: 스킬 이름 배너 + 연출 이미지(data/fx/<파일>, 16:9, 모바일 세로는 가운데 기준으로 양옆 잘림) */
const fxLoaded = new Set();
// 등장 컷인 그림: 전용 이미지가 있으면 그것, 없으면 프로필(신규 카드는 img/npc 로 바로). 덱이 정해지면 미리 받아 디코드.
const entryHas = id => (EVENTS.entry.fx || []).map(String).includes(String(id));
// 등장 컷인 대상: 전용 이미지(entry.fx)나 등장 보이스(<id>_0)가 있으면 등급 무관(#556 이전과 같음),
// 둘 다 없으면 SR 이상(SR·UR·MR·LR)만 프로필 사진으로 대체.
const ENTRY_PORTRAIT_GRADES = new Set(['SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE']);
function hasEntryCutIn(card) {
  if (!card || card.id == null) return false;
  const id = String(card.id);
  return entryHas(id) || !!voiceSet?.has(`${id}_0`) || ENTRY_PORTRAIT_GRADES.has(card.grade);
}
function entryImg(id) { return entryHas(id) ? `data/fx/${id}_0.webp` : portraitFull(id); }
const entryWarm = new Map();
function warmEntries(cards) {
  for (const c of cards || []) {
    const id = c?.id; if (id == null || !hasEntryCutIn(c)) continue;   // 실제로 컷인이 뜨는 카드만
    const src = entryImg(id); if (entryWarm.has(src)) continue;
    const im = new Image(); im.decoding = 'async'; im.src = src;
    entryWarm.set(src, (im.decode ? im.decode() : Promise.resolve()).catch(() => {}));
    if (entryWarm.size > 80) entryWarm.delete(entryWarm.keys().next().value);
  }
}
function entryReady(src, ms = 250) {
  const p = entryWarm.get(src); if (!p) return Promise.resolve();
  return Promise.race([p, sleep(ms)]);
}
// 스킬 연출 그림: 받기만 하던 것을 디코드까지 미리 해 둠 (컷인이 뜰 때 큰 그림 디코드로 버벅이던 문제).
// 디코드된 그림은 메모리를 먹으므로 최근 24장만 붙잡아 둠 (1280×720 ≈ 3.7MB/장).
const fxWarm = new Map();
function warmFx(src) {
  if (fxWarm.has(src)) { const v = fxWarm.get(src); fxWarm.delete(src); fxWarm.set(src, v); return v.p; }
  const im = new Image(); im.decoding = 'async'; im.fetchPriority = 'low'; im.src = src;
  const p = (im.decode ? im.decode() : new Promise(r => { im.onload = im.onerror = r; })).then(() => { v.ok = true; }, () => { v.ok = true; });
  const v = { im, p, ok: false }; fxWarm.set(src, v);
  while (fxWarm.size > 24) { const k = fxWarm.keys().next().value; fxWarm.delete(k); fxLoaded.delete(k.slice(8)); }
  return p;
}
/** 컷인 직전: 그림이 아직 디코드 전이면 최대 ms 만 기다림 (안 받아 둔 그림이면 지금 받기 시작) */
function fxReady(fx, ms = 220) {
  if (!fx || /\.(mp4|webm)$/i.test(fx)) return Promise.resolve();
  const src = `data/fx/${fx}`, v = fxWarm.get(src);
  if (v?.ok) return Promise.resolve();
  fxLoaded.add(fx);
  return Promise.race([warmFx(src), sleep(ms)]);
}
function preloadFx(cards) {
  for (const c of cards) for (const s of skillsOf(c.id)) {
    if (!s.fx || fxLoaded.has(s.fx) || /\.(mp4|webm)$/i.test(s.fx)) continue;
    fxLoaded.add(s.fx); warmFx(`data/fx/${s.fx}`);
  }
  try { preloadVoice(cards); } catch {}
  warmPortraits(cards);
  if (!S?.story) warmEntries(cards);   // 등장 컷인은 아케이드 전용
}
const thumbWarmed = new Map();
function warmThumbs(cards) {
  for (const c of cards || []) {
    if (c?.id == null) continue;
    const src = cardThumb(c.id); if (thumbWarmed.has(src)) continue;
    const im = new Image(); im.decoding = 'async'; im.fetchPriority = 'high';
    im._ok = !('onload' in im); im.onload = im.onerror = () => { im._ok = true; flushHeavy(); };   // 다 받으면 미뤄 둔 큰 그림·보이스 시작
    thumbWarmed.set(src, im); im.src = src;
    if (thumbWarmed.size > 96) thumbWarmed.delete(thumbWarmed.keys().next().value);
  }
}
// 등장 컷인 그림 미리 디코드: 아케이드 시작 때 손패 + 덱 앞 4장 (예전 10장 → 4장, 큰 1792×1008 그림 디코드 부담 줄임)
function primeBattleMedia(entryAhead = 0) {
  if (!S) return;
  if (entryAhead && !S.story) warmEntries([...S.me.hand, ...S.ai.hand, ...S.me.deck.slice(0, entryAhead), ...S.ai.deck.slice(0, entryAhead)]);
  const visible = [...S.me.hand, ...S.ai.hand, ...S.me.field.map(u => u.base || u.card), ...S.ai.field.map(u => u.base || u.card)];
  const next = [...S.me.deck.slice(0, 2), ...S.ai.deck.slice(0, 2)];
  warmThumbs([...visible, ...next]);
  queueHeavy([...visible, ...next], [...S.me.hand, ...S.me.field.map(u => u.base || u.card), ...S.ai.field.map(u => u.base || u.card)]);
}
// 썸네일 먼저: 새 카드(패 섞기·드로우)의 썸네일(장당 ~19KB)을 다 받을 때까지 큰 미디어(원본 초상화 ~120KB·스킬 연출 그림·보이스, 장당 ~250KB)는 잠깐 미룸.
// 최대 1.2초만 기다림. 썸네일이 이미 있으면 예전처럼 바로 받음.
const heavyFx = new Map(), heavySk = new Map(); let heavyT = 0;
const thumbOk = c => { const im = thumbWarmed.get(cardThumb(c.id)); return !im || im._ok; };
function queueHeavy(fxCards, skCards) {
  for (const c of fxCards) if (c?.id != null) heavyFx.set(String(c.id), c);
  for (const c of skCards) if (c?.id != null) heavySk.set(String(c.id), c);   // 스킬 보이스: 쓸 수 있는 카드만 (손패에 들어오거나 필드에 나오면 받기 시작)
  flushHeavy();
  if ((heavyFx.size || heavySk.size) && !heavyT) heavyT = setTimeout(() => flushHeavy(true), 1200);
}
function flushHeavy(force = false) {
  if (!force && [...heavyFx.values()].some(c => !thumbOk(c))) return;
  if (heavyT) { clearTimeout(heavyT); heavyT = 0; }
  const fx = [...heavyFx.values()], sk = [...heavySk.values()]; heavyFx.clear(); heavySk.clear();
  if (fx.length) preloadFx(fx);
  try { if (sk.length) preloadSkillVoice(sk); } catch {}
}
// 상세 창 초상화: 손패·필드에 이미 뜬 썸네일(img/thumb)을 먼저 보여 주고, 원본(bt_img)이 디코드되면 교체.
// GitHub raw 원본은 캐시가 짧아 모바일에서 까만 칸이 잠깐 보이던 문제를 막음.
const portraitWarmed = new Set();
function portraitFull(id) { return (window.cardImgOverride || (x => x))(`${IMG}${id}.webp`); }
function warmPortraits(cards) {
  for (const c of cards || []) {
    const id = c?.id; if (id == null) continue;
    const k = String(id); if (portraitWarmed.has(k)) continue;
    portraitWarmed.add(k);
    const im = new Image(); im.decoding = 'async'; im.fetchPriority = 'low'; im.src = portraitFull(id);   // 상세 창용 원본: 썸네일보다 뒤로
  }
}
function fillDetailPortrait(img, id) {
  if (!img || id == null) return;
  const full = portraitFull(id), k = String(id);
  portraitWarmed.add(k);
  const apply = () => { if (img.isConnected && String(img.dataset.id) === k) img.src = full; };
  const hi = new Image();
  hi.decoding = 'async';
  hi.onload = () => { if (typeof hi.decode === 'function') hi.decode().then(apply).catch(apply); else apply(); };
  hi.src = full;
  if (hi.complete && hi.naturalWidth) apply();
}
function cutInHTML(u, name, fx, passive) {
  const media = fx ? (/\.(mp4|webm)$/i.test(fx) ? `<video src="data/fx/${fx}" autoplay muted playsinline class="cutin-media"></video>` : `<img src="data/fx/${fx}" class="cutin-media" alt="" onerror="this.remove()">`) : '';
  const bands = BFX() ? '<i class="cut-band cut-band-t" aria-hidden="true"></i><i class="cut-band cut-band-b" aria-hidden="true"></i><i class="cut-speed" aria-hidden="true"></i>' : '';
  return `${bands}${media}<div class="cutin-text cutin-text-bottom"><div class="cutin-skill text-xl md:text-3xl font-black tracking-tight">${passive ? ic('skill', { alt: '패시브' }) + ' ' : ic('skill', { alt: '스킬' }) + ' '}${name}</div></div>`;
}
/** 슬래시 착지 순간(약 19%) 화면 살짝 흔들기 — 모션 줄이기 설정이면 생략 */
let impactTimer;
function slashImpact(ms) {
  if (FX_OFF() || REDUCED() || !ms) return;
  clearTimeout(impactTimer);
  impactTimer = setTimeout(() => {
    const root = document.querySelector('main') || document.body;
    root.classList.remove('fx-shake'); void root.offsetWidth; root.classList.add('fx-shake');
    setTimeout(() => root.classList.remove('fx-shake'), 330);
  }, Math.round(ms * 0.19));
}
/** 2026-12-17: 앞 컷인(주로 패시브 이미지)의 애니메이션이 끝난 뒤에도 #cutin 이 cutin 클래스를 잠깐 갖고 있으면,
 *  다음 스킬 컷인이 같은 클래스를 다시 붙여도 끝난 애니메이션이 다시 시작되지 않아 컷인이 화면 밖(끝난 위치)에 그대로 있었음
 *  → 스킬 컷인이 가끔 안 보이던 원인. 매번 hidden 으로 되돌리고 다시 그리게 해서 애니메이션을 처음부터 시작 */
function restartCutin(el) { cutTok++; clearTimeout(passiveTimer); el.className = 'hidden'; void el.offsetWidth; }   // 앞 패시브 컷인의 숨김 타이머도 취소 → 새 컷인이 곧바로 사라지지 않게
let cutTok = 0, passiveTimer = null;
async function cutIn(u, name, fx, passive = false) {
  playVoice(u, name);
  if (!passive) { skillEl = u?.card?.class; skillElAt = performance.now(); }
  if (CUT_OFF() || (FX_OFF() && !fx)) return;   // 연출 스킵 중엔 이미지 있는 스킬만 짧게
  if (fx) await fxReady(fx);   // 디코드 전이면 잠깐(≤220ms) 기다렸다 띄움 → 반쯤 그려진 그림·멈칫 방지
  const el = $('cutin');
  el.innerHTML = cutInHTML(u, name, fx, passive);
  const ms = FX_OFF() ? CUT_QUICK : cutinMs(fx ? 1300 : passive ? 500 : 750);
  el.style.setProperty('--dur', `${ms}ms`);
  restartCutin(el);
  el.className = `cutin ${fx ? 'cutin-img' : ''} fixed left-0 right-0 z-40 pointer-events-none text-center ${whoOf(u.owner) === 'me' ? 'cutin-me' : 'cutin-ai'}`;
  // 폴리시4 #9: 피해는 컷인이 반대쪽으로 '베고 나가는' 순간(85%)에 들어가고, 남은 꼬리(15%)는 피해 연출과 겹쳐 사라짐. 연출 끔(SKIP·빨리감기·연출 스킵)이면 예전 그대로
  const hitAt = FX_OFF() || REDUCED() ? ms : Math.round(ms * 0.85), tok = ++cutTok;
  slashImpact(ms);
  await sleep(hitAt);
  if (hitAt >= ms) { el.className = 'hidden'; resetHScroll(); return; }
  el.classList.add('cutin-hit');
  setTimeout(() => { if (tok === cutTok && el.classList.contains('cutin')) { el.className = 'hidden'; resetHScroll(); } }, ms - hitAt);
}
// ===== 등장 컷인 (data/voice/<id>_0 보이스 + data/fx/<id>_0 이미지, 없으면 프로필) · 만남/인연 이벤트 (data/events.json) =====
let EVENTS = { entry: { fx: [] }, events: [] };
fetch('data/events.json').then(r => r.ok ? r.json() : null).then(d => { if (d) EVENTS = { entry: { fx: [], ...(d.entry || {}) }, events: Array.isArray(d.events) ? d.events : [] }; }).catch(() => {});
function playVoiceKey(k) {
  try {
    if (!voiceOn || !voiceSet?.has(k)) return null;
    if (voiceCur) { try { voiceCur.pause(); voiceCur.currentTime = 0; } catch {} }
    const a = voiceAudio(k); a.volume = voiceVol; a.currentTime = 0; voiceCur = a;
    const pr = a.play(); if (pr?.catch) pr.catch(() => {}); return a;
  } catch { return null; }
}
const fxQueue = []; let fxQueueRun = false;
async function runFxQueue() {
  if (fxQueueRun) return; fxQueueRun = true;
  try { while (fxQueue.length) { const job = fxQueue.shift(); try { await job(); } catch (err) { reportError('fxQueue', err); } } } finally { fxQueueRun = false; }
}
/** 카드가 필드에 나왔을 때: 등장 컷인(있으면) → 이벤트 확인 */
function onEnter(who, u) {
  if (!S || !u) return;
  if (S.story) return;   // 등장 컷인·이벤트 매칭씬은 아케이드 전용 (스토리·탑·PvP·토벌·전쟁·튜토리얼은 생략)
  const id = String((u.base || u.card).id);
  // 등장 컷인: 전용 이미지(entry.fx)·등장 보이스가 있으면 등급 무관, 없으면 SR 이상만 프로필 사진으로 (hasEntryCutIn)
  if (S.undoneIds?.has(id)) { checkEvents(); return; }
  if (hasEntryCutIn(u.base || u.card) && !S.fxSeen.has(`entry:${u.uid}`)) {
    S.fxSeen.add(`entry:${u.uid}`);
    fxQueue.push(() => entryCutIn(u, id)); runFxQueue();
  }
  checkEvents();
}
// 시련의 탑: UR·MR 등장 컷인은 카드마다 하루 1번 (00:00 KST 초기화, 이 브라우저 기준). 스토리·아케이드는 그대로
const isUrMr = u => ['ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'].includes((u.base || u.card).grade);
const Q_ENTRY_KEY = 'vrTcgQuestEntryCutin';
function questEntrySeenToday(u, id) {
  const g = (u.base || u.card).grade; if (g !== 'ULTRA RARE' && g !== 'MYTHIC RARE' && g !== 'LEGENDARY RARE') return false;
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let d; try { d = JSON.parse(localStorage.getItem(Q_ENTRY_KEY) || '{}'); } catch { d = {}; }
  if (d.day !== day) d = { day, ids: [] };
  if (d.ids.includes(id)) return true;
  d.ids.push(id); try { localStorage.setItem(Q_ENTRY_KEY, JSON.stringify(d)); } catch {}
  return false;
}
async function entryCutIn(u, id) {
  if (!S || S.over) return;
  playVoiceKey(`${id}_0`);
  if (FX_OFF()) return;
  const el = $('cutin');
  const img = entryImg(id);
  await entryReady(img);   // 미리 받아 둔 그림이 디코드될 때까지 (최대 250ms) 기다렸다가 연출 시작
  if (!S || S.over) return;
  el.innerHTML = `<img src="${img}" class="cutin-media ${img.startsWith('data/') ? '' : 'cutin-portrait'}" alt="" onerror="this.remove()"><div class="cutin-text"><div class="text-xl md:text-3xl font-black tracking-tight">${escHtml(u.card.name)}</div></div>`;
  const ms = cutinMs(1300);
  el.style.setProperty('--dur', `${ms}ms`);
  restartCutin(el); resetHScroll();
  el.className = `cutin cutin-img cutin-entry fixed left-0 right-0 z-40 pointer-events-none text-center ${whoOf(u.owner) === 'me' ? 'cutin-me' : 'cutin-ai'}`;
  slashImpact(ms);
  await sleep(ms);
  if (el.classList.contains('cutin-entry')) el.className = 'hidden'; resetHScroll();
}
const fieldIds = p => new Set(p.field.map(x => String((x.base || x.card).id)));
/** 이벤트 조건 확인 (게임당 이벤트별 1회) */
function checkEvents() {
  if (!S || S.over || S.story) return;   // 아케이드 전용
  S.evSeen ||= new Set();
  const A = fieldIds(S.me), B = fieldIds(S.ai);
  const has = (set, ids) => ids.some(x => set.has(String(x)));
  for (const ev of EVENTS.events) {
    if (!ev?.id || S.evSeen.has(ev.id)) continue;
    let ok = false;
    if (ev.type === 'encounter' && Array.isArray(ev.sides) && ev.sides.length === 2) {
      const [x, y] = ev.sides; ok = (has(A, x) && has(B, y)) || (has(A, y) && has(B, x));
      if (ok && Array.isArray(ev.excludeSides) && ev.excludeSides.length === 2) {   // 더 구체적인 조우(m0078)가 우선: 제외 쌍이 대면하면 이 이벤트는 발동하지 않음
        const [p, q] = ev.excludeSides;
        if ((has(A, p) && has(B, q)) || (has(A, q) && has(B, p))) ok = false;
      }
    } else if (ev.type === 'combo') {
      const c = combos().find(c => c.name === ev.combo); if (c) ok = c.cards.every(id => A.has(String(id))) || c.cards.every(id => B.has(String(id)));
    }
    if (!ok) continue;
    S.evSeen.add(ev.id);
    log(`🎬 이벤트: ${ev.title || ev.id}`, 'text-pink-300 font-bold');
    fxQueue.push(() => showEvent(ev)); runFxQueue();
  }
}
/** 아케이드 조우 영상 연출: 무음 영상(ev.video, 보통 6초 · 일부 10초). 재생 종료 시 자동 닫힘, 탭하면 즉시 건너뛰기 */
function showEvent(ev) {
  if (window.TCG_FAST || FX_OFF() || !ev?.video) return Promise.resolve();
  return new Promise(resolve => {
    let el = $('event-layer');
    if (!el) { el = document.createElement('div'); el.id = 'event-layer'; document.body.appendChild(el); }
    let done = false, loadTimer = null, playTimer = null, hardTimer = null;
    const v = document.createElement('video');
    v.className = 'ev-vid';
    v.muted = true;
    v.defaultMuted = true;
    v.autoplay = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('autoplay', '');
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    const close = () => {
      if (done) return;
      done = true;
      clearTimeout(loadTimer);
      clearTimeout(playTimer);
      clearTimeout(hardTimer);
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
      el.className = 'hidden';
      el.onclick = null;
      resetHScroll();
      el.innerHTML = '';
      resolve();
    };
    el.className = 'ev-layer ev-video-layer';
    el.innerHTML = `<div class="ev-vid-wrap">${ev.title ? `<div class="ev-title">🎬 ${escHtml(ev.title)}</div>` : ''}<button type="button" class="ev-skip">건너뛰기 ⏭</button></div>`;
    el.querySelector('.ev-vid-wrap')?.prepend(v);
    el.onclick = e => { e.stopPropagation(); close(); };
    v.onended = () => close();
    v.onerror = () => close();
    // 안전 종료 시간: 영상 실제 길이(v.duration) + 여유 1.2초 (최소 6.8초 · 최대 20초), 길이를 모르면 12초
    const playLimitMs = () => {
      const dur = Number(v.duration);
      if (!Number.isFinite(dur) || dur <= 0) return 12000;
      return Math.min(20000, Math.max(6800, Math.ceil(dur * 1000) + 1200));
    };
    // 전체 제한 시간: 불러오는 시간까지 감안해 영상 길이 + 6초 (최소 10초 · 최대 24초)
    const hardLimitMs = () => {
      const dur = Number(v.duration);
      if (!Number.isFinite(dur) || dur <= 0) return 20000;
      return Math.min(24000, Math.max(10000, Math.ceil(dur * 1000) + 6000));
    };
    v.onloadedmetadata = () => {
      if (done) return;
      clearTimeout(hardTimer);
      hardTimer = window.setTimeout(close, hardLimitMs());
    };
    v.onplaying = () => {
      if (done) return;
      clearTimeout(loadTimer);
      if (!playTimer) playTimer = window.setTimeout(close, playLimitMs());
    };
    v.oncanplay = () => {
      if (done) return;
      clearTimeout(loadTimer);
      const pr = v.play();
      if (pr && typeof pr.catch === 'function') pr.catch(() => close());
    };
    loadTimer = window.setTimeout(() => { if (!done && v.readyState < 2) close(); }, 3500);
    hardTimer = window.setTimeout(close, 20000);   // 메타데이터를 읽으면 영상 길이에 맞춰 다시 설정
    v.src = ev.video;
    v.load();
  });
}
/** 전투 시작 때 미뤄 둔 0턴 패시브 컷인: 등장 컷인 대기열 뒤에 차례로 (연출 스킵이면 각 0.6초) */
function flushHeldPassives() {
  const held = S?.holdPassive || []; if (S) S.holdPassive = null;
  for (const [u, n] of held) fxQueue.push(() => new Promise(r => { if (!S || S.over) return r(); passiveCutIn(u, n); setTimeout(r, FX_OFF() ? CUT_QUICK : cutinMs(1100)); }));
  if (held.length) runFxQueue();
}
/** 패시브 발동 연출: 카드별·스킬별 게임당 첫 발동만 큰 이미지(비동기, 턴 진행을 막지 않음), 이후는 작은 글자만 */
// 패시브 이미지 컷인이 떠 있는 동안 일괄 공격은 다음 공격을 기다림 (가려서 안 보이던 문제) — 끝나는 시각까지 대기
let passiveUntil = 0;
const passiveWait = () => { const ms = passiveUntil - performance.now(); return ms > 0 ? sleep(Math.min(ms, 4000)) : Promise.resolve(); };
// 패시브 MR 영상 대기열: 영상이 끝날 때까지 다음 행동(공격·스킬·AI 행동)이 vidWait() 로 기다림
let vidGate = Promise.resolve();
let mrCancel = null;
const vidWait = () => vidGate;
// 연출 ON: 등장 컷인·조우 이벤트·대기열 패시브 컷인·MR 영상이 끝날 때까지 AI/AUTO/공격을 기다림.
// 연출 OFF·빨리감기면 바로 반환. 큐가 멈추면 전투가 멈추지 않게 20초 안전 타임아웃.
const FX_WAIT_MAX = 20000;
function cutsceneBusy() {
  if (typeof FX_OFF === 'function' && FX_OFF()) return false;
  if (fxQueueRun || (fxQueue && fxQueue.length)) return true;
  if (typeof passiveUntil === 'number' && passiveUntil > performance.now()) return true;
  return false;
}
async function cutsceneWait(maxMs) {
  if (typeof vidWait === 'function') await vidWait();
  if (typeof FX_OFF === 'function' && FX_OFF()) return;
  const cap = maxMs ?? FX_WAIT_MAX;
  const t0 = Date.now();
  while (cutsceneBusy() && Date.now() - t0 < cap && (!S || !S.over)) {
    const slice = Math.min(80, cap - (Date.now() - t0));
    if (slice <= 0) break;
    await (typeof sleep === 'function' ? sleep(slice) : new Promise(r => setTimeout(r, slice)));
  }
}
function passiveCutIn(u, name) {
  if (!S || SWEEPING()) return;
  if (S.holdPassive) { S.holdPassive.push([u, name]); return; }   // 전투 시작: 등장 컷인이 먼저
  S.fxSeen ||= new Set(); const key = `${u.uid}:${name}`;
  if (S.fxSeen.has(key)) return;
  const s = u.sk?.find(x => x.name === name);
  // MR 카드 패시브: 첫 발동 때 영상 (data/fx/mr/<id>_<n>.mp4). 없거나 실패하면 기존 패시브 컷인
  if (!FX_OFF() && mrVideoGrade(u) && s) {
    S.fxSeen.add(key); const st = S;
    mrVideo(u, s).then(ok => { if (!ok && S === st && !SWEEPING() && !S.view?.skip) passiveCutInPlain(u, name, s); }).catch(() => {});
    return;
  }
  passiveCutInPlain(u, name, s, key);
}
async function passiveCutInPlain(u, name, s, key = null) {
  if (s?.fx || FX_OFF()) playVoice(u, name);
  if (CUT_OFF() || !s?.fx) { if (key && voiceKey(u, name)) S.fxSeen.add(key); return; }
  if (key) S.fxSeen.add(key);
  const st = S; await fxReady(s.fx); if (S !== st) return;   // 디코드 전이면 잠깐(≤220ms) 기다림
  const el = $('cutin');
  el.innerHTML = cutInHTML(u, name, s.fx, true);
  const ms = FX_OFF() ? CUT_QUICK : cutinMs(1100);
  el.style.setProperty('--dur', `${ms}ms`);
  restartCutin(el); resetHScroll(); // 애니메이션 재시작
  el.className = `cutin cutin-img fixed left-0 right-0 z-40 pointer-events-none text-center ${whoOf(u.owner) === 'me' ? 'cutin-me' : 'cutin-ai'}`;
  slashImpact(ms); passiveUntil = performance.now() + ms;
  clearTimeout(passiveTimer); { const ptok = cutTok; passiveTimer = setTimeout(() => { if (ptok === cutTok && !el.classList.contains('cutin-entry')) { el.className = 'hidden'; resetHScroll(); } }, ms); }
}

/** MR 스킬 영상: data/fx/mr/<카드id>_<스킬번호>.mp4 (영상은 항상 음소거, 소리는 기존 스킬 보이스).
 *  카드 인스턴스별 전투 중 스킬마다 첫 사용 때만. 탭하면 넘김. 파일 없음·로드 실패 → false (기존 컷인으로) */
function mrVideo(u, s) {
  // Active and passive MR clips share ONE queue. Returning each job lets both
  // callers and the view stepper wait without a timeout advancing the engine.
  const battle = S;
  const job = vidGate.then(() => S === battle && !SWEEPING() && !S?.view?.skip ? playMrVideo(u, s) : false);
  vidGate = job.then(() => {}, () => {});
  return job;
}
// 2026-12-25: 형님이 새로 준 3:4 세로 스킬 영상(544×720)이 있는 MR·LR 카드. 이 카드들은 모든 전투 모드(스토리·스페셜·탑·대전·아케이드)에서
// 스킬을 쓸 때마다 정지 이미지 컷인 없이 항상 해당 스킬 영상을 재생 (영상 로드 실패 때만 기존 컷인으로 안전 폴백)
const MR_SKILL_MOVIE_ALWAYS = new Set(['10060', '10062', '10311', '10326', '10334', '10335', '10546']);
const mrVideoGrade = u => ['MYTHIC RARE', 'LEGENDARY RARE'].includes((u.base || u.card).grade);
const mrSkillMovieAlways = u => MR_SKILL_MOVIE_ALWAYS.has(String(u.card.id)) || (u.base ? MR_SKILL_MOVIE_ALWAYS.has(String(u.base.id)) : false);
function playMrVideo(u, s) {
  if (FX_OFF() || !mrVideoGrade(u)) return Promise.resolve(false);
  const always = mrSkillMovieAlways(u);
  // 스토리 전투에서는 모든 MR 카드의 스킬·패시브 영상을 끄고 기존 이미지 컷인 (형님 2026-12-16). 탑(quest)·대전 뷰(view)·아케이드는 영상 유지
  // → 2026-12-25 형님 요청: 새 3:4 영상이 있는 MR·LR 은 스토리(챕터 0 포함)·스페셜 전투에서도 영상 재생
  if (!always && S?.story && !S.story.quest && !S.story.view) return Promise.resolve(false);
  const i = skillsOf(u.card.id).findIndex(x => x.name === s.name); if (i < 0) return Promise.resolve(false);
  if (!always) { const seen = (u.mrVid ||= new Set()); if (seen.has(i)) return Promise.resolve(false);
  seen.add(i); }
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = always ? 'mr-vid mr-vid-portrait' : 'mr-vid'; ov.setAttribute('role', 'button'); ov.setAttribute('aria-label', '탭하여 넘기기');
    const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto';
    ov.innerHTML = `<div class="mr-vid-cap"><b>${escHtml(s.name)}</b></div><div class="mr-vid-skip">탭하여 넘기기</div>`; ov.prepend(v);
    let done = false, shown = false, t0, t1;
    const end = ok => { if (done) return; done = true; clearTimeout(t0); clearTimeout(t1); try { v.pause(); } catch {} ov.remove(); if (mrCancel === cancel) mrCancel = null; res(ok); };
    const cancel = () => end(true); mrCancel = cancel;
    // Watch for stalled playback, not clip length: long, healthy videos must finish.
    const progress = () => { if (done) return; clearTimeout(t1); t1 = window.setTimeout(() => end(shown), 15000); };
    v.onplaying = v.ontimeupdate = progress;
    v.onerror = () => end(shown);
    v.onended = () => end(true);
    v.oncanplay = () => { if (shown || done) return; shown = true; clearTimeout(t0); document.body.appendChild(ov); playVoice(u, s.name);
      progress(); v.play().catch(() => end(true)); };
    ov.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(true); });
    t0 = window.setTimeout(() => end(false), 2500);   // 로드가 늦거나 파일 없음 → 기존 컷인
    v.src = `data/fx/mr/${u.card.id}_${i + 1}.mp4`; v.load();
  });
}

async function castSkill(who, u, s, force = false) {
  if (S?.view) { if (who === 'me' && S.view.ask && skillState(u, s).ok) S.view.ask({ k: 'skill', i: S.view.A0.indexOf(u), s: s.name }); return; }   // PvP·전쟁 화면: 엔진에 입력만 넘김
  const p = S[who];
  if (S.over || !p.field.includes(u) || !(force || skillState(u, s).ok)) return;
  // 스킬은 연출(MR 스킬 영상·컷인)이 끝난 뒤에 실제로 적용된다. 그 사이 같은 카드의 스킬 버튼이 다시 눌리면
  // 아직 행동 전(canAttack)이라 한 번 더 기록되고, 서버 재계산은 두 번째 스킬을 행동 완료/전투 종료 뒤 행동으로 보고
  // '전투 기록이 맞지 않아요'로 거부한다 (챕터0 0-3 [각성] 임유리 스킬 연타). 진행 중인 행동이 있으면 새 스킬 입력은 무시.
  if (who === 'me' && !force && (S.busy || S.turn !== 'me')) return;
  if (who === 'me' && !force) noteAct('skill', { i: p.field.indexOf(u), s: s.name });
  if (who === 'me') S.undo = null;
  const prevBusy = S.busy; S.busy = true; selected = null; if (who === 'me') { S.awakenPause = false; S.meActed = true; }
  try {
    if (typeof cutsceneWait === 'function') await cutsceneWait();
    if (S.over || !p.field.includes(u)) return;
    render();
    // 실시간 PvP: 스킬 발동 즉시 서버로 전송 → 상대(피격자) 화면에도 MR 영상·컷인이 곧바로 같이 시작 (예전엔 내 영상이 끝난 뒤 arcadeRun 에서 보내서 상대가 늦게 봤음)
    if (S?.rt && who === 'me' && !S.rt.replaying && S.arcade) { S.rt.sentSkill = { i: p.field.indexOf(u), s: s.name }; S.rt.sendAction({ k: 'skill', i: p.field.indexOf(u), s: s.name }); }
    if (!(await mrVideo(u, s))) await withTimeout(cutIn(u, s.name, s.fx), 3000);
    const targetWho = who === 'me' ? 'ai' : 'me';
    await peekBefore(!$(`${targetWho}-boss`).classList.contains('hidden') ? $(`${targetWho}-boss`) : $(`${targetWho}-field`));   // 상대 쪽 먼저 보이고 타격
    pendingDying = [];
    beginSkillKill(u, s);
    S.arcade ? arcadeRun(who,{k:'skill',i:p.field.indexOf(u),s:s.name}) : force ? forceSkill(u, s) : useSkill(u, s);
    await vidWait();
    if (who === 'me') { if(!S.arcade) S.log.skills++; try { window.dispatchEvent(new CustomEvent('vr:daily', { detail: { k: 'skill' } })); } catch {} }
    renderHero('me'); renderHero('ai');
    await sleep(fxMs(450));
    await withTimeout(fadeDying(), fadeDyingLimit());
    endSkillKill();
  } catch (err) {
    reportError('skill', err);
  } finally {
    if (S?.rt) S.rt.sentSkill = null;   // 연출 전에 보낸 스킬이 중간에 취소돼도 다음 행동 전송이 막히지 않게
    endSkillKill();
    $('cutin').className = 'hidden'; resetAnim();
    S.busy = prevBusy;
    if (!prevBusy) fastForward = false;
    render();
    if (who === 'me') TUT('skill_used', { skill: s.name });
    checkEnd();
  }
}

/** 엔진 이벤트 → 로그·연출 */
function onEngine(e) {
  if (!S) return;
  // 소탕 시뮬(quest-sim)의 유닛 이벤트는 화면 전투와 무관 → 무시 (rules.js 가 공용 skills.js 의 emit 을 거침)
  if (e.unit && e.unit.owner && e.unit.owner !== S.me && e.unit.owner !== S.ai) return;
  const uEl = u => u && unitEl(whoOf(u.owner), u);
  const nm = u => u.card.name;
  if (e.type === 'dealt') { if (e.src.owner === S.me) { const L = S.log, k = e.src.card.id, r = L.dmg.get(k) || { card: e.src.card, dmg: 0 }; r.dmg += e.dmg; L.dmg.set(k, r); L.total += e.dmg; } return; }
  switch (e.type) {
    case 'skill': if (/^(UR|MR)$/.test(e.unit.card.grade)) bigSkillAt = performance.now(); log(`${e.unit.owner.name}: ${nm(e.unit)} ⚡[${e.skill.name}] (MP ${e.skill.mp})`, 'text-fuchsia-300'); break;
    case 'passive': log(`${e.unit.owner.name}: ${nm(e.unit)} ✨[${e.name}]${e.text ? ' — ' + e.text : ''}`, 'text-fuchsia-200'); if (!FX_OFF()) dmgNumber(uEl(e.unit), `✨${e.name}`, '#f0abfc'); if (!CUT_OFF()) passiveCutIn(e.unit, e.name); break;
    case 'dmg': if (e.tick) { const el = uEl(e.unit); tickFx(el, e.tick); shake(el, { dmg: 0 }); dmgNumber(el, `-${fmt(e.dmg)}`, ({ curse: '#c084fc', bleed: '#f87171', burn: '#fb923c' })[e.tick] || '#a3e635', false, 'fx-dmg-tick'); break; }   // 지속 피해 틱: 피 대신 독·저주 연출
    { playSe(1); const el = uEl(e.unit); shake(el, { dmg: e.dmg, crit: critSet.has(e.unit), big: isBigHit() }); if (performance.now() - skillElAt < 2500) elemFx(el, skillEl); if (typeof e.dmg !== 'number' || e.dmg > 0) hitFx(el, 'blood'); if (typeof e.dmg === 'number') critNum(el, e.dmg, e.unit); else dmgNumber(el, e.dmg); break; }
    case 'hero': { if (e.dmg > 0) playSe(3); const el = heroEl(whoOf(e.p)); if (bossView() && e.dmg > 0) floatText(`진영 -${fmt(e.dmg)}`, 'text-red-300 text-3xl font-black', whoOf(e.p)); shake(el, { dmg: e.dmg, big: isBigHit() }); if (e.dmg > 0) hitFx(el, 'blood'); dmgNumber(el, `-${fmt(e.dmg)}`, e.kind === 'self' ? '#fca5a5' : undefined); log(`${e.p.name} 본진 ${fmt(e.dmg)} 피해${e.kind === 'self' ? ' (자기 공격)' : ''}`, 'text-orange-300'); break; }
    case 'heal': { const el = uEl(e.unit); if (e.why === '재생') tickFx(el, 'regen'); dmgNumber(el, `+${fmt(e.amt)}`, e.why === '재생' ? '#fde68a' : '#6ee7b7'); break; }
    case 'heroHeal': dmgNumber(heroEl(whoOf(e.p)), `+${fmt(e.amt)}`, '#6ee7b7'); log(`${e.p.name} 본진 HP +${fmt(e.amt)}`, 'text-emerald-300'); break;
    case 'leaderDown': {
      const pc = Math.round((e.pct || 0.3) * 100);
      if (e.base) { const el = heroEl(whoOf(e.p)); shake(el, { dmg: e.dmg }); dmgNumber(el, `-${fmt(e.dmg)}`, '#fca5a5'); }
      log(`👑 ${e.p.name}: 리더 ${nm(e.unit)} 쓰러짐! 리더 스킬 해제 · ${e.base ? `진영 HP −${fmt(e.dmg)} (최대의 ${pc}%)` : `아군 진영 HP −${pc}% (남은 아군 ${e.n}장, 총 ${fmt(e.dmg)} 피해)`}`, 'text-red-400 font-bold');
      annPlay('leader_down');
      break; }
    case 'destroy': { const el = uEl(e.unit), kind = (!FX_OFF() && skillKillKind()) || null; log(`${nm(e.unit)} 파괴!`, 'text-zinc-400'); pendingDying.push({ el, kind }); if (kind && el) queueKillFx(el, kind, { playSe, reduced: REDUCED() }); if (S.story?.rules) storyOnDeath(e.unit); annOnDestroy(e.unit); break; }
    case 'block': if (S.story && S.log.blocks && S.me.field.includes(e.unit)) { const k = String(e.unit.swap?.base.id || e.unit.card.id); S.log.blocks[k] = (S.log.blocks[k] || 0) + 1; } break;
    case 'refund': if (S.story && e.owner === S.me && e.killer?.card) { const k = String(e.killer.swap?.base.id || e.killer.card.id); S.log.kills[k] = (S.log.kills[k] || 0) + 1; }
      log(`${nm(e.killer)} 처치 보상: 마나 +${e.refund}`, 'text-sky-300'); if (e.refund > 0 && !FX_OFF()) dmgNumber(heroEl(whoOf(e.owner)), `${ic('mana')} +${e.refund} 마나`, '#7dd3fc', true); renderHero(whoOf(e.owner)); break;
    case 'levelup': log(`${nm(e.unit)} Lv${e.level}`, 'text-amber-300'); dmgNumber(uEl(e.unit), `⬆ Lv${e.level}`, '#fcd34d'); break;
    case 'status': { const st = STATUS[e.kind]; const t = e.kind === 'mod' ? e.text : `${st?.icon || ''} ${st?.label || e.kind}`; dmgNumber(uEl(e.unit), e.kind === 'mod' ? escHtml(t) : `${icOf(st)} ${escHtml(st?.label || e.kind)}`, '#c4b5fd', true); log(`${nm(e.unit)}: ${t}`, 'text-purple-300'); if (isStatusFxKind(e.kind)) statusApplyFx(uEl(e.unit), e.kind); { const ik = impactOf(e); if (ik) impactFx(uEl(e.unit), ik); } break; }
    case 'crit': critSet.add(e.unit); critFx(uEl(e.unit)); playSe(3); log(`💥 치명타! ${nm(e.src)} → ${nm(e.unit)}`, 'text-yellow-300'); annPlay('critical'); break;
    case 'elfx': { const f = EL_FX[e.kind]; if (e.kind === 'drain') elemFx(uEl(e.unit), 'drain'); if (f) { dmgNumber(uEl(e.unit), f[0], f[1], false, 'fx-dmg-mini'); log(`${nm(e.unit)}: ${f[2]}`, 'text-zinc-300'); } break; }
    case 'immune': dmgNumber(uEl(e.unit), `${ic('immune')} 면역`, '#93c5fd', true); break;
    case 'heroImmune': dmgNumber(heroEl(whoOf(e.p)), `${ic('immune')} 무효`, '#93c5fd', true); break;
    case 'stagger': { const el = uEl(e.unit); log(`💫 ${nm(e.unit)} 흔들림! (ATK·DEF -${Math.round(RULES.STAGGER_DOWN * 100)}%, 받는 피해 일부 → 진영)`, 'text-red-300'); if (el && !FX_OFF()) { el.classList.remove('fx-stagger'); void el.offsetWidth; el.classList.add('fx-stagger'); setTimeout(() => el.classList.remove('fx-stagger'), 700); } annPlay('guard_stagger'); break; }
    case 'resist': dmgNumber(uEl(e.unit), '✳️ 면역', '#93c5fd'); break;
    case 'miss': log(`${nm(e.unit)}: ${e.text}`, 'text-zinc-400'); dmgNumber(uEl(e.unit), 'MISS', '#a1a1aa'); annPlay('evade'); break;
    case 'mp': if (typeof e.amt === 'string' || e.amt > 0) dmgNumber(uEl(e.unit), `MP +${e.amt}`, '#60a5fa'); else dmgNumber(uEl(e.unit), `MP ${e.amt}`, '#60a5fa'); if (typeof e.amt === 'number' && e.amt) impactFx(uEl(e.unit), e.amt < 0 ? 'mpDown' : 'mpUp'); break;
    case 'fx': impactFx(uEl(e.unit), e.fx); break;   // 맞는 순간 연출만 (디버프 해제·쿨타임 감소·버프 제거·디버프 +1·반격 처치)
    case 'forced': log(e.text, 'text-purple-300'); shake(uEl(e.unit)); if (e.target && e.unit.st?.confuse) confuseAllyFx(uEl(e.target)); break;
    case 'paraSkip': paraSkipFx(uEl(e.unit), e.freeze ? 'freeze' : 'para'); break;
    case 'revive': log(`${e.p.name}: ${e.card.name} 부활 → 손패`, 'text-emerald-300'); annPlay('revive'); break;
    case 'log': log(e.text, 'text-zinc-300'); break;
  }
}

// ===== 간단한 AI =====
// ===== 스토리 적 턴 대본 (story.rules.aiScript) =====
// [{ turn: 적의 N번째 턴, unit: 카드 id(없으면 첫 카드), say: ['대사', …], skill: '스킬 이름'(해금·MP 무시), end: true(그 턴 다른 행동 없이 종료) }]
// 대사는 그 카드 위 말풍선 (탭하면 다음, 자동 2.4초). 대본 없는 턴은 평소 AI
function aiScriptStep() { const L = S.story?.rules?.aiScript || S.at?.aiScript; return L ? L.find(x => x.turn === (S.ai.ownTurns | 0)) : null; }
function sayBubble(u, text) {
  return new Promise(res => {
    const host = u && unitEl('ai', u); const b = document.createElement('div'); b.className = 'ai-say pop'; b.textContent = text;
    document.body.appendChild(b);
    const r = host?.getBoundingClientRect(); if (r) { b.style.left = Math.max(8, Math.min(innerWidth - 268, r.left + r.width / 2 - 130)) + 'px'; b.style.top = Math.max(8, r.bottom + 8) + 'px'; } else b.classList.add('ai-say-center');
    let done = false; const fin = () => { if (done) return; done = true; b.remove(); document.removeEventListener('pointerdown', fin, true); res(); };
    setTimeout(() => document.addEventListener('pointerdown', fin, true), 200); setTimeout(fin, FX_OFF() ? 0 : 2400);
  });
}
async function runAiScript(st) {
  const ai = S.ai, u = (st.unit && ai.field.find(x => String(x.card.id) === String(st.unit))) || ai.field[0];
  for (const t of st.say || []) { if (S.over) return; log(`${u?.card.name || ai.name}: “${t}”`, 'text-rose-200'); await sleep(AI_DELAY()); await sayBubble(u, t); }
  if (st.skill && u && !S.over) { const s = (u.sk || []).find(x => x.name === st.skill) || { name: st.skill, mode: 'active' }; await castSkill('ai', u, s, true); await sleep(AI_DELAY()); }
  if (st.end !== false) ai.field.forEach(x => { x.canAttack = false; });
}

async function aiTurn() {
  if(S?.arcade)return arcadeAiTurn();
  try {
  S.busy = true; render();
  await sleep(AI_DELAY());
  if (typeof cutsceneWait === 'function') await cutsceneWait();
  const ai = S.ai, me = S.me;
  { const st = aiScriptStep(); if (st) { await runAiScript(st); if (st.end !== false) throw { scripted: true }; } }   // 대본 턴: 다른 행동 없이 종료
  // 1) 비싼 카드부터 낼 수 있는 만큼 소환
  // 0) 위험한 고코스트 카드 회수
  if (S.at) {   // 아케이드 튜토리얼 적: 정해 둔 것만 (소환은 aiSummon, 스킬은 aiSkills) + 기본 공격
    if (S.at.aiSummon) for (const c of [...ai.hand]) if (canSummon(c, ai, me).ok) { summon('ai', c); await sleep(AI_DELAY()); }
  } else {
  for (const u of [...ai.field]) if (aiShouldRecall(u, ai, me)) { recall('ai', u); await sleep(AI_DELAY()); }
  if (aiWantShuffle(ai, me)) { useAction('ai', 'shuffle'); await sleep(AI_DELAY()); }
  if (aiWantAccel(ai, true)) { useAction('ai', 'accel'); await sleep(AI_DELAY()); }
  { const v = aiPickSacrifice(ai, me); if (v) { doSacrifice('ai', v); await sleep(AI_DELAY()); } }
  for (const c of aiSummonOrder(ai.hand)) {
    if (canSummon(c, ai, me).ok) { summon('ai', c); await sleep(AI_DELAY()); }
  }
  { const gc = aiPickGuard(ai); if (gc) { placeGuard('ai', gc); await sleep(AI_DELAY()); } }
  { const sw = aiPickGuardSwap(ai); if (sw) { swapGuard('ai', guardOf(ai), sw); await sleep(AI_DELAY()); throw { guardSwap: true }; } }   // 교체 = 턴 종료
  for (let it; (it = aiPickItem(ai, me));) { equipItem('ai', it[1], it[0]); await sleep(AI_DELAY()); }
  if (aiWantAccel(ai)) { useAction('ai', 'accel'); await sleep(AI_DELAY()); }
  if (aiWantFieldHeal(ai)) { useAction('ai', 'fieldheal'); await sleep(AI_DELAY()); }
  if (aiWantBuff(ai)) { useAction('ai', 'buff'); await sleep(AI_DELAY()); }
  }
  // 2) 스킬 또는 공격: 쓸 만한 스킬이 있으면 스킬(공격 대신), 아니면 유리한 교환 우선 공격
  await vidWait();
  if (typeof cutsceneWait === 'function') await cutsceneWait();
  if (ai.field.some(u => u.canAttack)) scrollBottom();   // 준비 끝 → 공격은 내 쪽에서 보기
  for (const u of [...ai.field]) {
    await vidWait();
    if (S.over || S.awakenPause) break;
    if (!ai.field.includes(u) || !u.canAttack) continue;
    if (spareBlocked(u)) { u.canAttack = false; log(`${u.card.name}: 공격할 대상이 없어 턴을 넘겨요`, 'text-zinc-400'); floatText(`${u.card.name} 행동 안 함`, 'text-zinc-300 text-sm', 'ai'); await sleep(AI_DELAY()); continue; }
    const sk = S.at && !S.at.aiSkills ? null : aiPickSkill(u);
    if (sk) { await castSkill('ai', u, sk); await sleep(AI_DELAY()); continue; }
    const best = aiPickTarget(u, ai, me);
    if (best === undefined) continue;
    await attack('ai', u, best);
    await sleep(AI_DELAY());
  }
  if (!S.over && !S.awakenPause && !S.at && aiWantHeal(ai)) { useAction('ai', 'heal'); await sleep(AI_DELAY()); }
  } catch (err) { if (!err?.guardSwap && !err?.scripted) reportError('aiTurn', err); }
  if (S.awakenPause) { S.awakenAiPending = false; awakenPlayerControl(); return; }
  // 오류가 나도 턴은 반드시 넘어감
  const ai = S.ai;
  try { if (!S.over) { endTurnXp(ai); turnEnd(ai); render(); checkEnd() || checkTimeout(); } } catch (err) { reportError('aiTurnEnd', err); }
  if (S.awakenPause) { S.awakenAiPending = false; awakenPlayerControl(); return; }
  resetAnim(); S.busy = false; fastForward = false;
  if (!S.over) startTurn('me');
}

// ===== 렌더링 =====
const RARITY = {
  'NORMAL':      { short: 'N',  label: '노멀',       cls: 'rar-n' },
  'RARE':        { short: 'R',  label: '레어',       cls: 'rar-r' },
  'HIGH RARE':   { short: 'HR', label: '하이 레어',  cls: 'rar-hr' },
  'SUPER RARE':  { short: 'SR', label: '슈퍼 레어',  cls: 'rar-sr' },
  'ULTRA RARE':  { short: 'UR', label: '울트라 레어', cls: 'rar-ur' },
  'MYTHIC RARE': { short: 'MR', label: '미식 레어',  cls: 'rar-mr' },
  'LEGENDARY RARE': { short: 'LR', label: '레전더리 레어', cls: 'rar-lr' },
};
const rarityOf = c => RARITY[c.grade] || RARITY.NORMAL;
// ===== 카드 정보 공통 (전투 상세·확대·마이페이지·내 카드·갤러리): 그림 위주, 글자 최소 =====
/** 지역: 끝의 '구' 제거 (강남구 → 강남), 단 '중구'는 그대로 */
const regionShort = r => { r = String(r || '').trim(); return r === '중구' || r.length < 2 ? r : r.replace(/구$/, ''); };
const escA = s => String(s ?? '').replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
/** 머리줄: 이름 (지역) · showCost면 옆에 COST n. 나이는 화면에 넣지 않음 */
function cardTitle(c, lead = '', showCost = false) {
  const a = regionShort(c.region);
  const cost = showCost && c.cost != null && c.cost !== '' ? ` <span class="ci-cost">COST ${fmt(c.cost)}</span>` : '';
  return `<span class="ci-name">${lead}${escA(c.name)}</span>${a ? ` <span class="ci-sub">(${escA(a)})</span>` : ''}${cost}`;
}
/** 전투 중 표시용 스탯: 레벨·버프가 반영된 사본. 원본/엔진 값은 건드리지 않음 */
function fieldUnitByUid(uid) {
  if (uid == null || uid === '' || !S) return null;
  return (S.me?.field || []).concat(S.ai?.field || []).find(x => String(x.uid) === String(uid)) || null;
}
function battleInfoCard(c, unit) {
  if (!c || !unit) return c;
  const live = { ...c, ATK: unit.card.ATK, DEF: unit.card.DEF, HP: unit.maxHp ?? unit.card.HP, cost: unit.card.cost ?? c.cost };
  live.power = calcPower(live, skillsOf(live.id));
  return live;
}
/** 상세·확대 공통: 이미지 옆 하단 HP(빨강)·MP(파랑) 바 */
function cardHmpBars(unit, hp) {
  if (!unit) return '';
  const maxHp = unit.maxHp || unit.card?.HP || 0;
  const curHp = hp != null && hp !== '' ? +hp : unit.hp;
  const hpPct = maxHp ? Math.max(0, Math.min(100, curHp / maxHp * 100)) : 0;
  const maxMp = unit.maxMp || 0, curMp = unit.mp || 0;
  const mpPct = maxMp ? Math.max(0, Math.min(100, curMp / maxMp * 100)) : 0;
  return `<div class="ci-hmp"><div class="ci-hmp-col" title="HP ${fmt(curHp)}/${fmt(maxHp)}"><div class="ci-hmp-lab"><span>HP</span><b>${fmt(curHp)}/${fmt(maxHp)}</b></div><div class="ci-hmp-track"><div class="ci-hmp-fill hp" style="width:${hpPct}%"></div></div></div><div class="ci-hmp-col" title="MP ${fmt(curMp)}/${fmt(maxMp)}"><div class="ci-hmp-lab"><span>MP</span><b>${fmt(curMp)}/${fmt(maxMp)}</b></div><div class="ci-hmp-track"><div class="ci-hmp-fill mp" style="width:${mpPct}%"></div></div></div></div>`;
}
function cardStatRow(c, hp, power, unit) {
  return `<div class="ci-statrow">${cardStats(c, unit ? null : hp, power, !!unit)}${cardHmpBars(unit, hp)}</div>`;
}
/** 스킬 수 아이콘: 그림순이 img/ui/skill_count.webp (icons.js skill_count), 없으면 📜 */
/** 태그줄: 등급 약자 · 속성 아이콘 · 스킬 수 · 클래스 + 작은 태그(추가) */
function cardTags(c, extra = []) {
  const r = rarityOf(c), e = ELEMENTS[c.class] || ELEMENTS.WIND, n = skillsOf(c.id).length;
  return `<div class="ci-tags"><span class="rar-badge rar-inline ${r.cls}" title="${r.label}">${r.short}</span><span class="ci-el" title="${e.label}">${icOf(e)}</span>${n ? `<span class="ci-tag" title="스킬 ${n}개">${window.VRIcon?.or?.('skill_count', '📜') || '📜'}${n}</span>` : ''}<span class="ci-tag ci-cls">${escA(c.attribute || '')}</span>${extra.filter(Boolean).map(t => `<span class="ci-tag">${t}</span>`).join('')}</div>`;
}
/** ATK/DEF/HP: 아이콘 + 숫자 */
function cardStats(c, hp = null, power = false, hideHp = false) {
  return `${power ? `<div class="ci-power" title="전투력 (레벨 반영)">${ic('power', { alt: '전투력' })} <span>POWER</span> <b>${fmt(c.power)}</b></div>` : ''}<div class="ci-stats"><span class="ci-st atk" title="ATK">${ic('atk', { alt: 'ATK' })}<b>${fmt(c.ATK)}</b></span><span class="ci-st def" title="DEF">${ic('def', { alt: 'DEF' })}<b>${fmt(c.DEF)}</b></span>${hideHp ? '' : `<span class="ci-st hp" title="HP">${ic('hp', { alt: 'HP' })}<b>${hp != null ? fmt(+hp) + '/' : ''}${fmt(c.HP)}</b></span>`}</div>`;
}
function cardHTML(c, { hp, size = 'md', dim = false, mine = false, uid } = {}) {
  const e = ELEMENTS[c.class] || ELEMENTS.WIND;
  const small = size === 'sm';
  const rar = rarityOf(c), nSk = skillsOf(c.id).length;
  const bdr = mine ? (() => { try { const id = window.VRCosmo?.borderId?.(); return id ? `<span class="cosmo-bdr" style="border-image-source:url('img/ui/border/${id}.webp')" aria-hidden="true"></span>` : ''; } catch { return ''; } })() : '';
  return `
  <div class="card-frame ${rar.cls} relative ${small ? 'w-[64px] md:w-[96px]' : 'w-[78px] md:w-[110px]'} bg-zinc-900 rounded-xl overflow-hidden ${dim ? 'opacity-50' : ''} shadow-lg" data-grade="${rar.short}">
    ${bdr}<img src="${cardThumb(c.id)}" data-id="${c.id}" class="card-img w-full aspect-[3/4] object-cover" alt="${c.name}">
    <button type="button" class="zoom-btn absolute bottom-[46px] md:bottom-[58px] right-1" data-zoom="${c.id}"${uid != null ? ` data-uid="${uid}"` : ''}${hp != null ? ` data-hp="${hp}"` : ''} title="크게 보기" aria-label="크게 보기">🔍</button>
    <div class="absolute top-1 left-1 w-6 h-6 md:w-7 md:h-7 rounded-full bg-sky-600 text-white text-[11px] md:text-xs font-black flex items-center justify-center border border-white/40">${c.cost}</div>
    <div class="absolute top-1 right-1 text-sm md:text-base" title="${e.label}">${icOf(e)}</div>
    <div class="rar-badge absolute left-1 top-7 md:top-9" title="${rar.label}">${rar.short}</div>
    ${nSk ? `<div class="sk-count absolute right-1 top-6 md:top-8" title="스킬 ${nSk}개">✦${nSk}</div>` : ''}
    <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent px-1 pt-4 pb-1">
      <div class="text-[10px] md:text-xs font-bold truncate">${c.name}</div>
      <div class="text-[9px] md:text-[10px] text-amber-400 font-bold">${ic('power', { alt: '', cls: 'ui-ic-sm' })}${fmt(c.power)}</div>
      <div class="flex justify-between whitespace-nowrap tracking-tighter ${small ? 'text-[8px]' : 'text-[9px]'} md:text-[11px] font-bold">
        <span class="text-orange-400">${ic('atk', { cls: 'ui-ic-sm' })}${fmt(c.ATK)}</span><span class="st-hp text-red-400">${ic('hp', { cls: 'ui-ic-sm' })}${fmt(hp ?? c.HP)}</span><span class="text-sky-400">${ic('def', { cls: 'ui-ic-sm' })}${fmt(c.DEF)}</span>
      </div>
    </div>
  </div>`;
}

// ===== DOM 차이 반영 (깜빡임 방지): 같은 자리의 같은 태그면 속성·글자만 고치고, 카드는 data-uid 로 짝을 맞춤 =====
/** 다시 그리기 줄이기: 같은 카드(uid)의 새 모습(클래스+내용)이 지난번과 같고, 그 사이 다른 코드가 건드리지 않았으면 내용 만들기·비교를 건너뜀 */
function sameCheck(w, container) {
  const sig = w.className + '\u0001' + w.__h; w.__sig = sig;
  const cur = container && [...container.children].find(el => el.dataset.uid === String(w.dataset.uid));
  if (cur && cur.__sig === sig && cur.className === w.className && cur.__len === cur.innerHTML.length && (cur.getAttribute('style') || '') === (cur.__style || '')) w.__same = true;
  else w.innerHTML = w.__h;   // 바뀐 카드만 HTML 만들기
}
function stampSigs(o, n) {
  const m = new Map([...n.childNodes].filter(x => x.__sig).map(x => [String(x.dataset.uid), x.__sig]));
  for (const el of o.children) { const sg = m.get(el.dataset.uid); if (sg == null) continue; el.__sig = sg; el.__len = el.innerHTML.length; el.__style = el.getAttribute('style') || ''; }
}
function restampLen(...bs) { for (const b of bs) if (b) for (const el of b.children) if (el.__sig) el.__len = el.innerHTML.length; }
function morphNode(o, n) {
  if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType === 1 && (o.dataset.uid || '') !== (n.dataset.uid || ''))) { o.replaceWith(n); return n; }
  if (o.nodeType === 3 || o.nodeType === 8) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return o; }
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  morphChildren(o, n); return o;
}
function morphChildren(o, n) {
  const keyed = new Map(); for (const c of o.children) if (c.dataset?.uid) keyed.set(c.dataset.uid, c);
  const want = [...n.childNodes];
  want.forEach((nc, i) => {
    let cur = o.childNodes[i];
    const k = nc.nodeType === 1 && nc.dataset.uid;
    if (k && keyed.has(k) && keyed.get(k) !== cur) { const m = keyed.get(k); o.insertBefore(m, cur || null); cur = m; }   // 카드 순서가 바뀌어도 같은 노드 재사용
    if (nc.__same && cur === keyed.get(k)) return;   // 바뀐 게 없는 카드: 그대로 둠 (다시 그리기 생략)
    if (!cur) o.appendChild(nc); else morphNode(cur, nc);
  });
  while (o.childNodes.length > want.length) o.lastChild.remove();
}
function patchHTML(el, html) { if (!el) return; const t = document.createElement('div'); t.innerHTML = html; morphChildren(el, t); }
function fixImages(root) {
  root.querySelectorAll('img.card-img').forEach(img => {
    img.onerror = () => { img.onerror = null; img.src = `${IMG}${img.dataset.id}.webp`; };
  });
}

/** 진영 HP 글자: 줄어들 때 0.3초 동안 숫자가 내려감 (보이는 글자만 · 값·로직 그대로). 연출 끄기·모션 줄이기면 바로 */
function countTo(el, to, max) {
  if (!el) return; const txt = v => `${fmt(v)} / ${fmt(max)}`, from = el._hp;
  el._hp = to; cancelAnimationFrame(el._raf);
  if (from == null || to >= from || FX_OFF() || REDUCED()) { el.textContent = txt(to); return; }
  const t0 = performance.now(), D = 300;
  const step = t => { const k = Math.min(1, (t - t0) / D), v = Math.round(from + (to - from) * (1 - (1 - k) * (1 - k))); el.textContent = txt(v); if (k < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
}
function renderHero(who) {
  const p = S[who], max = p.maxHp || RULES.HERO_HP;
  countTo($(`${who}-hp`), p.hp, max);
  { const bar = $(`${who}-hpbar`), w = Math.max(0, p.hp / max * 100) + '%'; bar.style.width = w;
    let g = bar.parentElement.querySelector('.hp-ghost'); if (!g) { g = document.createElement('div'); g.className = 'hp-ghost hud-ghost'; g.style.width = w; bar.parentElement.classList.add('hp-bar'); bar.parentElement.prepend(g); } g.style.width = w; }
  $(`${who}-mana`).innerHTML = (p.manaPool ? `<b class="pool-mana">${p.mana}</b> / ${p.maxMana} <small class="pool-note">(충전 없음)</small>${(() => { const n = mustLeft().length; if (!n) return ''; const left = Math.max(0, S.mustSummon.by - S.myTurns + (S.turn === 'me' ? 1 : 0)); return ` <span class="pool-must">📌 필수 카드 소환까지 ${left}턴</span>`; })()}` : `${p.mana} / ${p.maxMana}`) + (p.accel ? ` ${ic('mana_accel', { cls: 'ui-ic-sm' })}+${RULES.MANA_PER_TURN + p.accel * RULES.ACCEL_BONUS}/턴` : '');
  $(`${who}-deck`).textContent = p.deck.length;
  $(`${who}-handcount`).textContent = p.hand.length;
}

// ===== 내 남은 턴 표시 =====
const myMax = () => maxTurns() / 2;
function myTurnsLeft() { return Math.max(0, myMax() - S.myTurns + (S.turn === 'me' && !S.over ? 1 : 0)); }
function renderTurnsLeft() {
  const el = $('my-turns'); if (!el) return;
  if (!isFinite(myMax())) { el.className = 'turns-ok'; $('my-turns-n').textContent = '∞'; $('my-turns-max').textContent = ''; $('my-turns-pips').innerHTML = ''; return; }
  const n = myTurnsLeft(), lvl = n <= 2 ? 'crit' : n <= 5 ? 'warn' : 'ok';
  el.className = `turns-${lvl}`;
  $('my-turns-n').textContent = n; $('my-turns-max').textContent = '/' + myMax();
  $('my-turns-pips').className = `mt-1 turns-${lvl}-p`;
  $('my-turns-pips').innerHTML = Array.from({ length: myMax() }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
}
function lastTurnToast() {
  annPlay('last_turn');
  const t = document.createElement('div');
  t.className = 'last-turn-toast'; t.textContent = '⏳ 마지막 턴!';
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

const hpPrev = new Map();
const hpText = t => String(t || '').replace(/체력/g, 'HP');
// 전투 중 스킬 설명 팝업 (ⓘ 또는 사용 버튼 길게 누르기). 바깥 누르면 닫힘. 스킬은 쓰지 않음
function skillInfoPop(unit, s) {
  if (!s) return; document.getElementById('sk-pop')?.remove();
  const slv = s.mode === 'active' && unit ? skillLvOf(unit, s) : 1, cd = s.mode === 'active' ? (unit?.cd ? skillCd(unit, s) : skillCdAt(s.cooldown, slv)) : 0, smp = unit?.cd ? skillMp(unit, s) : s.mp;   // 증표·장비 반영
  const el = document.createElement('div'); el.id = 'sk-pop'; el.className = 'sk-pop';
  el.innerHTML = `<div class="sk-pop-c" role="dialog" aria-label="스킬 설명"><div class="sk-pop-h">${unit?.card ? `<img src="${cardThumb(unit.card.id)}" alt="">` : ''}<div><span class="px-1.5 rounded text-[10px] font-bold text-white ${TYPE_COLOR[s.type] || 'bg-zinc-600'}">${s.type || ''}</span>
    <b>${s.name}</b><small>${s.mode === 'active' ? `MP ${smp} · 쿨 ${cd}${slv > 1 ? ` · Lv${slv}` : ''}` : '패시브'}</small></div></div>
    <div class="sk-pop-d">${hpText(s.desc) || '설명 없음'}${s.note ? `<div class="sk-pop-n">${hpText(s.note)}</div>` : ''}</div>
    ${unit ? `<div class="sk-pop-mp">MP ${unit.mp}/${unit.maxMp}</div>` : ''}</div>`;
  el.addEventListener('click', e => { if (!e.target.closest('.sk-pop-c')) el.remove(); });
  el.addEventListener('contextmenu', e => e.preventDefault());
  document.body.appendChild(el);
}
let fieldSeen = { me: null, ai: null }, lastTurnKey = null, fxOwner = null;   // 연출용 (전투 시작 때 초기화)
function turnBanner(mine) {
  document.getElementById('turn-banner')?.remove();
  const b = document.createElement('div'); b.id = 'turn-banner'; b.className = mine ? 'me' : 'ai'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = `<span>${mine ? '내 턴' : '상대 턴'}</span>`; document.body.appendChild(b);
  setTimeout(() => b.remove(), 650);
}
function render() {
  fxRectReset();
  fitBoardSoon();
  renderAutoBtn();
  maybeAutoEndTurn();
  primeBattleMedia();
  renderTurnsLeft();
  if (!S) return;
  if (fxOwner !== S) { fxOwner = S; fieldSeen = { me: null, ai: null }; lastTurnKey = null; }   // 새 전투: 등장·턴 배너 기준 초기화
  renderHero('me'); renderHero('ai');
  const myTurn = !!S && S.turn === 'me' && !S.over && !S.busy;
  const tl = isFinite(maxTurns()) ? `${Math.min(S.totalTurns, maxTurns())}/${maxTurns()}턴` : `${S.totalTurns}턴 (무제한)`;
  { // 턴 바뀜 배너 (0.6초 · 기다리지 않음 · 스킵/빨리감기/연출 스킵/모션 줄이기면 없음)
    const key = `${S.turn}:${S.totalTurns}`;
    if ((S.turn === 'me' || S.turn === 'ai') && !S.over && key !== lastTurnKey) { const first = lastTurnKey === null; lastTurnKey = key; if (!first && !FX_OFF() && !REDUCED() && !S.view?.skip) turnBanner(S.turn === 'me'); }
  }
  $('turn-info').textContent = S.over ? '게임 종료' : S.turn === 'wait' ? '⚔️ 전투 준비' : (S.turn === 'me' ? `내 턴 · ${tl}` : `상대 턴 · ${tl}...`);
  $('end-turn').disabled = !myTurn;
  for (const type of Object.keys(ACTIONS)) {
    const c = canAction(type, S.me), btn = $(`act-${type}`);
    btn.disabled = !myTurn || !c.ok;
    btn.querySelector('.reason').textContent = !myTurn ? '' : (c.ok ? '' : c.reason);
  }
  { const btn = $('act-merc'), done = S.mercBought >= Merc.MAX_PER_BATTLE;
    btn.disabled = !myTurn || done || !!S.limitedAids || !!S.rt;
    btn.querySelector('.reason').textContent = S.rt ? '실시간 대전' : S.limitedAids ? '일반대전 전용' : myTurn && done ? '이번 판 고용 완료' : ''; }
  if (S.rt) {
    $('auto-btn')?.classList.add('hidden');
    if (!S.me.deck.length) { const b = $('act-shuffle'); b.disabled = true; b.querySelector('.reason').textContent = '덱 없음'; }
  }
  if (S.story) { const b = $('act-shuffle'); b.disabled = true; b.querySelector('.reason').textContent = '스토리 불가'; }
  $('attack-all').disabled = !myTurn || (S.view ? !batchAttackReady(S.me, S.ai) : !S.me.field.some(u => u.canAttack));
  { const rb = $('reserve-btn'), r = S.reserve?.[0]; if (rb) { rb.classList.toggle('hidden', !r || !!S.view); if (r) { rb.querySelector('img').src = `${cardThumb(r.card.id)}`; rb.disabled = !myTurn || (r.cost || 0) > S.me.mana; } } }
  const selU = selected != null ? S.me.field.find(x => x.uid === selected) : null;
  if (selected != null && (!selU || !myTurn)) selected = null;
  const atkSel = selU?.canAttack ? selU : null;
  const tg = attackTargets(S.me, S.ai, atkSel);
  $('ai-boss')?.classList.toggle('base-target', !!atkSel && tg.hero);
  $('ai-hero').classList.toggle('ring-4', !!atkSel && tg.hero);
  $('ai-hero').classList.toggle('ring-red-500', !!atkSel && tg.hero);
  $('ai-hero').classList.toggle('opacity-70', S.turn === 'me' && !tg.hero);
  $('hero-hint').innerHTML = bossView() ? (S.over ? '' : '첫 2턴에는 보스를 공격할 수 없어요.') : S.story && S.over ? '' : S.ai.noBase ? (S.over ? '' : $('game').classList.contains('view-raid') ? '🐉 균열 토벌: 15턴 동안 보스에게 최대한 큰 피해를!' : (S.story?.rules?.mustKill || []).length ? '👑 보스를 쓰러뜨리면 승리' : '⚔️ 일반전: 상대 카드를 모두 쓰러뜨리면 승리') : S.turn === 'me' && !S.over ? (tg.hero ? `${ic('taunt', { alt: '' })} 상대 진영 공격 가능` : `${ic('def', { alt: '' })} ${escHtml(tg.reason)}`) : '';
  $('hero-hint').className = `text-center text-[11px] md:text-xs font-bold ${tg.hero ? 'text-emerald-400' : 'text-amber-300'}`;

  { // 체력 위기 (30% 이하): 화면 가장자리 붉은 깜빡임 + 체력바 색. 진영이 없으면(스토리) 필드 전체 HP 비율
    const p = S.me, f = p.field.filter(u => !u.undying), mx = f.reduce((a, u) => a + (u.maxHp || 0), 0);
    const r = !p.noBase ? (p.maxHp ? p.hp / p.maxHp : 1) : mx ? f.reduce((a, u) => a + Math.max(0, u.hp), 0) / mx : 1;
    const inCrisis = !S.over && r > 0 && r <= 0.3;
    if (inCrisis) { const st = annState(); if (st) { st.hadCrisis = true; if (!st.crisisSaid) { st.crisisSaid = true; annPlay('crisis'); } } }
    const low = BFX() && inCrisis;
    $('game').classList.toggle('bfx-low', low);
    // 아케이드만: 붉게 깜빡일 때 crisis BGM, 회복·종료 시 아케이드 전투곡으로 (mute·덕킹은 setTrack이 그대로)
    if (!S.story && !S.at) {
      try {
        const cri = window.VR_BGM?.crisis || 'audio/crisis.mp3', arc = 'audio/arcade_battle.mp3';
        const cur = window.VRSound?.track, want = low ? cri : arc;
        if (cur !== want && (low || cur === cri)) window.VRSound?.setTrack?.(want);
      } catch {}
    }
  }
  for (const who of ['ai', 'me']) {
    const p = S[who];
    const lsk = p.leaderSkill, lAlive = lsk && p.field.some(x => x.isLeader);
    patchHTML($(`${who}-syn`), [
      lsk ? `<span class="px-1.5 rounded-full text-[10px] font-bold ${lAlive ? 'bg-amber-600/70 text-amber-50' : 'bg-zinc-700 text-zinc-400 line-through'}" title="리더 스킬 (${escHtml(lsk.name)} · ${escHtml(lsk.label)}): ${escHtml(lsk.text)}${lAlive ? '' : ' — 리더가 쓰러져 해제됨'}">${ic('crown', { alt: '' })}${escHtml(lsk.label)} ${escHtml(lsk.short)}</span>` : '',
      ...p.activeSyn.map(x => { const el = ELEMENTS[x.cls] || {}; return `<span class="px-1.5 rounded-full bg-white/10 text-[10px] font-bold" title="속성 시너지: ${el.label || x.cls} ${x.n}장 → ATK·DEF +${Math.round(x.pct * 100)}%">${icOf(el)}×${x.n} +${Math.round(x.pct * 100)}%</span>`; }),
      ...p.activeCombos.map(c => `<span class="px-1.5 rounded-full bg-fuchsia-700/60 text-[10px] font-bold" title="조합 [${c.name}]: ${c.scope === 'all' ? '아군 전체' : '조합 카드'} ${hpText(c.desc)} +${Math.round(c.value * 100)}%">🔗${c.name}</span>`),
      p.actionLock > 0 ? '<span class="px-1.5 rounded-full bg-red-800 text-[10px] font-bold" title="셔플·보강·강화·필드 회복 사용 불가">🔒고유기술 봉인</span>' : '',
      p.st?.heroShield ? `<span class="px-1.5 rounded-full bg-sky-800 text-[10px] font-bold" title="본진 방어력 +300% (피해 1/4)">${ic('def')}본진 방어</span>` : '',
      p.st?.heroInvuln ? `<span class="px-1.5 rounded-full bg-sky-800 text-[10px] font-bold" title="본진 공격 무효">${ic('immune')}본진 무적</span>` : '',
    ].join(''));
    const box = $(`${who}-field`);
    const bossBox = $(`${who}-boss`);
    // 깜빡임 방지: 새로 만든 뒤 기존 DOM 에 차이만 반영(morph, 카드 uid 기준). 바뀌지 않은 노드·그림·애니메이션은 그대로 유지
    const nb = document.createElement('div'), nbb = document.createElement('div'), binds = [];
    if (bossBox) bossBox.classList.toggle('hidden', !S.guardMode && !S[who].field.some(u => u.undying));
    { const slot = !!bossBox && !bossBox.classList.contains('hidden') && !S[who].noBase;   // 진영 칸이 진영 HP를 보여 주면 정보 상자의 진영 HP는 숨김 (중복 제거)
      $(`${who}-hp`).classList.toggle('hidden', S[who].noBase || (slot && !bossView())); $(`${who}-hpbar`).parentElement.classList.toggle('hidden', S[who].noBase || (slot && !bossView())); }
    if (bossBox && S.guardMode && !guardOf(S[who])) nbb.innerHTML = `<div class="base-unit base-empty${BFX() ? ' base-thin' : ''}"><div class="base-ring"><div class="base-img base-ph">${ic('def', { alt: '' })}</div></div><div class="base-name" title="${who === 'me' ? '수비대장 비어 있음' : '수비대장 없음'}">${BFX() ? 'EMPTY' : who === 'me' ? '수비대장 비어 있음' : '수비대장 없음'}</div>${S[who].noBase ? '' : baseHpBar(S[who])}</div>`;
    if (!S[who].field.some(u => !u.undying)) nb.innerHTML = '<div class="text-zinc-600 text-xs self-center">빈 필드</div>';
    S[who].field.forEach(u => {
      const w = document.createElement('div');
      const isSel = selected === u.uid;
      const ready = who === 'me' && u.canAttack && myTurn;
      const skReady = who === 'me' && myTurn && u.sk.some(s => skillState(u, s).ok);
      w.className = `unit ${u.undying ? 'boss-unit' : ''} ${skReady ? 'sk-ready' : ''} cursor-pointer transition ${isSel ? '-translate-y-2 drop-shadow-[0_0_10px_#34d399]' : ''} ${ready ? 'ready' : ''} ${atkSel && who === 'ai' && tg.units.includes(u) ? 'target' : ''} ${isSel && !atkSel ? 'swap-sel' : ''} ${statusClasses(u)}`;
      w.dataset.uid = u.uid;
      const hero = u.level >= RULES.LEVEL_MAX;
      const sts = statusIcons(u);
      const icons = [u.items?.weapon && icOf(ITEMS.weapon), u.items?.armor && icOf(ITEMS.armor), ...u.skills.map(k => icOf(SKILLS[k]))].filter(Boolean);
      w.__h = `<div class="relative ${hero ? 'hero-card' : ''}">${cardHTML(u.card, { hp: u.hp, size: 'sm', dim: who === 'me' && !u.canAttack && myTurn, mine: who === 'me', uid: u.uid })}${statusDecor(u)}${skReady ? '<button type="button" class="skill-btn sk-ready-badge" title="스킬 사용 가능" aria-label="스킬">✦</button>' : ''}` +
        `<div class="lv-badge absolute -top-1.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full ${hero ? 'bg-gradient-to-r from-yellow-300 to-amber-500 shadow-[0_0_8px_#fbbf24]' : u.level > 1 ? 'bg-amber-400' : 'bg-zinc-600 text-white'} text-black text-[9px] md:text-[10px] font-black whitespace-nowrap">${hero ? ic('crown', { cls: 'ui-ic-sm' }) + ' ' : ''}Lv${u.level}</div>` +
        (icons.length ? `<div class="item-icons absolute top-7 right-0.5 flex flex-col text-[11px] md:text-sm leading-tight drop-shadow">${icons.map(x => `<span>${x}</span>`).join('')}</div>` : '') +
        (sts.length ? `<div class="status-icons absolute top-7 left-0.5 flex flex-col text-[11px] md:text-sm leading-tight drop-shadow">${sts.map(x => { const big = isStatusFxKind(x.kind), au = big && statusIconUrl(x.kind); return `<span title="${x.title}"${big ? ` class="st-big ${x.kind}"` : ''}>${au ? `<img class="st-asset" src="${au}" alt="">` : icOf(x)}${x.t > 0 ? `<b class="st-turns">${x.t}</b>` : ''}</span>`; }).join('')}</div>` : '') + `</div>` +
        (BFX() ? `<div class="u-hpnum${u.maxHp && u.hp / u.maxHp <= 0.3 ? ' low' : ''}" title="HP ${u.hp}/${u.maxHp}">${fmt(Math.max(0, u.hp))}</div>` : '') +
        `<div class="hp-bar h-1.5 bg-white/10 rounded-full mt-0.5 overflow-hidden${u.maxHp && u.hp / u.maxHp <= 0.3 ? ' hp-low' : ''}" title="HP ${u.hp}/${u.maxHp}"><div class="hp-ghost" style="width:${hpPrev.get(String(u.uid)) ?? (u.maxHp ? Math.max(0, Math.min(100, u.hp / u.maxHp * 100)) : 0)}%"></div><div class="hp-fill h-full bg-red-500" data-to="${u.maxHp ? Math.max(0, Math.min(100, u.hp / u.maxHp * 100)) : 0}" style="width:${hpPrev.get(String(u.uid)) ?? (u.maxHp ? Math.max(0, Math.min(100, u.hp / u.maxHp * 100)) : 0)}%"></div></div>` +
        `<div class="mp-bar h-1.5 bg-white/10 rounded-full mt-0.5 overflow-hidden" title="MP ${u.mp}/${u.maxMp} (+${u.mpRegen}/턴)"><div class="h-full bg-blue-500" style="width:${u.maxMp ? Math.min(100, u.mp / u.maxMp * 100) : 0}%"></div></div>` +
        // 상태 줄: 카드 너비를 넘지 않게 (width:0 + min-width:100% → 이 줄이 유닛 너비를 늘리지 않음). 둘 다면 '공격 가능'을 ⚔ 로 줄여 한 줄 유지
        `<div class="unit-tags flex justify-center items-center gap-1 h-4 whitespace-nowrap overflow-hidden" style="width:0;min-width:100%">${ready ? '<span class="text-[10px] text-emerald-400 font-bold" title="공격 가능">공격 가능</span>' : ''}</div>`;
      binds.push([u.uid, el => {
        el.onclick = ev => { if (dragJustEnded) { ev.stopPropagation(); return; } if (who === 'ai' && lpTook()) { ev.stopPropagation(); return; } onUnitClick(who, u); };
        if (who === 'ai') bindEnemyLongPress(el, u);
        if (who === 'me' && myTurn && el.__dragU !== u) { el.__dragU = u; enableDrag(el, u); }
        const sb = el.querySelector('.skill-btn'); if (sb) sb.onclick = ev => { ev.stopPropagation(); showDetail(u.card, { hp: u.hp, unit: u }); };
      }]);
      if (u.undying && bossBox) {   // 스토리 보스: 진영 칸(위쪽 가운데 원형)에 표시 (공격 대상 아님, 쓰러지지 않음)
        const pct = u.maxHp ? Math.max(0, Math.min(100, u.hp / u.maxHp * 100)) : 0;
        w.className += ' base-unit';
        const gw = u.guard ? guardWait(u, S[who]) : 0;
        w.__h = (u.guard ? `<div class="boss-crown" title="수비대장: 진영이 무너지기 전엔 쓰러지지 않아요">${ic('def', { alt: '수비대장' })}</div>` : `<div class="boss-crown" title="보스: 진영 안에 있어 공격할 수 없고 쓰러지지 않아요">${ic('crown', { alt: '보스' })}</div>`) +
          `<div class="base-ring relative ${rarityOf(u.card).cls}" data-grade="${rarityOf(u.card).short}"><img src="${cardThumb(u.card.id)}" data-id="${u.card.id}" class="card-img base-img" alt="${u.card.name}">${statusDecor(u)}` +
          (sts.length ? `<div class="status-icons base-sts">${sts.map(x => { const big = isStatusFxKind(x.kind), au = big && statusIconUrl(x.kind); return `<span title="${x.title}"${big ? ` class="st-big ${x.kind}"` : ''}>${au ? `<img class="st-asset" src="${au}" alt="">` : icOf(x)}</span>`; }).join('')}</div>` : '') +
          `<div class="lv-badge base-lv">Lv${u.level}</div></div>` +
          `<div class="base-name">${u.card.name}</div>` + (u.guard && who === 'me' ? `<div class="base-tag">${guardSwapPool(S[who]).length ? (gw ? `교체 ${gw}턴 뒤` : '교체 가능') + (ready ? ' · ' : '') : ''}${ready ? '공격 가능' : ''}</div>` : '') +
          (S[who].noBase ? `<div class="hp-bar h-1.5 bg-white/10 rounded-full mt-0.5 overflow-hidden" title="HP ${u.hp}/${u.maxHp}"><div class="hp-ghost" style="width:${hpPrev.get(String(u.uid)) ?? pct}%"></div><div class="hp-fill h-full bg-red-500" data-to="${pct}" style="width:${hpPrev.get(String(u.uid)) ?? pct}%"></div></div>` : baseHpBar(S[who])) +   // 진영 칸 = 진영: 수비대장 HP 대신 진영 HP
          `<div class="mp-bar h-1.5 bg-white/10 rounded-full mt-0.5 overflow-hidden" title="MP ${u.mp}/${u.maxMp} (+${u.mpRegen}/턴)"><div class="h-full bg-blue-500" style="width:${u.maxMp ? Math.min(100, u.mp / u.maxMp * 100) : 0}%"></div></div>`;
        sameCheck(w, bossBox); nbb.appendChild(w);
      } else { sameCheck(w, box); nb.appendChild(w); }
    });
    const oldOrder = [...box.children].map(el => el.dataset.uid || '').join(','), newOrder = [...nb.childNodes].map(el => (el.dataset && el.dataset.uid) || '').join(',');
    const flip = !FX_OFF() && !REDUCED() && fieldSeen[who] && oldOrder !== newOrder ? new Map([...box.children].map(el => [el.dataset.uid, el.getBoundingClientRect().left])) : null;   // #4 남은 카드가 빈자리로 미끄러지게 (위치 기억)
    morphChildren(box, nb); if (bossBox) morphChildren(bossBox, nbb);
    if (flip) for (const el of box.children) { const x0 = flip.get(el.dataset.uid); if (x0 == null) continue; const dx = x0 - el.getBoundingClientRect().left; if (Math.abs(dx) > 2) el.animate?.([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
    { // 새로 나온 카드: 위에서 살짝 떨어지며 등장 (보이는 것만 · 전투 첫 그리기·연출 끄기면 없음)
      const now = new Set(S[who].field.map(u => String(u.uid))), prev = fieldSeen[who];
      if (prev && !FX_OFF() && !REDUCED()) for (const uid of now) if (!prev.has(uid)) { const el = box.querySelector(`[data-uid="${uid}"]`); el?.animate?.([{ opacity: 0, translate: '0 -18px', scale: '.9' }, { opacity: 1, translate: '0 2px', scale: '1.03', offset: .6 }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }   // 클래스는 다시 그리기에 덮이므로 Web Animations 로 }
      fieldSeen[who] = now; }
    for (const [uid, fn] of binds) { const el = (box.querySelector(`[data-uid="${uid}"]`) || bossBox?.querySelector(`[data-uid="${uid}"]`)); if (el) fn(el); }
    fixImages(box); if (bossBox) fixImages(bossBox);
    stampSigs(box, nb); if (bossBox) stampSigs(bossBox, nbb);
    requestAnimationFrame(() => [...box.querySelectorAll('.hp-fill'), ...(bossBox ? bossBox.querySelectorAll('.hp-fill') : [])].forEach(f => { const to = f.dataset.to + '%'; if (IS_IOS()) iosHpBar(f, to); else { if (f.style.width !== to) f.style.width = to; const g = f.previousElementSibling; if (g?.classList.contains('hp-ghost') && g.style.width !== to) g.style.width = to; }   /* 잔상 바: CSS 로 늦게 따라옴 */ hpPrev.set(f.closest('[data-uid]').dataset.uid, +f.dataset.to); }) || restampLen(box, bossBox));
  }

  closeStaleHandDetail();   // 손패 카드 상세가 떠 있는데 그 카드가 손패에서 빠졌으면(소환·회수·자동·이벤트 등 어떤 경로든) 닫기
  const hand = $('me-hand');
  renderSortBar();
  const hcs = sortedHand(S.me.hand).map(c => { const ok = myTurn && canSummon(c, S.me, S.ai).ok; return { c, cls: `hand-card shrink-0 cursor-pointer transition hover:-translate-y-2 ${ok ? '' : 'opacity-60'}`, html: cardHTML(c, { mine: true }) }; });
  const hsig = hcs.map(h => h.c.id + '|' + h.cls + '|' + h.html).join('\n');
  if (hand.__sig === hsig && hand.childElementCount === hcs.length && hand.__len === hand.innerHTML.length) {   // 손패가 그대로면 다시 만들지 않고 눌렀을 때 카드만 최신으로
    hcs.forEach((h, i) => { hand.children[i].onclick = () => showDetail(h.c, { fromHand: true }); });
  } else {
    const next = document.createElement('div'), seen = new Map();
    hcs.forEach(h => {
      const w = document.createElement('div'), id = String(h.c.id), n = seen.get(id) || 0; seen.set(id, n + 1);
      w.className = h.cls; w.dataset.id = id; w.dataset.uid = `hand:${id}:${n}`;
      w.__h = h.html; sameCheck(w, hand); next.appendChild(w);
    });
    // 마나/정렬/일부 교체 때 남은 카드의 img 노드와 디코드 상태를 유지.
    morphChildren(hand, next); stampSigs(hand, next);
    hcs.forEach((h, i) => { hand.children[i].onclick = () => showDetail(h.c, { fromHand: true }); });
    fixImages(hand);
    hand.__sig = hsig; hand.__len = hand.innerHTML.length;
  }
  syncHandArr();
  // 상대 손패는 비공개라 썸네일 표시 안 함 (장수만 ai-handcount)
  paintBatchFocus();
}

// ===== 손패 정렬 =====
const SORT_KEY = 'tcg_hand_sort';
const GRADE_RANK = { 'NORMAL': 0, 'RARE': 1, 'HIGH RARE': 2, 'SUPER RARE': 3, 'ULTRA RARE': 4, 'MYTHIC RARE': 5, 'LEGENDARY RARE': 6 };
const SORTS = { none: '획득순', grade: '등급순', cost: '코스트순', atk: '공격력순', def: '방어력순', hp: 'HP순' };
const sortVal = { grade: c => GRADE_RANK[c.grade] ?? 0, cost: c => c.cost, atk: c => c.ATK, def: c => c.DEF, hp: c => c.HP };
let handSort = localStorage.getItem(SORT_KEY) || 'none';
if (!SORTS[handSort]) handSort = 'none';
function sortedHand(hand) {
  const f = sortVal[handSort];
  const out = !f ? [...hand] : [...hand].sort((a, b) => (f(b) || 0) - (f(a) || 0) || (b.cost || 0) - (a.cost || 0));
  // 필수 출전 카드(아직 안 낸 카드)는 정렬과 상관없이 맨 앞 — 나머지는 고른 정렬 그대로
  const must = new Set(mustLeft().map(String)); if (!must.size) return out;
  return [...out.filter(c => must.has(String(c.id))), ...out.filter(c => !must.has(String(c.id)))];
}
function renderSortBar() {
  const bar = $('hand-sort'); if (!bar) return;
  if (bar.__sort === handSort && bar.childElementCount) return; bar.__sort = handSort;   // 정렬이 그대로면 버튼 다시 만들지 않음
  bar.innerHTML = '<span class="text-zinc-400 mr-1">정렬</span>' + Object.entries(SORTS).map(([k, v]) =>
    `<button data-sort="${k}" class="px-2 py-0.5 rounded-full border ${k === handSort ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-zinc-800 border-white/15 text-zinc-300'}">${v}</button>`).join('');
  bar.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { handSort = b.dataset.sort; localStorage.setItem(SORT_KEY, handSort); render(); });
}

// ===== 필드 카드 드래그 앤 드롭 (내 턴만) =====
let dragJustEnded = false;
const DRAG_THRESHOLD = 8;
/** Where a dragged field card lands. rects are the slots from before the card moved. The pointer wins when it is on another card; otherwise a card body that covers a neighbor wins, even while the cursor is still on the dragged card. */
function fieldDropTo(rects, from, x, drag) {
  let hit = -1, best = Infinity;
  for (let i = 0; i < rects.length; i++) {
    if (i === from) continue;
    const r = rects[i];
    if (x < r.left || x > r.right) continue;
    if (r.top != null && drag?.pointerY != null && (drag.pointerY < r.top || drag.pointerY > r.bottom)) continue;
    const d = Math.abs(x - (r.left + r.width / 2));
    if (d < best) { best = d; hit = i; }
  }
  if (hit >= 0) return hit;
  if (drag && drag.width) {
    let over = -1, area = 0;
    for (let i = 0; i < rects.length; i++) {
      if (i === from) continue;
      const r = rects[i];
      const overlap = Math.max(0, Math.min(drag.right, r.right) - Math.max(drag.left, r.left));
      if (overlap > area) { area = overlap; over = i; }
    }
    const width = Math.min(drag.width, rects[over]?.width || drag.width);
    if (over >= 0 && area >= width * 0.2) return over;
    const home = rects[from];
    if (home) {
      const cx = drag.left + drag.width / 2;
      let bestI = from, bestD = Math.abs(cx - (home.left + home.width / 2));
      for (let i = 0; i < rects.length; i++) {
        if (i === from) continue;
        const d = Math.abs(cx - (rects[i].left + rects[i].width / 2));
        if (d < bestD) { bestD = d; bestI = i; }
      }
      if (bestI !== from) return bestI;
    }
  }
  let to = 0;
  for (let i = 0; i < rects.length; i++) {
    if (i === from) continue;
    const r = rects[i];
    if (x > r.left + r.width / 2) to++;
  }
  return rects.length ? Math.max(0, Math.min(rects.length - 1, to)) : 0;
}
function moveFieldCard(u, to) {
  const f = S.me.field, units = f.filter(x => !x.undying), from = units.indexOf(u);
  if (from < 0 || S.turn !== 'me' || S.busy || S.over) return;
  to = Math.max(0, Math.min(units.length - 1, to));
  if (from === to) return;
  if (!S.arcade) {
    // Drag used to reorder the field without a log entry, so later attack indexes
    // no longer matched the server deck order and the replay rejected the fight.
    let guard = 0;
    while (guard++ < 12) {
      const list = S.me.field.filter(x => !x.undying);
      const at = list.indexOf(u);
      if (at < 0 || at === to) return;
      const other = list[at + (at < to ? 1 : -1)];
      if (!other) return;
      const i = S.me.field.indexOf(u), g = S.me.field.indexOf(other);
      if (!swapField(S.me, u, other)) return;
      noteAct('swap', { i, g });
    }
    return;
  }
  const step = to > from ? 1 : -1;
  for (let i = from; i !== to; i += step) {
    const other = units[i + step];
    if (!arcadeSimple('me', { k: 'move', i: f.indexOf(u), t: f.indexOf(other) }).ok) break;
    [units[i], units[i + step]] = [units[i + step], units[i]];
  }
}
function enableDrag(el, u) {
  el.style.touchAction = 'none';
  el.draggable = false;
  el.querySelectorAll('img').forEach(img => { img.draggable = false; });
  el.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('.skill-btn')) return;
    e.preventDefault();
    const slots = () => [...$('me-field').children].filter(c => c.dataset?.uid).map(c => {
      const r = c.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, uid: c.dataset.uid };
    });
    const sx = e.clientX, sy = e.clientY; let dragging = false, lastX = sx, lastY = sy, orig = slots();
    const move = ev => {
      lastX = ev.clientX; lastY = ev.clientY;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!dragging) { dragging = true; orig = slots(); el.classList.add('dragging'); el.style.zIndex = 50; el.style.transition = 'none'; try { el.setPointerCapture(ev.pointerId); } catch {} }
      ev.preventDefault();
      const z = parseFloat(getComputedStyle(el).zoom);
      const zoom = z > 0 ? z : 1;
      el.style.transform = `translate(${dx / zoom}px, ${dy / zoom}px) scale(1.06)`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (!dragging) return;
      dragJustEnded = true; setTimeout(() => { dragJustEnded = false; }, 0);
      if (S.turn === 'me' && !S.busy && !S.over && S.me.field.includes(u)) {
        const from = Math.max(0, orig.findIndex(r => r.uid === el.dataset.uid));
        const visual = el.getBoundingClientRect();
        const drag = visual.width ? { left: visual.left, right: visual.right, width: visual.width, pointerY: lastY } : null;
        moveFieldCard(u, fieldDropTo(orig, from, lastX, drag));
      }
      el.style.transform = '';
      el.classList.remove('dragging');
      render();
    };
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
}

// ===== 수동 일괄공격 우선 타깃: 적 카드/본진 한 번 탭 = 지정·해제, 길게 누르기 = 상세 =====
let batchFocus = null;        // { type: 'unit', uid } | { type: 'base' } | null
let batchFocusOwner = null;   // 지정한 전투(S). 전투가 바뀌면 자동 해제
const batchAutoNow = () => S?.view ? !!S.view.auto : autoActive();
function clearBatchFocus() { batchFocus = null; batchFocusOwner = null; }
function baseFocusOpen() { return !!S && !S.ai.noBase && attackTargets(S.me, S.ai).hero; }
/** 지금 유효한 지정 타깃 (턴·사망·이탈·본진 조건·전투 종료를 확인해 정리) */
function liveBatchFocus() {
  if (!batchFocus) return null;
  if (!S || S !== batchFocusOwner || S.over || S.turn !== 'me') { clearBatchFocus(); return null; }
  if (batchFocus.type === 'unit') {
    const t = S.ai.field.find(x => String(x.uid) === String(batchFocus.uid));
    if (!t || t.hp <= 0 || t.undying) { clearBatchFocus(); return null; }
  } else if (!baseFocusOpen()) { clearBatchFocus(); return null; }
  return batchFocus;
}
/** 일괄공격에 넘길 지정 타깃: 수동 전투에서만 */
function manualBatchFocus() { const f = liveBatchFocus(); return f && !batchAutoNow() ? f : null; }
function toggleBatchFocus(next) {
  const cur = liveBatchFocus();
  const same = cur && cur.type === next.type && (next.type === 'base' || String(cur.uid) === String(next.uid));
  if (same) clearBatchFocus(); else { batchFocus = next; batchFocusOwner = S; }
  playSe(4); render();
}
function paintBatchFocus() {
  document.querySelectorAll('.batch-focus').forEach(el => el.classList.remove('batch-focus'));
  const f = liveBatchFocus();
  if (!f || batchAutoNow()) return;
  if (f.type === 'unit') {
    const el = $('ai-field')?.querySelector('[data-uid="' + f.uid + '"]') || $('ai-boss')?.querySelector('[data-uid="' + f.uid + '"]');
    el?.classList.add('batch-focus');
  } else {
    const bb = $('ai-boss');
    if (bb && !bb.classList.contains('hidden')) { bb.classList.add('batch-focus'); bb.querySelector('.base-unit')?.classList.add('batch-focus'); }
    else $('ai-hero')?.classList.add('batch-focus');
  }
}
// 길게 누르기 (터치·마우스): 적 카드 상세 보기. 길게 누른 뒤 따라오는 click 은 한 번 무시
let lpTimer = 0, lpDone = false, lpX = 0, lpY = 0;
const lpTook = () => { if (!lpDone) return false; lpDone = false; return true; };
function bindEnemyLongPress(el, u) {
  el.__lpU = u;
  if (el.__lpBound) return;
  el.__lpBound = true;
  const cancel = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = 0; } };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('.skill-btn')) return;
    lpDone = false; cancel(); lpX = e.clientX; lpY = e.clientY;
    lpTimer = setTimeout(() => {
      lpTimer = 0;
      const uu = el.__lpU; if (!S || !uu || !S.ai.field.includes(uu)) return;
      lpDone = true;
      showDetail(uu.card, { hp: uu.hp, view: uu });
    }, 480);
  });
  el.addEventListener('pointermove', e => { if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 12) cancel(); });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

function onUnitClick(who, u) {
  const myTurn = !!S && S.turn === 'me' && !S.over && !S.busy;
  if (who === 'me') {
    // 탭 → 다른 내 카드 탭: 자리 바꾸기 (턴 소모 없음). 같은 카드 다시 탭: 선택 해제 + 정보
    const cur = selected != null ? S.me.field.find(x => x.uid === selected) : null;
    if (myTurn && cur && cur !== u && (cur.guard || u.guard)) {   // 수비대장 ↔ 필드 카드: 교체 (턴 소모)
      const g = cur.guard ? cur : u, f = cur.guard ? u : cur, r = swapGuard('me', g, f);
      selected = null; if (r.ok) { if (!r.view) endTurn(); return; } if (r.reason) floatText(r.reason, 'text-red-300 text-sm', 'me'); render(); return;
    }
    if (myTurn && u.guard && selected !== u.uid) { selected = u.uid; render(); return; }
    if (myTurn && cur && cur !== u && !u.undying) { const si = S.me.field.indexOf(cur), sg = S.me.field.indexOf(u); if (S.arcade ? arcadeSimple('me',{k:'move',i:si,t:sg}).ok : swapField(S.me, cur, u)) { if (!S.arcade) noteAct('swap', { i: si, g: sg }); selected = null; playSe(4); render(); TUT('swapped'); return; } }
    if (myTurn && !u.undying && selected === u.uid && window.VRTutorial?.active?.wait === 'card_selected') { TUT('card_selected', { index: S.me.field.indexOf(u) }); return; }   // 가이드가 '선택'을 기다리는데 이미 선택된 카드를 또 탭: 선택 해제·정보 창 대신 선택으로 처리
    if (myTurn && !u.undying && selected !== u.uid) { selected = u.uid; render(); TUT('card_selected', { index: S.me.field.indexOf(u) }); return; }
    if (selected === u.uid) { selected = null; render(); }
    showDetail(u.card, { hp: u.hp, unit: u });
  } else {
    if (myTurn && selected != null && u.boss && !S.ai.noBase) {   // 진영 칸(보스·수비대장) = 진영 공격
      const a = S.me.field.find(x => x.uid === selected);
      if (a?.canAttack) { attack('me', a, null); return; }
    }
    if (myTurn && selected != null) {
      const a = S.me.field.find(x => x.uid === selected);
      if (a?.canAttack) { attack('me', a, u); return; }
      if (a) { selected = null; render(); }
    }
    if (myTurn && selected == null && !batchAutoNow()) {   // 아군 미선택: 한 번 탭 = 일괄공격 우선 타깃 지정/해제
      if ((u.boss || u.guard) && !S.ai.noBase) { if (baseFocusOpen()) toggleBatchFocus({ type: 'base' }); return; }   // 진영 칸(보스·수비대장) = 본진
      if (!u.undying) { toggleBatchFocus({ type: 'unit', uid: u.uid }); return; }
    }
    showDetail(u.card, { hp: u.hp, view: u });
  }
}

function onHeroClick() {
  if (!S || S.busy) return;
  if (selected == null || S.turn !== 'me') {   // 아군 미선택: 본진 타깃 지정/해제 (본진 공격 가능할 때만)
    if (S.turn === 'me' && !S.over && selected == null && !batchAutoNow() && baseFocusOpen()) toggleBatchFocus({ type: 'base' });
    return;
  }
  const a = S.me.field.find(x => x.uid === selected);
  if (a?.canAttack) attack('me', a, null); // 규칙 위반이면 attack()이 사유를 보여줌
}

// 지금 상세 창에 띄운 손패 카드 (소환하기 버튼). 그 카드가 손패에서 빠지면 창을 닫음
let detailHandCard = null, detailHandTurn = null;   // detailHandTurn: 내 턴에 연 창이면 그 턴 번호 (턴이 넘어가면 닫음)
function closeStaleHandDetail() {
  const c = detailHandCard; if (!c) return;
  if (!S || S.over || !S.me?.hand?.includes(c) || (detailHandTurn != null && (S.turn !== 'me' || S.totalTurns !== detailHandTurn))) { detailHandCard = null; if (!$('detail').classList.contains('hidden')) hideModal('detail'); }
}
function showDetail(c, { fromHand = false, hp, unit = null, view = null, power = false, level = c.slv ?? 1 } = {}) {
  if (fromHand && (!S || !S.me?.hand?.includes(c))) { detailHandCard = null; return; }   // 이미 손패에 없는 카드(늦게 들어온 탭)는 안 엶
  detailHandCard = fromHand ? c : null; detailHandTurn = fromHand && S.turn === 'me' && !S.over ? S.totalTurns : null;
  const arcadeUi = !S?.story;   // 아케이드만: 아이템 장착·회수·희생 (스토리·탑·PvP·전쟁·토벌은 숨김)
  const e = ELEMENTS[c.class] || ELEMENTS.WIND;
  const check = fromHand ? canSummon(c, S.me, S.ai) : null;
  const myTurn = !!S && S.turn === 'me' && !S.over && !S.busy;
  const uInfo = unit || view;
  const live = battleInfoCard(c, uInfo);
  $('detail-body').innerHTML = `
    <div class="flex gap-4">
      <div class="relative shrink-0"><img src="${cardThumb(live.id)}" data-id="${live.id}" class="card-img w-32 md:w-40 aspect-[3/4] object-cover rounded-xl ring-2 ${e.ring}">${window.rarityStars?.(live, S?.story || live.ex ? 'story' : 'base', 'rstars-over', live.ex) || ''}<button type="button" class="zoom-btn absolute bottom-1 right-1" data-zoom="${live.id}"${uInfo ? ` data-uid="${uInfo.uid}"` : ''}${S?.story || live.ex ? ' data-st="1"' : ''}${live.ex ? ` data-ex="${live.ex}" data-name="${String(live.name).replace(/[&"<>]/g, ch => `&#${ch.charCodeAt(0)};`)}"` : ''}${hp != null ? ` data-hp="${hp}"` : ''} title="크게 보기" aria-label="크게 보기">🔍</button></div>
      <div class="flex-1 min-w-0">
        <div class="text-xl font-black leading-tight ci-head">${cardTitle(live, '', true)}</div>
        ${cardTags(live, [power ? '' : `${ic('power', { alt: '전투력' })}${fmt(live.power)}`])}
        ${cardStatRow(live, hp, power, uInfo)}
      </div>
    </div>
    ${skillListHTML(live, uInfo, myTurn, level, { skillLv: live.skillLv })}
    ${fromHand ? `
      ${check.ok || !myTurn ? '' : `<div id="summon-reason" class="mt-3 text-sm text-red-400">${check.reason}</div>`}
      <button id="summon-btn" ${check.ok && myTurn ? '' : 'disabled'} class="mt-4 w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold">소환하기</button>
      ${S.guardMode && GUARD_GRADES.has(c.grade) && !guardOf(S.me) ? `<button id="guard-btn" ${myTurn && canGuard(c, S.me).ok ? '' : 'disabled'} class="mt-2 w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-black font-bold">🛡 수비대장 배치</button>` : ''}` : ''}
    ${unit ? `
      <div class="mt-3 flex items-center gap-2 text-sm"><span class="font-black ${unit.level >= RULES.LEVEL_MAX ? 'text-amber-300' : ''}">${unit.level >= RULES.LEVEL_MAX ? ic('crown') + ' 영웅 ' : ''}Lv${unit.level}</span>
        ${unit.level < RULES.LEVEL_MAX ? `<div class="flex-1 h-2 bg-white/10 rounded-full overflow-hidden"><div class="h-full bg-amber-400" style="width:${Math.min(100, unit.xp / xpToNext(unit.level) * 100)}%"></div></div><span class="text-[11px] text-zinc-400">XP ${unit.xp}/${xpToNext(unit.level)}</span>` : '<span class="text-[11px] text-zinc-400">최대 레벨</span>'}</div>
      ${unit.skills.length ? `<div class="mt-1 text-xs text-zinc-300">${unit.skills.map(k => `${icOf(SKILLS[k])} ${SKILLS[k]?.label || k}`).join(' · ')}</div>` : ''}
      ${arcadeUi ? `<div class="grid grid-cols-2 gap-2 mt-3">${Object.entries(ITEMS).map(([type, it]) => { const ce = canEquip(type, unit, S.me); return `
        <button data-equip="${type}" ${ce.ok && myTurn ? '' : 'disabled'} class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black text-sm font-bold">${icOf(it)} ${it.label} ${it.desc()} <span class="text-sky-900">${ic('mana')}${it.cost()}</span><div class="text-[10px] font-normal h-3">${unit.items?.[type] ? '장착됨' : (!myTurn || ce.ok ? '' : ce.reason)}</div></button>`; }).join('')}</div>` : ''}` : ''}
    ${unit && !view && canUndoSummon(unit) ? `
      <button id="undo-btn" class="mt-4 w-full py-3 rounded-2xl bg-sky-400 hover:bg-sky-300 text-black font-bold">${ic('recall_card', { alt: '회수' })} 회수 (무료 · 마나 ${S.undo.cost} 환불)</button>
      ` : ''}
    ${unit && arcadeUi ? (() => { const rc = canRecall(unit, S.me); return `
      ${rc.ok || !myTurn ? '' : `<div id="recall-reason" class="mt-3 text-sm text-red-400">${rc.reason}</div>`}
      <button id="recall-btn" ${rc.ok && myTurn ? '' : 'disabled'} class="mt-4 w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-black font-bold">${ic('recall_card', { alt: '회수' })} 회수 (마나 ${rc.cost})</button>
      <div class="text-[11px] text-zinc-500 mt-1 text-center">HP 회복 · Lv·XP·아이템 초기화</div>`; })() : ''}
    ${unit && arcadeUi ? (() => { const sc = canSacrifice(unit, S.me); return `
      <button id="sacrifice-btn" ${sc.ok && myTurn ? '' : 'disabled'} class="mt-2 w-full py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold">${ic('bleed', { alt: '' })} 희생 (마나 +${sc.gain})${sc.ok || !myTurn ? '' : ` — ${sc.reason}`}</button>
      <div class="text-[11px] text-zinc-500 mt-1 text-center">카드를 없애고 코스트의 ${Math.round(RULES.SACRIFICE_RATIO * 100)}%를 마나로 (턴당 1회)</div>`; })() : ''}`;
  fixImages($('detail-body'));
  fillDetailPortrait($('detail-body').querySelector('img.card-img'), c.id);
  if (unit) $('detail-body').querySelectorAll('[data-skill]').forEach(b => {
    // 길게 누르기(0.45초) = 설명만 보기 (스킬은 안 씀). 짧게 탭 = 사용
    let t = null, held = false; const cancel = () => { clearTimeout(t); t = null; };
    b.addEventListener('pointerdown', () => { held = false; cancel(); t = setTimeout(() => { held = true; skillInfoPop(unit, unit.sk[+b.dataset.skill]); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, cancel));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.onclick = e => { if (held) { held = false; e.preventDefault(); return; } const s = unit.sk[+b.dataset.skill]; hideModal('detail'); castSkill('me', unit, s); };
  });
  if (unit) $('detail-body').querySelectorAll('[data-skinfo]').forEach(b => b.onclick = e => { e.stopPropagation(); skillInfoPop(unit, unit.sk[+b.dataset.skinfo]); });
  if (unit) $('detail-body').querySelectorAll('[data-equip]').forEach(b => b.onclick = () => { const r = equipItem('me', unit, b.dataset.equip); if (r.ok) showDetail(unit.card, { hp: unit.hp, unit }); });
  if (unit && $('sacrifice-btn')) $('sacrifice-btn').onclick = () => { const r = doSacrifice('me', unit); if (r.ok) hideModal('detail'); };
  if (unit && $('undo-btn')) $('undo-btn').onclick = () => { const r = undoSummon(unit); if (r.ok) hideModal('detail'); };
  if (unit && $('recall-btn')) $('recall-btn').onclick = () => { const r = recall('me', unit); if (r.ok) hideModal('detail'); };
  if (fromHand) $('summon-btn').onclick = e => {
    const b = e.currentTarget; if (b.dataset.busy || !S || S.turn !== 'me' || S.busy || S.over) return; b.dataset.busy = '1'; b.disabled = true;   // 연타 방지: 한 번만
    let r = null;
    try { r = summon('me', c); }
    finally { if (r?.ok || !S?.me?.hand?.includes(c)) { detailHandCard = null; hideModal('detail'); } else if (b.isConnected) { delete b.dataset.busy; b.disabled = false; } }   // 소환 중 오류가 나도 손패에서 빠졌으면 닫기
  };
  if (fromHand && $('guard-btn')) $('guard-btn').onclick = () => { const r = placeGuard('me', c); if (r.ok || !S?.me?.hand?.includes(c)) { detailHandCard = null; hideModal('detail'); } };
  showModal('detail');
}

/** opt.skillLv: 보유 카드의 스킬 레벨 { "1": 3 } · opt.up: 레벨업 버튼(⬆) 표시 (스토리 내 카드 상세) */
function skillListHTML(c, unit, myTurn, lv = 1, opt = {}) {
  const list = unit ? unit.sk : skillsOf(c.id);
  const mine = unit && unit.owner === S.me;
  const head = unit && statusIcons(unit).length ? `<div class="mt-1 text-xs text-purple-300">${statusIcons(unit).map(x => `${icOf(x)} ${x.title}`).join(' · ')}</div>` : '';
  if (!list.length) return head;
  return head + `<div class="ci-sk-list mt-3 space-y-2 max-h-64 overflow-y-auto pr-1">${list.map((s, i) => {
    const st = unit ? skillState(unit, s) : { ok: false, reason: `Lv${s.unlock} 해금` };
    const locked = (unit ? unit.level : lv) < s.unlock;
    const act = s.mode === 'active', slv = !act ? 1 : unit ? skillLvOf(unit, s) : Math.min(SKILL_LV_MAX, Math.max(1, (opt.skillLv || {})[i + 1] | 0 || 1));
    const showLv = act && (opt.up || slv > 1), cdNow = act ? skillCdAt(s.cooldown, slv) : 0;
    const lvBadge = showLv ? `<span class="sk-lv ${slv >= SKILL_LV_MAX ? 'max' : ''}" title="스킬 레벨 · 효과 +${Math.round((skillLvMult(slv) - 1) * 100)}% · 확률 +${+(skillLvProb(slv) * 100).toFixed(1)}%p">Lv${slv}</span>` : '';
    const upBtn = act && opt.up ? (locked ? `<span class="sk-up lock" title="카드 Lv${s.unlock}에 해금">🔒</span>` : slv >= SKILL_LV_MAX ? '' : `<button type="button" class="sk-up" data-skup="${i + 1}" title="스킬 레벨업">${ic('level_up', { alt: '⬆' }) || '⬆'}</button>`) : '';
    return `<div class="rounded-xl p-2 ${locked ? 'bg-zinc-800/50 opacity-60' : 'bg-zinc-800'}"><details class="ci-sk">
      ${opt.compact ? `<summary class="flex items-center gap-1.5"><span class="font-bold text-sm">${s.name}</span>${lvBadge || (act ? '' : '<span class="text-[10px] text-zinc-500">패시브</span>')}${locked ? `<span class="text-[10px] text-zinc-400">🔒 Lv${s.unlock}</span>` : ''}<span class="ml-auto">${upBtn}</span></summary>
      <div class="text-[10px] text-zinc-400 mt-1"><span class="px-1.5 rounded text-[10px] font-bold text-white ${TYPE_COLOR[s.type] || 'bg-zinc-600'}">${s.type}</span> ${act ? '액티브' : '패시브'} · Lv${s.unlock} 해금${act ? ` · MP ${s.mp} · 쿨 ${cdNow}` : ''}</div>` :
      `<summary class="flex items-center gap-1.5 flex-wrap"><span class="px-1.5 rounded text-[10px] font-bold ${TYPE_COLOR[s.type] || 'bg-zinc-600'}">${s.type}</span><span class="text-[10px] text-zinc-400">${s.mode === 'active' ? '액티브' : '패시브'}</span><span class="font-bold text-sm">${s.name}</span>${lvBadge}${upBtn}
        <span class="ml-auto text-[10px] text-zinc-400">${locked ? '🔒' : ''}Lv${s.unlock}${s.mode === 'active' ? ` · MP ${s.mp} · 쿨 ${cdNow}` : ''}</span></summary>`}
      <div class="text-[11px] text-zinc-300 mt-0.5">${hpText(s.desc)}${s.note ? ` <span class="text-zinc-500">(${hpText(s.note)})</span>` : ''}</div></details>
      ${s.mode === 'active' && mine ? `<div class="mt-1 flex gap-1.5"><button type="button" data-skinfo="${i}" class="sk-info" aria-label="스킬 설명">i</button><button data-skill="${i}" ${st.ok && myTurn ? '' : 'disabled'} class="flex-1 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-40 text-xs font-bold">${st.ok ? '사용 (공격 대신)' : st.reason}</button></div>` : ''}
      ${s.mode === 'passive' && unit ? `<div class="text-[10px] mt-0.5 ${locked ? 'text-zinc-500' : 'text-emerald-400'}">${locked ? `Lv${s.unlock}에 해금` : (unit.fired[s.name] ? '발동됨' : '활성')}</div>` : ''}
    </div>`; }).join('')}</div>`;
}

function showModal(id) { $(id).classList.remove('hidden'); $(id).classList.add('flex'); requestAnimationFrame(() => { const box = $(id); if (!box) return; box.querySelectorAll('.ci-sk-list').forEach(bindVArr); syncVArrTree(box); }); }
function hideModal(id) { if (id === 'detail') detailHandCard = null; $(id).classList.add('hidden'); $(id).classList.remove('flex'); $(id).style.zIndex = ''; resetHScroll(); }
// 다른 화면(마이페이지 등) 위에서 카드 정보 보기: 전투 중이 아닌 보기 전용 상세
function showCardInfo(c, opt = {}) { if (!c) return; showDetail(c, { power: !!opt.power, hp: opt.hp, level: opt.level ?? c.slv ?? c.level ?? 1 }); $('detail').style.zIndex = ''; showModal('detail'); }   // Read-only external card detail; layer is owned by css/pages.css.
// 모바일에서 페이지가 옆으로 밀린 채 남지 않게 (컷인·모달 뒤) 가로 스크롤을 0으로
function resetHScroll() { if (window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft) { document.documentElement.scrollLeft = 0; document.body.scrollLeft = 0; window.scrollTo(0, window.scrollY); } }
window.addEventListener('scroll', () => { if (window.scrollX) resetHScroll(); }, { passive: true });

function renderStats() {
  const s = Stats.load();
  $('stats').textContent = `${window.VRCloud?.user ? '☁️ 아케이드 전적' : '아케이드 연습 전적'}: ${s.wins}승 ${s.losses}패${s.draws ? ` ${s.draws}무` : ''}`;
}

// ===== 용병 고용 UI =====
// 이스터에그 (보기 전용): 용병 창에 0.1% 확률로 장서현·장서아가 4번째 '유령 카드'로 슬쩍 보임. 고용 불가·엔진 행동 없음.
// 진짜 용병 3명은 그대로 고용 가능. 확률은 엔진 RNG 가 아닌 브라우저 crypto 로 판마다 한 번. 테섭에서 ?egg=1 이면 항상 보임.
const MERC_EGG_IDS = ['10335', '10334'], MERC_EGG_RATE = 0.001, mercEggOf = new WeakMap();
const eggRand = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch { return 1; } };
function mercEggPick(battle, { force = false, rand = eggRand, npc = NPC } = {}) {
  if (!battle || battle.story || battle.at) return null;
  if (!mercEggOf.has(battle)) {
    const hit = force || rand() < MERC_EGG_RATE, id = MERC_EGG_IDS[rand() < 0.5 ? 0 : 1];
    mercEggOf.set(battle, hit ? (npc.find(c => String(c.id) === id) || null) : null);
  }
  return mercEggOf.get(battle);
}
const mercEggForced = () => { try { return window.VRCloud?.isStaging === true && new URLSearchParams(location.search).get('egg') === '1'; } catch { return false; } };
function mercEggHTML(c) {
  return `<div class="merc-egg flex flex-col items-center gap-1" data-egg="${c.id}" title="???" style="filter:drop-shadow(0 0 10px rgba(232,121,249,.75))">${cardHTML(c)}
      <button type="button" disabled class="w-full px-2 py-1.5 rounded-lg bg-fuchsia-900/70 text-fuchsia-200 text-xs font-bold">아직은 안 돼요~</button>
      <div class="text-[10px] h-3 text-fuchsia-300">어라…? 뭐지?</div></div>`;
}
function renderMerc() {
  const egg = mercEggPick(S, { force: mercEggForced() });
  $('merc-list').innerHTML = S.mercOffer.map(c => {
    const r = Merc.canBuy(c, S.me), price = Merc.price(c);
    return `<div class="flex flex-col items-center gap-1">${cardHTML(c, { dim: !r.ok })}
      <button data-merc="${c.id}" ${r.ok ? '' : 'disabled'} class="w-full px-2 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-700 disabled:text-zinc-400 text-black text-xs font-bold">${r.hired ? '✅ 고용됨' : `${ic('mana')}${price}`}</button>
      <div class="text-[10px] h-3 ${r.ok ? 'text-zinc-500' : r.hired ? 'text-amber-300' : 'text-red-400'}">${r.ok ? `기본 ${c.cost} ×${Merc.PRICE[c.grade]}` : r.reason}</div></div>`;
  }).join('') + (egg ? mercEggHTML(egg) : '');
  $('merc-msg').innerHTML = `보유 마나 ${ic('mana')}${S.me.mana}`;
  $('merc-list').querySelectorAll('[data-merc]').forEach(b => b.onclick = () => buyMerc(b.dataset.merc));
  $('merc-list').querySelector('[data-egg]')?.addEventListener('click', e => { e.stopPropagation(); playVoiceKey(`${e.currentTarget.dataset.egg}_0`); });   // 탭하면 등장 보이스 (보이스 설정·1.15배 그대로)
}
function buyMerc(id) {
  if(S?.arcade){if(S.turn!=='me'||S.over||S.busy)return;arcadeSimple('me',{k:'merc',id:String(id)});hideModal('merc');return;}
  if (S.turn !== 'me' || S.over || S.busy) return;
  const c = S.mercOffer.find(x => String(x.id) === String(id)), r = c && Merc.canBuy(c, S.me);
  if (!r?.ok) return;
  S.me.mana -= r.cost; S.mercBought++; S.mercHired = String(c.id); S.log.merc = c;
  S.me.hand.push(c);
  preloadFx([c]);
  log(`나: 🗡️ 용병 ${c.name} 고용 (마나 ${r.cost}) — 손패에 추가 (이번 판 한정)`, 'text-amber-300');
  floatText(`${ic('merc')} ${escHtml(c.name)} 고용!`, 'text-amber-300', 'me', true);
  hideModal('merc'); render();
  TUT('merc_hired', { id: String(c.id) });
}
$('act-merc').onclick = () => { if (S?.limitedAids || S?.story || S?.turn !== 'me' || S.over || S.busy) return; renderMerc(); showModal('merc'); };

// ===== 초기화 =====
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => hideModal(b.dataset.close));
// 바깥(어두운 배경) 탭 → 닫기. 누르기 시작과 끝이 모두 배경일 때만 (패널 안 스크롤/드래그로는 안 닫힘)
const MODAL_IDS = ['detail', 'help', 'endturn-confirm', 'merc', 'arcade-opts'];
for (const id of MODAL_IDS) { const m = $(id); let downOnBg = false;
  m.addEventListener('pointerdown', e => { downOnBg = e.target === m; });
  m.addEventListener('click', e => { if (downOnBg && e.target === m) hideModal(id); downOnBg = false; }); }
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || $('zoom-view')?.classList.contains('open')) return;
  const open = MODAL_IDS.filter(id => !$(id).classList.contains('hidden')); if (open.length) hideModal(open[open.length - 1]); });
// 턴 종료 확인: 행동 가능한 카드가 남아 있으면 물어봄 (내 턴 UI 전용, AI·시뮬레이터와 무관)
const CONFIRM_KEY = 'tcg_skip_endturn_confirm';
function idleUnits() {
  const tg = attackTargets(S.me, S.ai);
  if (!tg.hero && !tg.units.length) return [];
  return S.me.field.filter(u => u.canAttack && !u.st?.para && !u.st?.freeze && !u.st?.confuse && !u.st?.stun);
}
// 아케이드 외 전투(스토리·탑·튜토리얼·PvP·구역 전쟁·토벌): 이번 턴에 한 번이라도 행동한 뒤
// 더 할 수 있는 게 없으면 자동 턴 종료. 아케이드는 S.story 가 없음 → 제외
let autoEndTimer = null;
/** 아직 할 수 있는 행동이 남았나? 새 규칙(제한 마나 소환 등)은 여기에만 추가하면 됨 */
function canStillAct() {
  if (!S) return false;
  const me = S.me, ai = S.ai;
  if (idleUnits().length) return true;                                                    // 공격 가능한 아군
  if ((me.hand || []).some(c => { try { return canSummon(c, me, ai).ok; } catch { return false; } })) return true;   // 지금 낼 수 있는 손패 (마나·필드 칸·조건)
  if (me.field.some(u => (u.sk || []).some(s => { try { return skillState(u, s).ok; } catch { return false; } }))) return true;   // 쓸 수 있는 스킬 (쿨·MP)
  return false;
}
function autoEndReady() {
  if (S?.awakenPause) return false;
  if (!S || !S.story || S.turn !== 'me' || S.over || S.busy || !S.meActed) return false;
  if (window.VRTutorial?.active) return false;                                         // 가이드의 턴 종료 탭을 기다림 (자동 넘김과 충돌 방지)
  if (S.view ? (S.view.auto || !S.view.ask) : autoActive()) return false;                 // 자동전투 중엔 엔진/자동이 처리
  return !canStillAct();
}
function maybeAutoEndTurn() {
  if (autoEndTimer || !autoEndReady()) return;
  const turn = S.totalTurns;
  autoEndTimer = setTimeout(() => {
    autoEndTimer = null;
    if (S.totalTurns !== turn) return;            // 그 사이 직접 턴종료함
    if (S.busy) return maybeAutoEndTurn();        // 연출 중이면 끝난 뒤 다시
    if (autoEndReady()) { hideModal('endturn-confirm'); endTurn(); }
  }, window.TCG_FAST ? 0 : 500);
}
function requestEndTurn() {
  if (S.turn !== 'me' || S.over || S.busy) return;
  const n = idleUnits().length;
  const guidedEnd = ['end_turn', '#end-turn'].includes(window.VRTutorial?.active?.target);
  if (!n || S.at || guidedEnd || localStorage.getItem(CONFIRM_KEY) === '1') return endTurn();
  $('endturn-msg').textContent = `행동 안 한 카드가 ${n}장 있어요. 턴을 넘길까요?`;
  $('endturn-noask').checked = false;
  showModal('endturn-confirm');
}
$('endturn-ok').onclick = () => { if ($('endturn-noask').checked) localStorage.setItem(CONFIRM_KEY, '1'); hideModal('endturn-confirm'); endTurn(); };
$('endturn-cancel').onclick = () => hideModal('endturn-confirm');
$('end-turn').onclick = requestEndTurn;
$('attack-all').onclick = attackAll;
{ const rb = $('reserve-btn'); if (rb) rb.onclick = summonReserve; }
for (const type of Object.keys(ACTIONS)) $(`act-${type}`).onclick = () => { if (S.story && type === 'shuffle') return; if (S.turn === 'me' && !S.busy && !S.over) useAction('me', type); };
// 아케이드: 상대 정보 박스는 접힌 상태가 기본 → 탭하면 열고 다시 탭하면 닫힘 (공격할 카드를 고른 상태면 기존처럼 진영 공격)
$('ai-hero').onclick = () => {
  const h = $('ai-hero'), atk = selected != null && S?.turn === 'me' && S.me.field.find(x => x.uid === selected)?.canAttack;
  if (atk || $('game').classList.contains('story-field')) return onHeroClick();
  const f = h.classList.toggle('folded'); h.setAttribute('aria-expanded', String(!f));
};
$('ai-boss').addEventListener('click', e => { if (!e.target.closest('[data-uid]')) onHeroClick(); });   // 빈 진영 칸 탭 = 진영 공격
// 도움말 탭: 상성 · 전투 · 스킬·상태 · 마나·아이템 (내용은 그대로, 보여 주는 묶음만 나눔)
$('help').addEventListener('click', e => { const t = e.target.closest('[data-help-tab]'); if (!t) return; const k = t.dataset.helpTab, h = $('help');
  h.querySelectorAll('[data-help-tab]').forEach(b => { const on = b.dataset.helpTab === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  h.querySelectorAll('[data-help-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.helpPane !== k));
  const sc = h.querySelector('.help-scroll'); if (sc) sc.scrollTop = 0; });
$('help-btn').onclick = () => showModal('help');
$('main-help').onclick = () => showModal('help');
$('main-skip').onclick = () => { skipFx = !skipFx; localStorage.setItem(SKIP_KEY, skipFx ? '1' : '0'); renderSkipBtn(); };
$('voice-toggle').onclick = e => { e.stopPropagation(); voiceOn = !voiceOn; localStorage.setItem(VOICE_ON_KEY, voiceOn ? '1' : '0'); if (!voiceOn) { if (voiceCur) try { voiceCur.pause(); } catch {} window.VRAnnouncer?.stop?.(); } renderVoiceBtn(); };
$('se-toggle')?.addEventListener('click', e => { e.stopPropagation(); setSeOn(!seOn); });
// 전투 기록: 📜 떠 있는 버튼 → 팝업 (최신이 아래, 열면 맨 아래로)
{ const m = $('log-modal'), lg = $('log');
  const set = on => { m.classList.toggle('hidden', !on); if (on) { lg.scrollTop = lg.scrollHeight; requestAnimationFrame(() => syncVArr(lg)); } };
  $('log-toggle').addEventListener('click', e => { e.stopPropagation(); set(true); });
  $('log-close').addEventListener('click', e => { e.stopPropagation(); set(false); });
  m.addEventListener('click', e => { e.stopPropagation(); if (e.target === m) set(false); }); }
$('main-se')?.addEventListener('click', e => { e.stopPropagation(); setSeOn(!seOn); });
renderSeBtn();
$('voice-vol').oninput = e => { voiceVol = (+e.target.value || 0) / 100; localStorage.setItem(VOICE_VOL_KEY, String(voiceVol)); if (voiceCur) voiceCur.volume = voiceVol; window.VRAnnouncer?.setVolume?.(voiceVol); };
$('voice-vol').onclick = e => e.stopPropagation();
// 게임설정 → 설정 창의 스킬 보이스·음량 (전투 설정과 같은 값)
$('main-voice')?.addEventListener('click', e => { e.stopPropagation(); $('voice-toggle').click(); });
$('main-voice-vol')?.addEventListener('input', e => { voiceVol = (+e.target.value || 0) / 100; localStorage.setItem(VOICE_VOL_KEY, String(voiceVol)); if (voiceCur) voiceCur.volume = voiceVol; window.VRAnnouncer?.setVolume?.(voiceVol); renderVoiceBtn(); });
document.querySelectorAll('[data-voice-lang]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); window.VRVoice?.setLang?.(b.dataset.voiceLang); renderVoiceLang(); }));
// 게임설정 → 설정 → 아나운서 (남성 / 여성). localStorage vrTcgAnnouncerVoice. 바꾸면 바로 저장하고 확인용 멘트 1회 (보이스 켜짐일 때만)
function renderAnnGender() {
  const cur = window.VRAnnouncer?.gender || 'male';
  document.querySelectorAll('[data-ann-gender]').forEach(b => { const on = b.dataset.annGender === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
}
document.querySelectorAll('[data-ann-gender]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const A = window.VRAnnouncer; if (!A?.setGender) return; const prev = A.gender; A.setGender(b.dataset.annGender); renderAnnGender(); if (A.gender !== prev) A.preview?.(); }));
renderAnnGender();
renderVoiceBtn();
$('fx-skip').onclick = e => { e.stopPropagation(); if (TUT_LOCK('skip')) return; skipFx = !skipFx; localStorage.setItem(SKIP_KEY, skipFx ? '1' : '0'); if (S?.busy) fastForward = true; renderSkipBtn(); };
// 연출 중 화면을 누르면 현재 연출 빨리 감기
$('game').addEventListener('click', e => { if (S?.view && e.target.closest('button')) return; if (S?.busy && !S.over) fastForward = true; }, true);   // 화면 전투: AUTO 등 버튼 탭은 빨리감기 아님
renderSkipBtn();
$('auto-btn').onclick = e => { e.stopPropagation(); if (TUT_LOCK('auto')) return; if (S?.view) { S.view.auto = !S.view.auto; renderAutoBtn(); if (S.view.auto) S.view.ask?.({ k: 'auto' }); return; } if (autoLocked()) return autoHint(); if (S?.awakenPresenting || S?.awakenAiPending) return; if (S?.autoHold) { S.awakenPause = false; S.autoHold = false; autoOn = true; } else autoOn = !autoOn; writeAuto(autoOn); renderAutoBtn(); if (autoActive() && S.turn === 'me' && !S.busy) autoTurn(); };
function autoHint() {
  document.getElementById('auto-hint')?.remove();
  const t = document.createElement('div'); t.id = 'auto-hint'; t.className = 'auto-hint'; t.textContent = `🔒 계정 Lv${AUTO_LV}부터 AUTO`;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1600);
}
renderAutoBtn();
$('share-btn').onclick = shareResult;
$('restart-btn').onclick = () => { renderStats(); startGame(); };
/** 스토리 모드 전투 시작 (js/story.js에서 호출) */

/** 스토리·탑: 공격력 강화(공업)를 하단 4버튼 줄로 옮김. 아케이드는 action-bar 자리로 복귀 */
function dockStoryBuff(on) {
  const b = $('act-buff'), bar = $('action-bar'), hud = document.querySelector('#me-dock .hud-btns'), gu = $('story-giveup');
  if (!b || !bar || !hud) return;
  if (on) { if (b.parentElement !== hud) hud.insertBefore(b, gu || null); }
  else if (b.parentElement !== bar) { const fh = $('act-fieldheal'); if (fh) bar.insertBefore(b, fh); else bar.appendChild(b); }
}
/** 스토리 [도전 포기]: 확인 후 패배 처리 */
function giveUp() {
  if (!S?.story || S.over) return;
  let ov = $('giveup-confirm');
  if (!ov) { ov = document.createElement('div'); ov.id = 'giveup-confirm'; ov.className = 'fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4'; document.body.appendChild(ov); }
  ov.innerHTML = `<div class="giveup-box bg-zinc-900 border border-white/15 rounded-2xl p-5 max-w-xs w-full text-center"><div class="text-lg font-black mb-1">도전을 포기할까요?</div><div class="text-sm text-zinc-400 mb-4">패배로 처리돼요. 전투 EXP·보상은 받지 않아요.</div><div class="flex gap-2"><button class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold" data-gu="no">계속 싸우기</button><button class="flex-1 py-2.5 rounded-xl bg-red-600 font-bold" data-gu="yes">포기</button></div></div>`;
  ov.classList.remove('hidden');
  ov.onclick = e => { const b = e.target.closest('[data-gu]'); if (!b && e.target.closest('.giveup-box')) return; ov.classList.add('hidden'); if (b?.dataset.gu !== 'yes' || S?.over) return; if (S?.view) { S.view.abandon = true; S.view.ask?.({ k: 'end' }); return; } noteAct('giveup'); finish(false, 'giveup'); };
}
$('story-giveup')?.addEventListener('click', giveUp);
function startStory(cfg) { hideModal('detail'); startGame(cfg); }
$('home-btn').onclick = () => { if (S?.rt) { const rt = S.rt; leaveBattleVoices(); rt.cleanup(); return; } leaveBattleVoices(); try { window.VRSound?.setTrack?.('audio/main.mp3'); } catch {} $('end-screen').classList.add('hidden'); $('game').classList.add('hidden'); $('start-screen').classList.remove('hidden'); renderStats(); };
renderStats();
// ===== 아케이드 설정 팝업 =====
function renderArcadeOptsBtn() {
  const o = ArcadeOpts.load(), el = $('arcade-opts-sum'); if (!el) return;
  el.textContent = ArcadeOpts.isDefault(o) ? '기본' : ArcadeOpts.summary(o);
  $('arcade-opts-btn')?.classList.toggle('on', !ArcadeOpts.isDefault(o));
}
function openArcadeOpts() {
  let o = ArcadeOpts.load();
  const draw = () => {
    const sel = o.grades ? new Set(o.grades) : new Set(GRADES);
    $('ao-presets').innerHTML = ArcadeOpts.PRESETS.map(p => `<button type="button" class="ao-chip ${ArcadeOpts.gradeLabel(o) === p.label ? 'on' : ''}" data-pre="${p.k}">${p.label}</button>`).join('');
    $('ao-grades').innerHTML = GRADES.map(g => `<button type="button" class="ao-chip ao-g rar-${GRADE_SHORT[g].toLowerCase()} ${sel.has(g) ? 'on' : 'off'}" data-g="${g}" aria-pressed="${sel.has(g)}">${GRADE_SHORT[g]}</button>`).join('');
    const tot = [...sel].reduce((t, g) => t + RULES.DRAW_RATES[g], 0);
    $('ao-rates').textContent = '뽑기 확률: ' + GRADES.filter(g => sel.has(g)).map(g => `${GRADE_SHORT[g]} ${(RULES.DRAW_RATES[g] / tot * 100).toFixed(tot < 1 ? 1 : 0)}%`).join(' · ') + (sel.has('MYTHIC RARE') ? ' (MR은 덱당 최대 1장)' : '');
    $('ao-turns').innerHTML = ArcadeOpts.TURNS.map(t => `<button type="button" class="ao-chip ${o.turns === t ? 'on' : ''}" data-t="${t}">${t ? t + '턴' : '무제한'}${t === 40 ? ' (기본)' : ''}</button>`).join('');
    const c = $('ao-clear'); c.textContent = o.clearFirst ? 'ON' : 'OFF'; c.setAttribute('aria-checked', String(!!o.clearFirst)); c.classList.toggle('on', !!o.clearFirst);
    ArcadeOpts.save(o);
  };
  const m = $('arcade-opts');
  m.onclick = e => {
    const b = e.target.closest('button');
    if (e.target === m || e.target.closest('[data-ao-close]')) { hideModal('arcade-opts'); return; }
    if (!b) return;
    if (b.dataset.pre) { const p = ArcadeOpts.PRESETS.find(x => x.k === b.dataset.pre); o.grades = p.grades ? [...p.grades] : null; }
    else if (b.dataset.g) { const cur = new Set(o.grades || GRADES); cur.has(b.dataset.g) ? cur.delete(b.dataset.g) : cur.add(b.dataset.g); if (!cur.size) return; o.grades = cur.size === GRADES.length ? null : GRADES.filter(g => cur.has(g)); }
    else if (b.dataset.t != null) o.turns = Number(b.dataset.t);
    else if (b.id === 'ao-clear') o.clearFirst = !o.clearFirst;
    else if (b.id === 'ao-reset') o = { ...ArcadeOpts.DEF };
    else if (b.id === 'ao-start') { window.VRArcadeLoad?.show(); hideModal('arcade-opts'); startGame(); return; }
    else return;
    draw();
  };
  draw(); showModal('arcade-opts');
}
$('arcade-opts-btn')?.addEventListener('click', e => { e.stopPropagation(); playSe(4); openArcadeOpts(); });
renderArcadeOptsBtn();
window.addEventListener('vr:user', () => {
  renderStats();
  const id = window.VRCloud?.user?.id || null;
  if (!S?.account || S.account === id) return;
  // A different account signed in. Do not settle or alert with the previous match.
  if (S.view) { S.view.accountChanged = true; S.view.abandon = true; S.view.ask?.({ k: 'end' }); return; }
  if (S.arcadeSession) { S.arcadeSettled = true; $('game')?.classList.add('hidden'); $('end-screen')?.classList.add('hidden'); setArcadeWait(false); S = null; }
});   // 로그인·로그아웃·계정 변경 시 바로 갱신

(async () => {
  try {
    // NPC 카드 (npc 칸 = 1, data/npc_cards.csv): 스토리 적 전용. 뽑기·갤러리·보유 카드·아케이드·카드 풀(POOL)에서 제외
    { const all = parseCSV(await (await fetch('data/cards.csv')).text()), npc = await fetch('data/npc_cards.csv').then(r => r.ok ? r.text() : '').then(t => t ? parseCSV(t) : []).catch(() => []);
      POOL = arcadePool(all); NPC = [...all.filter(isNpc), ...npc.filter(isNpc)];
      ARCADE_X = await fetch('data/arcade_cards.csv').then(r => r.ok ? r.text() : '').then(t => t ? parseCSV(t) : []).catch(() => []); }   // 아케이드 전용 신규 카드 (서버 아케이드 엔진도 같은 순서로 POOL 뒤에 붙임)
    setCardPool(POOL);
    const [sk0, co] = await Promise.all(['data/skills.json', 'data/combos.json'].map(u => fetch(u).then(r => r.json())));
    const ask = await fetch('data/arcade_skills.json').then(r => r.ok ? r.json() : {}).catch(() => ({})), sk = { ...sk0, ...ask };   // 아케이드 전용 카드 스킬
    globalThis.VRSkillFx?.(sk);   // 추가 스킬 연출 이미지 (js/img-fallback.js, 엔진 입력 skills.json 은 그대로)
    setSkillData(sk, co); setEmitter(onEngine); globalThis.VRQuestSkillMult = c => skillCountMult(skillsOf(c?.id));
    $('start-btn').disabled = false; setStartLabel('아케이드');
    $('start-btn').onclick = () => startGame();
    window.dispatchEvent(new CustomEvent('tcg:ready'));
  } catch (e) { setStartLabel('카드 데이터를 불러오지 못했어요'); }
})();

// 테스트/디버그용
// 디버그: 카드 배치 TCG.put('me', id, 레벨)
function debugPut(who, id, lv = 1) { const c = POOL.find(x => String(x.id) === String(id)); const u = placeUnit(S[who], c, makeUnit); while (u.level < lv) gainXp(u, xpToNext(u.level)); u.mp = u.maxMp; render(); return u; }
function dupCheck() {
  const out = [];
  for (const who of ['me', 'ai']) { const P = S[who], seen = new Map();
    for (const [where, list] of [['deck', P.deck], ['hand', P.hand], ['field', P.field.map(u => u.base)]]) for (const c of list) { const k = String(c.id); if (seen.has(k)) out.push(`${who}:${c.name} ${seen.get(k)}+${where}`); else seen.set(k, where); } }
  return out;
}
// ===== 이미지 크게 보기 (🔍 버튼 전용) =====
function openZoom({ src, title, sub = '', stats = '', stars = '' }) {
  let ov = $('zoom-view');
  if (!ov) { ov = document.createElement('div'); ov.id = 'zoom-view'; document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (!e.target.closest('.zoom-img, .zoom-info') || e.target.closest('.zoom-close')) closeZoom(); }); }
  ov.innerHTML = `<button type="button" class="zoom-close" aria-label="닫기">✕</button>
    ${stars}<img class="zoom-img" src="${src}" alt="${String(title).replace(/<[^>]*>/g, '').replace(/"/g, '')}">
    <div class="zoom-info"><div class="text-xl font-black">${title}</div>${sub ? `<div class="text-sm text-zinc-300 mt-0.5">${sub}</div>` : ''}${stats ? `<div class="mt-1 font-bold text-sm flex gap-3 justify-center flex-wrap">${stats}</div>` : ''}</div>`;
  ov.classList.add('open');
}
function closeZoom() { const ov = $('zoom-view'); if (ov) ov.classList.remove('open'); }
function zoomFromBtn(b) {
  const base = POOL.find(x => String(x.id) === b.dataset.zoom) || NPC.find(x => String(x.id) === b.dataset.zoom) || arcadeCardById(b.dataset.zoom); if (!base) return;   // 스토리 NPC(불량배 등)도 같은 정보창
  const unit = fieldUnitByUid(b.dataset.uid);
  const c = battleInfoCard({ ...base, name: b.dataset.name || base.name }, unit);
  const hp = unit ? unit.hp : (b.dataset.hp != null && b.dataset.hp !== '' ? +b.dataset.hp : null);
  openZoom({ src: `${IMG}${c.id}.webp`, stars: window.rarityStars?.(c, b.dataset.st || b.dataset.ex ? 'story' : 'base', 'rstars-lg', +b.dataset.ex || 0) || '',   // 스토리 EX 카드: 빨간 별
    title: cardTitle(c, '', true),
    sub: cardTags(c, [`${ic('power', { alt: '전투력' })}${fmt(c.power)}`]),
    stats: cardStatRow(c, hp, false, unit) });
}
// 캡처 단계에서 가로채서 카드 선택/드래그/상세창이 같이 동작하지 않게 함
['pointerdown', 'mousedown', 'touchstart'].forEach(t => document.addEventListener(t, e => { if (e.target.closest?.('.zoom-btn')) e.stopPropagation(); }, { capture: true, passive: true }));
document.addEventListener('click', e => { const b = e.target.closest?.('.zoom-btn'); if (!b) return;
  // 튜토리얼 가이드 중 전장 카드의 🔍 = 카드 탭으로 처리 (손가락 표시 근처라 잘못 눌리면 큰 그림이 가이드 밑에 깔려 진행 멈춤 · ch0-2 자리 바꾸기)
  if (window.VRTutorial?.active && b.closest('#me-field [data-uid], #ai-field [data-uid], #me-boss [data-uid], #ai-boss [data-uid]')) { e.preventDefault(); return; }
  e.stopPropagation(); e.preventDefault(); zoomFromBtn(b); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('zoom-view')?.classList.contains('open')) { e.stopPropagation(); closeZoom(); } }, true);


// ===== PvP·구역 전쟁 전투 화면: 스토리·탑과 같은 화면/연출, 전투 계산은 서버 seed 엔진(pvp-core matchGen) 그대로 =====
// session = manualMatch/warSession(view:true). 화면은 엔진이 한 행동씩 멈출 때(anim) 연출하고, 내 차례(ask)면 입력을 기다림. 결과·행동 기록은 엔진 것 그대로
/** raid: { stage, bossId, bossName, hpLeft, hpMax, cap, weakLabel, deadline(ms) } → 균열 토벌 화면 (큰 보스 HP 바 · 누적 피해 · 남은 시간) */
// music: 이 전투 동안의 BGM (PvP·토벌·전쟁). 끝나면 들어오기 전 트랙으로
async function viewBattle(o = {}) {
  if (window.VRMaint && !await window.VRMaint.ensureOk()) return;
  const snd = window.VRSound, prev = snd?.track, mu = o.music;
  if (mu) try { snd?.setTrack?.(mu); } catch {}
  try { return await viewBattle0(o); } finally { if (mu && snd?.track === mu && prev) try { snd.setTrack(prev); } catch {} }
}
async function viewBattle0({ session, aiName = '상대', bg = 'normal', bgKey = null, manual = false, auto = null, maxTurns: mt = 40, title = '', raid = null, tutorial = null } = {}) {
  if (tutorial) setTimeout(() => window.VRTutorial?.start(tutorial), 900);   // 튜토리얼 가이드 (js/tutorial.js)
  // 전투 화면을 띄운 팝업 층(조직 .gd-ov · 토벌/전쟁 .gd-pop · PvP · 마이페이지 등)은 전투 동안 숨겼다가 끝나면 그대로 복원
  const LAYERS = '.pvp-modal, .pvp-vsx, .gd-ov, .gd-pop, .mp-modal, .gal-modal, .ad-modal, #start-screen, #story-screen';
  const hid = [...document.querySelectorAll(LAYERS)].filter(e => !e.classList.contains('hidden') && e.style.display !== 'none');
  hid.forEach(e => { e.dataset.vbHide = e.style.display; e.style.display = 'none'; });
  const hubWasOn = !$('start-screen').classList.contains('hidden');   // 메인 허브: 전투 후 class 'hidden' 도 원래대로 (조직 닫으면 검은 화면 방지)
  let x = session.next();
  const V = { auto: auto ?? !manual, A0: x.value.A0, B0: x.value.B0, ask: null }; fastForward = false;
  S = { me: x.value.A, ai: x.value.B, view: V, account: window.VRCloud?.user?.id || null, story: { win: x.value.B.noBase ? 'wipe' : 'ko', view: true, aiName }, maxTurns: mt, first: 'me', turn: 'me', turnNo: 0, totalTurns: 0, myTurns: 0, over: false, busy: true, fxSeen: new Set(), mercBought: 0, mercHired: null, mercOffer: [], limitedAids: true,
    log: { dmg: new Map(), total: 0, skills: 0, merc: null, played: new Set(), kills: {}, blocks: {} } };
  S.me.name = '나'; S.ai.name = aiName;
  for (const w of ['me', 'ai']) { $(`${w}-hp`).classList.toggle('hidden', S[w].noBase); $(`${w}-hpbar`).parentElement.classList.toggle('hidden', S[w].noBase); }   // 보스리그: 진영 HP 표시
  selected = null; $('log').innerHTML = ''; fxQueue.length = 0; mrCancel?.(); vidGate = Promise.resolve(); hpPrev.clear();
  $('end-screen').classList.add('hidden'); $('start-screen').classList.add('hidden'); $('game').classList.remove('hidden', 'bfx-final', 'bfx-lose'); fitBoardSoon();
  $('game').classList.add('story-field', 'view-battle'); $('game').classList.toggle('view-raid', !!raid); $('game').classList.toggle('view-boss', !S.ai.noBase);
  // ---- 균열 토벌: 보스 배너 (그림 · 단계 · 공유 HP 바 · 이번 판 피해 · 남은 시간) ----
  let RB = null, tick = 0;
  const raidPaint = (dmg, d = 0) => {
    if (!RB) return; const left = Math.max(0, raid.hpLeft - dmg), pct = raid.hpMax ? left / raid.hpMax * 100 : 0;
    RB.querySelector('.vbr-fill').style.width = pct + '%'; RB.querySelector('.vbr-lag').style.width = pct + '%';
    RB.querySelector('.vbr-hp').textContent = `${fmt(left)} / ${fmt(raid.hpMax)}`;
    const n = RB.querySelector('.vbr-dmg b'); n.textContent = fmt(dmg);
    if (d > 0 && !FX_OFF()) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); RB.classList.remove('hit'); void RB.offsetWidth; RB.classList.add('hit'); }
  };
  if (raid) {
    RB = document.createElement('div'); RB.id = 'vb-raid';
    RB.innerHTML = `<img class="vbr-pic" src="${IMG}${raid.bossId}.webp" alt=""><div class="vbr-main"><div class="vbr-top"><b>${escHtml(raid.bossName)}</b><span class="vbr-st">${raid.stage}단계</span>${raid.weakLabel ? `<span class="vbr-weak">약점 ${escHtml(raid.weakLabel)}</span>` : ''}<span class="vbr-time"></span></div>
      <div class="vbr-bar"><i class="vbr-lag"></i><i class="vbr-fill"></i><span class="vbr-hp"></span></div>
      <div class="vbr-dmg">이번 판 피해 <b>0</b><small>· 행동당 상한 ${fmt(raid.cap)}${raid.tick ? ` · 지속 피해 턴당 ${fmt(raid.tick)}` : ''}</small></div></div>`;
    $('top-bar').before(RB);
    const t = () => { const ms = Math.max(0, (raid.deadline || 0) - Date.now()), m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60, el = RB.querySelector('.vbr-time'); if (!el) return; el.textContent = `⏱ ${m}:${String(sec).padStart(2, '0')}`; el.classList.toggle('low', ms < 120000); };
    if (raid.deadline) { t(); tick = setInterval(t, 1000); }
    raidPaint(0);
  }
  for (const w of ['me', 'ai']) { $(`${w}-hp`).classList.add('hidden'); $(`${w}-hpbar`).parentElement.classList.add('hidden'); }
  $('ai-name').textContent = aiName || '';
  setBattleBg(bg, { key: bgKey }); preloadHit(); preloadFx([...S.me.field, ...S.ai.field].map(u => u.base || u.card));
  if (title) log(title, 'text-amber-300');
  log(raid ? `🐉 균열 토벌 · 내 턴 ${mt / 2}번 동안 최대한 큰 피해를 (행동 1번 상한 ${fmt(raid.cap)}${raid.tick ? ` · 출혈·중독 등 지속 피해는 턴 시작·끝마다 최대 ${fmt(raid.tick)}` : ''})` : (S.ai.noBase ? '⚔️ 마나 없음 · 상대를 모두 쓰러뜨리면 승리' : '⚔️ 상대 진영 HP를 0으로 만들면 승리'), 'text-amber-300');
  render();
  annPlay(raid || !S.ai.noBase ? 'boss_appear' : 'battle_start');
  // SKIP: 남은 전투를 AUTO 로 연출 없이 끝까지 (같은 엔진·같은 seed → 결과는 끝까지 본 것과 같음. 수동이면 AUTO 행동도 기록돼 재생 검증 그대로). 3vs3 은 판마다
  const SKB = document.createElement('button'); SKB.id = 'vb-skip'; SKB.type = 'button'; SKB.textContent = 'SKIP ⏭';
  SKB.onclick = e => { e.stopPropagation(); if (V.skip || S?.over) return; V.skip = true; V.auto = true; V.batch = null; fastForward = true; mrCancel?.(); window.VRAnnouncer?.stop?.(); SKB.disabled = true; SKB.textContent = '결과 계산 중…'; if (V.ask) V.ask({ k: 'auto' }); };
  { const ab = $('auto-btn'); if (ab?.parentElement) ab.before(SKB); else document.body.appendChild(SKB); }   // 오른쪽 위 AUTO 바로 왼쪽 (SKIP · AUTO 나란히)
  const drain = () => { const ev = session.events || []; const out = ev.splice(0, ev.length); return out; };
  // 마나 없음: 처치 마나(refund) 연출 생략. 같은 카드에 숫자가 겹치지 않게 조금씩 띄워 보여 줌
  const bossNum = (d, weak) => { if (!raid || !(d > 0)) return; const el = unitEl('ai', V.B0[0]); shake(el, { dmg: d, crit: d >= raid.cap }); hitFx(el, 'blood'); dmgNumber(el, `-${fmt(d)}`, d >= raid.cap ? '#f97316' : '#fde047', false, 'fx-dmg-crit fx-dmg-raid'); if (weak) dmgNumber(el, '약점!', '#fca5a5', false, 'fx-dmg-mini'); if (d >= raid.cap) dmgNumber(el, 'MAX', '#fb923c', false, 'fx-dmg-mini'); };
  const play = async (evs, gap = 0, focus = true) => {
    if (focus) {
      const targetWho = S.turn === 'ai' ? 'me' : 'ai', target = S[targetWho];
      const h = evs.find(e => e.type === 'hero' && e.p === target && e.dmg > 0);
      const d = evs.find(e => e.type === 'dmg' && e.unit?.owner === target);
      if (h || d) await peekBefore(h ? heroEl(targetWho) : unitEl(targetWho, d.unit));
    }
    const seen = new Map(); for (const e of evs) { if (e.type === 'refund') continue; if (raid && e.type === 'dmg' && e.unit === V.B0[0]) continue;   /* 보스 원래 피해 숫자 대신 상한 적용 피해(bossNum) */
    try { onEngine(e); } catch (err) { reportError('view', err); }   // ⚠️ 주석 뒤에 붙이면 통째로 꺼짐 (#190~#195 스킬 타격·상태·레벨업 연출 누락 원인)
    if (gap && e.unit && ['levelup', 'mp', 'status', 'heal', 'immune', 'miss', 'resist', 'elfx'].includes(e.type)) { const n = (seen.get(e.unit) || 0) + 1; seen.set(e.unit, n); if (n > 0) await sleep(fxMs(gap)); } } await vidWait(); await passiveWait(); };
  const give = $('story-giveup'); const giveHidden = give?.classList.contains('hidden');
  if (!tutorial) give?.classList.remove('hidden');   // PvP·토벌·전쟁: 중도 포기는 패배. 특강 잠금은 그대로
  try {
    for (let g = 0; !x.done && g < 20000; g++) {
      if (V.abandon) return { win: false, abandon: true, accountChanged: !!V.accountChanged };
      const v = x.value;
      if (V.skip) { drain(); x = v.ask ? session.next({ k: 'auto' }) : session.next(); continue; }   // SKIP 뒤: 연출 없이 엔진만
      if (v.anim) {
        const a = v.anim, who = a.side === 'A' ? 'me' : 'ai', evs = drain();
        fastForward = false;   // 탭 빨리감기는 그 행동 하나만 (스토리처럼) — 안 풀면 한 번 탭 뒤 전투 전체가 연출 없이 순식간에 끝남
        if (a.k === 'turn' && !S.totalTurns) { $('me-order').textContent = who === 'me' ? '선공' : '후공'; $('ai-order').textContent = who === 'ai' ? '선공' : '후공'; }
        if (a.k === 'turn') { turnScroll(who); S.turn = who; S.totalTurns++; if (who === 'me') { S.myTurns++; S.meActed = false; } S.busy = true; render(); if (raid && who === 'me') floatText(`T${a.t}/${mt / 2}`, 'text-amber-200 text-2xl', 'me'); await play(evs, 160); if (raid) { bossNum(v.damage - (S.vDmg || 0)); S.vDmg = v.damage; raidPaint(v.damage, 1); } await sleep(AI_DELAY()); }
        else if (a.k === 'skill') { S.busy = true; selected = null;   /* 컷인 전엔 다시 그리지 않음: 엔진은 이미 스킬 결과(처치 포함)를 반영 → 그리면 맞을 카드가 먼저 사라짐 */ if (!(await mrVideo(a.u, a.s))) await withTimeout(cutIn(a.u, a.s.name, a.s.fx), 3000); pendingDying = []; beginSkillKill(a.u, a.s); try { await play(evs, 160); if (raid) { bossNum(a.d, a.weak); S.vDmg = v.damage; raidPaint(v.damage, a.d); } if (who === 'me') S.log.skills++; render(); await sleep(fxMs(450)); await withTimeout(fadeDying(), fadeDyingLimit()); } finally { endSkillKill(); } if (who === 'me') TUT('skill_used', { skill: a.s?.name }); }
        else if (a.k === 'atk') {
          S.busy = true; const oWho = who === 'me' ? 'ai' : 'me';
          const shown = (a.hits || []).find(e => e.type === 'hit' || e.type === 'evade')?.target || a.t;
          const aEl = unitEl(who, a.u), tEl = shown ? unitEl(whoOf(shown.owner), shown) : heroEl(oWho);
          await peekBefore(tEl);
          playSe(7); const hit = await withTimeout(lunge(aEl, tEl), 750); pendingDying = [];
          { const h = (a.hits || []).find(e => e.type === 'hit'), base = (a.hits || []).find(e => e.type === 'hero'); log(`${a.u.card.name} → ${shown?.card?.name || '진영'}${h ? ` ${fmt(h.d1)} 피해${h.mult !== 1 ? ` (속성 ×${h.mult})` : ''}${h.killed ? ', 처치' : h.d2 ? `, 반격 ${fmt(h.d2)}` : ''}` : base ? ` ${fmt(base.dmg)} 피해` : ' 회피'}`, who === 'me' ? 'text-emerald-300' : 'text-red-300'); }
          const late = evs.filter(e => !['dmg', 'crit', 'dealt', 'destroy', 'hero'].includes(e.type)); await play(evs.filter(e => !late.includes(e)), 0, false);
          for (const e of a.hits || []) {
            playSe(e.type === 'hit' ? 1 : 0);
            if (e.type === 'hit') { const real = e.target || a.t, rEl = (real && unitEl(whoOf(real.owner), real)) || tEl; shake(rEl, { dmg: e.d1, crit: critSet.has(real) }); hitFx(rEl, e.mult > 1 ? 'blood' : 'impact'); elemFx(rEl, a.u?.card?.class); if (raid && real === V.B0[0]) critSet.delete(real); else critNum(rEl, e.d1, real); if (e.d2) { shake(aEl, { dmg: e.d2 }); hitFx(aEl); dmgNumber(aEl, `-${fmt(e.d2)}`, '#fca5a5'); } }
            else if (e.type === 'evade') { dmgNumber(unitEl(oWho, e.target) || tEl, 'MISS', '#e0f2fe'); annPlay('evade'); }
          }
          critSet.clear(); if (raid) { bossNum(a.d, a.weak); S.vDmg = v.damage; raidPaint(v.damage, a.d); }
          await withTimeout(hit?.back?.() ?? Promise.resolve(), 750); resetAnim(aEl); await play(late, 220, false); render(); await withTimeout(fadeDying(), fadeDyingLimit()); if (who === 'me') TUT('attack_done'); await sleep(AI_DELAY()); await passiveWait();
        } else { if (a.k === 'swap') { log(`${who === 'me' ? '나' : aiName}: 수비대장 교체 ${a.t?.card?.name} → ${a.u?.card?.name} (턴 종료)`, 'text-amber-300'); playSe(4); } await play(evs, 160); if (raid && a.d) { bossNum(a.d); S.vDmg = v.damage; raidPaint(v.damage, a.d); } render(); }
        x = session.next(); continue;
      }
      if (v.ask) {
        await play(drain()); S.turn = 'me'; S.busy = false; render();
        { const st = annState(); if (st && !V.skip) { if (!st.lastTurnSaid && S.maxTurns && S.totalTurns >= S.maxTurns - 2) { st.lastTurnSaid = true; annPlay('last_turn'); } else if (S.totalTurns > 1) annPlay('your_turn'); } }
        // Re-evaluate targets after EVERY action. null = base; undefined = blocked.
        const fromBatch = () => nextBatchAttack(V, S.me, S.ai, manualBatchFocus());
        const inp = V.auto ? { k: 'auto' } : fromBatch() || await new Promise(res => { V.ask = i => { V.ask = null; V.nextBatch = null; res(i); }; V.nextBatch = () => { const b = fromBatch(); if (b) V.ask(b); }; });
        V.ask = null; selected = null; S.busy = true; if (V.abandon) return { win: false, abandon: true, accountChanged: !!V.accountChanged };
        if (inp && inp.k !== 'end' && inp.k !== 'auto') S.meActed = true;
        x = session.next(inp); continue;
      }
      x = session.next();
    }
    if (V.skip) { drain(); fastForward = false; SKB.remove(); } else await play(drain());
    S.over = true; render(); TUT('battle_end', { win: !!(x.value && x.value.win) });
    if (raid) { raidPaint(x.value?.damage || 0, 1); try { window.VRSound?.jingle?.('victory'); } catch {} floatText(`총 피해 ${fmt(x.value?.damage || 0)}`, 'text-amber-300 text-3xl', 'ai'); }
    else { try { window.VRSound?.jingle?.(x.value?.win ? 'victory' : 'defeat'); } catch {}
      if (!V.skip) annBattleEnd(x.value?.draw ? null : !!x.value?.win);
      floatText(x.value?.win ? 'WIN' : 'LOSE', x.value?.win ? 'text-emerald-300 text-5xl' : 'text-red-400 text-5xl', 'ai'); }
    await sleep(window.TCG_FAST ? 0 : 1200);
    return x.value;
  } finally {
    if (giveHidden) give?.classList.add('hidden');
    clearInterval(tick); RB?.remove(); SKB.remove();
    mrCancel?.();
    dockStoryBuff(false); $('game').classList.remove('view-battle', 'view-raid', 'view-boss', 'story-field'); $('game').classList.add('hidden');
    hid.forEach(e => { e.style.display = e.dataset.vbHide || ''; delete e.dataset.vbHide; });
    if (hubWasOn) $('start-screen').classList.remove('hidden');
    S = null; selected = null;
  }
}

// ===== 실시간 PvP 1단계 프로토타입 전투 화면 (아케이드 엔진·UI 재사용) =====
function startRtPvp(rtSession) {
  const LAYERS = '.pvp-modal, .pvp-vsx, .gd-ov, .gd-pop, .mp-modal, .gal-modal, .ad-modal, #start-screen, #story-screen';
  const hid = [...document.querySelectorAll(LAYERS)].filter(e => !e.classList.contains('hidden') && e.style.display !== 'none');
  hid.forEach(e => { e.dataset.rtHide = e.style.display; e.style.display = 'none'; });
  const hubWasOn = !$('start-screen').classList.contains('hidden');
  const snd = window.VRSound, prevTrack = snd?.track;
  try { snd?.setTrack?.('audio/pvp_battle.mp3'); } catch {}

  const makeCore = () => createRtPvp({
    seed: rtSession.seed,
    firstSeat: rtSession.firstSeat,
    mySeat: rtSession.mySeat,
    myName: rtSession.myName || '나',
    oppName: rtSession.oppName || '상대',
    myDeck: rtSession.myDeck,
    oppDeck: rtSession.oppDeck,
  });

  const core = makeCore();
  const rt = {
    session: rtSession,
    queue: [],
    draining: false,
    replaying: false,
    serverFinished: false,
    appliedSeq: 0,
    deadlineMs: rtSession.turnDeadlineMs || (Date.now() + 15000),
    clockOffsetMs: rtSession.clockOffsetMs || 0,
    oppDisconnectUntil: null,
    connected: true,
    timerId: null,
    hudEl: null,
    sendAction(a) {
      rtSession.sendAction?.(a);
    },
    stopTimer() {
      if (rt.timerId) { clearInterval(rt.timerId); rt.timerId = null; }
      rt.hudEl?.remove(); rt.hudEl = null;
      rt.ffEl?.remove(); rt.ffEl = null;
      document.getElementById('rt-surrender-confirm')?.remove();
    },
    forfeitSent: false,
    askSurrender() {
      if (!S || S.over || rt.forfeitSent) return;
      let ov = document.getElementById('rt-surrender-confirm');
      if (!ov) { ov = document.createElement('div'); ov.id = 'rt-surrender-confirm'; ov.className = 'fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4'; document.body.appendChild(ov); }
      ov.classList.remove('hidden');
      ov.innerHTML = `<div class="giveup-box bg-zinc-900 border border-white/15 rounded-2xl p-5 max-w-xs w-full text-center"><div class="text-lg font-black mb-4">정말 대전을 포기하시겠습니까?</div><div class="flex gap-2"><button type="button" class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold" data-rt-gu="no">계속하기</button><button type="button" class="flex-1 py-2.5 rounded-xl bg-red-600 font-bold" data-rt-gu="yes">대전 포기</button></div></div>`;
      ov.onclick = e => {
        const b = e.target.closest('[data-rt-gu]');
        if (!b && e.target.closest('.giveup-box')) return;
        ov.classList.add('hidden');
        if (b?.dataset.rtGu !== 'yes' || !S || S.over || rt.forfeitSent) return;
        rt.forfeitSent = true;
        if (rt.ffEl) rt.ffEl.disabled = true;
        rtSession.onForfeit?.();
      };
    },
    ensureHud() {
      if (rt.hudEl && rt.hudEl.isConnected) return rt.hudEl;
      const el = document.createElement('div');
      el.id = 'rt-pvp-hud';
      el.className = 'rt-hud';
      el.innerHTML = '<span class="rt-hud-round" data-rt-round>턴 1 / 20</span><span class="rt-hud-turn" data-rt-turn></span><span class="rt-hud-timer" data-rt-timer>15s</span><span class="rt-hud-dc hidden" data-rt-dc></span>';
      document.body.appendChild(el);
      // 대전 포기: 상단 HUD 안 '기권'은 모바일에서 우측 상단 등급 표시(청소년이용불가 배지)에 가려 안 보였음 → 좌측 상단에 따로 크게 표시
      const ff = document.createElement('button'); ff.type = 'button'; ff.id = 'rt-pvp-surrender'; ff.className = 'rt-surrender'; ff.textContent = '대전 포기'; ff.setAttribute('aria-label', '대전 포기');
      document.body.appendChild(ff); rt.ffEl = ff;
      ff.onclick = () => {
        if (!S || S.over || rt.forfeitSent) return;
        rt.askSurrender();
      };
      rt.hudEl = el;
      return el;
    },
    updateHud() {
      if (!S || S.over) return;
      const el = rt.ensureHud();
      const now = Date.now() + rt.clockOffsetMs;
      const left = Math.max(0, Math.ceil((rt.deadlineMs - now) / 1000));
      const rEl = el.querySelector('[data-rt-round]');
      if (rEl) rEl.textContent = '턴 ' + Math.min(20, Math.max(1, S.turnNo || 1)) + ' / 20';
      const tEl = el.querySelector('[data-rt-turn]');
      const sEl = el.querySelector('[data-rt-timer]');
      const dEl = el.querySelector('[data-rt-dc]');
      const mine = S.turn === 'me';
      tEl.textContent = mine ? '내 턴' : '상대 턴';
      tEl.className = 'rt-hud-turn ' + (mine ? 'mine' : 'opp');
      sEl.textContent = left + 's';
      sEl.className = 'rt-hud-timer' + (left <= 3 ? ' crit' : left <= 5 ? ' warn' : '');
      if (!rt.connected) {
        dEl.textContent = '재연결 중…';
        dEl.classList.remove('hidden');
      } else if (rt.oppDisconnectUntil) {
        const dLeft = Math.max(0, Math.ceil((rt.oppDisconnectUntil - now) / 1000));
        dEl.textContent = '상대 재접속 대기 ' + dLeft + 's';
        dEl.classList.remove('hidden');
      } else {
        dEl.classList.add('hidden');
      }
    },
    async drainQueue() {
      if (rt.draining || !S || S.over || S.turn !== 'ai') return;
      rt.draining = true;
      const battle = S;
      try {
        while (rt.queue.length && S === battle && !S.over && S.turn === 'ai') {
          const msg = rt.queue.shift();
          if (msg.seq <= rt.appliedSeq) continue;
          rt.appliedSeq = msg.seq;
          if (msg.turnDeadlineMs) rt.deadlineMs = msg.turnDeadlineMs;
          const a = msg.action;
          await (typeof cutsceneWait === 'function' ? cutsceneWait() : vidWait());
          if (S !== battle || S.over) break;
          if (a.k === 'atk') {
            const u = S.ai.field[a.i];
            if (u) await attack('ai', u, a.t < 0 ? null : S.me.field[a.t]);
          } else if (a.k === 'skill') {
            const u = S.ai.field[a.i];
            const sk = u?.sk?.find(x => x.name === a.s);
            if (u && sk) await castSkill('ai', u, sk);
          } else {
            arcadeSimple('ai', a);
          }
          if (S.over || checkEnd()) break;
          if (S.arcade.nextWho) {
            startTurn(S.arcade.nextWho);
            break;
          }
        }
      } catch (e) {
        reportError('rtDrain', e);
      } finally {
        rt.draining = false;
        rt.updateHud();
        if (S === battle && !S.over && S.turn === 'ai' && rt.queue.length) {
          setTimeout(() => rt.drainQueue(), 30);
        }
      }
    },
    onLocalAck(msg, offset) {
      if (offset != null) rt.clockOffsetMs = offset;
      if (msg.seq > rt.appliedSeq) rt.appliedSeq = msg.seq;
      if (msg.turnDeadlineMs) rt.deadlineMs = msg.turnDeadlineMs;
      rt.updateHud();
    },
    onRemoteAction(msg, offset) {
      if (offset != null) rt.clockOffsetMs = offset;
      if (msg.seq <= rt.appliedSeq) return;
      if (msg.turnDeadlineMs) rt.deadlineMs = msg.turnDeadlineMs;
      rt.queue.push(msg);
      rt.drainQueue();
    },
    onLocalTimeout(msg, offset) {
      if (offset != null) rt.clockOffsetMs = offset;
      if (msg.seq <= rt.appliedSeq) return;
      rt.appliedSeq = msg.seq;
      if (msg.turnDeadlineMs) rt.deadlineMs = msg.turnDeadlineMs;
      if (!S || S.over || S.turn !== 'me') return;
      selected = null;
      rt.replaying = true;
      try { arcadeRun('me', { k: 'end' }); } catch {}
      finally { rt.replaying = false; }
      floatText('⏱ 시간 초과 · 턴 종료', 'text-amber-300 text-sm', 'me');
      render();
      if (!checkEnd() && S.arcade.nextWho) startTurn(S.arcade.nextWho);
      rt.updateHud();
    },
    onResync(syncMsg, offset) {
      if (offset != null) rt.clockOffsetMs = offset;
      if (!S) return;
      const fresh = makeCore();
      rt.replaying = true;
      rt.queue.length = 0;
      try {
        fresh.begin(fresh.nextWho);
        for (const h of syncMsg.history || []) {
          const who = h.seat === rtSession.mySeat ? 'me' : 'ai';
          if (fresh.result) break;
          if (fresh.nextWho) fresh.begin(fresh.nextWho);
          if (fresh.state.turn === who) fresh.act(h.action, who);
          if (!fresh.result && fresh.nextWho) fresh.begin(fresh.nextWho);
        }
      } catch (e) {
        reportError('rtResync', e);
      } finally {
        rt.replaying = false;
      }
      S = Object.assign(fresh.state, { arcade: fresh, rt, story: null, at: null, busy: false, fxSeen: S.fxSeen || new Set(), account: S.account });
      rt.appliedSeq = syncMsg.seq || 0;
      if (syncMsg.turnDeadlineMs) rt.deadlineMs = syncMsg.turnDeadlineMs;
      selected = null;
      render();
      rt.updateHud();
      if (fresh.result && !S.over) {
        finish(fresh.result.result === 'draw' ? null : fresh.result.result === 'win', fresh.result.reason);
      }
    },
    onMatchOver(msg) {
      rt.serverFinished = true;
      if (!S || S.over) return;
      const win = msg.winnerSeat === null ? null : msg.winnerSeat === rtSession.mySeat;
      finish(win, msg.reason || 'ended');
    },
    onDisconnectStatus(untilMs, offset) {
      if (offset != null) rt.clockOffsetMs = offset;
      rt.oppDisconnectUntil = untilMs || null;
      rt.updateHud();
    },
    onConnStatus(ok) {
      rt.connected = !!ok;
      rt.updateHud();
    },
    cleanup() {
      rt.stopTimer();
      mrCancel?.();
      $('end-screen').classList.add('hidden');
      $('game').classList.add('hidden');
      $('share-btn').classList.remove('hidden');
      $('restart-btn').classList.remove('hidden');
      $('home-btn').textContent = '처음으로';
      hid.forEach(e => { e.style.display = e.dataset.rtHide || ''; delete e.dataset.rtHide; });
      if (hubWasOn) $('start-screen').classList.remove('hidden');
      if (prevTrack) try { snd?.setTrack?.(prevTrack); } catch {}
      S = null; selected = null;
      rtSession.onExit?.();
    },
  };

  S = Object.assign(core.state, { arcade: core, rt, story: null, at: null, busy: false, fxSeen: new Set(), account: window.VRCloud?.user?.id || null });
  selected = null; $('log').innerHTML = ''; fxQueue.length = 0; mrCancel?.(); vidGate = Promise.resolve(); hpPrev.clear();
  $('end-screen').classList.add('hidden'); $('start-screen').classList.add('hidden');
  $('game').classList.remove('hidden', 'bfx-final', 'bfx-lose', 'story-field', 'view-battle', 'view-raid', 'view-boss');
  for (const w of ['me', 'ai']) { $(w + '-hp').classList.remove('hidden'); $(w + '-hpbar').parentElement.classList.remove('hidden'); }
  dockStoryBuff(false);
  setBattleBg('pvp');
  fitBoardSoon();
  rt.ensureHud();
  rt.timerId = setInterval(() => rt.updateHud(), 200);

  if (rtSession.history?.length) {
    rt.onResync({ history: rtSession.history, seq: rtSession.seq || rtSession.history.length, turnDeadlineMs: rtSession.turnDeadlineMs }, rt.clockOffsetMs);
  } else {
    startTurn(S.first);
  }
  return rt;
}

window.TCG = { get fxOff() { return FX_OFF(); }, kickoff: () => S?.kickGo?.(), viewBattle, startRtPvp, get NPC() { return NPC; }, cardById: id => { id = window.cardIdNew ? window.cardIdNew(id) : id; return POOL.find(c => String(c.id) === String(id)) || NPC.find(c => String(c.id) === String(id)) || arcadeCardById(id); }, isNpc, cardTitle, cardTags, cardStats, regionShort, playStinger, showCardInfo, skillsOf, combos, arcadeOpts: ArcadeOpts, openArcadeOpts, playSe, onEnter, checkEvents, showEvent, mvpVoice, gachaVoice(id) { return !!playVoiceKey(`${id}_g`); }, hasVoice: k => !!voiceSet?.has(k), get events() { return EVENTS; }, get seOn() { return seOn; }, skillListHTML: (c, lv, opt) => skillListHTML(c, null, false, lv, opt), voiceTest(k) { if (!voiceSet?.has(k)) return false; const a = voiceAudio(k); a.volume = voiceVol; a.currentTime = 0; voiceCur = a; a.play().catch(() => {}); return true; }, get voiceActive() { return voiceActive.size; }, get voice() { return { on: voiceOn, vol: voiceVol, cur: voiceCur && { src: voiceCur.src, paused: voiceCur.paused, t: voiceCur.currentTime }, set: voiceSet && voiceSet.size }; }, openZoom, closeZoom, dupCheck, get errors() { return window.TCG_ERRORS || []; }, cutIn, passiveCutIn, sortedHand, get handSort() { return handSort; }, put: debugPut, castSkill, skillState, get S() { return S; }, RULES, calcPower: c => calcPower(c, skillsOf(c?.id)), skillLvPowerMult: (id, lvMap) => skillLvPowerMult(skillsOf(id), lvMap), elementMultiplier, calcDamage, canSummon, buildDeck, summon, attack, recall, attackAll, endTurn, canRecall, recallCost, undoSummon, closeDetail: () => { if (!$('detail').classList.contains('hidden')) hideModal('detail'); }, startArcadeTut: at => startGame(null, { ...at, arcadeTut: true }), canUndoSummon, makeUnit, resolveAttack, useAction, canAction, startGame, startStory, cardHTML, get ready() { return POOL.length > 0; }, equipItem, doSacrifice, finish, attackTargets, get POOL() { return POOL; }, render, Stats };


// ===== 손패 좌우: 스크롤바 대신 양쪽 화살표 + 휠/길게 눌러 도르륵 이동 =====
function syncHandArr() {
  const hand = $('me-hand'), l = $('hand-arr-l'), r = $('hand-arr-r');
  if (!hand || !l || !r) return;
  const max = Math.max(0, hand.scrollWidth - hand.clientWidth);
  const sl = hand.scrollLeft;
  l.disabled = max <= 1 || sl <= 1;
  r.disabled = max <= 1 || sl >= max - 1;
}
function bindHandArr() {
  const hand = $('me-hand'), l = $('hand-arr-l'), r = $('hand-arr-r'), wrap = hand?.closest('.hand-wrap');
  if (!hand || !l || !r || hand.__arrBound) return;
  hand.__arrBound = true;
  const deltaY = e => e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * hand.clientWidth : e.deltaY;
  const onWheel = e => {
    if (e.ctrlKey) return;
    if (hand.scrollWidth <= hand.clientWidth + 1) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = deltaY(e); if (!dy) return;
    const sl = hand.scrollLeft, max = hand.scrollWidth - hand.clientWidth;
    if ((sl <= 0 && dy < 0) || (sl >= max - 1 && dy > 0)) return;
    e.preventDefault();
    hand.scrollLeft += dy;
    syncHandArr();
  };
  (wrap || hand).addEventListener('wheel', onWheel, { passive: false });
  hand.addEventListener('scroll', syncHandArr, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(syncHandArr).observe(hand);
  else window.addEventListener('resize', syncHandArr);
  let holdDir = 0, held = false, holdTimer = 0, raf = 0, last = 0;
  const SPEED = 420;
  const tick = ts => {
    if (!holdDir) return;
    const dt = Math.min(32, (ts - last) || 16) / 1000; last = ts;
    hand.scrollLeft += holdDir * SPEED * dt;
    syncHandArr();
    raf = requestAnimationFrame(tick);
  };
  const stopHold = () => {
    clearTimeout(holdTimer); holdTimer = 0;
    if (raf) cancelAnimationFrame(raf); raf = 0;
    const dir = holdDir; holdDir = 0;
    if (!held && dir) {
      const card = hand.querySelector('.hand-card');
      const w = card ? card.getBoundingClientRect().width + 8 : Math.max(80, hand.clientWidth * 0.6);
      hand.scrollBy({ left: dir * w, behavior: 'smooth' });
    }
    held = false;
    syncHandArr();
  };
  const startHold = (dir, e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    holdDir = dir; held = false;
    holdTimer = setTimeout(() => { held = true; last = performance.now(); raf = requestAnimationFrame(tick); }, 280);
  };
  l.addEventListener('pointerdown', e => startHold(-1, e));
  r.addEventListener('pointerdown', e => startHold(1, e));
  for (const b of [l, r]) {
    b.addEventListener('pointerup', stopHold);
    b.addEventListener('pointercancel', stopHold);
    b.addEventListener('lostpointercapture', stopHold);
  }
  syncHandArr();
}


// ===== 배틀 세로 스크롤: 스크롤바 대신 ▲/▼ + 휠/길게 눌러 도르륵 이동 =====
function syncVArr(el) {
  const wrap = el?.parentElement;
  if (!wrap?.classList.contains('varr-wrap')) return;
  const u = wrap.querySelector('.varr-u'), d = wrap.querySelector('.varr-d');
  if (!u || !d) return;
  const max = Math.max(0, el.scrollHeight - el.clientHeight);
  const st = el.scrollTop;
  u.disabled = max <= 1 || st <= 1;
  d.disabled = max <= 1 || st >= max - 1;
}
function syncVArrTree(root) {
  (root || document).querySelectorAll('.varr-wrap').forEach(w => {
    const el = w.querySelector('.varr-scroll, .log-body, .modal-panel, .end-card, .ci-sk-list') || w.firstElementChild;
    if (el && !el.classList.contains('varr')) syncVArr(el);
  });
}
function bindVArr(el) {
  if (!el || el.__varrBound) return;
  el.__varrBound = true;
  let wrap = el.parentElement;
  if (!wrap || !wrap.classList.contains('varr-wrap')) {
    wrap = document.createElement('div');
    wrap.className = 'varr-wrap';
    if (el.classList.contains('end-card')) wrap.classList.add('varr-wrap-end');
    el.before(wrap);
    wrap.appendChild(el);
  }
  el.classList.add('varr-scroll');
  const mk = (dir, label, glyph) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'varr varr-' + dir;
    b.setAttribute('aria-label', label); b.disabled = true; b.textContent = glyph;
    return b;
  };
  const u = wrap.querySelector('.varr-u') || wrap.appendChild(mk('u', '위로', '▲'));
  const d = wrap.querySelector('.varr-d') || wrap.appendChild(mk('d', '아래로', '▼'));
  el.addEventListener('scroll', () => syncVArr(el), { passive: true });
  if (window.ResizeObserver) new ResizeObserver(() => syncVArr(el)).observe(el);
  else window.addEventListener('resize', () => syncVArr(el));
  if (window.MutationObserver) new MutationObserver(() => syncVArr(el)).observe(el, { childList: true, subtree: true, characterData: true });
  let holdDir = 0, held = false, holdTimer = 0, raf = 0, last = 0;
  const SPEED = 420;
  const tick = ts => {
    if (!holdDir) return;
    const dt = Math.min(32, (ts - last) || 16) / 1000; last = ts;
    el.scrollTop += holdDir * SPEED * dt;
    syncVArr(el);
    raf = requestAnimationFrame(tick);
  };
  const stopHold = () => {
    clearTimeout(holdTimer); holdTimer = 0;
    if (raf) cancelAnimationFrame(raf); raf = 0;
    const dir = holdDir; holdDir = 0;
    if (!held && dir) {
      const step = Math.max(80, el.clientHeight * 0.7);
      el.scrollBy({ top: dir * step, behavior: 'smooth' });
    }
    held = false;
    syncVArr(el);
  };
  const startHold = (dir, e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    holdDir = dir; held = false;
    holdTimer = setTimeout(() => { held = true; last = performance.now(); raf = requestAnimationFrame(tick); }, 280);
  };
  u.addEventListener('pointerdown', e => startHold(-1, e));
  d.addEventListener('pointerdown', e => startHold(1, e));
  for (const b of [u, d]) {
    b.addEventListener('pointerup', stopHold);
    b.addEventListener('pointercancel', stopHold);
    b.addEventListener('lostpointercapture', stopHold);
  }
  syncVArr(el);
}
function bindBattleVArr() {
  bindVArr($('log'));
  document.querySelectorAll('#detail .modal-panel, #merc .modal-panel, #endturn-confirm .modal-panel').forEach(bindVArr);   // 도움말은 탭 + 자체 스크롤이라 ▲▼ 없음
  bindVArr(document.querySelector('#end-screen .end-card'));
  const end = $('end-screen');
  if (end && window.MutationObserver && !end.__varrWatch) {
    end.__varrWatch = new MutationObserver(() => requestAnimationFrame(() => syncVArr(end.querySelector('.end-card'))));
    end.__varrWatch.observe(end, { attributes: true, attributeFilter: ['class'] });
  }
  if (window.MutationObserver && !document.body.__varrBattleWatch) {
    document.body.__varrBattleWatch = new MutationObserver(() => requestAnimationFrame(() => syncVArr($('log'))));
    document.body.__varrBattleWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
}

// ===== 전투 UI: 정렬 레이어 · 설정(⚙️) 레이어 (바깥 누르면 닫힘) =====
{ const pop = (btnId, popId) => { const b = $(btnId), p = $(popId); if (!b || !p) return;
    b.addEventListener('click', e => { e.stopPropagation(); const open = p.classList.contains('hidden'); document.querySelectorAll('.sort-pop, .bset-pop').forEach(x => x.classList.add('hidden')); p.classList.toggle('hidden', !open); p.classList.toggle('flex', open && popId === 'hand-sort'); b.setAttribute('aria-expanded', String(open)); });
    p.addEventListener('click', e => e.stopPropagation());
    document.addEventListener('click', () => { if (!p.classList.contains('hidden')) { p.classList.add('hidden'); p.classList.remove('flex'); b.setAttribute('aria-expanded', 'false'); } }); };
  pop('act-sort', 'hand-sort');
  bindHandArr();
  bindBattleVArr();
  // 전투 톱니도 홈과 같은 게임설정 창 (js/main-menu.js VRMenu). 전투 설정(#bset-pop)은 그 창 맨 위에 그대로 들어감
  $('bset-btn')?.addEventListener('click', e => { e.stopPropagation(); document.querySelectorAll('.sort-pop').forEach(x => { x.classList.add('hidden'); x.classList.remove('flex'); });
    if (window.VRMenu) window.VRMenu.toggle(); else { const p = $('bset-pop'); p?.classList.toggle('hidden'); } });
  $('bset-pop')?.addEventListener('click', e => e.stopPropagation());
  // 아이콘 버튼 이름: 길게 누르기·마우스 올리기 (title)
  document.querySelectorAll('#action-bar .act-btn').forEach(b => { if (!b.title) b.title = (b.textContent || '').replace(/\d+|회/g, '').trim(); });
}
// ===== 전투 화면 오른쪽 위치 바 (어디를 보고 있는지 · 누르면 그 위치로) =====
{ const nav = document.createElement('div'); nav.id = 'battle-nav'; nav.innerHTML = '<i></i>'; nav.setAttribute('aria-hidden', 'true'); document.body.appendChild(nav);
  const thumb = nav.firstChild;
  const paint = () => { const g = $('game'), H = document.documentElement.scrollHeight, vh = window.innerHeight;
    const on = g && !g.classList.contains('hidden') && H > vh + 40; nav.classList.toggle('on', !!on); if (!on) return;
    thumb.style.top = (window.scrollY / H * 100) + '%'; thumb.style.height = Math.max(8, vh / H * 100) + '%'; };
  window.addEventListener('scroll', paint, { passive: true }); window.addEventListener('resize', paint);
  // 0.5초마다 다시 그리던 것 → 스크롤·화면 크기·전투판 크기가 바뀔 때만 (아이폰 버벅임 줄이기)
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => paint()); ro.observe(document.body); } else setInterval(paint, 500);
  { const g = $('game'); if (g) new MutationObserver(paint).observe(g, { attributes: true, attributeFilter: ['class'] }); }
  nav.addEventListener('click', e => { const r = nav.getBoundingClientRect(), H = document.documentElement.scrollHeight, vh = window.innerHeight;
    window.scrollTo({ top: Math.max(0, (e.clientY - r.top) / r.height * H - vh / 2), behavior: 'smooth' }); });
}
