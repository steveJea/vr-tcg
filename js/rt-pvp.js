// ===== 실시간 PvP 1단계 프로토타입 (테섭 전용 · 내 보유 카드 덱 · 방 코드 친선전) =====
import { snapCard } from './pvp-core.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const toast = m => (window.VRGem?.toast || alert)(m);
const cardById = id => window.TCG?.cardById?.(id);
const thumb = c => c ? `<img class="pvp-th" src="${window.VRThumb ? window.VRThumb(c.id) : `/img/bt_img/${c.id}.webp`}" alt="${esc(c.name)}" loading="lazy">` : '';

const RT_API = '/api/rt-pvp';
const GRADE_ORDER = { 'MYTHIC RARE': 6, 'LEGENDARY RARE': 6, 'ULTRA RARE': 5, 'SUPER RARE': 4, 'HIGH RARE': 3, 'RARE': 2, 'NORMAL': 1 };

let state = {
  owned: [],
  myDecks: [],
  pvpDecks: [],
  selectedDeckKey: 'auto',
  roomCode: null,
  seat: null,
  token: null,
  ws: null,
  battleHandle: null,
  reconnectTimer: null,
  pingTimer: null,
  clockOffsetMs: 0,
  intentionalClose: false,
  inBattle: false,
  waiting: false,
};

function myNickname() {
  return window.VRCloud?.profile?.nickname || window.VRCloud?.user?.email?.split('@')[0] || '나';
}

function toDeckSnapshot(ownedCards) {
  return ownedCards.slice(0, 30).map(o => ({
    id: String(o.id),
    level: o.level || 1,
    ex: o.ex || 0,
    exb: o.exb || 0,
    boost: o.boost || null,
    skillLv: o.skillLv || null,
    gear: o.gear || null,
    sigil: o.sigil ?? null,
    sigLv: o.sigLv ?? null,
    gsig: o.gsig ?? null,
  }));
}

function buildDeckOptions() {
  const byUid = new Map(state.owned.map(o => [o.uid, o]));
  const opts = [];

  // 1) 보유 카드 자동 덱 (최대 30장 · 전투력/등급 순)
  if (state.owned.length) {
    const sorted = [...state.owned].sort((a, b) => {
      const ca = cardById(a.id), cb = cardById(b.id);
      const ga = GRADE_ORDER[ca?.grade] || 0, gb = GRADE_ORDER[cb?.grade] || 0;
      return gb - ga || (b.level || 1) - (a.level || 1) || (cb?.power || 0) - (ca?.power || 0);
    }).slice(0, 30);
    opts.push({ key: 'auto', label: `보유 카드 자동 (${sorted.length}장)`, cards: sorted });
  }

  // 2) PvP 편성 덱
  for (const d of state.pvpDecks || []) {
    const cards = (d.uids || []).map(u => byUid.get(u)).filter(Boolean);
    if (cards.length) {
      opts.push({ key: `pvp:${d.slot}`, label: `PvP 덱 ${(d.slot | 0) + 1} (${cards.length}장)`, cards });
    }
  }

  // 3) 내 저장 덱
  for (let i = 0; i < (state.myDecks || []).length; i++) {
    const d = state.myDecks[i];
    const cards = (d.uids || []).map(u => byUid.get(u)).filter(Boolean);
    if (cards.length) {
      opts.push({ key: `my:${i}`, label: `${d.name || `덱 ${i + 1}`} (${cards.length}장)`, cards });
    }
  }

  return opts;
}

function getSelectedDeck(opts) {
  return opts.find(o => o.key === state.selectedDeckKey) || opts[0] || null;
}

function closeSocket(intentional = true) {
  state.intentionalClose = intentional;
  clearTimeout(state.reconnectTimer); state.reconnectTimer = null;
  clearInterval(state.pingTimer); state.pingTimer = null;
  if (state.ws) {
    try { state.ws.close(1000, 'bye'); } catch {}
    state.ws = null;
  }
}

function resetRoomState() {
  closeSocket(true);
  state.roomCode = null;
  state.seat = null;
  state.token = null;
  state.waiting = false;
  state.inBattle = false;
  state.battleHandle = null;
}

