// Google Play Billing (TWA Digital Goods API + Payment Request API)
import { config } from './config.js';

const METHOD = 'https://play.google.com/billing';
const ERR = {
  'play billing service account not configured': '구글 결제 서버 설정을 확인해 주세요',
  'purchase pending': '결제 승인을 기다리는 중이에요',
  'purchase canceled': '취소된 결제예요',
  'invalid purchase receipt': '결제 영수증을 확인하지 못했어요',
  'purchase token conflict': '다른 계정으로 처리된 결제예요',
  'payment mismatch': '결제 정보가 맞지 않아요',
  'product unavailable': '지금은 구매할 수 없는 상품이에요',
  'monthly limit': '이번 달 구매 횟수를 다 썼어요',
  'account limit': '계정당 1번만 살 수 있어요',
  'pass active': '이 패스는 이용 중이에요',
  'login required': '로그인이 필요해요',
  'payment sql required': '결제 DB 설정을 확인해 주세요',
  USER_CANCEL: '결제를 취소했어요',
};

let service = null;
let detected = false;
let detectPromise = null;
let recovering = null;
let recoveredOnce = false;
const detailMap = new Map();

function errMsg(code) {
  const s = String(code || '');
  const known = ERR[s] || Object.entries(ERR).find(([k]) => s.includes(k))?.[1];
  if (known) return known;
  // 미확인 오류만 짧은 진단 태그를 붙인다 (영문·숫자·일부 기호, 최대 48자)
  const tag = s.replace(/[^A-Za-z0-9:_\- ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48).trim();
  return tag ? '결제를 완료하지 못했어요 (' + tag + ')' : '결제를 완료하지 못했어요';
}

async function detect() {
  if (detected) return !!service;
  if (detectPromise) return detectPromise;
  detectPromise = (async () => {
    if (typeof window.getDigitalGoodsService !== 'function') {
      detected = true;
      service = null;
      return false;
    }
    try {
      const svc = await window.getDigitalGoodsService(METHOD);
      service = svc && typeof svc.getDetails === 'function' ? svc : null;
    } catch {
      service = null;
    }
    detected = true;
    return !!service;
  })();
  return detectPromise;
}

function formatPrice(item) {
  const p = item?.price;
  if (!p || p.value == null || !p.currency) return '';
  try {
    return new Intl.NumberFormat(navigator.language || 'ko-KR', {
      style: 'currency',
      currency: p.currency,
      maximumFractionDigits: p.currency === 'KRW' ? 0 : 2,
    }).format(Number(p.value));
  } catch {
    return `${p.value} ${p.currency}`;
  }
}

async function details(skus) {
  if (!await detect() || !Array.isArray(skus) || !skus.length) return detailMap;
  const missing = skus.filter(s => typeof s === 'string' && !detailMap.has(s));
  if (!missing.length) return detailMap;
  try {
    const items = await service.getDetails(missing);
    for (const it of items || []) {
      if (it?.itemId) {
        detailMap.set(it.itemId, {
          itemId: it.itemId,
          title: it.title || '',
          formatted: formatPrice(it),
          price: it.price || null,
        });
      }
    }
  } catch {}
  return detailMap;
}

function priceOf(sku) {
  return detailMap.get(sku)?.formatted || '';
}

async function verifyOnServer(purchaseToken, productId) {
  const c = window.VRCloud;
  const sb = c?.sb;
  if (!sb || !c?.user) throw Error('login required');
  const { data: sess } = await sb.auth.getSession();
  const jwt = sess?.session?.access_token;
  if (!jwt) throw Error('login required');

  const res = await fetch(`${config.supabaseUrl}/functions/v1/play-billing-v1`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${jwt}`,
      apikey: config.anonKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ purchaseToken, productId }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.ok) {
    throw Error(body?.error || (body?.stage ? 'server:' + body.stage : 'payment confirmation pending'));
  }
  return body;
}

async function consumeClientFallback(purchaseToken) {
  if (!service || typeof service.consume !== 'function' || !purchaseToken) return;
  try { await service.consume(purchaseToken); } catch {}
}

const PRECHECK_BLOCK = ['login required', 'product unavailable', 'monthly limit', 'account limit', 'pass active'];

function precheckBlocked(text) {
  const s = String(text || '');
  return PRECHECK_BLOCK.find(k => s.includes(k)) || '';
}

function describeError(e) {
  if (e?.name) return e.name + (e.message ? ': ' + e.message : '');
  return String(e);
}

async function checkout(sku) {
  // 이미 확인된 환경이면 await 없이 바로 진행 (클릭 직후 결제 요청 준비)
  if (detected) {
    if (!service) throw Error('play billing unavailable');
  } else if (!await detect()) {
    throw Error('play billing unavailable');
  }
  const c = window.VRCloud;
  if (!c?.sb || !c?.user) throw Error('login required');

  let req;
  try {
    req = new PaymentRequest(
      [{ supportedMethods: METHOD, data: { sku } }],
      { total: { label: 'Total', amount: { currency: 'KRW', value: '0' } } },
    );
  } catch (e) {
    throw Error(describeError(e));
  }

  // 사전 한도 확인: 알려진 한도·상태 오류만 결제를 막고, 그 외 오류는 기록만 하고 결제 창으로 넘어간다.
  // (한도는 결제 후 서버 play-billing-v1 정산에서 다시 검증한다.)
  try {
    const { error } = await c.sb.rpc('play_billing_check_v1', { p_product: sku });
    if (error) {
      const blocked = precheckBlocked(error.message);
      if (blocked) throw Error(blocked);
      console.warn('[play-billing] precheck skipped:', ((error.code || '') + ' ' + (error.message || '')).trim());
    }
  } catch (e) {
    const blocked = precheckBlocked(e?.message);
    if (blocked) throw Error(blocked);
    console.warn('[play-billing] precheck skipped:', describeError(e));
  }

  let resp;
  try {
    resp = await req.show();
  } catch (e) {
    if (e?.name === 'AbortError') throw Error('USER_CANCEL');
    throw Error(describeError(e));
  }

  const purchaseToken = resp?.details?.purchaseToken;
  if (!purchaseToken) {
    try { await resp.complete('fail'); } catch {}
    throw Error('invalid purchase receipt');
  }

  try {
    const receipt = await verifyOnServer(purchaseToken, sku);
    if (receipt.granted && !receipt.consumed) {
      await consumeClientFallback(purchaseToken);
    }
    await resp.complete('success');
    return receipt;
  } catch (e) {
    try { await resp.complete('fail'); } catch {}
    throw e;
  }
}

async function recover(force = false) {
  if (!await detect() || typeof service?.listPurchases !== 'function') return { recovered: 0 };
  if (!window.VRCloud?.user) return { recovered: 0 };
  if (recoveredOnce && !force) return { recovered: 0 };
  if (recovering) return recovering;

  recovering = (async () => {
    let recovered = 0;
    try {
      const list = await service.listPurchases();
      for (const p of list || []) {
        const token = p?.purchaseToken;
        const sku = p?.itemId;
        if (!token || !sku) continue;
        try {
          const receipt = await verifyOnServer(token, sku);
          if (receipt?.granted) {
            if (!receipt.consumed) await consumeClientFallback(token);
            if (!receipt.duplicate) recovered += 1;
          }
        } catch {}
      }
      recoveredOnce = true;
    } catch {}
    return { recovered };
  })();

  try { return await recovering; } finally { recovering = null; }
}

window.VRPlayBilling = {
  detect,
  details,
  priceOf,
  checkout,
  recover,
  errMsg,
  get available() { return !!service; },
};
