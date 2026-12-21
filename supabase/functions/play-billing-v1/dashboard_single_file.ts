// Generated from handler.mjs; JWT verification ON.
// Google Play Billing (TWA Digital Goods API) server-side receipt verification, idempotent grant, and consume.
export const STAGING = 'https://cuyqchmdcnsgzkwyclji.supabase.co';
const HOST = 'https://vr-tcg-staging.notcold.workers.dev';
export const PRODUCTION = 'https://htarwisgkkphutxxnuak.supabase.co';
const PROD_HOSTS = ['https://ag.violenceroyale.com', 'https://tcg.mbbs.kr', 'https://vr-tcg-prod.notcold.workers.dev'];
export const DEFAULT_PACKAGE = 'kr.co.entincode.abyssgate';
export const ANDROID_PUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const SHOP_SKU = /^(gem_(100|500|1000|3000|55000)|pass_[123]|(prem|spec|sprem|sspec)_(10|25|45)|level_1|popup_(first|special))$/;
const TOKEN_RE = /^[^\s\u0000-\u001f\u007f]{1,2048}$/;
const RPC_ERRORS = [
  'play billing unavailable', 'login required', 'invalid token', 'invalid item',
  'payment not completed', 'purchase token conflict', 'payment mismatch',
  'product unavailable', 'monthly limit', 'account limit', 'pass active',
];

function envKey(env, plural, legacy) {
  let keys;
  try { keys = JSON.parse(env[plural] || '{}'); } catch { return null; }
  return keys.default || Object.values(keys)[0] || env[legacy];
}

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function pemToDer(pem) {
  const normalized = String(pem || '').replace(/\\n/g, '\n');
  const body = normalized
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (!body) throw Error('invalid service account private key');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function parseServiceAccount(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (typeof parsed.client_email !== 'string' || !parsed.client_email.includes('@')) return null;
  if (typeof parsed.private_key !== 'string' || !parsed.private_key.includes('PRIVATE KEY')) return null;
  return {
    client_email: parsed.client_email.trim(),
    private_key: parsed.private_key,
    token_uri: typeof parsed.token_uri === 'string' && /^https:\/\//.test(parsed.token_uri)
      ? parsed.token_uri
      : 'https://oauth2.googleapis.com/token',
  };
}

export async function signServiceAccountJwt(sa, nowSec = Math.floor(Date.now() / 1000)) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    iss: sa.client_email,
    scope: ANDROID_PUBLISHER_SCOPE,
    aud: sa.token_uri,
    iat: nowSec,
    exp: nowSec + 3600,
  }));
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

export function isAlreadyConsumedError(status, body) {
  if (status === 410) return true;
  if (status !== 400 && status !== 409) return false;
  const text = JSON.stringify(body || '').toLowerCase();
  return text.includes('already consumed') || text.includes('not owned') || text.includes('invalid_state') || text.includes('consumed');
}

