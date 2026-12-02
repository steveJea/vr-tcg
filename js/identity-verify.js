// 다날 휴대폰 본인인증(포트원 V2, 서버to서버 표준창, DI만) 클라이언트.
// IDV_ENABLED 는 "서버 준비 스위치"다. 테섭 서버 함수·SQL·비밀값 준비 확인 뒤 true. false 이면 SDK·서버를 부르지 않고, age-gate 는 "준비 중" 안내만 보여 준다.
// 브라우저에는 시크릿이 없다. 채널 키·Store ID 는 공개 값(identity-config.js)이고, 검증·저장은 전부 Edge Function identity-verify 가 한다.
import { SDK_SRC, VID_STORAGE_KEY, isVerificationId } from './identity-config.js';
export const IDV_ENABLED = true;
export const FUNCTION_NAME = 'identity-verify';

async function call(fetcher, supabaseUrl, anonKey, accessToken, body, signal) {
  const r = await fetcher(supabaseUrl + '/functions/v1/' + FUNCTION_NAME, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: anonKey, authorization: 'Bearer ' + accessToken },
    body: JSON.stringify(body),
    signal,
  });
  let d = null;
  try { d = await r.json(); } catch {}
  if (!r.ok || !d?.ok) {
    if (r.status === 404 && !d?.error) throw tag(Error('function missing'), '', 'http404'); // 함수 미배포
    throw tag(Error(typeof d?.error === 'string' && d.error.length <= 80 ? d.error : 'verification not completed'), '', 'http' + r.status + (typeof d?.error === 'string' ? ':' + d.error : ''));
  }
  return d;
}

// 진단 코드: 단계(prepare/sdk/sdk-request/complete)와 SDK 오류 code·HTTP 상태만. 이름·생년월일·전화·토큰은 절대 넣지 않는다.
const SAFE = /[^A-Za-z0-9_.:\- ]/g;
export function tag(e, stage, code) {
  if (e && typeof e === 'object') {
    if (stage && !e.idvStage) e.idvStage = stage;
    if (code && !e.idvCode) e.idvCode = String(code).replace(SAFE, '').slice(0, 60);
  }
  return e;
}
export function idvDiagnostic(e) {
  const stage = (e && e.idvStage) || 'client';
  let code = e && e.idvCode;
  if (!code) code = e && e.name === 'TypeError' ? 'network' : String((e && e.message) || 'unknown').replace(SAFE, '').slice(0, 40);
  return (stage + ':' + String(code)).replace(SAFE, '').slice(0, 90);
}
const run = async (stage, fn) => { try { return await fn(); } catch (e) { throw tag(e, stage, e && e.code); } };

const store = {
  set(id) { try { sessionStorage.setItem(VID_STORAGE_KEY, id); } catch {} },
  get() { try { return sessionStorage.getItem(VID_STORAGE_KEY) || ''; } catch { return ''; } },
  clear() { try { sessionStorage.removeItem(VID_STORAGE_KEY); } catch {} },
};

// 1) 서버에서 1회용 ID 발급 → 2) 포트원 SDK 로 다날 표준창 → 3) 서버가 포트원 API 로 결과 조회·검증
export async function startIdentityVerification({ sb, supabaseUrl, anonKey, channelKey, redirectUrl, siteTitle, PortOne, fetcher = fetch, enabled = IDV_ENABLED }) {
  if (!enabled) throw Error('not ready');
  if (!PortOne?.requestIdentityVerification || !channelKey) throw Error('not ready');
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw Error('login required');
  const prep = await run('prepare', () => call(fetcher, supabaseUrl, anonKey, token, { action: 'prepare' }));
  if (!isVerificationId(prep.identityVerificationId)) throw tag(Error('verification not completed'), 'prepare', 'bad-id');
  store.set(prep.identityVerificationId); // 모바일은 다날 창으로 페이지가 이동하므로, 복귀 페이지가 이어받을 수 있게 기억
  // 포트원 SDK 는 준비 단계 실패(채널 조건 불충족 등)를 반환값이 아니라 예외(code·message 가 있는 IdentityVerificationError)로 던진다.
  const res = await run('sdk-request', () => PortOne.requestIdentityVerification({
    storeId: prep.storeId,
    channelKey,
    identityVerificationId: prep.identityVerificationId,
    customData: { n: prep.customData }, // 서버 발급 nonce. 서버가 조회 결과와 대조 (문자열/JSON 어느 모양으로 와도 서버가 읽음)
    redirectUrl, // 모바일 복귀 주소 (복귀 페이지가 같은 complete 를 호출)
    bypass: { danal: { AGELIMIT: 19, CPTITLE: siteTitle } },
  }));
  if (res?.code) {
    const cancel = /cancel/i.test(String(res.code) + ' ' + String(res.message || ''));
    throw tag(Error(cancel ? 'USER_CANCEL' : 'verification failed'), 'sdk', res.code);
  }
  const done = await run('complete', () => call(fetcher, supabaseUrl, anonKey, token, { action: 'complete', identityVerificationId: prep.identityVerificationId }));
  store.clear();
  return done;
}

