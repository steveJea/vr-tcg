// Generated from handler.mjs (node tools/build_identity_verify_dashboard.mjs). Dashboard single file; Verify JWT ON.
// 다날 휴대폰 본인인증(포트원 V2, 서버to서버 표준창, DI만 사용) 서버 검증.
// - 기능 플래그 IDV_ENABLED=true 가 아니면 아무것도 하지 않는다(지금은 꺼짐, 배포 안 함).
// - 시크릿은 Supabase Secrets 에서만 읽는다. 응답·로그에 시크릿, CI, DI, 이름, 생년월일, 전화번호를 절대 넣지 않는다.
// - DI 는 HMAC-SHA256(IDV_DI_PEPPER) 해시만 DB 에 저장한다. CI 는 읽지도 저장하지도 않는다.
// - identityVerificationId 는 서버가 발급(prepare)하고 계정(auth.uid)에 묶어 한 번만 쓴다(complete).
export const TAG = 'identity-verify';
// Supabase 프로젝트 → 허용 Origin. 다른 프로젝트에서 돌면 503.
export const ORIGINS = Object.freeze({
  'https://cuyqchmdcnsgzkwyclji.supabase.co': 'https://vr-tcg-staging.notcold.workers.dev', // staging
  'https://htarwisgkkphutxxnuak.supabase.co': 'https://ag.violenceroyale.com', // production (형님 OK 전에는 배포하지 않음)
});
export const VID = /^identity-verification-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const STORE_ID = /^store-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONCE = /^[0-9a-f]{64}$/;
// 포트원이 customData 를 문자열 그대로, JSON 문자열("..."), 또는 {"n":"..."} 로 돌려줘도 같은 nonce 로 읽는다.
export function nonceOf(customData) {
  if (typeof customData !== 'string' || customData.length > 200) return '';
  let v = customData;
  try { const j = JSON.parse(customData); if (typeof j === 'string') v = j; else if (j && typeof j === 'object' && !Array.isArray(j) && Object.keys(j).join() === 'n' && typeof j.n === 'string') v = j.n; } catch {}
  return NONCE.test(v) ? v : '';
}
const RPC_ERRORS = ['rate limited', 'verification reused', 'verification expired', 'verification not found', 'identity already used', 'identity mismatch', 'profile required', 'invalid verify'];
const STATUS = { 'rate limited': 429, 'verification reused': 409, 'verification expired': 409, 'verification not found': 404, 'identity already used': 409, 'identity mismatch': 409, 'profile required': 503, 'invalid verify': 400 };

export function ageOn(birthDate, now = new Date()) {
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return -1;
  const [y, m, d] = birthDate.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return -1;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return -1;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const num = t => Number(parts.find(p => p.type === t).value);
  let age = num('year') - y;
  if (num('month') < m || (num('month') === m && num('day') < d)) age -= 1;
  return age;
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
export async function hmacHex(key, text) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)));
}
// 상수 시간 비교(같은 길이 hex 문자열)
export function sameHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

function envKey(env, plural, legacy) {
  let keys;
  try { keys = JSON.parse(env[plural] || '{}'); } catch { return null; }
  return keys.default || Object.values(keys)[0] || env[legacy];
}
const okSecret = s => typeof s === 'string' && s.length >= 20 && s.length <= 200 && !/[\u0000-\u001f\u007f]/.test(s);

// 테스트키/실키 분리: PORTONE_MODE 로 고른다. 둘 다 Secrets 에만 둔다.
export function portoneConfig(env) {
  const mode = env.PORTONE_MODE === 'live' ? 'live' : env.PORTONE_MODE === 'test' ? 'test' : '';
  if (!mode) return null;
  const secret = mode === 'live' ? env.PORTONE_API_SECRET_LIVE : env.PORTONE_API_SECRET_TEST;
  const storeId = String((mode === 'live' ? env.PORTONE_STORE_ID_LIVE : env.PORTONE_STORE_ID_TEST) || '').trim();
  const pepper = env.IDV_DI_PEPPER;
  if (!okSecret(secret) || !STORE_ID.test(storeId) || typeof pepper !== 'string' || pepper.length < 32 || pepper.length > 256) return null;
  return { mode, secret, storeId, pepper };
}

