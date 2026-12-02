// 다날 본인인증(포트원 V2) 브라우저 공개 설정. 아래 Store ID·채널 키는 포트원이 브라우저 SDK용으로 공개하는 값입니다.
// 비밀값(포트원 서버 키, 다날 비밀번호, 중복확인 해시 키)은 여기·깃·채팅에 절대 넣지 않고 Supabase Edge Function Secrets 에만 둡니다.
// 테섭 전용: 테섭 주소 + 테섭 DB 일 때만 ready. 운영 주소에서는 항상 ready=false (운영은 형님 OK 후 따로).
export const STAGE_HOST = 'vr-tcg-staging.notcold.workers.dev';
export const STAGE_DB = 'https://cuyqchmdcnsgzkwyclji.supabase.co';
export const SDK_SRC = 'https://cdn.portone.io/v2/browser-sdk.js';
export const RETURN_PATH = '/age-verify-return.html';
export const VID_STORAGE_KEY = 'vrTcg.age.vid.v1';
export const STAGING_PORTONE = Object.freeze({
  storeId: 'store-f3e1a7b5-465b-48ca-93f5-aa17becbf5a0',
  channelKey: 'channel-key-58ab7d69-64b4-4a82-ac86-84ae571db589',
});
const STORE_ID = /^store-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHANNEL_KEY = /^channel-key-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function publicConfig(c, locationLike = (typeof location === 'undefined' ? {} : location), keys = STAGING_PORTONE) {
  const host = String(locationLike.hostname || '').toLowerCase();
  const okHost = !!c?.isStaging && c.supabaseUrl === STAGE_DB && host === STAGE_HOST;
  const storeId = typeof keys.storeId === 'string' ? keys.storeId.trim() : '';
  const channelKey = typeof keys.channelKey === 'string' ? keys.channelKey.trim() : '';
  const ready = okHost && STORE_ID.test(storeId) && CHANNEL_KEY.test(channelKey);
  return Object.freeze({
    ready,
    storeId: ready ? storeId : '',
    channelKey: ready ? channelKey : '',
    redirectUrl: ready ? 'https://' + STAGE_HOST + RETURN_PATH : '',
    siteTitle: STAGE_HOST,
  });
}
export function isVerificationId(id) {
  return typeof id === 'string' && /^identity-verification-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
