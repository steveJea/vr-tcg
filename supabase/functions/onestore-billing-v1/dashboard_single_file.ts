// Generated from handler.mjs; JWT 검증: OFF (verify_jwt = false)로 배포하세요.
// 네이티브 앱이 로그인 JWT 대신 32바이트 nonce + 원스토어 서버 검증(developerPayload === nonce)으로 주문을 매칭합니다.
// ONE store IAP (SDK v21 / Server API v7) server-side receipt verification, idempotent grant, and consume.
// 네이티브 앱(OneStoreBillingActivity)은 로그인 JWT 대신 추측 불가 32바이트 nonce + 원스토어 서버 검증(developerPayload === nonce)으로 주문을 매칭한다.
// Supabase Edge Function 배포 시 JWT 검증: OFF (verify_jwt = false) 설정 필수.
export const STAGING = 'https://cuyqchmdcnsgzkwyclji.supabase.co';
const HOST = 'https://vr-tcg-staging.notcold.workers.dev';
export const PRODUCTION = 'https://htarwisgkkphutxxnuak.supabase.co';
const PROD_HOSTS = ['https://ag.violenceroyale.com', 'https://tcg.mbbs.kr', 'https://vr-tcg-prod.notcold.workers.dev'];
export const ONESTORE_SANDBOX_HOST = 'https://sbpp.onestore.net';
export const ONESTORE_PROD_HOST = 'https://iap-apis.onestore.net';

const SHOP_SKU = /^(gem_(100|500|1000|3000|55000)|pass_[123]|(prem|spec|sprem|sspec)_(10|25|45)|level_1|popup_(first|special))$/;
const TOKEN_RE = /^[^\s\u0000-\u001f\u007f]{1,2048}$/;
const NONCE_RE = /^[a-f0-9]{32,64}$/;
const RPC_ERRORS = [
  'onestore billing unavailable', 'invalid order', 'order not found', 'order already settled',
  'invalid token', 'invalid item', 'purchase token conflict', 'payment mismatch',
  'product unavailable', 'monthly limit', 'account limit', 'pass active',
];

function envKey(env, plural, legacy) {
  let keys;
  try { keys = JSON.parse(env[plural] || '{}'); } catch { return null; }
  return keys.default || Object.values(keys)[0] || env[legacy];
}

export function isOneStoreSandbox(env) {
  return String(env?.ONESTORE_SANDBOX || '').trim().toLowerCase() === 'true';
}

export function isAlreadyConsumedError(status, body) {
  if (status !== 409 && status !== 400) return false;
  const code = String(body?.error?.code || body?.code || '');
  if (code === 'InvalidConsumeState') return true;
  const text = JSON.stringify(body || '').toLowerCase();
  return text.includes('invalidconsumestate') || text.includes('already') && text.includes('consum');
}