export function createHandler(env, fetcher = fetch, timeoutMs = 9000, now = () => new Date()) {
  const host = ORIGINS[env.SUPABASE_URL];
  return async req => {
    const origin = req.headers.get('origin');
    const cors = { 'access-control-allow-origin': host || 'null', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS', 'vary': 'Origin' };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (!host) return reply(503, { error: 'unknown project' });
    if (origin && origin !== host) return reply(403, { error: 'origin not allowed' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return reply(405, { error: 'POST required' });
    if (env.IDV_ENABLED !== 'true') return reply(503, { error: 'identity verification disabled' });
    const cfg = portoneConfig(env);
    if (!cfg) return reply(503, { error: 'identity verification configuration required' });
    const pub = envKey(env, 'SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), service = envKey(env, 'SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
    if (!pub || !service) return reply(503, { error: 'backend configuration' });
    const controller = new AbortController();
    let timer, stage = 'request';
    const log = extra => console.warn(JSON.stringify({ tag: TAG, mode: cfg.mode, stage, ...extra })); // 개인정보·시크릿 없음
    const request = (url, opts = {}) => fetcher(url, { ...opts, signal: controller.signal });
    const rpc = async (name, args) => {
      const headers = { 'content-type': 'application/json', apikey: service };
      if (!service.startsWith('sb_secret_')) headers.authorization = 'Bearer ' + service;
      const r = await request(env.SUPABASE_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers, body: JSON.stringify(args) });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        const known = RPC_ERRORS.find(s => String(e.message).includes(s));
        const code = known || (['PGRST202', '42P01', '42883', '42703'].includes(e.code) ? 'identity verify sql required' : 'verification not completed');
        log({ status: r.status, dbCode: /^[A-Z0-9_]{3,24}$/.test(e.code || '') ? e.code : null, code });
        throw Error(code);
      }
      return r.json();
    };
    const work = async () => {
      if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) return reply(400, { error: 'invalid request' });
      const reader = req.body?.getReader();
      if (!reader) return reply(400, { error: 'invalid request' });
      let bytes = new Uint8Array(0);
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (bytes.length + value.length > 512) { await reader.cancel(); return reply(413, { error: 'invalid request' }); }
        const next = new Uint8Array(bytes.length + value.length); next.set(bytes); next.set(value, bytes.length); bytes = next;
      }
      const raw = new TextDecoder().decode(bytes);
      let b;
      try { b = JSON.parse(raw); } catch { return reply(400, { error: 'invalid request' }); }
      if (!b || typeof b !== 'object' || Array.isArray(b)) return reply(400, { error: 'invalid request' });
      const keys = Object.keys(b).sort().join(',');
      const prepare = keys === 'action' && b.action === 'prepare';
      const complete = keys === 'action,identityVerificationId' && b.action === 'complete' && VID.test(b.identityVerificationId || '');
      if (!prepare && !complete) return reply(400, { error: 'invalid request' });
      const token = req.headers.get('authorization');
      if (!/^Bearer \S+$/i.test(token || '')) return reply(401, { error: 'login required' });
      stage = 'auth';
      const auth = await request(env.SUPABASE_URL + '/auth/v1/user', { headers: { authorization: token, apikey: pub } });
      if (!auth.ok) return reply(401, { error: 'login required' });
      const user = await auth.json();
      if (typeof user?.id !== 'string' || !UUID.test(user.id) || user.is_anonymous === true) return reply(401, { error: 'login required' });

      if (prepare) {
        // 서버가 1회용 ID 와 nonce 를 만들고 계정에 묶는다(10분 유효, 시도 횟수 제한은 SQL 이 막음).
        stage = 'prepare';
        const identityVerificationId = 'identity-verification-' + crypto.randomUUID();
        const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
        await rpc('identity_verify_prepare', { p_uid: user.id, p_vid: identityVerificationId, p_nonce_hash: await hmacHex(cfg.pepper, 'nonce:' + nonce) });
        // customData 로 nonce 를 실어 보내면 포트원 조회 결과와 서버 기록을 대조할 수 있다.
        return reply(200, { ok: true, identityVerificationId, storeId: cfg.storeId, customData: nonce });
      }

      // complete: 계정에 묶인 미사용 ID 인지 먼저 잠그고(재사용 거부), 포트원에서 결과를 서버가 직접 조회.
      stage = 'claim';
      const claim = await rpc('identity_verify_claim', { p_uid: user.id, p_vid: b.identityVerificationId });
      const nonceHash = claim?.nonce_hash;
      stage = 'portone';
      const url = 'https://api.portone.io/identity-verifications/' + encodeURIComponent(b.identityVerificationId) + '?storeId=' + encodeURIComponent(cfg.storeId);
      const pr = await request(url, { headers: { Authorization: 'PortOne ' + cfg.secret } });
      const body = await pr.json().catch(() => null);
      const fail = async (status, code) => {
        stage = 'finish';
        await rpc('identity_verify_finish', { p_uid: user.id, p_vid: b.identityVerificationId, p_ok: false, p_fail_code: code, p_di_hmac: null }).catch(() => {});
        return reply(status, { error: code });
      };
      if (pr.status === 401 || pr.status === 403) { log({ status: pr.status }); return fail(503, 'identity verification configuration required'); }
      if (!pr.ok || !body || typeof body !== 'object') return fail(409, 'verification not completed');
      if (body.id !== b.identityVerificationId) return fail(409, 'verification not completed');
      if (body.status === 'FAILED') return fail(409, 'verification failed');
      if (body.status !== 'VERIFIED') return fail(409, 'verification not completed');
      if (body.channel?.pgProvider && !/^DANAL/.test(String(body.channel.pgProvider))) return fail(409, 'verification not completed');
      // 일치 확인: 서버가 발급한 nonce(customData) ↔ DB 기록
      const nonce = nonceOf(body.customData);
      if (!nonce || !nonceHash || !sameHex(await hmacHex(cfg.pepper, 'nonce:' + nonce), nonceHash)) return fail(409, 'verification mismatch');
      const verifiedAt = Date.parse(body.verifiedAt);
      if (!Number.isFinite(verifiedAt) || verifiedAt > now().getTime() + 60000 || verifiedAt < now().getTime() - 10 * 60 * 1000) return fail(409, 'verification expired');
      const c = body.verifiedCustomer;
      if (!c || typeof c !== 'object') return fail(409, 'verification not completed');
      // 복호화된 값 형식·일관성 확인 (값 자체는 저장·로그하지 않음)
      if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > 60) return fail(409, 'identity incomplete');
      if (c.phoneNumber != null && !/^\d{9,12}$/.test(String(c.phoneNumber).replace(/-/g, ''))) return fail(409, 'identity incomplete');
      const age = ageOn(c.birthDate, now());
      if (age < 0) return fail(409, 'identity incomplete');
      if (age < 19) return fail(403, 'underage');
      if (typeof c.di !== 'string' || c.di.length < 20 || c.di.length > 200) return fail(409, 'identity incomplete');
      const diHmac = await hmacHex(cfg.pepper, 'di:' + c.di);
      stage = 'finish';
      const done = await rpc('identity_verify_finish', { p_uid: user.id, p_vid: b.identityVerificationId, p_ok: true, p_fail_code: null, p_di_hmac: diHmac });
      return reply(200, { ok: true, verified: true, idempotent: !!done?.idempotent });
    };
    try {
      return await Promise.race([
        work(),
        new Promise(resolve => { timer = setTimeout(() => { controller.abort(); resolve(reply(504, { error: 'verification pending', stage })); }, timeoutMs); }),
      ]);
    } catch (e) {
      const known = [...RPC_ERRORS, 'identity verify sql required'].includes(e.message) ? e.message : 'verification pending';
      return reply(STATUS[known] || (known === 'identity verify sql required' ? 503 : 409), { error: known, stage });
    } finally { clearTimeout(timer); }
  };
}

Deno.serve(createHandler(Deno.env.toObject()));
