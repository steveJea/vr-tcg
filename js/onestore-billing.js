// ONE store IAP (SDK v21) bridge for Chrome TWA via intent://pay and intent://recover
const STORAGE_MARKET_KEY = 'vr_market';
const STORAGE_PENDING_KEY = 'vr_onestore_pending_order';
const PACKAGE_NAME = 'kr.co.entincode.abyssgate';
const INTENT_SCHEME = 'abyssgate-onestore';
const NONCE_TTL_MS = 20 * 60 * 1000;
const POLL_INTERVAL_MS = 1200;
const POLL_MAX_MS = 15000;

const ERR = {
  'onestore billing credentials not configured': '원스토어 결제 서버 설정을 확인해 주세요',
  'purchase canceled': '결제를 취소했어요',
  'invalid purchase receipt': '결제 영수증을 확인하지 못했어요',
  'purchase token conflict': '다른 계정으로 처리된 결제예요',
  'payment mismatch': '결제 정보가 맞지 않아요',
  'product unavailable': '지금은 구매할 수 없는 상품이에요',
  'monthly limit': '이번 달 구매 횟수를 다 썼어요',
  'account limit': '계정당 1번만 살 수 있어요',
  'pass active': '이 패스는 이용 중이에요',
  'login required': '로그인이 필요해요',
  'order not found': '주문 정보를 찾지 못했어요',
  'payment sql required': '결제 DB 설정을 확인해 주세요',
};

const preparedNonces = new Map(); // sku -> { nonce, at }
const preparing = new Map(); // sku -> Promise<string|null>
const listeners = new Set();
let pollingTimer = null;
let pollingNonce = null;