export function createHandler(env, fetcher = fetch, timeoutMs = 12000) {
  const tokenCache = new Map(); // host -> { token, expiresAt, clientId }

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

      const service = envKey(env, 'SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
      if (!service) return reply(503, { ok: false, error: 'backend configuration' });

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
      const nonce = b.nonce;
      if (typeof purchaseToken !== 'string' || !TOKEN_RE.test(purchaseToken)) {
        return reply(400, { ok: false, error: 'invalid token' });
      }
      if (typeof productId !== 'string' || !SHOP_SKU.test(productId)) {
        return reply(400, { ok: false, error: 'invalid item' });
      }
      if (typeof nonce !== 'string' || !NONCE_RE.test(nonce)) {
        return reply(400, { ok: false, error: 'invalid order' });
      }

      const clientId = String(env.ONESTORE_CLIENT_ID || '').trim();
      const clientSecret = String(env.ONESTORE_CLIENT_SECRET || '').trim();
      if (!clientId || !clientSecret) {
        return reply(503, {
          ok: false,
          error: 'onestore billing credentials not configured',
          code: 'ONESTORE_CREDENTIALS_MISSING',
        });
      }

      const sandbox = isOneStoreSandbox(env);
      const osHost = sandbox ? ONESTORE_SANDBOX_HOST : ONESTORE_PROD_HOST;
      const request = (url, init) => fetcher(url, { ...init, signal: controller.signal });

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

      // 1) Obtain ONE store OAuth2 Access Token (client_credentials, cached per host)
      stage = 'onestore-oauth';
      const getAccessToken = async (forceRefresh = false) => {
        const cached = tokenCache.get(osHost);
        if (!forceRefresh && cached && cached.clientId === clientId && cached.expiresAt > Date.now() + 60000) {
          return cached.token;
        }
        const form = new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'client_credentials',
        });
        const tokenRes = await request(`${osHost}/v7/oauth/token`, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'x-market-code': 'MKT_ONE',
          },
          body: form.toString(),
        });
        const tokenBody = await tokenRes.json().catch(() => null);
        if (!tokenRes.ok || !tokenBody?.access_token) {
          return null;
        }
        const expiresSec = Number(tokenBody.expires_in) || 3600;
        tokenCache.set(osHost, {
          token: tokenBody.access_token,
          clientId,
          expiresAt: Date.now() + Math.max(60, expiresSec) * 1000,
        });
        return tokenBody.access_token;
      };

      let accessToken = await getAccessToken(false);
      if (!accessToken) {
        return reply(503, { ok: false, error: 'onestore oauth failed', stage });
      }

      const osHeaders = token => ({
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'x-market-code': 'MKT_ONE',
      });

      // 2) Verify purchase via ONE store Server API v7 getPurchaseDetails
      stage = 'onestore-verify';
      const baseApi = `${osHost}/v7/apps/${encodeURIComponent(clientId)}/purchases/inapp/products/${encodeURIComponent(productId)}/${encodeURIComponent(purchaseToken)}`;
      let getRes = await request(baseApi, { method: 'GET', headers: osHeaders(accessToken) });
      if (getRes.status === 401) {
        accessToken = await getAccessToken(true);
        if (!accessToken) return reply(503, { ok: false, error: 'onestore oauth failed', stage: 'onestore-oauth' });
        getRes = await request(baseApi, { method: 'GET', headers: osHeaders(accessToken) });
      }
      const purchase = await getRes.json().catch(() => null);
      if (getRes.status === 401 || getRes.status === 403) {
        return reply(503, { ok: false, error: 'onestore api unauthorized', stage });
      }
      if (getRes.status === 400 || getRes.status === 404) {
        return reply(409, { ok: false, error: 'invalid purchase receipt', stage });
      }
      if (!getRes.ok || !purchase || typeof purchase !== 'object') {
        return reply(503, { ok: false, error: 'onestore api unavailable', stage });
      }

      // purchaseState: 0 = 구매완료, 1 = 취소완료
      if (purchase.purchaseState === 1) {
        return reply(409, { ok: false, error: 'purchase canceled', purchaseState: 1 });
      }
      if (purchase.purchaseState !== 0) {
        return reply(409, { ok: false, error: 'payment not completed', purchaseState: purchase.purchaseState ?? null });
      }

      // developerPayload === nonce 검증 (주문 소유자 위변조 차단 핵심)
      if (typeof purchase.developerPayload !== 'string' || purchase.developerPayload.trim() !== nonce) {
        return reply(409, { ok: false, error: 'payment mismatch', stage });
      }
      // productId 일치 확인 (응답에 productId가 포함된 경우)
      if (typeof purchase.productId === 'string' && purchase.productId && purchase.productId !== productId) {
        return reply(409, { ok: false, error: 'payment mismatch', stage });
      }

      // 3) Idempotent grant via DB RPC (_onestore_billing_settle_v1)
      stage = 'settle';
      const receipt = await rpc('_onestore_billing_settle_v1', {
        p_nonce: nonce,
        p_token: purchaseToken,
        p_product: productId,
        p_purchase_id: typeof purchase.purchaseId === 'string' ? purchase.purchaseId : null,
        p_sandbox: sandbox,
        p_consumption_state: Number.isInteger(purchase.consumptionState) ? purchase.consumptionState : 0,
        p_raw: purchase,
      });

      // 4) Consume on ONE store Server API v7 so consumable products can be purchased again (3일 이내 미소비 시 자동 환불 방지)
      let consumed = Boolean(receipt?.consumed) || purchase.consumptionState === 1;
      if (receipt?.granted === true && !consumed) {
        stage = 'onestore-consume';
        try {
          const conRes = await request(`${baseApi}/consume`, {
            method: 'POST',
            headers: osHeaders(accessToken),
            body: JSON.stringify({ developerPayload: nonce }),
          });
          const conBody = conRes.status === 204 ? null : await conRes.json().catch(() => null);
          if (conRes.ok || isAlreadyConsumedError(conRes.status, conBody)) {
            consumed = true;
          }
        } catch {
          // Non-fatal: DB grant is already committed idempotently; client fallback/recovery can retry consume.
        }
      }
      if (consumed && receipt?.consumed !== true) {
        try { await rpc('_onestore_billing_mark_consumed_v1', { p_token: purchaseToken }); } catch {}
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
      const status = error.startsWith('payment sql') || error.startsWith('payment database') ? 503 : 409;
      return reply(status, { ok: false, error, stage });
    } finally {
      clearTimeout(timer);
    }
  };
}

Deno.serve(createHandler(Deno.env.toObject()));
