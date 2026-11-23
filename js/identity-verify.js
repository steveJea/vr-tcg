// 다날 휴대폰 본인인증(포트원 V2, 서버to서버 표준창, DI만) 실연동 연결 지점.
// 지금은 IDV_ENABLED=false 라 어디서도 부르지 않는다. 계약 후 실상점 정보(Store ID, 채널 키)를 받으면
// age-gate.js 의 '본인인증하기' 버튼이 startIdentityVerification() 을 부르도록 바꾼다 (docs/danal-identity-verification.md).
// 브라우저에는 시크릿이 없다. 채널 키는 포트원 공개 값이고, 검증·저장은 전부 Edge Function identity-verify 가 한다.
export const IDV_ENABLED = false;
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
  if (!r.ok || !d?.ok) throw Error(typeof d?.error === 'string' && d.error.length <= 80 ? d.error : 'verification not completed');
  return d;
}

// 1) 서버에서 1회용 ID 발급 → 2) 포트원 SDK 로 다날 표준창 → 3) 서버가 포트원 API 로 결과 조회·검증
export async function startIdentityVerification({ sb, supabaseUrl, anonKey, channelKey, redirectUrl, siteTitle, PortOne, fetcher = fetch, enabled = IDV_ENABLED }) {
  if (!enabled) throw Error('not ready');
  if (!PortOne?.requestIdentityVerification || !channelKey) throw Error('not ready');
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw Error('login required');
  const prep = await call(fetcher, supabaseUrl, anonKey, token, { action: 'prepare' });
  const res = await PortOne.requestIdentityVerification({
    storeId: prep.storeId,
    channelKey,
    identityVerificationId: prep.identityVerificationId,
    customData: prep.customData, // 서버 발급 nonce. 서버가 조회 결과와 대조
    redirectUrl, // 모바일 리디렉션 복귀 (complete 는 복귀 페이지에서 같은 방식으로 호출)
    bypass: { danal: { AGELIMIT: 19, CPTITLE: siteTitle } },
  });
  if (res?.code) throw Error(/cancel/i.test(String(res.code) + ' ' + String(res.message || '')) ? 'USER_CANCEL' : 'verification failed');
  return call(fetcher, supabaseUrl, anonKey, token, { action: 'complete', identityVerificationId: prep.identityVerificationId });
}
