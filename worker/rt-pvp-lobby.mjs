import { DurableObject } from 'cloudflare:workers';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export class RtPvpLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = null;
  }

  async loadRooms() {
    if (!this.rooms) {
      this.rooms = (await this.ctx.storage.get('rooms')) || {};
    }
    return this.rooms;
  }

  async saveRooms(rooms) {
    this.rooms = rooms;
    await this.ctx.storage.put('rooms', rooms);
  }

  prune(rooms, now) {
    let changed = false;
    for (const [code, r] of Object.entries(rooms)) {
      if (!r || !r.expiresAt || r.expiresAt <= now) {
        delete rooms[code];
        changed = true;
      }
    }
    return changed;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();
    const rooms = await this.loadRooms();

    if (request.method === 'GET' && url.pathname === '/internal/list') {
      if (this.prune(rooms, now)) await this.saveRooms(rooms);
      const list = Object.values(rooms)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 60);
      return json({ rooms: list, serverNow: now });
    }

    if (request.method === 'POST' && url.pathname === '/internal/register') {
      const body = await request.json().catch(() => null);
      const code = String(body?.code || '').trim();
      if (!code) return json({ error: 'invalid_code' }, 400);
      this.prune(rooms, now);
      rooms[code] = {
        code,
        hostName: String(body?.hostName || '플레이어 1').slice(0, 24),
        mode: body?.mode === 'draft' ? 'draft' : 'deck',
        createdAt: Number(body?.createdAt) || now,
        expiresAt: Number(body?.expiresAt) || (now + 10 * 60_000),
        hasChallenge: !!body?.hasChallenge,
      };
      await this.saveRooms(rooms);
      return json({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/internal/update') {
      const body = await request.json().catch(() => null);
      const code = String(body?.code || '').trim();
      if (code && rooms[code]) {
        if ('hasChallenge' in body) rooms[code].hasChallenge = !!body.hasChallenge;
        await this.saveRooms(rooms);
      }
      return json({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/internal/remove') {
      const body = await request.json().catch(() => null);
      const code = String(body?.code || '').trim();
      if (code && rooms[code]) {
        delete rooms[code];
        await this.saveRooms(rooms);
      }
      return json({ ok: true });
    }

    return json({ error: 'not_found' }, 404);
  }
}