function modal() {
  let m = $('rt-pvp-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'rt-pvp-modal';
    m.className = 'pvp-modal pvp-sub rt-pvp-modal';
    m.innerHTML = '<div class="pvp-panel rt-pvp-panel"></div>';
    document.body.appendChild(m);
  }
  return m;
}

function closeModal() {
  if (state.waiting && state.ws?.readyState === WebSocket.OPEN) {
    try { state.ws.send(JSON.stringify({ type: 'cancel' })); } catch {}
  }
  resetRoomState();
  $('rt-pvp-modal')?.remove();
}

function errMsg(code) {
  const map = {
    room_not_found: '방을 찾을 수 없어요.',
    room_full: '이미 진행 중인 방이에요.',
    invalid_deck: '사용할 카드 덱이 없어요.',
    invalid_token: '방 입장 권한이 만료됐어요.',
    rt_pvp_not_bound: '실시간 대전 서버가 준비되지 않았어요.',
  };
  return map[code] || '연결에 실패했어요.';
}

function wsUrl(code, token) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}${RT_API}/rooms/${encodeURIComponent(code)}/ws?token=${encodeURIComponent(token)}`;
}

function resolveDeckCards(snaps) {
  return (snaps || []).map(o => snapCard(o, cardById, 'pvp')).filter(Boolean);
}

function launchBattle(msg) {
  const me = msg.players?.[state.seat];
  const opp = msg.players?.[1 - state.seat];
  if (!me || !opp) return;
  const myDeck = resolveDeckCards(me.deck);
  const oppDeck = resolveDeckCards(opp.deck);
  if (!myDeck.length || !oppDeck.length) {
    toast('카드 데이터를 불러오지 못했어요.');
    closeModal();
    return;
  }

  state.waiting = false;
  state.inBattle = true;
  $('rt-pvp-modal')?.remove();

  const startFn = window.TCG?.startRtPvp;
  if (typeof startFn !== 'function') {
    toast('전투 화면을 열 수 없어요.');
    resetRoomState();
    return;
  }

  state.battleHandle = startFn({
    roomCode: state.roomCode,
    mySeat: state.seat,
    firstSeat: msg.firstSeat,
    seed: msg.seed,
    myName: me.name || '나',
    oppName: opp.name || '상대',
    myDeck,
    oppDeck,
    history: msg.history || [],
    seq: msg.seq || 0,
    turnDeadlineMs: msg.turnDeadlineMs,
    clockOffsetMs: state.clockOffsetMs,
    sendAction(action) {
      if (state.ws?.readyState === WebSocket.OPEN) {
        state.ws.send(JSON.stringify({ type: 'action', action }));
      }
    },
    onForfeit() {
      if (state.ws?.readyState === WebSocket.OPEN) {
        state.ws.send(JSON.stringify({ type: 'forfeit' }));
      }
    },
    onFinish(win, reason) {
      if (state.ws?.readyState === WebSocket.OPEN) {
        const winnerSeat = win === null ? null : (win ? state.seat : 1 - state.seat);
        state.ws.send(JSON.stringify({ type: 'match_over', winnerSeat, reason: reason || 'ko' }));
      }
    },
    onExit() {
      resetRoomState();
    },
  });
}

function connectWs() {
  if (!state.roomCode || !state.token) return;
  closeSocket(false);
  const ws = new WebSocket(wsUrl(state.roomCode, state.token));
  state.ws = ws;

  ws.onopen = () => {
    clearTimeout(state.reconnectTimer);
    state.battleHandle?.onConnStatus?.(true);
    state.pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping', t: Date.now() }));
      }
    }, 8000);
  };

  ws.onmessage = ev => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.serverNow) state.clockOffsetMs = msg.serverNow - Date.now();

    if (msg.type === 'pong') return;

    if (msg.type === 'sync') {
      if (msg.status === 'waiting') {
        state.waiting = true;
        renderWaiting();
        return;
      }
      if (msg.status === 'playing') {
        if (!state.inBattle) {
          launchBattle(msg);
        } else {
          state.battleHandle?.onResync?.(msg, state.clockOffsetMs);
        }
        const oppDc = msg.disconnects?.[1 - state.seat] || null;
        state.battleHandle?.onDisconnectStatus?.(oppDc, state.clockOffsetMs);
        return;
      }
      if (msg.status === 'finished') {
        if (state.inBattle) {
          state.battleHandle?.onMatchOver?.(msg.result || { winnerSeat: null, reason: 'ended' });
        } else {
          toast('이미 종료된 방이에요.');
          renderLobby();
        }
        closeSocket(true);
      }
      return;
    }

    if (msg.type === 'match_start') {
      if (!state.inBattle) launchBattle(msg);
      return;
    }

    if (msg.type === 'action') {
      if (msg.seat === state.seat) {
        state.battleHandle?.onLocalAck?.(msg, state.clockOffsetMs);
      } else {
        state.battleHandle?.onRemoteAction?.(msg, state.clockOffsetMs);
      }
      return;
    }

    if (msg.type === 'turn_timeout') {
      if (msg.seat === state.seat) {
        state.battleHandle?.onLocalTimeout?.(msg, state.clockOffsetMs);
      } else {
        state.battleHandle?.onRemoteAction?.(msg, state.clockOffsetMs);
      }
      return;
    }

    if (msg.type === 'opponent_disconnected') {
      if (msg.seat !== state.seat) {
        state.battleHandle?.onDisconnectStatus?.(msg.reconnectDeadlineMs, state.clockOffsetMs);
      }
      return;
    }

    if (msg.type === 'opponent_reconnected') {
      if (msg.seat !== state.seat) {
        state.battleHandle?.onDisconnectStatus?.(null, state.clockOffsetMs);
      }
      return;
    }

    if (msg.type === 'match_over') {
      if (state.inBattle) {
        state.battleHandle?.onMatchOver?.(msg);
      } else if (state.waiting) {
        toast('대기 시간이 만료됐어요.');
        resetRoomState();
        renderLobby();
      }
      closeSocket(true);
    }
  };

  ws.onclose = () => {
    clearInterval(state.pingTimer); state.pingTimer = null;
    if (state.intentionalClose) return;
    if (state.inBattle || state.waiting) {
      state.battleHandle?.onConnStatus?.(false);
      state.reconnectTimer = setTimeout(() => {
        if (!state.intentionalClose && state.roomCode && state.token) connectWs();
      }, 1200);
    }
  };
}

async function createRoom() {
  const opts = buildDeckOptions();
  const chosen = getSelectedDeck(opts);
  if (!chosen || !chosen.cards.length) { toast('보유 카드가 없어요.'); return; }
  try {
    const res = await fetch(`${RT_API}/rooms`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: myNickname(), deck: toDeckSnapshot(chosen.cards) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast(errMsg(data.error)); return; }
    state.roomCode = data.roomCode;
    state.seat = data.seat;
    state.token = data.playerToken;
    state.waiting = true;
    renderWaiting();
    connectWs();
  } catch {
    toast('방을 만들지 못했어요.');
  }
}

async function joinRoom(code) {
  const clean = String(code || '').replace(/\D/g, '');
  if (clean.length < 4 || clean.length > 6) { toast('방 코드 6자리를 입력해 주세요.'); return; }
  const opts = buildDeckOptions();
  const chosen = getSelectedDeck(opts);
  if (!chosen || !chosen.cards.length) { toast('보유 카드가 없어요.'); return; }
  try {
    const res = await fetch(`${RT_API}/rooms/${encodeURIComponent(clean)}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: myNickname(), deck: toDeckSnapshot(chosen.cards) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast(errMsg(data.error)); return; }
    state.roomCode = data.roomCode;
    state.seat = data.seat;
    state.token = data.playerToken;
    connectWs();
  } catch {
    toast('방에 입장하지 못했어요.');
  }
}