function errMsg(code) {
  const s = String(code || '');
  const known = ERR[s] || Object.entries(ERR).find(([k]) => s.includes(k))?.[1];
  if (known) return known;
  const tag = s.replace(/[^A-Za-z0-9:_\- ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48).trim();
  return tag ? '결제를 완료하지 못했어요 (' + tag + ')' : '결제를 완료하지 못했어요';
}

function detectMarket() {
  try {
    const params = new URLSearchParams(window.location?.search || '');
    const m = (params.get('market') || '').trim().toLowerCase();
    if (m === 'onestore') {
      try { sessionStorage.setItem(STORAGE_MARKET_KEY, 'onestore'); } catch {}
      return true;
    }
    if (m && m !== 'onestore') {
      try { sessionStorage.removeItem(STORAGE_MARKET_KEY); } catch {}
      return false;
    }
    return sessionStorage.getItem(STORAGE_MARKET_KEY) === 'onestore';
  } catch {
    return false;
  }
}

// 원스토어 앱 여부. 구글 플레이 결제 감지 결과와 무관하게 market=onestore 만 본다.
function isOneStore() {
  return detectMarket();
}

function isAvailable() {
  return isOneStore();
}

function buildPayIntentUrl(sku, nonce) {
  const q = `sku=${encodeURIComponent(sku)}&nonce=${encodeURIComponent(nonce)}`;
  return `intent://pay?${q}#Intent;scheme=${INTENT_SCHEME};package=${PACKAGE_NAME};end`;
}

function buildRecoverIntentUrl() {
  return `intent://recover#Intent;scheme=${INTENT_SCHEME};package=${PACKAGE_NAME};end`;
}

function savePending(order) {
  try {
    if (!order) sessionStorage.removeItem(STORAGE_PENDING_KEY);
    else sessionStorage.setItem(STORAGE_PENDING_KEY, JSON.stringify(order));
  } catch {}
}

function loadPending() {
  try {
    const raw = sessionStorage.getItem(STORAGE_PENDING_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj.nonce !== 'string' || typeof obj.sku !== 'string') return null;
    if (Date.now() - Number(obj.at || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(STORAGE_PENDING_KEY);
      return null;
    }
    return obj;
  } catch {
    return null;
  }
}

async function createOrderNonce(sku) {
  const c = window.VRCloud;
  const sb = c?.sb;
  if (!sb || !c?.user) throw Error('login required');
  const { data, error } = await sb.rpc('onestore_billing_create_order_v1', { p_product: sku });
  if (error) throw Error(error.message || 'order create failed');
  if (!data?.ok || !data?.nonce) throw Error('order create failed');
  return data.nonce;
}

function getFreshPreparedNonce(sku) {
  const entry = preparedNonces.get(sku);
  if (!entry) return null;
  if (Date.now() - entry.at > NONCE_TTL_MS) {
    preparedNonces.delete(sku);
    return null;
  }
  return entry.nonce;
}

async function prepareOne(sku) {
  if (!sku || !isAvailable() || !window.VRCloud?.user) return null;
  const existing = getFreshPreparedNonce(sku);
  if (existing) return existing;
  if (preparing.has(sku)) return preparing.get(sku);
  const p = (async () => {
    try {
      const nonce = await createOrderNonce(sku);
      preparedNonces.set(sku, { nonce, at: Date.now() });
      return nonce;
    } catch {
      return null;
    } finally {
      preparing.delete(sku);
    }
  })();
  preparing.set(sku, p);
  return p;
}

async function prepareOrders(skus) {
  if (!isAvailable() || !Array.isArray(skus) || !skus.length || !window.VRCloud?.user) return;
  const unique = [...new Set(skus.filter(s => typeof s === 'string' && s))];
  const batchSize = 4;
  for (let i = 0; i < unique.length; i += batchSize) {
    await Promise.all(unique.slice(i, i + batchSize).map(s => prepareOne(s)));
  }
}

function emitResult(event) {
  for (const fn of listeners) {
    try { fn(event); } catch {}
  }
}

function onResult(fn) {
  if (typeof fn === 'function') listeners.add(fn);
  return () => listeners.delete(fn);
}

async function checkOrderStatus(nonce) {
  const c = window.VRCloud;
  const sb = c?.sb;
  if (!sb || !c?.user) return null;
  const { data, error } = await sb.rpc('onestore_billing_order_status_v1', { p_nonce: nonce });
  if (error || !data?.ok) return null;
  return data;
}

function stopPolling() {
  if (pollingTimer) {
    clearTimeout(pollingTimer);
    pollingTimer = null;
  }
  pollingNonce = null;
}

function startPolling(pending) {
  if (!pending?.nonce) return;
  if (pollingNonce === pending.nonce && pollingTimer) return;
  stopPolling();
  pollingNonce = pending.nonce;
  const startedAt = Date.now();

  const tick = async () => {
    if (pollingNonce !== pending.nonce) return;
    const status = await checkOrderStatus(pending.nonce);
    if (status && (status.status === 'paid' || status.status === 'review' || status.status === 'failed')) {
      savePending(null);
      stopPolling();
      emitResult({ type: 'settled', sku: pending.sku, nonce: pending.nonce, status });
      prepareOne(pending.sku);
      return;
    }
    if (Date.now() - startedAt >= POLL_MAX_MS) {
      stopPolling();
      emitResult({ type: 'pending', sku: pending.sku, nonce: pending.nonce });
      return;
    }
    pollingTimer = setTimeout(tick, POLL_INTERVAL_MS);
  };

  pollingTimer = setTimeout(tick, 400);
}

function triggerIntent(url) {
  const a = document.createElement('a');
  a.href = url;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function checkout(sku) {
  if (!isAvailable()) throw Error('onestore billing unavailable');
  if (!window.VRCloud?.user) throw Error('login required');

  // 동기 클릭 핸들러 안에서 바로 intent:// 실행 (Chrome 사용자 제스처 유지)
  const prepared = getFreshPreparedNonce(sku);
  if (prepared) {
    preparedNonces.delete(sku);
    const pending = { nonce: prepared, sku, at: Date.now() };
    savePending(pending);
    triggerIntent(buildPayIntentUrl(sku, prepared));
    return { launched: true, nonce: prepared };
  }

  // 아직 사전 발급이 끝나지 않았으면 발급 후 시도 (실패 시 다음 클릭에 즉시 사용 가능하게 캐시)
  return (async () => {
    const nonce = await createOrderNonce(sku);
    const pending = { nonce, sku, at: Date.now() };
    savePending(pending);
    triggerIntent(buildPayIntentUrl(sku, nonce));
    return { launched: true, nonce };
  })();
}

function recover() {
  if (!isAvailable()) return false;
  triggerIntent(buildRecoverIntentUrl());
  const pending = loadPending();
  if (pending) startPolling(pending);
  return true;
}

function onReturnToForeground() {
  if (!isAvailable()) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  const pending = loadPending();
  if (pending) startPolling(pending);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  detectMarket();
  document.addEventListener('visibilitychange', onReturnToForeground);
  window.addEventListener('focus', onReturnToForeground);
  window.addEventListener('pageshow', onReturnToForeground);
}

window.VROneStoreBilling = {
  detect: detectMarket,
  isOneStore,
  prepareOrders,
  checkout,
  recover,
  onResult,
  errMsg,
  buildPayIntentUrl,
  buildRecoverIntentUrl,
  get available() { return isAvailable(); },
};
