// ===== 튜토리얼 가이드 (data/tutorials/<id>.json · 설명: data/tutorials/README.md) =====
// 화면을 어둡게 하고 대상 하나만 밝게(스포트라이트) + 말풍선. 대상만 누를 수 있음(정보 단계는 아무 데나 탭).
// 게임(js/game.js)이 TUT.emit('card_selected' | 'attack_done' | 'skill_used' | 'battle_end' | 'turn_start') 로 알려 주면 다음 단계로.
// 단계 옵션: silent(가리지 않고 이벤트만 대기) · unlock:[잠금들](이 단계에서 해제) · 이벤트 추가: summoned · swapped · awaken
// 잠금(locks): auto · skip(연출 생략) · attack_all(일괄 공격) · end_turn · giveup — 진행 중에만 적용.
const LOCKS = ['auto', 'skip', 'attack_all', 'end_turn', 'giveup'];
const LOCK_SEL = { auto: '#auto-btn', skip: '#fx-skip', attack_all: '#attack-all', end_turn: '#end-turn', giveup: '#story-giveup' };
const key = id => `vrTut:${window.VRCloud?.user?.id || 'guest'}:${id}`;
let T = null;
// face: 'card:<카드id>' → 카드 그림 (없으면 img/cards/<id>.webp) · 그 밖엔 이미지 경로 그대로
const faceSrc = f => { const m = /^card:(\d+)$/.exec(f); return m ? `/img/bt_img/${m[1]}.webp` : f; };   // { id, def, i, locks:Set, el:{ov,ring,bub}, raf, cb }

/** 의미 대상 → DOM 요소. 'my_card:0' 'enemy_card:0' 'skill_btn[:n]' 'skill_use' 'attack_all' 'end_turn' 'auto_btn' 또는 CSS 선택자 */
function resolve(t) {
  if (!t) return null;
  const [k, n0] = String(t).split(':'), n = +(n0 || 0);
  const cards = side => [...document.querySelectorAll(`#${side}-field [data-uid], #${side}-boss [data-uid]`)].filter(e => e.offsetParent && !e.classList.contains('zoom-btn'));   // 🔍 확대 버튼도 data-uid 가 있어(PC 에서만 보임) 카드 번호가 밀리던 문제
  switch (k) {
    case 'my_card': return cards('me')[n] || null;
    case 'enemy_card': return cards('ai')[n] || null;
    case 'skill_btn': return cards('me')[n]?.querySelector('.skill-btn') || null;
    case 'skill_use': return document.querySelector('#detail:not(.hidden) [data-skill]:not([disabled])');
    case 'reserve_btn': return document.getElementById('reserve-btn');
    case 'attack_all': return document.getElementById('attack-all');
    case 'end_turn': return document.getElementById('end-turn');
    case 'hand': return document.querySelector(`#me-hand .hand-card[data-id="${n0}"]`);   // hand:<카드 id>
    case 'ai_hero': { const b = document.getElementById('ai-boss'); return b && !b.classList.contains('hidden') && b.offsetParent ? b : document.getElementById('ai-hero'); }   // 진영 칸(아케이드) 또는 진영 HP
    case 'act': return document.getElementById(`act-${n0}`);   // act:buff · act:accel · act:merc …
    case 'merc': return document.querySelector(`#merc-list [data-merc="${n0}"]`);
    case 'my_id': return [...document.querySelectorAll(`#me-field [data-uid], #me-boss [data-uid]`)].find(e => e.offsetParent && e.querySelector(`img[data-id="${n0}"]`)) || null;   // my_id:<카드 id>
    case 'auto_btn': return document.getElementById('auto-btn');
    default: try { return document.querySelector(t); } catch { return null; }
  }
}

function build() {
  const ov = document.createElement('div'); ov.className = 'tut-ov';
  ov.innerHTML = '<div class="tut-ring"></div><div class="tut-hand"></div><div class="tut-bub"><img class="tut-face" alt=""><div class="tut-txt"><b class="tut-who"></b><p></p><small class="tut-tap vr-more">▼</small></div></div><button class="tut-skip" type="button">건너뛰기</button>';
  document.body.appendChild(ov);
  ov.querySelector('.tut-skip').onclick = e => { e.stopPropagation(); finish(true); };
  return { ov, ring: ov.querySelector('.tut-ring'), hand: ov.querySelector('.tut-hand'), bub: ov.querySelector('.tut-bub') };
}

