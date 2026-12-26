// ===== 실시간 PvP 그랜드오픈 (전용 덱 15장·400코스트 · 30장 ? 드래프트 · 공개 방 로비 · VS 인트로) =====
import { snapCard } from './pvp-core.js';
import { canonCardId, dedupeOwned, dedupeDeckUids, deckHasCard } from './rt-pvp-deck.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const toast = m => (window.VRGem?.toast || alert)(m);
const cardById = id => window.TCG?.cardById?.(id);
const thumbUrl = id => window.VRThumb ? window.VRThumb(id) : `/img/bt_img/${id}.webp`;
const thumb = c => c ? `<img class="pvp-th" src="${thumbUrl(c.id)}" alt="${esc(c.name)}" loading="lazy">` : '';

const RT_API = '/api/rt-pvp';
const DECK_MAX_CARDS = 15;
const DECK_MAX_COST = 400;
const GRADE_ORDER = { 'MYTHIC RARE': 6, 'LEGENDARY RARE': 6, 'ULTRA RARE': 5, 'SUPER RARE': 4, 'HIGH RARE': 3, 'RARE': 2, 'NORMAL': 1 };
const GRADE_SHORT = { 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR', 'ULTRA RARE': 'UR', 'SUPER RARE': 'SR', 'HIGH RARE': 'HR', 'RARE': 'R', 'NORMAL': 'N' };
const GRADE_CLS = { 'MYTHIC RARE': 'mr', 'LEGENDARY RARE': 'lr', 'ULTRA RARE': 'ur', 'SUPER RARE': 'sr', 'HIGH RARE': 'hr', 'RARE': 'r', 'NORMAL': 'n' };

let state = {
  owned: [],
  mode: 'deck', // 'deck' | 'draft'
  isPublic: true,
  rtDeckUids: [],
  lobbyRooms: [],
  lobbyTimer: null,
  draftTimer: null,
  roomCode: null,
  roomMode: 'deck',
  roomPublic: true,
  seat: null,
  token: null,
  role: 'player', // 'player' | 'challenger'
  hostName: '',
  pendingChallenge: null,
  draft: null,
  draftPlayers: null,
  ws: null,
  battleHandle: null,
  reconnectTimer: null,
  pingTimer: null,
  clockOffsetMs: 0,
  intentionalClose: false,
  inBattle: false,
  inDraft: false,
  waiting: false,
  deckFilter: 'ALL',
  deckSort: 'grade',
};

function userKey() {
  return 'vr_rt_pvp_deck_v1:' + (window.VRCloud?.user?.id || 'guest');
}

function myNickname() {
  return window.VRCloud?.profile?.nickname || window.VRCloud?.user?.email?.split('@')[0] || '나';
}

function loadRtDeck() {
  try {
    const raw = localStorage.getItem(userKey());
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    const byUid = new Map(state.owned.map(o => [o.uid, o]));
    const clean = [];
    let cost = 0;
    for (const u of dedupeDeckUids(arr, state.owned)) {   // 같은 카드 중복 제거 (가장 좋은 장 유지)
      const o = byUid.get(u);
      const c = o && cardById(o.id);
      if (!o || !c) continue;
      const cc = Number(c.cost) || 0;
      if (clean.length >= DECK_MAX_CARDS || cost + cc > DECK_MAX_COST) continue;
      clean.push(u);
      cost += cc;
    }
    return clean;
  } catch {
    return [];
  }
}

function saveRtDeck(uids) {
  state.rtDeckUids = dedupeDeckUids([...uids], state.owned);
  try { localStorage.setItem(userKey(), JSON.stringify(state.rtDeckUids)); } catch {}
}

function getRtDeckSummary(uids = state.rtDeckUids) {
  const byUid = new Map(state.owned.map(o => [o.uid, o]));
  const cards = [];
  const seenIds = new Set();
  let totalCost = 0;
  for (const u of uids) {
    const o = byUid.get(u);
    const c = o && cardById(o.id);
    if (!o || !c) continue;
    const key = canonCardId(o.id);
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    cards.push(o);
    totalCost += Number(c.cost) || 0;
  }
  const valid = cards.length >= 1 && cards.length <= DECK_MAX_CARDS && totalCost <= DECK_MAX_COST;
  return { cards, count: cards.length, totalCost, valid };
}

function toDeckSnapshot(ownedCards) {
  return ownedCards.slice(0, DECK_MAX_CARDS).map(o => ({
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

function ensureDeckForMode(mode) {
  if (mode !== 'deck') return { ok: true, deck: [] };
  const sum = getRtDeckSummary();
  if (!sum.valid) {
    toast('실시간 덱을 먼저 설정해 주세요');
    renderDeckEditor();
    return { ok: false };
  }
  return { ok: true, deck: toDeckSnapshot(sum.cards) };
}

function stopLobbyPoll() {
  clearInterval(state.lobbyTimer);
  state.lobbyTimer = null;
}

function stopDraftTimer() {
  clearInterval(state.draftTimer);
  state.draftTimer = null;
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
  stopLobbyPoll();
  stopDraftTimer();
  closeSocket(true);
  state.roomCode = null;
  state.seat = null;
  state.token = null;
  state.role = 'player';
  state.hostName = '';
  state.pendingChallenge = null;
  state.draft = null;
  state.draftPlayers = null;
  state.waiting = false;
  state.inDraft = false;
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
    try {
      if (state.role === 'challenger') state.ws.send(JSON.stringify({ type: 'cancel_challenge' }));
      else state.ws.send(JSON.stringify({ type: 'cancel' }));
    } catch {}
  }
  resetRoomState();
  $('rt-pvp-modal')?.remove();
  $('rt-vs-intro')?.remove();
}

function errMsg(code) {
  const map = {
    room_not_found: '방을 찾을 수 없어요.',
    room_full: '이미 진행 중인 방이에요.',
    challenge_busy: '다른 유저가 대전 신청 중이에요.',
    invalid_deck: '실시간 덱을 먼저 설정해 주세요.',
    deck_too_large: '실시간 덱은 최대 15장까지예요.',
    deck_cost_exceeded: '코스트 상한(400)을 초과했어요.',
    invalid_card: '사용할 수 없는 카드가 포함됐어요.',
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

// ===== 두-둥! Web Audio 합성 사운드 =====
function playDudungSound() {
  if (window.TCG?.seOn === false) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.55, now);
    master.connect(ctx.destination);

    // 1타 "두" (0.02s)
    const hit1 = (t) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.85, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.24);
    };

    // 2타 "둥!" (0.24s) - 묵직한 서브베이스 + 타격 임팩트 + 짧은 메탈 잔향
    const hit2 = (t) => {
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.55);
      subG.gain.setValueAtTime(0.001, t);
      subG.gain.linearRampToValueAtTime(1.0, t + 0.012);
      subG.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      sub.connect(subG); subG.connect(master);
      sub.start(t); sub.stop(t + 0.9);

      // 브라스/메탈 임팩트 코드
      for (const freq of [185, 277.2, 370]) {
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, t);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(1400, t);
        f.frequency.exponentialRampToValueAtTime(220, t + 0.65);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        o.connect(f); f.connect(g); g.connect(master);
        o.start(t); o.stop(t + 0.75);
      }

      // 짧은 타격 노이즈
      const bufSize = Math.floor(ctx.sampleRate * 0.25);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(650, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      noise.connect(nf); nf.connect(ng); ng.connect(master);
      noise.start(t);
    };

    hit1(now + 0.02);
    hit2(now + 0.24);
    setTimeout(() => { try { ctx.close(); } catch {} }, 1400);
  } catch {}
}

// ===== 배틀 시작 전 짧은 VS 인트로 연출 (~2.4초) =====
function playVsIntro({ myName, oppName, myDeck, oppDeck }) {
  return new Promise(resolve => {
    $('rt-vs-intro')?.remove();
    const stripHtml = (cards) => {
      const doubled = [...cards, ...cards];
      return doubled.map(c => `<img class="rt-vs-card" src="${thumbUrl(c.id)}" alt="">`).join('');
    };
    const el = document.createElement('div');
    el.id = 'rt-vs-intro';
    el.className = 'rt-vs-intro';
    el.innerHTML = `
      <div class="rt-vs-band rt-vs-opp">
        <div class="rt-vs-strip rt-vs-strip-opp">${stripHtml(oppDeck)}</div>
        <div class="rt-vs-nick rt-vs-nick-opp">${esc(oppName)}</div>
      </div>
      <div class="rt-vs-center">
        <div class="rt-vs-badge">VS</div>
      </div>
      <div class="rt-vs-band rt-vs-me">
        <div class="rt-vs-nick rt-vs-nick-me">${esc(myName)}</div>
        <div class="rt-vs-strip rt-vs-strip-me">${stripHtml(myDeck)}</div>
      </div>
    `;
    document.body.appendChild(el);
    playDudungSound();

    setTimeout(() => el.classList.add('out'), 2100);
    setTimeout(() => {
      el.remove();
      resolve();
    }, 2400);
  });
}

async function launchBattle(msg) {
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

  stopLobbyPoll();
  stopDraftTimer();
  state.waiting = false;
  state.inDraft = false;
  state.inBattle = true;
  $('rt-pvp-modal')?.remove();

  // 새 매치 시작 시(리플레이/재접속이 아닐 때) 두둥 VS 인트로 재생
  const isFresh = !(msg.history && msg.history.length > 0);
  if (isFresh) {
    await playVsIntro({
      myName: me.name || '나',
      oppName: opp.name || '상대',
      myDeck,
      oppDeck,
    });
  }
  if (!state.inBattle) return;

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
        state.ws.send(JSON.stringify({ type: 'surrender' }));
      }
    },
    onFinish(win, reason, hpInfo) {
      if (state.ws?.readyState === WebSocket.OPEN) {
        const winnerSeat = win === null ? null : (win ? state.seat : 1 - state.seat);
        state.ws.send(JSON.stringify({
          type: 'match_over',
          winnerSeat,
          reason: reason || 'ko',
          hp0: hpInfo?.hp0,
          hp1: hpInfo?.hp1,
        }));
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

    if (msg.type === 'challenge_waiting') {
      state.waiting = true;
      state.hostName = msg.hostName || state.hostName || '방장';
      renderChallengerWaiting();
      return;
    }

    if (msg.type === 'challenge_accepted') {
      state.role = 'player';
      state.seat = msg.seat;
      state.token = msg.playerToken;
      state.roomMode = msg.mode || state.roomMode;
      // seat:1로 즉시 재연결해 sync 수신
      connectWs();
      return;
    }

    if (msg.type === 'challenge_rejected') {
      const rMap = { rejected: '방장이 대전을 거절했어요.', timeout: '수락 시간이 만료됐어요.', room_full: '이미 다른 대전이 시작됐어요.', cancelled: '방이 닫혔어요.' };
      toast(rMap[msg.reason] || '대전 신청이 취소됐어요.');
      resetRoomState();
      renderLobby();
      return;
    }

    if (msg.type === 'challenge_received') {
      state.pendingChallenge = {
        challengeId: msg.challengeId,
        challengerName: msg.challengerName || '도전자',
        expiresAt: msg.expiresAt,
      };
      if (state.waiting) renderWaiting();
      return;
    }

    if (msg.type === 'challenge_cancelled' || msg.type === 'challenge_cleared') {
      state.pendingChallenge = null;
      if (msg.type === 'challenge_cancelled' && state.waiting) {
        toast(msg.reason === 'timeout' ? '대전 신청 시간이 만료됐어요.' : '상대가 대전 신청을 취소했어요.');
      }
      if (state.waiting) renderWaiting();
      return;
    }

    if (msg.type === 'sync') {
      state.roomMode = msg.mode || 'deck';
      state.roomPublic = !!msg.isPublic;
      if (msg.status === 'waiting') {
        state.waiting = true;
        state.pendingChallenge = msg.pendingChallenge || null;
        renderWaiting();
        return;
      }
      if (msg.status === 'drafting') {
        state.waiting = false;
        state.inDraft = true;
        state.draftPlayers = msg.players;
        state.draft = msg.draft;
        renderDraft();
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
          resetRoomState();
          renderLobby();
        }
        closeSocket(true);
      }
      return;
    }

    if (msg.type === 'draft_start') {
      state.waiting = false;
      state.inDraft = true;
      state.pendingChallenge = null;
      state.draftPlayers = msg.players;
      state.draft = msg.draft;
      renderDraft();
      return;
    }

    if (msg.type === 'draft_pick') {
      if (state.draft?.pool?.[msg.index]) {
        state.draft.pool[msg.index] = {
          index: msg.index,
          hidden: !!msg.wasHidden,
          revealed: !!msg.wasHidden,
          cardId: msg.cardId,
          grade: msg.grade,
          cost: msg.cost,
          pickedBy: msg.seat,
        };
        state.draft.pickCount = msg.pickCount;
        state.draft.turnSeat = msg.nextPickSeat;
        state.draft.pickDeadlineMs = msg.pickDeadlineMs;
        renderDraft();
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
      } else if (state.inDraft) {
        toast('상대가 나가 드래프트가 종료됐어요.');
        resetRoomState();
        renderLobby();
      } else if (state.waiting) {
        toast('대기 시간이 만료됐어요.');
        resetRoomState();
        renderLobby();
      }
      closeSocket(true);
    }
  };

  ws.onclose = (ev) => {
    clearInterval(state.pingTimer); state.pingTimer = null;
    if (state.intentionalClose || ev.code === 4001) return;
    if (state.inBattle || state.inDraft || state.waiting) {
      state.battleHandle?.onConnStatus?.(false);
      state.reconnectTimer = setTimeout(() => {
        if (!state.intentionalClose && state.roomCode && state.token) connectWs();
      }, 1200);
    }
  };
}

