import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  createHandler,
  STAGING,
  PRODUCTION,
  ONESTORE_SANDBOX_HOST,
  ONESTORE_PROD_HOST,
  isOneStoreSandbox,
  isAlreadyConsumedError,
} from '../supabase/functions/onestore-billing-v1/handler.mjs';

const ORIGIN = 'https://vr-tcg-staging.notcold.workers.dev';
const NONCE_A = 'a'.repeat(64);
const NONCE_B = 'b'.repeat(64);

const makeReq = (body, origin = ORIGIN) => new Request('https://fn.local/onestore-billing-v1', {
  method: 'POST',
  headers: {
    ...(origin ? { origin } : {}),
    'content-type': 'application/json',
    apikey: 'sb_publishable_test_key',
  },
  body: JSON.stringify(body),
});

const jsonRes = (status, data) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json' },
});

const baseEnv = {
  SUPABASE_URL: STAGING,
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  ONESTORE_CLIENT_ID: '0001015397',
  ONESTORE_CLIENT_SECRET: 'test-secret',
  ONESTORE_SANDBOX: 'true',
};

// 1) Sandbox flag helper & already-consumed helper
assert.equal(isOneStoreSandbox({ ONESTORE_SANDBOX: 'true' }), true);
assert.equal(isOneStoreSandbox({ ONESTORE_SANDBOX: 'TRUE' }), true);
assert.equal(isOneStoreSandbox({ ONESTORE_SANDBOX: 'false' }), false);
assert.equal(isOneStoreSandbox({}), false);
assert.equal(isAlreadyConsumedError(409, { error: { code: 'InvalidConsumeState' } }), true);
assert.equal(isAlreadyConsumedError(500, { error: { code: 'InvalidConsumeState' } }), false);

// 2) Missing ONESTORE credentials returns 503 ONESTORE_CREDENTIALS_MISSING
{
  const h = createHandler({ SUPABASE_URL: STAGING, SUPABASE_SERVICE_ROLE_KEY: 'service-key' }, async () => {
    throw Error('unexpected fetch');
  });
  const res = await h(makeReq({ purchaseToken: 'SANDBOXT000120004476', productId: 'gem_100', nonce: NONCE_A }));
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.code, 'ONESTORE_CREDENTIALS_MISSING');
}

// 3) Invalid inputs return 400
{
  const h = createHandler(baseEnv, async () => { throw Error('unexpected fetch'); });
  const r1 = await h(makeReq({ purchaseToken: '', productId: 'gem_100', nonce: NONCE_A }));
  assert.equal(r1.status, 400);
  const r2 = await h(makeReq({ purchaseToken: 'tok_1', productId: 'unknown_sku', nonce: NONCE_A }));
  assert.equal(r2.status, 400);
  const r3 = await h(makeReq({ purchaseToken: 'tok_1', productId: 'gem_100', nonce: 'short' }));
  assert.equal(r3.status, 400);
}

