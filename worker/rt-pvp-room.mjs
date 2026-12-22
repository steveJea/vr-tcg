import { DurableObject } from 'cloudflare:workers';

const TURN_MS = 15_000;
const RECONNECT_MS = 20_000;
const WAIT_EXPIRE_MS = 10 * 60_000;
const FINISHED_KEEP_MS = 5 * 60_000;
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

function sanitizeName(v, fallback) {
  const s = String(v ?? '').trim().slice(0, 24);
  return s || fallback;
}

function sanitizeDeck(deck) {
  if (!Array.isArray(deck) || deck.length < 1 || deck.length > 30) return null;
  const out = [];
  for (const c of deck) {
    if (!c || typeof c !== 'object') return null;
    const id = String(c.id ?? '').trim().slice(0, 32);
    if (!id) return null;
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
  return out;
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
    if (room.status === 'waiting' && room.expiresAt) candidates.push(room.expiresAt);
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
      try { ws.send(raw); } catch {}
    }
  }

  seatOf(ws) {
    for (const tag of this.ctx.getTags(ws)) {
      if (tag === 'seat:0') return 0;
      if (tag === 'seat:1') return 1;
    }
    return -1;
  }

  syncPayload(room, seat) {
    return {
      type: 'sync',
      roomCode: room.code,
      status: room.status,
      mySeat: seat,
      firstSeat: room.firstSeat,
      seed: room.seed,
      players: this.publicPlayers(room),
      activeSeat: room.activeSeat,
      seq: room.seq,
      history: room.history,
      turnDeadlineMs: room.turnDeadlineMs,
      disconnects: room.disconnects,
      result: room.result,
      serverNow: Date.now(),
    };
  }

  async finishMatch(room, winnerSeat, reason) {
    if (room.status === 'finished') return;
    const now = Date.now();
    room.status = 'finished';
    room.result = { winnerSeat: winnerSeat === 0 || winnerSeat === 1 ? winnerSeat : null, reason: String(reason || 'ko') };
    room.turnDeadlineMs = null;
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
      const deck = sanitizeDeck(body?.deck);
      if (!code || !deck) return json({ error: 'invalid_deck' }, 400);
      const token = crypto.randomUUID();
      const room = {
        code,
        status: 'waiting',
        createdAt: now,
        expiresAt: now + WAIT_EXPIRE_MS,
        seed: null,
        firstSeat: null,
        activeSeat: null,
        seq: 0,
        history: [],
        turnDeadlineMs: null,
        disconnects: [null, null],
        result: null,
        cleanupAt: null,
        players: [
          { seat: 0, token, name: sanitizeName(body?.name, '플레이어 1'), deck },
          null,
        ],
      };
      await this.saveRoom(room);
      return json({ roomCode: code, seat: 0, playerToken: token, expiresAt: room.expiresAt, serverNow: now });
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
      const deck = sanitizeDeck(body?.deck);
      if (!deck) return json({ error: 'invalid_deck' }, 400);
      const token = crypto.randomUUID();
      room.players[1] = { seat: 1, token, name: sanitizeName(body?.name, '플레이어 2'), deck };
      room.status = 'playing';
      room.expiresAt = null;
      room.seed = randU32();
      room.firstSeat = randU32() & 1;
      room.activeSeat = room.firstSeat;
      room.turnDeadlineMs = now + TURN_MS;
      room.disconnects = [null, null];
      await this.saveRoom(room);

      this.broadcast({
        type: 'match_start',
        roomCode: room.code,
        seed: room.seed,
        firstSeat: room.firstSeat,
        players: this.publicPlayers(room),
        activeSeat: room.activeSeat,
        turnDeadlineMs: room.turnDeadlineMs,
        serverNow: now,
      });

      return json({
        roomCode: room.code,
        seat: 1,
        playerToken: token,
        seed: room.seed,
        firstSeat: room.firstSeat,
        activeSeat: room.activeSeat,
        turnDeadlineMs: room.turnDeadlineMs,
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
      if (seat < 0) return json({ error: 'invalid_token' }, 403);

      // Replace any previous socket for this seat cleanly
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

    return json({ error: 'not_found' }, 404);
  }

  async webSocketMessage(ws, raw) {
    const room = await this.loadRoom();
    if (!room) return;
    const seat = this.seatOf(ws);
    if (seat < 0) return;

    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); }
    catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const now = Date.now();

    if (msg.type === 'ping') {
      this.sendToWs(ws, { type: 'pong', t: msg.t ?? null, serverNow: now });
      return;
    }

    if (msg.type === 'cancel' && room.status === 'waiting' && seat === 0) {
      room.status = 'finished';
      room.result = { winnerSeat: null, reason: 'cancelled' };
      room.cleanupAt = now + 10_000;
      await this.saveRoom(room);
      this.sendToWs(ws, { type: 'match_over', winnerSeat: null, reason: 'cancelled', serverNow: now });
      return;
    }

    if (msg.type === 'forfeit' && room.status === 'playing') {
      await this.finishMatch(room, 1 - seat, 'forfeit');
      return;
    }

    if (msg.type === 'match_over' && room.status === 'playing') {
      const w = msg.winnerSeat === 0 || msg.winnerSeat === 1 ? msg.winnerSeat : null;
      await this.finishMatch(room, w, msg.reason || 'ko');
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
        room.activeSeat = 1 - room.activeSeat;
        room.turnDeadlineMs = now + TURN_MS;
      }
      await this.saveRoom(room);

      const packet = {
        type: 'action',
        seq: room.seq,
        seat,
        action,
        activeSeat: room.activeSeat,
        turnDeadlineMs: room.turnDeadlineMs,
        serverNow: now,
      };
      this.broadcast(packet);
    }
  }

  async webSocketClose(ws, code) {
    if (code === 4000) return; // Replaced by newer socket
    const room = await this.loadRoom();
    if (!room) return;
    const seat = this.seatOf(ws);
    if (seat < 0) return;
    // Check if another socket for this seat is still active
    const remaining = this.ctx.getWebSockets(`seat:${seat}`).filter(s => s !== ws);
    if (remaining.length > 0) return;

    const now = Date.now();
    if (room.status === 'playing') {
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
      if (room.expiresAt && now >= room.expiresAt) {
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

    if (room.status === 'playing') {
      for (const s of [0, 1]) {
        if (room.disconnects?.[s] && now >= room.disconnects[s]) {
          await this.finishMatch(room, 1 - s, 'disconnect');
          return;
        }
      }
      if (room.turnDeadlineMs && now >= room.turnDeadlineMs) {
        const timedOutSeat = room.activeSeat;
        room.seq += 1;
        const action = { k: 'end' };
        room.history.push({ seq: room.seq, seat: timedOutSeat, action, timeout: true });
        room.activeSeat = 1 - room.activeSeat;
        room.turnDeadlineMs = now + TURN_MS;
        await this.saveRoom(room);
        this.broadcast({
          type: 'turn_timeout',
          seq: room.seq,
          seat: timedOutSeat,
          action,
          activeSeat: room.activeSeat,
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