async function fetchLobbyRooms() {
  try {
    const res = await fetch(`${RT_API}/lobby`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.rooms)) {
      state.lobbyRooms = data.rooms;
      updateLobbyListDom();
    }
  } catch {}
}

async function createRoom() {
  const chk = ensureDeckForMode(state.mode);
  if (!chk.ok) return;
  try {
    const res = await fetch(`${RT_API}/rooms`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: myNickname(),
        mode: state.mode,
        isPublic: state.isPublic,
        deck: chk.deck,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast(errMsg(data.error)); return; }
    stopLobbyPoll();
    state.roomCode = data.roomCode;
    state.roomMode = data.mode || state.mode;
    state.roomPublic = !!data.isPublic;
    state.seat = data.seat;
    state.token = data.playerToken;
    state.role = 'player';
    state.waiting = true;
    state.pendingChallenge = null;
    renderWaiting();
    connectWs();
  } catch {
    toast('방을 만들지 못했어요.');
  }
}

async function joinRoom(code) {
  const clean = String(code || '').replace(/\D/g, '');
  if (clean.length < 4 || clean.length > 6) { toast('방 코드 6자리를 입력해 주세요.'); return; }
  // 코드 직접 입장은 현재 선택된 모드 기준 덱을 함께 전송(드래프트 방이면 서버가 무시)
  const sum = getRtDeckSummary();
  const deck = sum.valid ? toDeckSnapshot(sum.cards) : [];
  try {
    const res = await fetch(`${RT_API}/rooms/${encodeURIComponent(clean)}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: myNickname(), deck }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data.error === 'invalid_deck' || data.error === 'deck_too_large' || data.error === 'deck_cost_exceeded') {
        toast('실시간 덱을 먼저 설정해 주세요');
        renderDeckEditor();
        return;
      }
      toast(errMsg(data.error));
      return;
    }
    stopLobbyPoll();
    state.roomCode = data.roomCode;
    state.roomMode = data.mode || 'deck';
    state.seat = data.seat;
    state.token = data.playerToken;
    state.role = 'player';
    connectWs();
  } catch {
    toast('방에 입장하지 못했어요.');
  }
}

async function challengeRoom(room) {
  const chk = ensureDeckForMode(room.mode);
  if (!chk.ok) return;
  try {
    const res = await fetch(`${RT_API}/rooms/${encodeURIComponent(room.code)}/challenge`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: myNickname(), deck: chk.deck }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast(errMsg(data.error)); fetchLobbyRooms(); return; }
    stopLobbyPoll();
    state.roomCode = data.roomCode;
    state.roomMode = data.mode || room.mode;
    state.hostName = data.hostName || room.hostName || '방장';
    state.token = data.challengerToken;
    state.role = 'challenger';
    state.waiting = true;
    renderChallengerWaiting();
    connectWs();
  } catch {
    toast('대전 신청에 실패했어요.');
  }
}

// ===== 1. 대기 화면 (방장) =====
function renderWaiting() {
  const m = modal();
  const modeLabel = state.roomMode === 'draft' ? '30장 드래프트' : '내 덱 보스전';
  const pubLabel = state.roomPublic ? '공개 방' : '비공개 방';
  const pc = state.pendingChallenge;

  m.querySelector('.pvp-panel').innerHTML = `
    <button class="pvp-x" data-rt-x aria-label="닫기">✕</button>
    <div class="pvp-h">⚡ 실시간 대전 <small>${esc(modeLabel)} · ${esc(pubLabel)}</small></div>
    <div class="rt-wait-box">
      <div class="rt-code-label">방 코드</div>
      <div class="rt-code-val">${esc(state.roomCode)}</div>
      <div class="rt-wait-acts">
        <button type="button" class="rt-chip" data-rt-copy>코드 복사</button>
        <button type="button" class="rt-chip" data-rt-cancel>방 닫기</button>
      </div>
      ${pc ? `
        <div class="rt-chal-banner">
          <div class="rt-chal-msg"><strong>${esc(pc.challengerName)}</strong>님이 대전을 신청했습니다!</div>
          <div class="rt-chal-btns">
            <button type="button" class="pvp-go rt-accept-btn" data-rt-accept>수락</button>
            <button type="button" class="rt-chip rt-reject-btn" data-rt-reject>거절</button>
          </div>
        </div>
      ` : '<div class="rt-wait-dot">상대 기다리는 중…</div>'}
    </div>`;

  m.querySelector('[data-rt-x]').onclick = closeModal;
  m.querySelector('[data-rt-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(state.roomCode); toast('방 코드를 복사했어요.'); }
    catch { toast('방 코드: ' + state.roomCode); }
  };
  m.querySelector('[data-rt-cancel]').onclick = () => {
    if (state.ws?.readyState === WebSocket.OPEN) {
      try { state.ws.send(JSON.stringify({ type: 'cancel' })); } catch {}
    }
    resetRoomState();
    renderLobby();
  };
  if (pc) {
    m.querySelector('[data-rt-accept]').onclick = () => {
      if (state.ws?.readyState === WebSocket.OPEN) {
        state.ws.send(JSON.stringify({ type: 'accept_challenge', challengeId: pc.challengeId }));
      }
    };
    m.querySelector('[data-rt-reject]').onclick = () => {
      if (state.ws?.readyState === WebSocket.OPEN) {
        state.ws.send(JSON.stringify({ type: 'reject_challenge', challengeId: pc.challengeId }));
      }
      state.pendingChallenge = null;
      renderWaiting();
    };
  }
}

// ===== 2. 대기 화면 (도전자) =====
function renderChallengerWaiting() {
  const m = modal();
  const modeLabel = state.roomMode === 'draft' ? '30장 드래프트' : '내 덱 보스전';
  m.querySelector('.pvp-panel').innerHTML = `
    <button class="pvp-x" data-rt-x aria-label="닫기">✕</button>
    <div class="pvp-h">⚡ 대전 신청 <small>${esc(modeLabel)}</small></div>
    <div class="rt-wait-box">
      <div class="rt-wait-dot"><strong>${esc(state.hostName)}</strong>님 수락 대기 중…</div>
      <div class="rt-wait-acts" style="margin-top:14px">
        <button type="button" class="rt-chip" data-rt-ccancel>신청 취소</button>
      </div>
    </div>`;
  m.querySelector('[data-rt-x]').onclick = closeModal;
  m.querySelector('[data-rt-ccancel]').onclick = () => {
    if (state.ws?.readyState === WebSocket.OPEN) {
      try { state.ws.send(JSON.stringify({ type: 'cancel_challenge' })); } catch {}
    }
    resetRoomState();
    renderLobby();
  };
}

// ===== 3. 30장 드래프트 화면 =====
function renderDraft() {
  const d = state.draft;
  if (!d) return;
  const m = modal();
  const myTurn = d.turnSeat === state.seat;
  const myPicks = d.pool.filter(e => e.pickedBy === state.seat);
  const oppPicks = d.pool.filter(e => e.pickedBy === 1 - state.seat);
  const myName = state.draftPlayers?.[state.seat]?.name || '나';
  const oppName = state.draftPlayers?.[1 - state.seat]?.name || '상대';

  const cardsHtml = d.pool.map(e => {
    const picked = e.pickedBy !== null;
    const mine = e.pickedBy === state.seat;
    const canPick = !picked && myTurn;
    if (e.hidden && !picked) {
      return `<button type="button" class="rt-dr-card is-hidden ${canPick ? 'pickable' : ''}" data-dr-idx="${e.index}" ${canPick ? '' : 'disabled'}>
        <span class="rt-dr-q">?</span>
        <span class="rt-dr-qsub">비공개</span>
      </button>`;
    }
    const c = cardById(e.cardId);
    const gs = GRADE_SHORT[e.grade] || '';
    const gc = GRADE_CLS[e.grade] || 'n';
    return `<button type="button" class="rt-dr-card g-${gc} ${picked ? (mine ? 'picked-me' : 'picked-opp') : ''} ${canPick ? 'pickable' : ''}" data-dr-idx="${e.index}" ${canPick ? '' : 'disabled'}>
      <img src="${thumbUrl(e.cardId)}" alt="${esc(c?.name || e.cardId)}" loading="lazy">
      <span class="rt-dr-g g-${gc}">${gs}</span>
      <span class="rt-dr-cost">${e.cost}</span>
      <span class="rt-dr-name">${esc(c?.name || e.cardId)}</span>
      ${picked ? `<span class="rt-dr-tag ${mine ? 'me' : 'opp'}">${mine ? '내 픽' : '상대'}</span>` : ''}
    </button>`;
  }).join('');

  m.querySelector('.pvp-panel').classList.add('rt-draft-panel');
  m.querySelector('.pvp-panel').innerHTML = `
    <button class="pvp-x" data-rt-ff-dr aria-label="나가기">✕</button>
    <div class="rt-dr-head">
      <span class="rt-dr-turn ${myTurn ? 'mine' : 'opp'}">${myTurn ? '내 픽 차례' : '상대 픽 중'}</span>
      <span class="rt-dr-timer" data-dr-timer>10s</span>
      <span class="rt-dr-prog">${d.pickCount} / ${d.totalPicks}</span>
    </div>
    <div class="rt-dr-bars">
      <span class="rt-dr-bar me">${esc(myName)} <strong>${myPicks.length}/15</strong></span>
      <span class="rt-dr-bar opp">${esc(oppName)} <strong>${oppPicks.length}/15</strong></span>
    </div>
    <div class="rt-dr-grid">${cardsHtml}</div>`;

  m.querySelector('[data-rt-ff-dr]').onclick = () => {
    if (confirm('드래프트를 포기하고 나갈까요?')) {
      if (state.ws?.readyState === WebSocket.OPEN) {
        try { state.ws.send(JSON.stringify({ type: 'surrender' })); } catch {}
      }
      resetRoomState();
      renderLobby();
    }
  };
  m.querySelectorAll('[data-dr-idx]').forEach(btn => {
    btn.onclick = () => {
      if (!myTurn || state.ws?.readyState !== WebSocket.OPEN) return;
      state.ws.send(JSON.stringify({ type: 'draft_pick', index: Number(btn.dataset.drIdx) }));
    };
  });

  stopDraftTimer();
  const tickTimer = () => {
    const el = m.querySelector('[data-dr-timer]');
    if (!el || !state.draft?.pickDeadlineMs) return;
    const left = Math.max(0, Math.ceil((state.draft.pickDeadlineMs - (Date.now() + state.clockOffsetMs)) / 1000));
    el.textContent = left + 's';
    el.className = 'rt-dr-timer' + (left <= 3 ? ' crit' : '');
  };
  tickTimer();
  state.draftTimer = setInterval(tickTimer, 200);
}

// ===== 4. 실시간 전용 덱 편성 모달 (15장 · 400코스트) =====
function renderDeckEditor(draftUids = null) {
  stopLobbyPoll();
  const working = new Set(dedupeDeckUids(draftUids || state.rtDeckUids, state.owned));
  const pickedIds = () => new Set([...working].map(u => state.owned.find(x => x.uid === u)).filter(Boolean).map(o => canonCardId(o.id)));
  const m = modal();
  const panel = m.querySelector('.pvp-panel');
  panel.classList.remove('rt-draft-panel');
  panel.classList.add('rt-deck-panel');

  const draw = (opts = {}) => {
    // 카드 선택/해제 때만 보유 카드 목록 스크롤 위치 유지 (필터·정렬·새로 열 때는 맨 위)
    const prevGrid = opts.keepScroll ? panel.querySelector('.rt-own-grid') : null;
    const keepTop = prevGrid ? prevGrid.scrollTop : 0;
    const keepPanelTop = opts.keepScroll ? panel.scrollTop : 0;
    const selected = pickedIds();
    const selectedList = [...working];
    const sum = getRtDeckSummary(selectedList);
    const filters = ['ALL', 'MYTHIC RARE', 'ULTRA RARE', 'SUPER RARE', 'HIGH RARE', 'RARE', 'NORMAL'];
    const filtered = dedupeOwned(state.owned).filter(o => {   // 같은 카드는 가장 좋은 1장만
      const c = cardById(o.id);
      if (!c) return false;
      return state.deckFilter === 'ALL' || c.grade === state.deckFilter;
    }).sort((a, b) => {
      const ca = cardById(a.id), cb = cardById(b.id);
      if (state.deckSort === 'cost_desc') return (cb.cost - ca.cost) || (GRADE_ORDER[cb.grade] - GRADE_ORDER[ca.grade]);
      if (state.deckSort === 'cost_asc') return (ca.cost - cb.cost) || (GRADE_ORDER[cb.grade] - GRADE_ORDER[ca.grade]);
      if (state.deckSort === 'lv_desc') return ((b.level || 1) - (a.level || 1)) || (GRADE_ORDER[cb.grade] - GRADE_ORDER[ca.grade]);
      return (GRADE_ORDER[cb.grade] - GRADE_ORDER[ca.grade]) || (cb.cost - ca.cost) || ((b.level || 1) - (a.level || 1));
    });

    const selHtml = sum.cards.length
      ? sum.cards.map(o => {
          const c = cardById(o.id);
          return `<button type="button" class="rt-sel-th g-${GRADE_CLS[c.grade] || 'n'}" data-rm-uid="${esc(o.uid)}" title="${esc(c.name)} (${c.cost})">
            <img src="${thumbUrl(c.id)}" alt="${esc(c.name)}">
            <span>${c.cost}</span>
          </button>`;
        }).join('')
      : '<span class="rt-empty-hint">아래 보유 카드를 눌러 덱에 추가하세요</span>';

    const gridHtml = filtered.map(o => {
      const c = cardById(o.id);
      const picked = selected.has(canonCardId(o.id));
      const cc = Number(c.cost) || 0;
      const blocked = !picked && (sum.count >= DECK_MAX_CARDS || sum.totalCost + cc > DECK_MAX_COST);
      const gc = GRADE_CLS[c.grade] || 'n';
      return `<button type="button" class="rt-own-card g-${gc} ${picked ? 'on' : ''} ${blocked ? 'dim' : ''}" data-tog-uid="${esc(o.uid)}">
        <img src="${thumbUrl(c.id)}" alt="${esc(c.name)}" loading="lazy">
        <span class="rt-dr-g g-${gc}">${GRADE_SHORT[c.grade] || ''}</span>
        <span class="rt-dr-cost">${cc}</span>
        ${o.level > 1 ? `<span class="rt-own-lv">Lv.${o.level}</span>` : ''}
        <span class="rt-dr-name">${esc(c.name)}</span>
      </button>`;
    }).join('');

    panel.innerHTML = `
      <button class="pvp-x" data-ed-back aria-label="뒤로">✕</button>
      <div class="pvp-h">실시간 덱 편성 <small>최대 15장 · 400코스트</small></div>
      <div class="rt-ed-stat">
        <span class="${sum.count > DECK_MAX_CARDS ? 'over' : ''}"><strong>${sum.count}</strong> / ${DECK_MAX_CARDS}장</span>
        <span class="${sum.totalCost > DECK_MAX_COST ? 'over' : ''}"><strong>${sum.totalCost}</strong> / ${DECK_MAX_COST} 코스트</span>
      </div>
      <div class="rt-sel-strip">${selHtml}</div>
      <div class="rt-ed-ctrl">
        <div class="rt-ed-filters">
          ${filters.map(f => `<button type="button" class="rt-chip ${state.deckFilter === f ? 'on' : ''}" data-ed-f="${esc(f)}">${f === 'ALL' ? '전체' : GRADE_SHORT[f]}</button>`).join('')}
        </div>
        <select class="rt-ed-sort" data-ed-sort>
          <option value="grade" ${state.deckSort === 'grade' ? 'selected' : ''}>등급순</option>
          <option value="cost_desc" ${state.deckSort === 'cost_desc' ? 'selected' : ''}>코스트↓</option>
          <option value="cost_asc" ${state.deckSort === 'cost_asc' ? 'selected' : ''}>코스트↑</option>
          <option value="lv_desc" ${state.deckSort === 'lv_desc' ? 'selected' : ''}>레벨순</option>
        </select>
      </div>
      <div class="rt-own-grid">${gridHtml || '<div class="pvp-empty">보유 카드가 없어요.</div>'}</div>
      <div class="rt-ed-foot">
        <button type="button" class="rt-chip" data-ed-clear>초기화</button>
        <button type="button" class="pvp-go rt-ed-save" data-ed-save ${sum.valid ? '' : 'disabled'}>저장</button>
      </div>`;

    panel.querySelector('[data-ed-back]').onclick = () => { panel.classList.remove('rt-deck-panel'); renderLobby(); };
    panel.querySelector('[data-ed-clear]').onclick = () => { working.clear(); draw({ keepScroll: true }); };
    panel.querySelector('[data-ed-save]').onclick = () => {
      const check = getRtDeckSummary([...working]);
      if (!check.valid) { toast('1~15장, 400코스트 이하로 맞춰 주세요.'); return; }
      saveRtDeck([...working]);
      toast(`실시간 덱 저장 완료 (${check.count}장 · ${check.totalCost}코스트)`);
      panel.classList.remove('rt-deck-panel');
      renderLobby();
    };
    panel.querySelectorAll('[data-ed-f]').forEach(b => {
      b.onclick = () => { state.deckFilter = b.dataset.edF; draw(); };
    });
    panel.querySelector('[data-ed-sort]').onchange = e => { state.deckSort = e.target.value; draw(); };
    panel.querySelectorAll('[data-rm-uid]').forEach(b => {
      b.onclick = () => { working.delete(b.dataset.rmUid); draw({ keepScroll: true }); };
    });
    panel.querySelectorAll('[data-tog-uid]').forEach(b => {
      b.onclick = () => {
        const uid = b.dataset.togUid;
        const o = state.owned.find(x => x.uid === uid);
        const c = o && cardById(o.id);
        if (!c) return;
        const key = canonCardId(o.id);
        const sameInDeck = [...working].filter(u => { const x = state.owned.find(y => y.uid === u); return x && canonCardId(x.id) === key; });
        if (sameInDeck.length) { sameInDeck.forEach(u => working.delete(u)); draw({ keepScroll: true }); return; }
        if (deckHasCard([...working], state.owned, o.id)) { draw({ keepScroll: true }); return; }
        const cur = getRtDeckSummary([...working]);
        if (cur.count >= DECK_MAX_CARDS) { toast('최대 15장까지 넣을 수 있어요.'); return; }
        if (cur.totalCost + (Number(c.cost) || 0) > DECK_MAX_COST) { toast('400코스트를 초과해요.'); return; }
        const best = dedupeOwned(state.owned).find(x => canonCardId(x.id) === key);
        working.add(best ? best.uid : uid);
        draw({ keepScroll: true });
      };
    });
    if (opts.keepScroll) {
      const grid = panel.querySelector('.rt-own-grid');
      if (grid) grid.scrollTop = keepTop;
      panel.scrollTop = keepPanelTop;
    }
  };
  draw();
}

// ===== 5. 메인 로비 화면 =====
function updateLobbyListDom() {
  const listEl = $('rt-pvp-modal')?.querySelector('[data-rt-rooms]');
  if (!listEl) return;
  if (!state.lobbyRooms.length) {
    listEl.innerHTML = '<div class="rt-empty-rooms">대기 중인 공개 방이 없어요.</div>';
    return;
  }
  listEl.innerHTML = state.lobbyRooms.map(r => `
    <div class="rt-room-row">
      <div class="rt-room-info">
        <span class="rt-mode-tag ${r.mode === 'draft' ? 'draft' : 'deck'}">${r.mode === 'draft' ? '30장 드래프트' : '내 덱 15장'}</span>
        <strong class="rt-room-host">${esc(r.hostName)}</strong>
        <span class="rt-room-code">#${esc(r.code)}</span>
      </div>
      <button type="button" class="rt-chip rt-chal-btn" data-chal-code="${esc(r.code)}" ${r.hasChallenge ? 'disabled' : ''}>
        ${r.hasChallenge ? '신청 중' : '대전 신청'}
      </button>
    </div>`).join('');

  listEl.querySelectorAll('[data-chal-code]').forEach(btn => {
    btn.onclick = () => {
      const room = state.lobbyRooms.find(x => x.code === btn.dataset.chalCode);
      if (room) challengeRoom(room);
    };
  });
}

function renderLobby() {
  const m = modal();
  const panel = m.querySelector('.pvp-panel');
  panel.classList.remove('rt-draft-panel', 'rt-deck-panel');
  const sum = getRtDeckSummary();

  panel.innerHTML = `
    <button class="pvp-x" data-rt-x aria-label="닫기">✕</button>
    <div class="pvp-h">⚡ 실시간 PvP <small>보스전 · 20턴 · 15초</small></div>

    <div class="rt-mode-tabs">
      <button type="button" class="rt-tab ${state.mode === 'deck' ? 'on' : ''}" data-rt-mode="deck">내 덱 보스전</button>
      <button type="button" class="rt-tab ${state.mode === 'draft' ? 'on' : ''}" data-rt-mode="draft">30장 드래프트</button>
    </div>

    ${state.mode === 'deck' ? `
      <div class="rt-deck-bar ${sum.valid ? '' : 'warn'}">
        <div class="rt-deck-bar-txt">
          ${sum.valid
            ? `실시간 덱 <strong>${sum.count}/15장</strong> · <strong>${sum.totalCost}/400</strong> 코스트`
            : '실시간 덱을 먼저 설정해 주세요 (15장 · 400코스트)'}
        </div>
        <button type="button" class="rt-chip on" data-rt-edit>덱 편성</button>
      </div>
    ` : `
      <div class="rt-deck-bar draft">
        <div class="rt-deck-bar-txt">30장 공용 풀(30% ? 비공개) · 교대 픽 15장 · 순수 Lv.1</div>
      </div>
    `}

    <div class="rt-sec">
      <div class="rt-lobby-head">
        <span class="rt-label" style="margin:0">공개 방 목록</span>
        <button type="button" class="rt-chip rt-ref-btn" data-rt-refresh>새로고침</button>
      </div>
      <div class="rt-room-list" data-rt-rooms><div class="rt-empty-rooms">불러오는 중…</div></div>
    </div>

    <div class="rt-sec rt-actions">
      <div class="rt-create-row">
        <label class="rt-pub-chk">
          <input type="checkbox" data-rt-pub ${state.isPublic ? 'checked' : ''}>
          <span>공개 방</span>
        </label>
        <button type="button" class="pvp-go rt-create-btn" data-rt-create>방 만들기</button>
      </div>
      <div class="rt-join-row">
        <input type="text" inputmode="numeric" maxlength="6" class="rt-code-in" data-rt-code placeholder="방 코드 6자리" autocomplete="off">
        <button type="button" class="pvp-go rt-join-btn" data-rt-join>입장</button>
      </div>
    </div>`;

  panel.querySelector('[data-rt-x]').onclick = closeModal;
  panel.querySelectorAll('[data-rt-mode]').forEach(b => {
    b.onclick = () => { state.mode = b.dataset.rtMode; renderLobby(); };
  });
  panel.querySelector('[data-rt-edit]')?.addEventListener('click', () => renderDeckEditor());
  panel.querySelector('[data-rt-pub]').onchange = e => { state.isPublic = !!e.target.checked; };
  panel.querySelector('[data-rt-refresh]').onclick = () => fetchLobbyRooms();
  panel.querySelector('[data-rt-create]').onclick = createRoom;
  const codeInput = panel.querySelector('[data-rt-code]');
  const doJoin = () => joinRoom(codeInput.value);
  panel.querySelector('[data-rt-join]').onclick = doJoin;
  codeInput.onkeydown = e => { if (e.key === 'Enter') doJoin(); };

  updateLobbyListDom();
  fetchLobbyRooms();
  stopLobbyPoll();
  state.lobbyTimer = setInterval(fetchLobbyRooms, 6000);
}

export async function open(ctx = {}) {
  resetRoomState();
  if (Array.isArray(ctx.owned)) {
    state.owned = ctx.owned;
  } else {
    try {
      const s = await window.VRStory?.summary?.();
      state.owned = s?.ok ? s.owned : [];
    } catch {
      state.owned = [];
    }
  }
  state.rtDeckUids = loadRtDeck();
  renderLobby();
}

window.VRRtPvp = { open, close: closeModal, playVsIntro };