function renderWaiting() {
  const m = modal();
  m.querySelector('.pvp-panel').innerHTML = `
    <button class="pvp-x" data-rt-x aria-label="닫기">✕</button>
    <div class="pvp-h">⚡ 실시간 대전 <small>대기 중</small></div>
    <div class="rt-wait-box">
      <div class="rt-code-label">방 코드</div>
      <div class="rt-code-val">${esc(state.roomCode)}</div>
      <div class="rt-wait-acts">
        <button type="button" class="pvp-go" data-rt-copy>코드 복사</button>
        <button type="button" class="pvp-ghost" data-rt-cancel>취소</button>
      </div>
      <div class="rt-wait-dot">상대 입장 대기 중…</div>
    </div>`;
  m.querySelector('[data-rt-x]').onclick = closeModal;
  m.querySelector('[data-rt-cancel]').onclick = () => {
    if (state.ws?.readyState === WebSocket.OPEN) {
      try { state.ws.send(JSON.stringify({ type: 'cancel' })); } catch {}
    }
    resetRoomState();
    renderLobby();
  };
  m.querySelector('[data-rt-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(state.roomCode); toast('방 코드를 복사했어요.'); }
    catch { toast(`방 코드: ${state.roomCode}`); }
  };
}

function renderLobby() {
  const m = modal();
  const opts = buildDeckOptions();
  const chosen = getSelectedDeck(opts);
  const thumbs = chosen ? chosen.cards.slice(0, 6).map(o => thumb(cardById(o.id))).join('') : '';
  const extra = chosen && chosen.cards.length > 6 ? `<span class="rt-more">+${chosen.cards.length - 6}</span>` : '';

  m.querySelector('.pvp-panel').innerHTML = `
    <button class="pvp-x" data-rt-x aria-label="닫기">✕</button>
    <div class="pvp-h">⚡ 실시간 대전 <small>TEST</small></div>
    <div class="rt-sec">
      <div class="rt-label">내 카드 덱</div>
      ${opts.length ? `
        <div class="rt-deck-chips">
          ${opts.map(o => `<button type="button" class="rt-chip ${chosen?.key === o.key ? 'on' : ''}" data-rt-deck="${esc(o.key)}">${esc(o.label)}</button>`).join('')}
        </div>
        <div class="rt-deck-preview">${thumbs}${extra}</div>
      ` : '<div class="pvp-empty">보유 카드가 없어요.</div>'}
    </div>
    <div class="rt-sec rt-actions">
      <button type="button" class="pvp-go rt-create-btn" data-rt-create ${opts.length ? '' : 'disabled'}>방 만들기</button>
      <div class="rt-join-row">
        <input type="text" inputmode="numeric" maxlength="6" class="rt-code-in" data-rt-code placeholder="방 코드 6자리" autocomplete="off">
        <button type="button" class="pvp-go rt-join-btn" data-rt-join ${opts.length ? '' : 'disabled'}>입장</button>
      </div>
    </div>`;

  m.querySelector('[data-rt-x]').onclick = closeModal;
  m.querySelectorAll('[data-rt-deck]').forEach(b => {
    b.onclick = () => { state.selectedDeckKey = b.dataset.rtDeck; renderLobby(); };
  });
  m.querySelector('[data-rt-create]').onclick = createRoom;
  const codeInput = m.querySelector('[data-rt-code]');
  const doJoin = () => joinRoom(codeInput.value);
  m.querySelector('[data-rt-join]').onclick = doJoin;
  codeInput.onkeydown = e => { if (e.key === 'Enter') doJoin(); };
}

export async function open(ctx = {}) {
  resetRoomState();
  if (Array.isArray(ctx.owned)) {
    state.owned = ctx.owned;
    state.myDecks = ctx.myDecks || [];
    state.pvpDecks = ctx.pvpDecks || [];
  } else {
    try {
      const s = await window.VRStory?.summary?.();
      state.owned = s?.ok ? s.owned : [];
      state.myDecks = s?.ok ? (s.decks || []).filter(d => d.uids?.length) : [];
    } catch {
      state.owned = [];
      state.myDecks = [];
    }
  }
  const opts = buildDeckOptions();
  state.selectedDeckKey = opts[0]?.key || 'auto';
  renderLobby();
}

window.VRRtPvp = { open, close: closeModal };
