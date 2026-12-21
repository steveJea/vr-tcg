import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  createHandler,
  STAGING,
  DEFAULT_PACKAGE,
  signServiceAccountJwt,
  isAlreadyConsumedError,
} from '../supabase/functions/play-billing-v1/handler.mjs';

const ORIGIN = 'https://vr-tcg-staging.notcold.workers.dev';

// Generate a real ephemeral RSA-2048 PKCS#8 key for RS256 WebCrypto JWT verification
const kp = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
let bin = '';
for (const b of pkcs8) bin += String.fromCharCode(b);
const pem = '-----BEGIN PRIVATE KEY-----\n' + btoa(bin).match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n';
const SA_JSON = JSON.stringify({
  client_email: 'play-billing@entincode.iam.gserviceaccount.com',
  private_key: pem,
  token_uri: 'https://oauth2.googleapis.com/token',
});

// 1) RS256 JWT signature verifies with public key
{
  const jwt = await signServiceAccountJwt(JSON.parse(SA_JSON), 1700000000);
  const [h, p, s] = jwt.split('.');
  assert.ok(h && p && s);
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
  assert.equal(payload.iss, 'play-billing@entincode.iam.gserviceaccount.com');
  assert.equal(payload.scope, 'https://www.googleapis.com/auth/androidpublisher');
  assert.equal(payload.exp - payload.iat, 3600);
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    kp.publicKey,
    Buffer.from(s, 'base64url'),
    new TextEncoder().encode(`${h}.${p}`),
  );
  assert.equal(ok, true, 'RS256 signature must verify');
}

const makeReq = (body, auth = 'Bearer user-jwt') => new Request('https://fn.local/play-billing-v1', {
  method: 'POST',
  headers: {
    origin: ORIGIN,
    'content-type': 'application/json',
    ...(auth ? { authorization: auth } : {}),
  },
  body: JSON.stringify(body),
});

const baseEnv = {
  SUPABASE_URL: STAGING,
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
};

const jsonRes = (status, data) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json' },
});

// 2) Missing GOOGLE_PLAY_SERVICE_ACCOUNT_JSON returns clear 503 error
{
  const fetcher = async url => {
    if (url.endsWith('/auth/v1/user')) return jsonRes(200, { id: '00000000-0000-4000-8000-000000000001' });
    throw Error('unexpected fetch: ' + url);
  };
  const h = createHandler(baseEnv, fetcher);
  const res = await h(makeReq({ purchaseToken: 'tok_abc123', productId: 'gem_100' }));
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.code, 'GOOGLE_PLAY_SERVICE_ACCOUNT_MISSING');
}

// 3) Happy path: OAuth -> purchases.products.get (purchaseState=0) -> _play_billing_settle_v1 -> consume -> mark_consumed
{
  const calls = [];
  const settled = new Map();
  const fetcher = async (url, init) => {
    calls.push({ url, method: init?.method || 'GET' });
    if (url.endsWith('/auth/v1/user')) return jsonRes(200, { id: '00000000-0000-4000-8000-000000000001' });
    if (url === 'https://oauth2.googleapis.com/token') return jsonRes(200, { access_token: 'ya29.test', expires_in: 3600 });
    if (url.includes('/purchases/products/gem_100/tokens/tok_long_123') && !url.endsWith(':consume')) {
      return jsonRes(200, { purchaseState: 0, consumptionState: 0, acknowledgementState: 0, orderId: 'GPA.1234-5678', purchaseType: 0 });
    }
    if (url.endsWith('/rest/v1/rpc/_play_billing_settle_v1')) {
      const b = JSON.parse(init.body);
      const dup = settled.has(b.p_token);
      if (!dup) settled.set(b.p_token, { ok: true, provider: 'google_play', orderId: 'vrp_' + 'a'.repeat(32), sku: b.p_product, granted: true, mailed: true, firstBonus: true, duplicate: false, consumed: false });
      return jsonRes(200, { ...settled.get(b.p_token), duplicate: dup });
    }
    if (url.endsWith(':consume')) return new Response(null, { status: 204 });
    if (url.endsWith('/rest/v1/rpc/_play_billing_mark_consumed_v1')) {
      const b = JSON.parse(init.body);
      if (settled.has(b.p_token)) settled.get(b.p_token).consumed = true;
      return jsonRes(200, { ok: true, consumed: true });
    }
    throw Error('unexpected fetch: ' + url);
  };
  const h = createHandler({ ...baseEnv, GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: SA_JSON }, fetcher);
  const res1 = await h(makeReq({ purchaseToken: 'tok_long_123', productId: 'gem_100', packageName: DEFAULT_PACKAGE }));
  assert.equal(res1.status, 200);
  const d1 = await res1.json();
  assert.equal(d1.ok, true);
  assert.equal(d1.granted, true);
  assert.equal(d1.consumed, true);
  assert.equal(d1.duplicate, false);

  // Idempotent retry with same purchaseToken must not double-grant and skips re-consume
  const res2 = await h(makeReq({ purchaseToken: 'tok_long_123', productId: 'gem_100' }));
  assert.equal(res2.status, 200);
  const d2 = await res2.json();
  assert.equal(d2.duplicate, true);
  assert.equal(d2.consumed, true);
  assert.equal(calls.filter(c => c.url.endsWith(':consume')).length, 1);
  assert.equal(calls.filter(c => c.url === 'https://oauth2.googleapis.com/token').length, 1, 'access token should be cached');
}

// 4) Pending / Canceled purchaseState rejected with 409
{
  for (const [state, expectedErr] of [[2, 'purchase pending'], [1, 'purchase canceled']]) {
    const fetcher = async url => {
      if (url.endsWith('/auth/v1/user')) return jsonRes(200, { id: '00000000-0000-4000-8000-000000000001' });
      if (url === 'https://oauth2.googleapis.com/token') return jsonRes(200, { access_token: 'ya29.test', expires_in: 3600 });
      return jsonRes(200, { purchaseState: state, consumptionState: 0 });
    };
    const h = createHandler({ ...baseEnv, GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: SA_JSON }, fetcher);
    const res = await h(makeReq({ purchaseToken: 'tok_state_' + state, productId: 'pass_1' }));
    assert.equal(res.status, 409);
    const d = await res.json();
    assert.equal(d.error, expectedErr);
  }
}

// 5) Already-consumed error helper
assert.equal(isAlreadyConsumedError(410, {}), true);
assert.equal(isAlreadyConsumedError(400, { error: { message: 'The item is already consumed.' } }), true);
assert.equal(isAlreadyConsumedError(500, {}), false);

// 6) SQL security & idempotency static checks
{
  const sql = await readFile(new URL('../supabase/play_billing_staging.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public.play_orders/);
  assert.match(sql, /create table if not exists public.google_play_purchases/);
  assert.match(sql, /purchase_token text primary key/);
  assert.match(sql, /revoke all on function[\s\S]*_play_billing_settle_v1[\s\S]*from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function[\s\S]*_play_billing_settle_v1[\s\S]*to service_role/i);
  assert.doesNotMatch(sql, /인재|영입/);
}

// 7) Frontend terminology & Play TWA isolation checks
{
  const pb = await readFile(new URL('../js/play-billing.js', import.meta.url), 'utf8');
  assert.match(pb, /getDigitalGoodsService/);
  assert.ok(pb.includes('https://play.google.com/billing'));
  assert.match(pb, /listPurchases/);
  assert.match(pb, /play-billing-v1/);
  assert.doesNotMatch(pb, /인재|영입/);
}

console.log('Play billing tests OK');