function battleHeld() {
  const S = window.TCG?.S, cut = document.getElementById('cutin');
  return !!(S?.busy) || !!(cut && cut.classList.contains('cutin') && !cut.classList.contains('hidden'));
}
function infoStep(st) { return !!(st && !st.silent && (!st.wait || st.wait === 'tap')); }
function freshTap() {
  const now = performance.now();
  if (T.tapStamp && now - T.tapStamp < 40) return false;   // 같은 탭의 pointerup 중복만 무시
  T.tapStamp = now; return true;
}
function queueInfo() {
  if (!T || T.advancing) return;
  if (!infoStep(T.def.steps[T.i])) return;
  if (battleHeld()) { T.queuedTap = true; return; }
  T.queuedTap = false; next();
}
function place() {
  if (!T) return;
  if (T.queuedTap) {
    if (infoStep(T.def.steps[T.i]) && !battleHeld()) { T.queuedTap = false; next(); if (!T) return; }
    else if (!infoStep(T.def.steps[T.i])) T.queuedTap = false;
  }
  if (T.def.anchor && !document.querySelector(T.def.anchor)) { if (!T.anchorMiss) T.anchorMiss = performance.now(); else if (performance.now() - T.anchorMiss > 600) return abort(); } else T.anchorMiss = 0;   // anchor: 그 화면이 사라지면 가이드 종료 (막힘 방지)
  const st = T.def.steps[T.i], { ring, bub, hand, ov } = T.el;
  const tgt = st && resolve(st.target);
  // 카드 정보 창이 떠 있는데 이번 단계 대상이 그 창 밖이면 창을 닫음 (창이 대상·손가락을 가리던 문제)
  { const d = document.getElementById('detail'); if (st?.target && (st.wait !== 'tap_target' || T.fresh) && d && !d.classList.contains('hidden') && !(tgt && d.contains(tgt))) window.TCG?.closeDetail?.(); T.fresh = false; }   // tap_target(그 탭이 창을 여는 단계)은 단계 시작 때만
  ov.classList.toggle('dim', !!st);
  if (tgt) {
    if (T.scrolled !== T.i && tgt.closest?.('#me-hand')) { T.scrolled = T.i; try { tgt.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch {} }   // 가로 스크롤 손패: 대상 카드를 보이게
    const r = tgt.getBoundingClientRect(), pad = st.pad ?? 6;
    Object.assign(ring.style, { display: 'block', left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    hand.style.display = 'block'; hand.style.left = `${r.left + r.width / 2}px`; hand.style.top = `${r.top + r.height * 0.6}px`;
    const below = r.top + r.height / 2 < innerHeight / 2;   // 대상이 위쪽이면 말풍선은 아래
    bub.style.top = below ? `${Math.min(innerHeight - 150, r.bottom + 18)}px` : ''; bub.style.bottom = below ? '' : `${Math.min(innerHeight - 150, innerHeight - r.top + 18)}px`;
    { const b = bub.getBoundingClientRect(), hit = b.bottom > r.top - 4 && b.top < r.bottom + 4;   // 말풍선이 대상을 가리면 반대쪽 → 그래도 가리면 화면 맨 위/아래
      if (hit) { const room = r.top > innerHeight - r.bottom; if (room) { bub.style.top = ''; bub.style.bottom = `${innerHeight - r.top + 12}px`; } else { bub.style.bottom = ''; bub.style.top = `${r.bottom + 12}px`; }
        const b2 = bub.getBoundingClientRect(); if (b2.top < 0 || b2.bottom > innerHeight) { bub.style.bottom = ''; bub.style.top = room ? '8px' : ''; if (!room) bub.style.bottom = '8px'; } } }
  } else {
    ring.style.display = 'none'; hand.style.display = 'none';
    Object.assign(ring.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
    bub.style.top = ''; bub.style.bottom = '22%';
  }
  T.raf = requestAnimationFrame(place);
}

function show() {
  const st = T.def.steps[T.i]; if (!st) return finish(false);
  const { bub, ov } = T.el;
  if (st.unlock) { for (const k of st.unlock) T.locks.delete(k); applyLocks(true); }   // unlock: 이 단계부터 잠금 해제 (예: 각성 난입 → AUTO)
  ov.style.display = st.silent ? 'none' : '';   // silent: 화면을 가리지 않고 이벤트만 기다림 (예: 적 턴 → turn_start, 각성 → awaken)
  bub.querySelector('p').textContent = st.text || '';
  bub.querySelector('.tut-who').textContent = st.speaker || '';
  const face = bub.querySelector('.tut-face'); face.style.display = st.face ? '' : 'none'; if (st.face) face.src = faceSrc(st.face);
  bub.querySelector('.tut-tap').style.display = !st.wait || st.wait === 'tap' ? '' : 'none';
  ov.classList.toggle('info', !st.wait || st.wait === 'tap');
  bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
  T.fresh = true;   // 단계 첫 place: 남아 있던 정보 창 정리
  T.waitTarget = 0;   // 대상이 아직 없으면(다음 렌더 대기) place 가 계속 찾음
}

function next() { if (!T) return; T.advancing = false; T.queuedTap = false; T.i++; if (T.i >= T.def.steps.length) finish(false); else show(); }

/** 정보 단계 탭 · 대상 아닌 곳 탭 막기 (capture 단계) */
function guard(e) {
  if (!T) return;
  if (e.type === 'pointerdown') T.sawPointer = 0;
  if (T.tapStamp && performance.now() - T.tapStamp < 40 && e.type !== 'pointerdown' && !e.target.closest?.('.tut-skip')) { e.stopPropagation(); if (e.type === 'click') e.preventDefault(); return; }
  if (T.sawPointer && e.type === 'click' && performance.now() - T.sawPointer < 700 && !e.target.closest?.('.tut-skip')) { e.stopPropagation(); e.preventDefault(); return; }   // pointerup 으로 이미 넘긴 탭의 click
  if (T.advancing && !e.target.closest?.('.tut-skip')) { e.stopPropagation(); if (e.type === 'click') e.preventDefault(); return; }   // 다음 단계로 넘어가는 중(이벤트 뒤 대기): 연타가 다른 동작(정보 창 열기 등)이 되지 않게
  const st = T.def.steps[T.i]; if (!st || st.silent) return;
  if (e.target.closest?.('.tut-skip')) return;
  const info = infoStep(st);
  const hard = e.type === 'click';   // pointerdown 등은 전파만 막음 (preventDefault 하면 모바일에서 click 이 사라짐)
  if (info) {
    e.stopPropagation(); if (hard) e.preventDefault();
    if (e.type === 'pointerup') { T.sawPointer = performance.now(); if (freshTap()) queueInfo(); return; }   // 말풍선·딤. 컷인·busy 면 풀릴 때 진행
    if (hard && freshTap()) queueInfo();
    return;
  }
  const tgt = resolve(st.target);
  // 상세 창(스킬 사용)은 대상이 그 안에 있으면 그 창 안 탭은 허용
  if (tgt && tgt.contains(e.target)) { if (e.type === 'click' && st.wait === 'tap_target') setTimeout(next, 0); return; }
  if (!tgt && !st.target) return;   // 대상 없는 행동 대기: 막지 않음
  if (!tgt) { T.missSince = T.missSince || performance.now(); if (performance.now() - T.missSince > 3000) return; } else T.missSince = 0;   // 대상이 3초 넘게 없으면 막지 않음 (막힘 방지)
  e.stopPropagation(); if (hard) e.preventDefault();
}

function applyLocks(on) {
  for (const k of LOCKS) document.body.classList.toggle(`tut-lock-${k}`, !!(on && T?.locks.has(k)));
}

/** 가이드 화면이 사라짐: 기록 없이 조용히 끝냄 (다음에 다시 시작 가능) */
function abort() {
  if (!T) return; const t = T; T = null;
  cancelAnimationFrame(t.raf); t.el.ov.remove(); applyLocks(false);
  for (const ev of ['click', 'pointerdown', 'pointerup', 'mousedown']) document.removeEventListener(ev, guard, true);
}
function finish(skipped) {
  if (!T) return;
  const t = T; T = null;
  cancelAnimationFrame(t.raf); t.el.ov.remove(); applyLocks(false);
  for (const ev of ['click', 'pointerdown', 'pointerup', 'mousedown']) document.removeEventListener(ev, guard, true);
  try { localStorage.setItem(key(t.id), skipped ? 'skip' : 'done'); } catch {}
  t.cb?.(skipped);
}

/** 시작. opt.force: 이미 본 것도 다시 · opt.onDone(skipped) */
async function start(id, opt = {}) {
  if (window.VRPlay && !window.VRPlay.canPlay()) return false;
  if (!id || T) return false;
  if (!opt.force && done(id)) return false;
  let def = opt.def;
  if (!def) { try { const r = await fetch(`data/tutorials/${id}.json`, { cache: 'no-cache' }); if (!r.ok) return false; def = await r.json(); } catch { return false; } }
  if (!Array.isArray(def.steps) || !def.steps.length) return false;
  // 내 차례·연출 끝날 때까지 기다렸다가 시작 (최대 20초)
  for (let k = 0; k < 100 && !def.anchor && window.TCG?.S && (window.TCG.S.turn !== 'me' || window.TCG.S.busy) && !window.TCG.S.over; k++) await new Promise(r => setTimeout(r, 200));
  if (T) return false;
  const S = window.TCG?.S;
  if (def.prep?.fullMp && S?.me) { for (const u of S.me.field) u.mp = u.maxMp; window.TCG.render?.(); }   // 연습용: 첫 턴부터 기술 사용 가능
  T = { id, def, i: 0, locks: new Set(def.locks || []), el: build(), cb: opt.onDone };
  applyLocks(true);
  for (const ev of ['click', 'pointerdown', 'pointerup', 'mousedown']) document.addEventListener(ev, guard, true);
  if (def.noSkip) T.el.ov.querySelector('.tut-skip').style.display = 'none';   // noSkip: 건너뛰기 없음 (강제 영입)
  show(); place();
  return true;
}

/** 게임 → 튜토리얼: 기다리던 이벤트면 다음 단계 */
function emit(ev, detail = {}) {
  if (!T) return;
  const st = T.def.steps[T.i];
  if (ev === 'battle_end' && st?.wait !== 'battle_end') return finish(false);   // 가이드 도중 전투가 끝나면 조용히 마침
  if (!st || st.wait !== ev) return;
  if (st.match && Object.entries(st.match).some(([k, v]) => detail[k] !== v)) return;
  if (T.advancing) return;
  T.advancing = true; const t0 = T;
  setTimeout(() => { if (T === t0) { T.advancing = false; next(); } }, st.delay ?? 350);
}

const locked = k => !!T?.locks.has(k);
const done = id => { try { return !!localStorage.getItem(key(id)); } catch { return false; } };
/** 개발용 초기화: reset('ch0_battle1') 또는 reset() = 전부 */
function reset(id) {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('vrTut:') && (!id || k.endsWith(`:${id}`))) localStorage.removeItem(k); } catch {}
}
/** 개발용 데모: 스토리와 같은 전투 화면에 튜토리얼 붙여 시작 (라이브 스토리와 무관) — ?tut=<id> 또는 VRTutorial.demo(id) */
async function demo(id = 'ch0_battle1') {
  const r = await fetch(`data/tutorials/${id}.json`, { cache: 'no-cache' }).catch(() => null); const def = r?.ok ? await r.json() : null; if (!def?.demo) return false;
  const tryStart = () => {
    if (!window.TCG?.ready) return setTimeout(tryStart, 200);
    document.getElementById('intro')?.remove();
    window.TCG.startStory({ me: def.demo.me.map(id => window.TCG.cardById(id)).filter(Boolean), ai: def.demo.ai.map(id => window.TCG.cardById(id)).filter(Boolean), win: 'wipe', first: 'me', aiName: def.demo.aiName || '연습 상대', tutorial: id, tutorialForce: true, onEnd: () => {} });
  };
  tryStart(); return true;
}

window.VRTutorial = { finishIf: id => { if (T && (!id || T.id === id)) abort(); }, start, emit, locked, done, reset, demo, get active() { return T ? { id: T.id, step: T.i, wait: T.def.steps[T.i]?.wait, target: T.def.steps[T.i]?.target } : null; } };
try { const q = new URLSearchParams(location.search); if (q.get('tut_reset') != null) reset(q.get('tut_reset') || undefined); if (q.get('tut')) demo(q.get('tut')); } catch {}