// 모바일 복귀 페이지에서: 서버가 포트원에 직접 물어 확인. 브라우저가 보낸 "성공"은 믿지 않는다.
export async function completeIdentityVerification({ sb, supabaseUrl, anonKey, identityVerificationId, fetcher = fetch, enabled = IDV_ENABLED }) {
  if (!enabled) throw Error('not ready');
  if (!isVerificationId(identityVerificationId)) throw Error('invalid request');
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw Error('login required');
  const done = await run('complete', () => call(fetcher, supabaseUrl, anonKey, token, { action: 'complete', identityVerificationId }));
  store.clear();
  return done;
}

// 모바일 복귀 주소(포트원이 붙여 주는 쿼리)에서 ID·실패·취소를 읽는다. 없으면 prepare 때 기억해 둔 ID.
export function readReturn(href, remembered = store.get()) {
  let p;
  try { p = new URL(href).searchParams; } catch { p = new URLSearchParams(); }
  const code = p.get('code') || '';
  if (code) return { failed: true, code: code.replace(SAFE, '').slice(0, 60), cancel: /cancel/i.test(code + ' ' + (p.get('message') || '')), message: (p.get('message') || code).slice(0, 200) };
  const id = p.get('identityVerificationId') || remembered || '';
  return isVerificationId(id) ? { identityVerificationId: id } : null;
}

export function idvError(code) {
  return ({
    'login required': '로그인이 필요해요.',
    'underage': '만 19세 이상만 이용할 수 있어요.',
    'identity already used': '이미 다른 계정에서 인증된 본인 정보예요.',
    'identity mismatch': '이 계정에 등록된 본인 정보와 달라요.',
    'identity incomplete': '본인인증 결과에 필요한 정보가 없어요. 다시 시도해 주세요.',
    'verification not completed': '본인인증이 완료되지 않았어요. 다시 시도해 주세요.',
    'verification failed': '본인인증에 실패했어요. 다시 시도해 주세요.',
    'verification mismatch': '본인인증 확인에 실패했어요. 처음부터 다시 시도해 주세요.',
    'verification expired': '인증 시간이 지났어요. 처음부터 다시 시도해 주세요.',
    'verification reused': '이미 사용한 인증 요청이에요. 처음부터 다시 시도해 주세요.',
    'verification not found': '인증 요청을 찾지 못했어요. 처음부터 다시 시도해 주세요.',
    'verification pending': '본인인증 확인이 지연되고 있어요. 잠시 뒤 다시 시도해 주세요.',
    'rate limited': '시도가 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
    'identity verification disabled': '본인인증 연동은 준비 중입니다.',
    'identity verification configuration required': '본인인증 서버 설정이 아직 끝나지 않았어요.',
    'identity verify sql required': '본인인증 DB 설정이 아직 끝나지 않았어요.',
    'function missing': '본인인증 서버가 아직 배포되지 않았어요.',
    'profile required': '프로필을 만든 뒤 다시 시도해 주세요.',
    'USER_CANCEL': '본인인증을 취소했어요.',
    'sdk': '본인인증 창을 불러오지 못했어요.',
    'channel not ready': '본인인증 채널 설정이 아직 끝나지 않았어요. 관리자에게 알려 주세요.',
    'not ready': '본인인증 연동은 준비 중입니다.',
  })[code] || '본인인증을 완료하지 못했어요. 다시 시도해 주세요.';
}

export async function loadSDK(loader = typeof document === 'undefined' ? null : document) {
  if (typeof window !== 'undefined' && window.PortOne?.requestIdentityVerification) return window.PortOne;
  if (!loader) throw tag(Error('sdk'), 'sdk-load', 'no-document');
  await new Promise((resolve, reject) => {
    const s = loader.createElement('script');
    s.src = SDK_SRC;
    s.onload = () => resolve();
    s.onerror = () => reject(tag(Error('sdk'), 'sdk-load', 'script-error'));
    loader.head.appendChild(s);
  });
  if (!window.PortOne?.requestIdentityVerification) throw tag(Error('sdk'), 'sdk-load', 'no-global');
  return window.PortOne;
}

// 화면에 보일 문구: SDK 가 던진 오류(message 가 영어/한글 원문)는 그대로 보이지 않고, 아는 code 만 쉬운 말로 바꾼다.
export function idvMessage(e) {
  const code = e && e.idvCode;
  if (e && e.idvStage === 'sdk-request' && code === 'ALL_CHANNELS_NOT_SATISFIED') return idvError('channel not ready');
  return idvError(e && e.message);
}
