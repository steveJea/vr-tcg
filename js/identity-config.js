// 다날 본인인증(포트원 V2) 브라우저 공개 설정. 아래 Store ID·채널 키는 포트원이 브라우저 SDK용으로 공개하는 값입니다.
// 비밀값(포트원 서버 키, 다날 비밀번호, 중복확인 해시 키)은 여기·깃·채팅에 절대 넣지 않고 Supabase Edge Function Secrets 에만 둡니다.
// ready 조건: (테섭 주소 + 테섭 DB) 또는 (운영 주소 ag.violenceroyale.com + 운영 DB). 그 밖의 주소(tcg.mbbs.kr 등)는 항상 ready=false.
// ready 여도 성인인증 게이트(app_flags.age_verification_required)가 꺼져 있으면 화면에 아무 영향이 없다(게이트가 막을 때만 인증 버튼이 보임).
export const STAGE_HOST = 'vr-tcg-staging.notcold.workers.dev';
export const STAGE_DB = 'https://cuyqchmdcnsgzkwyclji.supabase.co';
// 운영: 다날 계약 서비스 URL 과 identity-verify 함수의 허용 Origin 이 이 주소 하나뿐이다.
export const PROD_HOST = 'ag.violenceroyale.com';
export const PROD_DB = 'https://htarwisgkkphutxxnuak.supabase.co';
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
  const stage = !!c?.isStaging && c.supabaseUrl === STAGE_DB && host === STAGE_HOST;
  const prod = !!c && c.isStaging === false && c.supabaseUrl === PROD_DB && host === PROD_HOST;
  const okHost = stage || prod;
  const site = stage ? STAGE_HOST : prod ? PROD_HOST : '';
  const storeId = typeof keys.storeId === 'string' ? keys.storeId.trim() : '';
  const channelKey = typeof keys.channelKey === 'string' ? keys.channelKey.trim() : '';
  const ready = okHost && STORE_ID.test(storeId) && CHANNEL_KEY.test(channelKey);
  return Object.freeze({
    ready,
    storeId: ready ? storeId : '',
    channelKey: ready ? channelKey : '',
    redirectUrl: ready ? 'https://' + site + RETURN_PATH : '',
    siteTitle: site || STAGE_HOST,
  });
}
export function isVerificationId(id) {
  return typeof id === 'string' && /^identity-verification-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
