import mediaRange from './media-range.mjs';
import { RtPvpRoom } from './rt-pvp-room.mjs';

export { RtPvpRoom };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function randomRoomCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

async function handleRtPvp(request, env) {
  if (!env.RT_PVP_ROOM) return json({ error: 'rt_pvp_not_bound' }, 503);
  const url = new URL(request.url);
  const path = url.pathname;

  // POST /api/rt-pvp/rooms -> create room with 6-digit code
  if (request.method === 'POST' && path === '/api/rt-pvp/rooms') {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'invalid_json' }, 400);
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomRoomCode();
      const stub = env.RT_PVP_ROOM.get(env.RT_PVP_ROOM.idFromName(code));
      const res = await stub.fetch('https://rt-pvp.internal/internal/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, code }),
      });
      if (res.status !== 409) return res;
    }
    return json({ error: 'code_allocation_failed' }, 503);
  }

  // POST /api/rt-pvp/rooms/:code/join
  const joinMatch = /^\/api\/rt-pvp\/rooms\/(\d{4,6})\/join$/.exec(path);
  if (request.method === 'POST' && joinMatch) {
    const code = joinMatch[1];
    const stub = env.RT_PVP_ROOM.get(env.RT_PVP_ROOM.idFromName(code));
    return stub.fetch('https://rt-pvp.internal/internal/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: request.body,
    });
  }

  // GET /api/rt-pvp/rooms/:code/ws?token=...
  const wsMatch = /^\/api\/rt-pvp\/rooms\/(\d{4,6})\/ws$/.exec(path);
  if (request.method === 'GET' && wsMatch) {
    const code = wsMatch[1];
    const stub = env.RT_PVP_ROOM.get(env.RT_PVP_ROOM.idFromName(code));
    const target = new URL('https://rt-pvp.internal/internal/ws');
    target.search = url.search;
    return stub.fetch(new Request(target.toString(), request));
  }

  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/rt-pvp/')) {
      return handleRtPvp(request, env);
    }
    return mediaRange.fetch(request, env, ctx);
  },
};