// 4) Happy path (no user JWT required, sandbox host, OAuth -> getPurchaseDetails -> settle -> consume -> mark_consumed)
{
  const calls = [];
  const settled = new Map();
  const fetcher = async (url, init) => {
    calls.push({ url, method: init?.method || 'GET', body: init?.body });
    if (url === `${ONESTORE_SANDBOX_HOST}/v7/oauth/token`) {
      assert.equal(init.method, 'POST');
      assert.ok(String(init.body).includes('grant_type=client_credentials'));
      return jsonRes(200, { access_token: 'os_tok_1', expires_in: 3600 });
    }
    if (url === `${ONESTORE_SANDBOX_HOST}/v7/apps/0001015397/purchases/inapp/products/gem_100/SANDBOXT000120004476`) {
      return jsonRes(200, {
        purchaseState: 0,
        consumptionState: 0,
        acknowledgeState: 0,
        developerPayload: NONCE_A,
        purchaseId: 'SANDBOX3000000001',
        purchaseTime: 1790000000000,
        quantity: 1,
      });
    }
    if (url.endsWith('/rest/v1/rpc/_onestore_billing_settle_v1')) {
      const arg = JSON.parse(init.body);
      assert.equal(arg.p_nonce, NONCE_A);
      assert.equal(arg.p_token, 'SANDBOXT000120004476');
      assert.equal(arg.p_product, 'gem_100');
      assert.equal(arg.p_sandbox, true);
      if (settled.has(arg.p_token)) {
        return jsonRes(200, { ...settled.get(arg.p_token), duplicate: true, consumed: true });
      }
      const rec = { ok: true, provider: 'onestore', orderNonce: NONCE_A, sku: 'gem_100', granted: true, firstBonus: true, consumed: false };
      settled.set(arg.p_token, rec);
      return jsonRes(200, rec);
    }
    if (url === `${ONESTORE_SANDBOX_HOST}/v7/apps/0001015397/purchases/inapp/products/gem_100/SANDBOXT000120004476/consume`) {
      assert.equal(init.method, 'POST');
      return jsonRes(200, { code: 'Success', message: 'OK' });
    }
    if (url.endsWith('/rest/v1/rpc/_onestore_billing_mark_consumed_v1')) {
      return jsonRes(200, { ok: true, consumed: true });
    }
    throw Error('unexpected fetch: ' + url);
  };

  const h = createHandler(baseEnv, fetcher);
  // Native app calls without Origin header
  const res1 = await h(makeReq({ purchaseToken: 'SANDBOXT000120004476', productId: 'gem_100', nonce: NONCE_A }, null));
  assert.equal(res1.status, 200);
  const b1 = await res1.json();
  assert.equal(b1.ok, true);
  assert.equal(b1.granted, true);
  assert.equal(b1.consumed, true);
  assert.equal(b1.firstBonus, true);
  assert.ok(calls.some(c => c.url.endsWith('/consume')));

  // Idempotent replay: cached OAuth token reused, duplicate=true, no second consume
  const beforeLen = calls.length;
  const res2 = await h(makeReq({ purchaseToken: 'SANDBOXT000120004476', productId: 'gem_100', nonce: NONCE_A }, null));
  assert.equal(res2.status, 200);
  const b2 = await res2.json();
  assert.equal(b2.duplicate, true);
  assert.equal(b2.consumed, true);
  const afterCalls = calls.slice(beforeLen);
  assert.equal(afterCalls.some(c => c.url.endsWith('/v7/oauth/token')), false, 'OAuth token should be cached');
  assert.equal(afterCalls.some(c => c.url.endsWith('/consume')), false, 'already consumed should not re-consume');
}

// 5) Production host routing (ONESTORE_SANDBOX not true -> https://iap-apis.onestore.net)
{
  let seenHost = '';
  const fetcher = async (url) => {
    if (url.includes('/v7/oauth/token')) {
      seenHost = new URL(url).origin;
      return jsonRes(200, { access_token: 'prod_tok', expires_in: 3600 });
    }
    if (url.includes('/purchases/inapp/products/')) {
      return jsonRes(200, { purchaseState: 0, consumptionState: 1, developerPayload: NONCE_B, purchaseId: 'OS999' });
    }
    if (url.endsWith('/rest/v1/rpc/_onestore_billing_settle_v1')) {
      return jsonRes(200, { ok: true, granted: true, consumed: true });
    }
    throw Error('unexpected fetch: ' + url);
  };
  const h = createHandler({ ...baseEnv, SUPABASE_URL: PRODUCTION, ONESTORE_SANDBOX: 'false' }, fetcher);
  const res = await h(makeReq({ purchaseToken: 'PRODTOK12345', productId: 'gem_500', nonce: NONCE_B }, 'https://ag.violenceroyale.com'));
  assert.equal(res.status, 200);
  assert.equal(seenHost, ONESTORE_PROD_HOST);
}

// 6) Canceled purchase (purchaseState=1) returns 409 purchase canceled
{
  const fetcher = async url => {
    if (url.includes('/v7/oauth/token')) return jsonRes(200, { access_token: 't', expires_in: 3600 });
    return jsonRes(200, { purchaseState: 1, consumptionState: 0, developerPayload: NONCE_A });
  };
  const h = createHandler(baseEnv, fetcher);
  const res = await h(makeReq({ purchaseToken: 'tok_cancel', productId: 'gem_100', nonce: NONCE_A }));
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error, 'purchase canceled');
}

// 7) developerPayload mismatch returns 409 payment mismatch
{
  const fetcher = async url => {
    if (url.includes('/v7/oauth/token')) return jsonRes(200, { access_token: 't', expires_in: 3600 });
    return jsonRes(200, { purchaseState: 0, consumptionState: 0, developerPayload: NONCE_B });
  };
  const h = createHandler(baseEnv, fetcher);
  const res = await h(makeReq({ purchaseToken: 'tok_mismatch', productId: 'gem_100', nonce: NONCE_A }));
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error, 'payment mismatch');
}

