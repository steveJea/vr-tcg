import { DurableObject } from 'cloudflare:workers';
import { RT_PVP_CARDS, RT_PVP_CARD_MAP } from './rt-pvp-cards.mjs';

const DECK_MAX_CARDS = 15;
const DECK_MAX_COST = 400;
const MAX_HALF_TURNS = 40; // 각자 20턴 (총 40 반턴)
const TURN_MS = 15_000;
const INTRO_GRACE_MS = 2_600;
const DRAFT_PICK_MS = 10_000;
const CHALLENGE_EXPIRE_MS = 30_000;
const RECONNECT_MS = 20_000;
const WAIT_EXPIRE_MS = 10 * 60_000;
const FINISHED_KEEP_MS = 5 * 60_000;

const DRAFT_QUOTA = [
  ['ULTRA RARE', 2],
  ['SUPER RARE', 4],
  ['HIGH RARE', 6],
  ['RARE', 6],
  ['NORMAL', 12],
];
const DRAFT_POOL_SIZE = 30;
const DRAFT_HIDDEN_COUNT = 9; // 30% 비공개 (?)

const VALID_KINDS = new Set([
  'summon', 'guard', 'swap', 'move', 'atk', 'skill',
  'action', 'equip', 'recall', 'sacrifice', 'end',
]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function randU32() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] >>> 0;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randU32() % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sanitizeName(v, fallback) {
  const s = String(v ?? '').trim().slice(0, 24);
  return s || fallback;
}

function validateDeck(rawDeck) {
  if (!Array.isArray(rawDeck) || rawDeck.length < 1) {
    return { ok: false, error: 'invalid_deck' };
  }
  if (rawDeck.length > DECK_MAX_CARDS) {
    return { ok: false, error: 'deck_too_large', maxCards: DECK_MAX_CARDS };
  }
  const out = [];
  const seenIds = new Set();
  let totalCost = 0;
  for (const c of rawDeck) {
    if (!c || typeof c !== 'object') return { ok: false, error: 'invalid_deck' };
    const id = String(c.id ?? '').trim().slice(0, 32);
    const meta = RT_PVP_CARD_MAP.get(id);
    if (!meta) return { ok: false, error: 'invalid_card' };
    if (seenIds.has(id)) return { ok: false, error: 'duplicate_card' };   // 같은 카드는 덱에 1장만
    seenIds.add(id);
    totalCost += meta.cost;
    const item = {
      id,
      level: Math.max(1, Math.min(99, Number(c.level) | 0 || 1)),
      ex: Math.max(0, Math.min(20, Number(c.ex) | 0 || 0)),
      exb: Math.max(0, Math.min(500, Number(c.exb) || 0)),
    };
    if (c.boost && typeof c.boost === 'object') {
      item.boost = {
        ATK: Math.max(0, Math.min(999, Number(c.boost.ATK) | 0 || 0)),
        HP: Math.max(0, Math.min(999, Number(c.boost.HP) | 0 || 0)),
        DEF: Math.max(0, Math.min(999, Number(c.boost.DEF) | 0 || 0)),
      };
    }
    if (c.skillLv && typeof c.skillLv === 'object') {
      const sl = {};
      for (const [k, v] of Object.entries(c.skillLv).slice(0, 8)) {
        sl[String(k).slice(0, 48)] = Math.max(1, Math.min(20, Number(v) | 0 || 1));
      }
      item.skillLv = sl;
    }
    if (c.gear && typeof c.gear === 'object') item.gear = c.gear;
    if (c.sigil != null) item.sigil = c.sigil;
    if (c.sigLv != null) item.sigLv = c.sigLv;
    if (c.gsig != null) item.gsig = c.gsig;
    out.push(item);
  }
  if (totalCost > DECK_MAX_COST) {
    return { ok: false, error: 'deck_cost_exceeded', totalCost, maxCost: DECK_MAX_COST };
  }
  return { ok: true, deck: out, totalCost };
}