export function createHandler(env, fetcher = fetch, timeoutMs = 12000) {
  let cachedToken = null; // { token, expiresAt, email }

  return async req => {
    const origin = req.headers.get('origin');
    const prod = env.SUPABASE_URL === PRODUCTION;
    const DB = prod ? PRODUCTION : STAGING;
    const originOk = !origin || (prod ? PROD_HOSTS.includes(origin) : origin === HOST);
    const cors = {
      'access-control-allow-origin': origin && originOk && prod ? origin : HOST,
      'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
      'access-control-allow-methods': 'POST, OPTIONS',
      vary: 'Origin',
    };
    const reply = (status, body) => new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' },
    });

    if (!originOk) return reply(403, { ok: false, error: 'origin not allowed' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return reply(405, { ok: false, error: 'POST required' });

    const controller = new AbortController();
    let timer;
    let stage = 'request';

    const work = async () => {
      if (env.SUPABASE_URL !== STAGING && !prod) return reply(503, { ok: false, error: 'staging only' });

      const pub = envKey(env, 'SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
      const service = envKey(env, 'SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
      if (!pub || !service) return reply(503, { ok: false, error: 'backend configuration' });

      if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) {
        return reply(400, { ok: false, error: 'invalid request' });
      }
      const reader = req.body?.getReader();
      if (!reader) return reply(400, { ok: false, error: 'invalid request' });
      let size = 0;
      const parts = [];
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 8192) {
          await reader.cancel();
          return reply(413, { ok: false, error: 'invalid request' });
        }
        parts.push(value);
      }
      const bytes = new Uint8Array(size);
      let at = 0;
      for (const p of parts) { bytes.set(p, at); at += p.length; }
      let b;
      try { b = JSON.parse(new TextDecoder().decode(bytes)); } catch { return reply(400, { ok: false, error: 'invalid request' }); }
      if (!b || typeof b !== 'object' || Array.isArray(b)) return reply(400, { ok: false, error: 'invalid request' });

      // Validate input payload
      const purchaseToken = b.purchaseToken;
      const productId = b.productId;
      const allowedPkg = (typeof env.GOOGLE_PLAY_PACKAGE_NAME === 'string' && env.GOOGLE_PLAY_PACKAGE_NAME.trim())
        ? env.GOOGLE_PLAY_PACKAGE_NAME.trim()
        : DEFAULT_PACKAGE;
      const packageName = b.packageName == null || b.packageName === '' ? allowedPkg : b.packageName;

      if (typeof productId !== 'string' || !SHOP_SKU.test(productId)) {
        return reply(400, { ok: false, error: 'invalid productId' });
      }
      if (typeof purchaseToken !== 'string' || !TOKEN_RE.test(purchaseToken)) {
        return reply(400, { ok: false, error: 'invalid purchaseToken' });
      }
      if (typeof packageName !== 'string' || packageName !== allowedPkg) {
        return reply(400, { ok: false, error: 'invalid packageName' });
      }

      // Authenticate caller JWT with Supabase Auth
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+$/.test(auth)) return reply(401, { ok: false, error: 'login required' });

      const request = (url, init = {}) => fetcher(url, { ...init, signal: controller.signal });
      stage = 'auth';
      const ur = await request(`${DB}/auth/v1/user`, { headers: { authorization: auth, apikey: pub } });
      if (ur.status === 401 || ur.status === 403) return reply(401, { ok: false, error: 'login required' });
      if (!ur.ok) return reply(503, { ok: false, error: 'payment gateway authentication' });
      const user = await ur.json().catch(() => null);
      if (!user?.id) return reply(401, { ok: false, error: 'login required' });

      // Verify Google Service Account secret is configured
      stage = 'config';
      const sa = parseServiceAccount(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
      if (!sa) {
        return reply(503, {
          ok: false,
          error: 'play billing service account not configured',
          code: 'GOOGLE_PLAY_SERVICE_ACCOUNT_MISSING',
        });
      }

      const rpc = async (name, body) => {
        const res = await request(`${DB}/rest/v1/rpc/${name}`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${service}`,
            apikey: service,
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const msg = data?.message || '';
          const code = data?.code || '';
          if (res.status === 404 || code === 'PGRST202' || code === '42883') throw Error('payment sql required');
          if (code === '42501') throw Error('payment database permissions');
          if (res.status >= 500) throw Error('payment database unavailable');
          throw Error(RPC_ERRORS.find(x => msg.includes(x)) || 'payment confirmation pending');
        }
        return data;
      };

      // 1) Obtain Google OAuth2 Access Token via RS256 Service Account JWT
      stage = 'google-oauth';
      let accessToken;
      if (cachedToken && cachedToken.email === sa.client_email && cachedToken.expiresAt > Date.now() + 60000) {
        accessToken = cachedToken.token;
      } else {
        const assertion = await signServiceAccountJwt(sa);
        const tokenRes = await request(sa.token_uri, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion,
          }).toString(),
        });
        const tokenJson = await tokenRes.json().catch(() => null);
        if (!tokenRes.ok || typeof tokenJson?.access_token !== 'string') {
          return reply(503, { ok: false, error: 'google oauth failed', stage });
        }
        const expiresIn = Number(tokenJson.expires_in) || 3600;
        accessToken = tokenJson.access_token;
        cachedToken = { token: accessToken, expiresAt: Date.now() + expiresIn * 1000, email: sa.client_email };
      }

      const googleHeaders = {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      };

      // 2) Verify receipt via Google Play Developer API purchases.products.get
      stage = 'google-verify';
      const baseApi = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const getRes = await request(baseApi, { method: 'GET', headers: googleHeaders });
      const purchase = await getRes.json().catch(() => null);
      if (getRes.status === 401 || getRes.status === 403) {
        cachedToken = null;
        return reply(503, { ok: false, error: 'google play api unauthorized', stage });
      }
      if (getRes.status === 404 || getRes.status === 400) {
        return reply(409, { ok: false, error: 'invalid purchase receipt', stage });
      }
      if (!getRes.ok || !purchase || typeof purchase !== 'object') {
        return reply(503, { ok: false, error: 'google play api unavailable', stage });
      }

      // purchaseState: 0 = Purchased, 1 = Canceled, 2 = Pending
      if (purchase.purchaseState === 2) {
        return reply(409, { ok: false, error: 'purchase pending', purchaseState: 2 });
      }
      if (purchase.purchaseState === 1) {
        return reply(409, { ok: false, error: 'purchase canceled', purchaseState: 1 });
      }
      if (purchase.purchaseState !== 0) {
        return reply(409, { ok: false, error: 'payment not completed', purchaseState: purchase.purchaseState ?? null });
      }

      // 3) Idempotent grant via DB RPC (_play_billing_settle_v1)
      stage = 'settle';
      const receipt = await rpc('_play_billing_settle_v1', {
        p_uid: user.id,
        p_token: purchaseToken,
        p_product: productId,
        p_package: packageName,
        p_play_order_id: typeof purchase.orderId === 'string' ? purchase.orderId : null,
        p_purchase_state: purchase.purchaseState,
        p_consumption_state: Number.isInteger(purchase.consumptionState) ? purchase.consumptionState : 0,
        p_ack_state: Number.isInteger(purchase.acknowledgementState) ? purchase.acknowledgementState : 0,
        p_purchase_type: Number.isInteger(purchase.purchaseType) ? purchase.purchaseType : null,
        p_raw: purchase,
      });

      // 4) Consume on Google Play so consumable products can be purchased again
      let consumed = Boolean(receipt?.consumed) || purchase.consumptionState === 1;
      if (receipt?.granted === true && !consumed) {
        stage = 'google-consume';
        try {
          const conRes = await request(`${baseApi}:consume`, { method: 'POST', headers: googleHeaders });
          const conBody = conRes.status === 204 ? null : await conRes.json().catch(() => null);
          if (conRes.ok || isAlreadyConsumedError(conRes.status, conBody)) {
            consumed = true;
          }
        } catch {
          // Non-fatal: DB grant is already committed idempotently; client/recovery can retry consume.
        }
      }
      if (consumed && receipt?.consumed !== true) {
        try { await rpc('_play_billing_mark_consumed_v1', { p_token: purchaseToken }); } catch {}
      }

      return reply(200, { ...receipt, consumed });
    };

    try {
      return await Promise.race([
        work(),
        new Promise((_, reject) => {
          timer = setTimeout(() => { controller.abort(); reject(Error('timeout')); }, timeoutMs);
        }),
      ]);
    } catch (e) {
      const allowed = [...RPC_ERRORS, 'payment sql required', 'payment database permissions', 'payment database unavailable'];
      const error = allowed.includes(e?.message) ? e.message : 'payment confirmation pending';
      const status = error === 'login required' ? 401
        : error.startsWith('payment sql') || error.startsWith('payment database') ? 503
        : 409;
      return reply(status, { ok: false, error, stage });
    } finally {
      clearTimeout(timer);
    }
  };
}

Deno.serve(createHandler(Deno.env.toObject()));