// 8) 401 on getPurchaseDetails triggers OAuth token refresh and succeeds
{
  let tokenCount = 0;
  let verifyCount = 0;
  const fetcher = async url => {
    if (url.includes('/v7/oauth/token')) {
      tokenCount += 1;
      return jsonRes(200, { access_token: `tok_${tokenCount}`, expires_in: 3600 });
    }
    if (url.endsWith('/consume')) return jsonRes(409, { error: { code: 'InvalidConsumeState' } });
    if (url.includes('/purchases/inapp/products/')) {
      verifyCount += 1;
      if (verifyCount === 1) return jsonRes(401, { error: { code: 'AccessTokenExpired' } });
      return jsonRes(200, { purchaseState: 0, consumptionState: 0, developerPayload: NONCE_A, purchaseId: 'P1' });
    }
    if (url.endsWith('/rest/v1/rpc/_onestore_billing_settle_v1')) {
      return jsonRes(200, { ok: true, granted: true, consumed: false });
    }
    if (url.endsWith('/rest/v1/rpc/_onestore_billing_mark_consumed_v1')) {
      return jsonRes(200, { ok: true, consumed: true });
    }
    throw Error('unexpected fetch: ' + url);
  };
  const h = createHandler(baseEnv, fetcher);
  const res = await h(makeReq({ purchaseToken: 'tok_refresh', productId: 'gem_100', nonce: NONCE_A }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.consumed, true);
  assert.equal(tokenCount, 2);
  assert.equal(verifyCount, 2);
}

// 9) Dashboard single file parity, JWT OFF notice, SQL guards, and forbidden terms check
{
  const dash = await readFile(new URL('../supabase/functions/onestore-billing-v1/dashboard_single_file.ts', import.meta.url), 'utf8');
  assert.ok(dash.includes('JWT 검증: OFF'), 'dashboard_single_file.ts must document JWT 검증: OFF');
  const stgSql = await readFile(new URL('../supabase/onestore_billing_staging.sql', import.meta.url), 'utf8');
  const prdSql = await readFile(new URL('../supabase/onestore_billing_production.sql', import.meta.url), 'utf8');
  assert.ok(stgSql.includes('7703759698107299042'));
  assert.ok(prdSql.includes('7692130048193495360'));
  for (const sql of [stgSql, prdSql]) {
    for (const sym of [
      'public.onestore_orders',
      'public.onestore_purchases',
      'public.onestore_billing_create_order_v1',
      'public.onestore_billing_order_status_v1',
      'public._onestore_billing_settle_v1',
      'public._onestore_billing_mark_consumed_v1',
    ]) {
      assert.ok(sql.includes(sym), `SQL missing ${sym}`);
    }
    assert.equal(/인재|영입/.test(sql), false, 'Forbidden terms must not appear in SQL');
  }
  const webJs = await readFile(new URL('../js/onestore-billing.js', import.meta.url), 'utf8');
  assert.equal(/인재|영입/.test(webJs), false, 'Forbidden terms must not appear in js/onestore-billing.js');
}


// 10) 원스토어 모드 우선: 구글 플레이 결제로 폴백하지 않음, 최초 진입 인라인 저장, 로그인 리다이렉트 유지
{
  const shop = await readFile(new URL('../js/shop.js', import.meta.url), 'utf8');
  assert.ok(shop.includes('const playPay = () => !oneStoreMode() &&'), 'playPay must be disabled in onestore mode');
  assert.ok(shop.includes('const oneStorePay = () => oneStoreMode() &&'), 'oneStorePay must not depend on play detection');
  assert.ok(!/oneStorePay = \(\) => !playPay\(\)/.test(shop), 'old play-priority condition must be gone');
  const one = await readFile(new URL('../js/onestore-billing.js', import.meta.url), 'utf8');
  const avail = one.slice(one.indexOf('function isAvailable'), one.indexOf('function isAvailable') + 120);
  assert.ok(!avail.includes('VRPlayBilling'), 'onestore availability must not depend on play billing');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const at = html.indexOf("sessionStorage.setItem('vr_market','onestore')");
  assert.ok(at > 0 && at < html.indexOf('js/onestore-billing.js'), 'early market capture must precede modules');
  const cloud = await readFile(new URL('../js/cloud.js', import.meta.url), 'utf8');
  assert.ok(cloud.includes("REDIRECT_BASE + '?market=onestore'"), 'OAuth redirect must keep market=onestore');
  console.log('onestore market priority checks OK');
}

console.log('OneStore billing unit tests passed (9/9 + market priority)');