function createDraftState(now) {
  const byGrade = new Map();
  for (const [id, grade, cost] of RT_PVP_CARDS) {
    if (!byGrade.has(grade)) byGrade.set(grade, []);
    byGrade.get(grade).push({ id, grade, cost });
  }
  const picked = [];
  for (const [grade, count] of DRAFT_QUOTA) {
    const list = [...(byGrade.get(grade) || [])];
    shuffleInPlace(list);
    for (let i = 0; i < count && i < list.length; i++) {
      picked.push(list[i]);
    }
  }
  shuffleInPlace(picked);
  const indices = Array.from({ length: picked.length }, (_, i) => i);
  shuffleInPlace(indices);
  const hiddenSet = new Set(indices.slice(0, DRAFT_HIDDEN_COUNT));

  const pool = picked.map((c, index) => ({
    index,
    cardId: c.id,
    grade: c.grade,
    cost: c.cost,
    hidden: hiddenSet.has(index),
    revealed: false,
    pickedBy: null,
  }));

  const firstSeat = randU32() & 1;
  return {
    pool,
    firstSeat,
    turnSeat: firstSeat,
    pickCount: 0,
    totalPicks: pool.length,
    pickDeadlineMs: now + DRAFT_PICK_MS,
  };
}

function publicDraft(draft) {
  if (!draft) return null;
  return {
    firstSeat: draft.firstSeat,
    turnSeat: draft.turnSeat,
    pickCount: draft.pickCount,
    totalPicks: draft.totalPicks,
    pickDeadlineMs: draft.pickDeadlineMs,
    // 중요: 미선택 ? 카드는 절대 cardId/grade/cost를 보내지 않음
    pool: draft.pool.map(e => (
      e.hidden && !e.revealed && e.pickedBy === null
        ? { index: e.index, hidden: true, pickedBy: null }
        : {
            index: e.index,
            hidden: e.hidden,
            revealed: !!e.revealed,
            cardId: e.cardId,
            grade: e.grade,
            cost: e.cost,
            pickedBy: e.pickedBy,
          }
    )),
  };
}

function sanitizeAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  if (!VALID_KINDS.has(a.k)) return null;
  const clean = { k: a.k };
  for (const k of ['i', 'g', 'f', 't']) {
    if (k in a) {
      const n = Number(a[k]);
      if (!Number.isInteger(n) || n < (k === 't' ? -1 : 0) || n > 20) return null;
      clean[k] = n;
    }
  }
  for (const k of ['id', 's', 'name', 'item']) {
    if (k in a) {
      if (typeof a[k] !== 'string' || !a[k].length || a[k].length > 100) return null;
      clean[k] = a[k];
    }
  }
  return clean;
}

export class RtPvpRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
  }

  lobbyStub() {
    return this.env?.RT_PVP_LOBBY
      ? this.env.RT_PVP_LOBBY.get(this.env.RT_PVP_LOBBY.idFromName('global'))
      : null;
  }

  async lobbyCall(path, payload) {
    const stub = this.lobbyStub();
    if (!stub) return;
    try {
      await stub.fetch(`https://rt-pvp.internal${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {}
  }

  async loadRoom() {
    if (!this.room) {
      this.room = (await this.ctx.storage.get('room')) || null;
    }
    return this.room;
  }

  async saveRoom(room) {
    this.room = room;
    await this.ctx.storage.put('room', room);
    await this.scheduleNextAlarm(room);
  }

  async scheduleNextAlarm(room) {
    if (!room) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const candidates = [];
    if (room.status === 'waiting') {
      if (room.expiresAt) candidates.push(room.expiresAt);
      if (room.pendingChallenge?.expiresAt) candidates.push(room.pendingChallenge.expiresAt);
    }
    if (room.status === 'drafting') {
      if (room.draft?.pickDeadlineMs) candidates.push(room.draft.pickDeadlineMs);
      if (room.disconnects?.[0]) candidates.push(room.disconnects[0]);
      if (room.disconnects?.[1]) candidates.push(room.disconnects[1]);
    }
    if (room.status === 'playing') {
      if (room.turnDeadlineMs) candidates.push(room.turnDeadlineMs);
      if (room.disconnects?.[0]) candidates.push(room.disconnects[0]);
      if (room.disconnects?.[1]) candidates.push(room.disconnects[1]);
    }
    if (room.status === 'finished' && room.cleanupAt) candidates.push(room.cleanupAt);
    if (!candidates.length) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const next = Math.max(Date.now() + 50, Math.min(...candidates));
    await this.ctx.storage.setAlarm(next);
  }

  publicPlayers(room) {
    return room.players.map(p => (p ? { seat: p.seat, name: p.name, deck: p.deck } : null));
  }

  sendToWs(ws, payload) {
    try { ws.send(JSON.stringify(payload)); } catch {}
  }

  broadcast(payload, exceptWs = null) {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exceptWs) continue;
      // Only send room gameplay broadcasts to seated players
      if (this.seatOf(ws) < 0) continue;
      try { ws.send(raw); } catch {}
    }
  }

  sendToSeat(seat, payload) {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets(`seat:${seat}`)) {
      try { ws.send(raw); } catch {}
    }
  }

  sendToChallenger(challengeId, payload) {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets(`challenger:${challengeId}`)) {
      try { ws.send(raw); } catch {}
    }
  }

  closeChallengerSockets(challengeId, code = 1000, reason = 'done') {
    for (const ws of this.ctx.getWebSockets(`challenger:${challengeId}`)) {
      try { ws.close(code, reason); } catch {}
    }
  }

  seatOf(ws) {
    for (const tag of this.ctx.getTags(ws)) {
      if (tag === 'seat:0') return 0;
      if (tag === 'seat:1') return 1;
    }
    return -1;
  }

  challengerIdOf(ws) {
    for (const tag of this.ctx.getTags(ws)) {
      if (tag.startsWith('challenger:')) return tag.slice('challenger:'.length);
    }
    return null;
  }

  syncPayload(room, seat) {
    return {
      type: 'sync',
      roomCode: room.code,
      mode: room.mode || 'deck',
      isPublic: !!room.isPublic,
      status: room.status,
      mySeat: seat,
      firstSeat: room.firstSeat,
      seed: room.seed,
      players: this.publicPlayers(room),
      activeSeat: room.activeSeat,
      turnCount: room.turnCount || 0,
      maxHalfTurns: MAX_HALF_TURNS,
      seq: room.seq,
      history: room.history,
      turnDeadlineMs: room.turnDeadlineMs,
      disconnects: room.disconnects,
      draft: room.status === 'drafting' ? publicDraft(room.draft) : null,
      pendingChallenge: seat === 0 && room.status === 'waiting' && room.pendingChallenge
        ? {
            challengeId: room.pendingChallenge.id,
            challengerName: room.pendingChallenge.name,
            expiresAt: room.pendingChallenge.expiresAt,
          }
        : null,
      result: room.result,
      serverNow: Date.now(),
    };
  }

  async finishMatch(room, winnerSeat, reason) {
    if (room.status === 'finished') return;
    const now = Date.now();
    if (room.isPublic) await this.lobbyCall('/internal/remove', { code: room.code });
    if (room.pendingChallenge) {
      const cid = room.pendingChallenge.id;
      room.pendingChallenge = null;
      this.sendToChallenger(cid, { type: 'challenge_rejected', reason: 'cancelled', serverNow: now });
      this.closeChallengerSockets(cid, 1000, 'cancelled');
    }
    room.status = 'finished';
    room.result = { winnerSeat: winnerSeat === 0 || winnerSeat === 1 ? winnerSeat : null, reason: String(reason || 'ko') };
    room.turnDeadlineMs = null;
    if (room.draft) room.draft.pickDeadlineMs = null;
    room.disconnects = [null, null];
    room.cleanupAt = now + FINISHED_KEEP_MS;
    await this.saveRoom(room);
    this.broadcast({
      type: 'match_over',
      winnerSeat: room.result.winnerSeat,
      reason: room.result.reason,
      serverNow: now,
    });
  }

  async startMatchedRoom(room, now) {
    if (room.isPublic) await this.lobbyCall('/internal/remove', { code: room.code });
    room.pendingChallenge = null;
    room.expiresAt = null;
    room.disconnects = [null, null];

    if (room.mode === 'draft') {
      room.status = 'drafting';
      room.draft = createDraftState(now);
      await this.saveRoom(room);
      this.broadcast({
        type: 'draft_start',
        roomCode: room.code,
        mode: 'draft',
        players: this.publicPlayers(room),
        draft: publicDraft(room.draft),
        serverNow: now,
      });
      return;
    }

    room.status = 'playing';
    room.seed = randU32();
    room.firstSeat = randU32() & 1;
    room.activeSeat = room.firstSeat;
    room.turnCount = 0;
    room.turnDeadlineMs = now + TURN_MS + INTRO_GRACE_MS;
    await this.saveRoom(room);

    this.broadcast({
      type: 'match_start',
      roomCode: room.code,
      mode: room.mode || 'deck',
      seed: room.seed,
      firstSeat: room.firstSeat,
      players: this.publicPlayers(room),
      activeSeat: room.activeSeat,
      turnCount: 0,
      maxHalfTurns: MAX_HALF_TURNS,
      turnDeadlineMs: room.turnDeadlineMs,
      serverNow: now,
    });
  }

  async applyDraftPick(room, seat, idx, now, auto = false) {
    if (room.status !== 'drafting' || !room.draft) return false;
    const d = room.draft;
    if (seat !== d.turnSeat) return false;
    if (!Number.isInteger(idx) || idx < 0 || idx >= d.pool.length) return false;
    const entry = d.pool[idx];
    if (!entry || entry.pickedBy !== null) return false;

    entry.pickedBy = seat;
    if (entry.hidden) entry.revealed = true;
    d.pickCount += 1;

    const done = d.pickCount >= d.totalPicks;
    const nextSeat = done ? null : 1 - seat;
    const nextDeadline = done ? null : now + DRAFT_PICK_MS;
    d.turnSeat = nextSeat;
    d.pickDeadlineMs = nextDeadline;

    this.broadcast({
      type: 'draft_pick',
      index: idx,
      seat,
      cardId: entry.cardId,
      grade: entry.grade,
      cost: entry.cost,
      wasHidden: entry.hidden,
      auto,
      pickCount: d.pickCount,
      totalPicks: d.totalPicks,
      nextPickSeat: nextSeat,
      pickDeadlineMs: nextDeadline,
      serverNow: now,
    });

    if (done) {
      // 양쪽 15장 순수 기본 스펙(Lv.1, 장비 없음)으로 덱 구성 후 배틀 시작
      for (const s of [0, 1]) {
        room.players[s].deck = d.pool
          .filter(e => e.pickedBy === s)
          .map(e => ({ id: e.cardId, level: 1, ex: 0, exb: 0 }));
      }
      room.status = 'playing';
      room.seed = randU32();
      room.firstSeat = randU32() & 1;
      room.activeSeat = room.firstSeat;
      room.turnCount = 0;
      room.turnDeadlineMs = now + TURN_MS + INTRO_GRACE_MS;
      room.disconnects = [null, null];
      await this.saveRoom(room);

      this.broadcast({
        type: 'match_start',
        roomCode: room.code,
        mode: 'draft',
        seed: room.seed,
        firstSeat: room.firstSeat,
        players: this.publicPlayers(room),
        activeSeat: room.activeSeat,
        turnCount: 0,
        maxHalfTurns: MAX_HALF_TURNS,
        turnDeadlineMs: room.turnDeadlineMs,
        serverNow: now,
      });
    } else {
      await this.saveRoom(room);
    }
    return true;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === 'POST' && url.pathname === '/internal/create') {
      const existing = await this.loadRoom();
      if (existing && existing.status !== 'finished' && (!existing.expiresAt || existing.expiresAt > now)) {
        return json({ error: 'room_exists' }, 409);
      }
      const body = await request.json().catch(() => null);
      const code = String(body?.code || '').trim();
      const mode = body?.mode === 'draft' ? 'draft' : 'deck';
      const isPublic = body?.isPublic !== false;
      if (!code) return json({ error: 'invalid_code' }, 400);

      let deck = [];
      if (mode === 'deck') {
        const v = validateDeck(body?.deck);
        if (!v.ok) return json(v, 400);
        deck = v.deck;
      }

      const token = crypto.randomUUID();
      const hostName = sanitizeName(body?.name, '플레이어 1');
      const room = {
        code,
        mode,
        isPublic,
        status: 'waiting',
        createdAt: now,
        expiresAt: now + WAIT_EXPIRE_MS,
        seed: null,
        firstSeat: null,
        activeSeat: null,
        turnCount: 0,
        seq: 0,
        history: [],
        turnDeadlineMs: null,
        disconnects: [null, null],
        draft: null,
        pendingChallenge: null,
        result: null,
        cleanupAt: null,
        players: [
          { seat: 0, token, name: hostName, deck },
          null,
        ],
      };
      await this.saveRoom(room);
      if (isPublic) {
        await this.lobbyCall('/internal/register', {
          code,
          hostName,
          mode,
          createdAt: now,
          expiresAt: room.expiresAt,
          hasChallenge: false,
        });
      }
      return json({
        roomCode: code,
        mode,
        isPublic,
        seat: 0,
        playerToken: token,
        expiresAt: room.expiresAt,
        serverNow: now,
      });
    }

    if (request.method === 'POST' && url.pathname === '/internal/join') {
      const room = await this.loadRoom();
      if (!room || (room.status === 'waiting' && room.expiresAt && room.expiresAt <= now)) {
        return json({ error: 'room_not_found' }, 404);
      }
      if (room.status !== 'waiting' || room.players[1]) {
        return json({ error: 'room_full' }, 409);
      }
      const body = await request.json().catch(() => null);
      let deck = [];
      if (room.mode === 'deck') {
        const v = validateDeck(body?.deck);
        if (!v.ok) return json(v, 400);
        deck = v.deck;
      }

      if (room.pendingChallenge) {
        const cid = room.pendingChallenge.id;
        room.pendingChallenge = null;
        this.sendToChallenger(cid, { type: 'challenge_rejected', reason: 'room_full', serverNow: now });
        this.closeChallengerSockets(cid, 1000, 'room_full');
      }

      const token = crypto.randomUUID();
      room.players[1] = { seat: 1, token, name: sanitizeName(body?.name, '플레이어 2'), deck };
      await this.startMatchedRoom(room, now);

      return json({
        roomCode: room.code,
        mode: room.mode,
        seat: 1,
        playerToken: token,
        status: room.status,
        seed: room.seed,
        firstSeat: room.firstSeat,
        activeSeat: room.activeSeat,
        turnDeadlineMs: room.turnDeadlineMs,
        draft: room.status === 'drafting' ? publicDraft(room.draft) : null,
        serverNow: now,
      });
    }

    if (request.method === 'POST' && url.pathname === '/internal/challenge') {
      const room = await this.loadRoom();
      if (!room || (room.status === 'waiting' && room.expiresAt && room.expiresAt <= now)) {
        return json({ error: 'room_not_found' }, 404);
      }
      if (room.status !== 'waiting' || room.players[1]) {
        return json({ error: 'room_full' }, 409);
      }
      if (room.pendingChallenge && room.pendingChallenge.expiresAt > now) {
        return json({ error: 'challenge_busy' }, 409);
      }
      const body = await request.json().catch(() => null);
      let deck = [];
      if (room.mode === 'deck') {
        const v = validateDeck(body?.deck);
        if (!v.ok) return json(v, 400);
        deck = v.deck;
      }

      const pc = {
        id: crypto.randomUUID(),
        token: crypto.randomUUID(),
        name: sanitizeName(body?.name, '도전자'),
        deck,
        createdAt: now,
        expiresAt: now + CHALLENGE_EXPIRE_MS,
      };
      room.pendingChallenge = pc;
      await this.saveRoom(room);
      if (room.isPublic) {
        await this.lobbyCall('/internal/update', { code: room.code, hasChallenge: true });
      }
      this.sendToSeat(0, {
        type: 'challenge_received',
        challengeId: pc.id,
        challengerName: pc.name,
        mode: room.mode,
        expiresAt: pc.expiresAt,
        serverNow: now,
      });
      return json({
        roomCode: room.code,
        mode: room.mode,
        challengeId: pc.id,
        challengerToken: pc.token,
        hostName: room.players[0]?.name || '방장',
        expiresAt: pc.expiresAt,
        serverNow: now,
      });
    }

    if (request.method === 'GET' && url.pathname === '/internal/ws') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return json({ error: 'upgrade_required' }, 426);
      }
      const room = await this.loadRoom();
      if (!room) return json({ error: 'room_not_found' }, 404);
      const token = url.searchParams.get('token') || '';
      const seat = room.players.findIndex(p => p && p.token === token);

      if (seat >= 0) {
        for (const oldWs of this.ctx.getWebSockets(`seat:${seat}`)) {
          try { oldWs.close(4000, 'replaced'); } catch {}
        }
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        this.ctx.acceptWebSocket(server, [`seat:${seat}`]);

        const wasDisconnected = !!room.disconnects?.[seat];
        if (wasDisconnected) {
          room.disconnects[seat] = null;
          await this.saveRoom(room);
          this.broadcast({ type: 'opponent_reconnected', seat, serverNow: now }, server);
        }

        this.sendToWs(server, this.syncPayload(room, seat));
        return new Response(null, { status: 101, webSocket: client });
      }

      if (room.status === 'waiting' && room.pendingChallenge && room.pendingChallenge.token === token) {
        const pc = room.pendingChallenge;
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        this.ctx.acceptWebSocket(server, [`challenger:${pc.id}`]);
        this.sendToWs(server, {
          type: 'challenge_waiting',
          roomCode: room.code,
          challengeId: pc.id,
          hostName: room.players[0]?.name || '방장',
          mode: room.mode,
          expiresAt: pc.expiresAt,
          serverNow: now,
        });
        return new Response(null, { status: 101, webSocket: client });
      }

      return json({ error: 'invalid_token' }, 403);
    }

    return json({ error: 'not_found' }, 404);
  }

  async webSocketMessage(ws, raw) {
    const room = await this.loadRoom();
    if (!room) return;
    const seat = this.seatOf(ws);
    const challengerId = seat < 0 ? this.challengerIdOf(ws) : null;
    if (seat < 0 && !challengerId) return;

    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); }
    catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const now = Date.now();

    if (msg.type === 'ping') {
      this.sendToWs(ws, { type: 'pong', t: msg.t ?? null, serverNow: now });
      return;
    }

    // Challenger cancelling their pending challenge
    if (challengerId) {
      if (msg.type === 'cancel_challenge' && room.pendingChallenge?.id === challengerId) {
        room.pendingChallenge = null;
        await this.saveRoom(room);
        if (room.isPublic) await this.lobbyCall('/internal/update', { code: room.code, hasChallenge: false });
        this.sendToSeat(0, { type: 'challenge_cancelled', challengeId: challengerId, serverNow: now });
        this.closeChallengerSockets(challengerId, 1000, 'cancelled');
      }
      return;
    }

    if (msg.type === 'cancel' && room.status === 'waiting' && seat === 0) {
      if (room.isPublic) await this.lobbyCall('/internal/remove', { code: room.code });
      if (room.pendingChallenge) {
        const cid = room.pendingChallenge.id;
        room.pendingChallenge = null;
        this.sendToChallenger(cid, { type: 'challenge_rejected', reason: 'cancelled', serverNow: now });
        this.closeChallengerSockets(cid, 1000, 'cancelled');
      }
      room.status = 'finished';
      room.result = { winnerSeat: null, reason: 'cancelled' };
      room.cleanupAt = now + 10_000;
      await this.saveRoom(room);
      this.sendToWs(ws, { type: 'match_over', winnerSeat: null, reason: 'cancelled', serverNow: now });
      return;
    }

    if (msg.type === 'accept_challenge' && room.status === 'waiting' && seat === 0) {
      const pc = room.pendingChallenge;
      if (!pc || (msg.challengeId && pc.id !== msg.challengeId)) {
        this.sendToWs(ws, { type: 'error', code: 'challenge_not_found', serverNow: now });
        return;
      }
      room.players[1] = { seat: 1, token: pc.token, name: pc.name, deck: pc.deck };
      this.sendToChallenger(pc.id, {
        type: 'challenge_accepted',
        roomCode: room.code,
        mode: room.mode,
        seat: 1,
        playerToken: pc.token,
        serverNow: now,
      });
      this.closeChallengerSockets(pc.id, 4001, 'promoted');
      await this.startMatchedRoom(room, now);
      return;
    }

    if (msg.type === 'reject_challenge' && room.status === 'waiting' && seat === 0) {
      const pc = room.pendingChallenge;
      if (!pc || (msg.challengeId && pc.id !== msg.challengeId)) return;
      room.pendingChallenge = null;
      await this.saveRoom(room);
      if (room.isPublic) await this.lobbyCall('/internal/update', { code: room.code, hasChallenge: false });
      this.sendToChallenger(pc.id, { type: 'challenge_rejected', reason: 'rejected', serverNow: now });
      this.closeChallengerSockets(pc.id, 1000, 'rejected');
      this.sendToSeat(0, { type: 'challenge_cleared', challengeId: pc.id, serverNow: now });
      return;
    }

    if (msg.type === 'draft_pick' && room.status === 'drafting') {
      const idx = Number(msg.index);
      const ok = await this.applyDraftPick(room, seat, idx, now, false);
      if (!ok) {
        this.sendToWs(ws, { type: 'error', code: 'invalid_draft_pick', serverNow: now });
      }
      return;
    }

    if ((msg.type === 'surrender' || msg.type === 'forfeit') && (room.status === 'playing' || room.status === 'drafting')) {
      await this.finishMatch(room, 1 - seat, 'surrender');
      return;
    }

    if (msg.type === 'match_over' && room.status === 'playing') {
      let winnerSeat = msg.winnerSeat === 0 || msg.winnerSeat === 1 ? msg.winnerSeat : null;
      let reason = msg.reason || 'ko';
      if ((reason === 'hp' || reason === 'draw') && Number.isFinite(Number(msg.hp0)) && Number.isFinite(Number(msg.hp1))) {
        const hp0 = Number(msg.hp0);
        const hp1 = Number(msg.hp1);
        winnerSeat = hp0 > hp1 ? 0 : hp1 > hp0 ? 1 : null;
        reason = winnerSeat === null ? 'draw' : 'hp';
      }
      await this.finishMatch(room, winnerSeat, reason);
      return;
    }

    if (msg.type === 'action' && room.status === 'playing') {
      if (seat !== room.activeSeat) {
        this.sendToWs(ws, { type: 'error', code: 'not_your_turn', activeSeat: room.activeSeat, serverNow: now });
        return;
      }
      const action = sanitizeAction(msg.action);
      if (!action) {
        this.sendToWs(ws, { type: 'error', code: 'invalid_action', serverNow: now });
        return;
      }
      room.seq += 1;
      const entry = { seq: room.seq, seat, action };
      room.history.push(entry);
      const endsTurn = action.k === 'end' || action.k === 'swap';
      if (endsTurn) {
        room.turnCount = (room.turnCount || 0) + 1;
        room.activeSeat = 1 - room.activeSeat;
        room.turnDeadlineMs = room.turnCount >= MAX_HALF_TURNS ? (now + 5_000) : (now + TURN_MS);
      }
      await this.saveRoom(room);

      this.broadcast({
        type: 'action',
        seq: room.seq,
        seat,
        action,
        activeSeat: room.activeSeat,
        turnCount: room.turnCount || 0,
        maxHalfTurns: MAX_HALF_TURNS,
        turnDeadlineMs: room.turnDeadlineMs,
        serverNow: now,
      });
    }
  }

  async webSocketClose(ws, code) {
    if (code === 4000 || code === 4001) return;
    const room = await this.loadRoom();
    if (!room) return;
    const now = Date.now();

    const challengerId = this.challengerIdOf(ws);
    if (challengerId) {
      if (room.status === 'waiting' && room.pendingChallenge?.id === challengerId) {
        const remaining = this.ctx.getWebSockets(`challenger:${challengerId}`).filter(s => s !== ws);
        if (!remaining.length) {
          room.pendingChallenge = null;
          await this.saveRoom(room);
          if (room.isPublic) await this.lobbyCall('/internal/update', { code: room.code, hasChallenge: false });
          this.sendToSeat(0, { type: 'challenge_cancelled', challengeId: challengerId, serverNow: now });
        }
      }
      return;
    }

    const seat = this.seatOf(ws);
    if (seat < 0) return;
    const remaining = this.ctx.getWebSockets(`seat:${seat}`).filter(s => s !== ws);
    if (remaining.length > 0) return;

    if (room.status === 'playing' || room.status === 'drafting') {
      room.disconnects[seat] = now + RECONNECT_MS;
      await this.saveRoom(room);
      this.broadcast({
        type: 'opponent_disconnected',
        seat,
        reconnectDeadlineMs: room.disconnects[seat],
        serverNow: now,
      });
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws, 1006);
  }

  async alarm() {
    const room = await this.loadRoom();
    if (!room) return;
    const now = Date.now();

    if (room.status === 'waiting') {
      if (room.pendingChallenge && now >= room.pendingChallenge.expiresAt) {
        const cid = room.pendingChallenge.id;
        room.pendingChallenge = null;
        await this.saveRoom(room);
        if (room.isPublic) await this.lobbyCall('/internal/update', { code: room.code, hasChallenge: false });
        this.sendToChallenger(cid, { type: 'challenge_rejected', reason: 'timeout', serverNow: now });
        this.closeChallengerSockets(cid, 1000, 'timeout');
        this.sendToSeat(0, { type: 'challenge_cancelled', challengeId: cid, reason: 'timeout', serverNow: now });
        return;
      }
      if (room.expiresAt && now >= room.expiresAt) {
        if (room.isPublic) await this.lobbyCall('/internal/remove', { code: room.code });
        room.status = 'finished';
        room.result = { winnerSeat: null, reason: 'expired' };
        room.cleanupAt = now + 10_000;
        await this.saveRoom(room);
        this.broadcast({ type: 'match_over', winnerSeat: null, reason: 'expired', serverNow: now });
      } else {
        await this.scheduleNextAlarm(room);
      }
      return;
    }

    if (room.status === 'drafting') {
      for (const s of [0, 1]) {
        if (room.disconnects?.[s] && now >= room.disconnects[s]) {
          await this.finishMatch(room, 1 - s, 'disconnect');
          return;
        }
      }
      if (room.draft?.pickDeadlineMs && now >= room.draft.pickDeadlineMs) {
        const avail = room.draft.pool.filter(e => e.pickedBy === null);
        if (avail.length) {
          const pick = avail[randU32() % avail.length];
          await this.applyDraftPick(room, room.draft.turnSeat, pick.index, now, true);
          return;
        }
      }
      await this.scheduleNextAlarm(room);
      return;
    }

    if (room.status === 'playing') {
      for (const s of [0, 1]) {
        if (room.disconnects?.[s] && now >= room.disconnects[s]) {
          await this.finishMatch(room, 1 - s, 'disconnect');
          return;
        }
      }
      if ((room.turnCount || 0) >= MAX_HALF_TURNS && room.turnDeadlineMs && now >= room.turnDeadlineMs) {
        await this.finishMatch(room, null, 'draw');
        return;
      }
      if (room.turnDeadlineMs && now >= room.turnDeadlineMs) {
        const timedOutSeat = room.activeSeat;
        room.seq += 1;
        const action = { k: 'end' };
        room.history.push({ seq: room.seq, seat: timedOutSeat, action, timeout: true });
        room.turnCount = (room.turnCount || 0) + 1;
        room.activeSeat = 1 - room.activeSeat;
        room.turnDeadlineMs = room.turnCount >= MAX_HALF_TURNS ? (now + 5_000) : (now + TURN_MS);
        await this.saveRoom(room);
        this.broadcast({
          type: 'turn_timeout',
          seq: room.seq,
          seat: timedOutSeat,
          action,
          activeSeat: room.activeSeat,
          turnCount: room.turnCount,
          maxHalfTurns: MAX_HALF_TURNS,
          turnDeadlineMs: room.turnDeadlineMs,
          serverNow: now,
        });
        return;
      }
      await this.scheduleNextAlarm(room);
      return;
    }

    if (room.status === 'finished' && room.cleanupAt && now >= room.cleanupAt) {
      this.room = null;
      await this.ctx.storage.deleteAll();
    }
  }
}
