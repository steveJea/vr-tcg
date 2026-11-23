# 다날 휴대폰 본인인증 (포트원 V2) 연동 설계

- 방식: **서버to서버_표준창**, 제공 정보 **DI만** (CI는 받지 않음)
- 상태: **테섭 미리보기 화면만 있음.** 서버 함수는 코드만 있고 배포하지 않았으며 기능 플래그도 꺼져 있습니다.
- 다날 본인인증은 테스트모드가 없습니다. 계약 후 실상점 정보(Store ID, 채널 키)를 받은 뒤 실연동합니다.

## 1. 화면 흐름 (age.html, 제출용 캡처)

| 단계 | 화면 | 미리보기 주소 (테섭) |
|---|---|---|
| 1 | 휴대폰 본인인증 버튼 | `/age.html` |
| 2 | 다날 본인인증 창 열림 안내 | `/age.html?demo=pending` |
| 3-1 | 인증 완료 (만 19세 이상) | `/age.html?demo=success` |
| 3-2 | 이용 불가 (만 19세 미만) | `/age.html?demo=minor` |
| 3-3 | 인증 실패 | `/age.html?demo=fail` |
| 3-4 | 인증 취소 | `/age.html?demo=cancel` |

- `?demo=` 화면에는 "미리보기 화면" 띠가 붙습니다. `js/age-page.js` 는 SDK·서버·DB·브라우저 저장소를 **전혀 부르지 않으므로** 미리보기로 성인 인증이 되는 일은 없습니다 (`tools/test_identity_verify.mjs`, `tools/test_legal_pages.mjs` 가 검사).
- 다날 화면이나 로고를 흉내 내지 않았습니다. 실제 창은 다날 표준창이 엽니다.

## 2. 실제 처리 순서 (계약 후)

1. 게임 안(로그인 상태)에서 `js/identity-verify.js` 의 `startIdentityVerification()` 호출
2. Edge Function `identity-verify` `{action:"prepare"}` → 서버가 **1회용 identityVerificationId** 와 nonce 발급, 계정(auth.uid)에 묶어 DB 기록 (10분 유효)
3. 포트원 SDK `PortOne.requestIdentityVerification({ storeId, channelKey, identityVerificationId, customData: nonce, redirectUrl, bypass:{danal:{AGELIMIT:19}} })` → 다날 표준창
4. `{action:"complete", identityVerificationId}` → 서버가 포트원 API `GET /identity-verifications/{id}?storeId=` 로 **직접** 조회
5. 서버 검사: 상태 `VERIFIED`, ID 일치, 채널 `DANAL`, customData(nonce) 일치, 인증 시각 10분 이내, 이름·생년월일·전화 형식, **만 19세 이상(KST)**, DI 존재
6. DI 를 `HMAC-SHA256(IDV_DI_PEPPER)` 로 해시 → 1인 1계정 확인 → `profiles.age_verified = true`

브라우저가 보내는 "성공했다"는 값은 믿지 않습니다. 성인 여부는 4~6단계에서 서버만 정합니다.

## 3. 다날 보안 체크리스트 대응

| 체크 항목 | 어떻게 지키나 | 코드 |
|---|---|---|
| CI/DI 평문 노출 금지 | CI는 읽지도 저장하지도 않음. DI는 서버 안에서 HMAC 해시로만 바꿔 저장. 응답·로그에 CI/DI/이름/생일/전화 없음 | `handler.mjs` `hmacHex`, `log()` |
| 서버 측 검증 | 결과는 서버가 포트원 API로 직접 조회. 클라이언트 값 불신 | `handler.mjs` complete |
| 복호화 값 일치 확인 | 요청 ID·상점·채널·서버 발급 nonce(customData) 대조, 생년월일 실제 날짜·나이, 이름/전화 형식, 같은 계정 재인증 시 DI 해시 일치(다르면 `identity mismatch`) | `handler.mjs`, `identity_verify_finish` |
| 토큰·세션 재사용 금지 | identityVerificationId 는 서버 발급·계정 귀속·10분 만료·**1회만** 사용(pending→claimed→verified/failed). 다시 쓰면 `verification reused` 로 포트원 조회 전에 거부 | `identity_verify_claim` |
| 테스트키/실키 분리·비노출 | `PORTONE_MODE`(test/live)로 `PORTONE_API_SECRET_TEST` / `_LIVE`, `PORTONE_STORE_ID_TEST` / `_LIVE` 선택. 전부 Supabase Secrets 에만 둠. 코드·깃·채팅·브라우저·로그에 없음 | `portoneConfig()` |
| 접근통제 | JWT 필수(익명 계정 거부), 허용 Origin 고정, 기능 플래그 `IDV_ENABLED`, RPC는 service_role 전용, 테이블 RLS(본인 상태만 조회, 해시 컬럼은 조회 불가), 시도 제한(10분 5회·하루 20회) | `handler.mjs`, `identity_verify_staging.sql` |
| 전송 구간 암호화(TLS) | 사이트·Supabase·포트원 API 모두 HTTPS | — |

### 계약 전에는 아직 Y로 체크하면 안 되는 항목

이 문서는 **설계·뼈대**이며 실제 다날 인증 시험 성적이 아닙니다. 포트원이 다날 복호화·서명 검증을 맡고 게임 서버는 검증된 API 응답을 받는 구조입니다. 원시 다날 전문을 직접 복호화하는 코드는 없습니다. 신청서의 "복호화 값 일치" 항목이 별도의 이름·생년월일·전화 원본 대조를 요구한다면 계약 담당자에게 적용 범위를 먼저 확인해야 합니다. 현재는 게임이 그 개인정보를 사전에 수집하지 않으므로 독립된 원본과의 비교가 아닌 API 결과 형식/날짜/서버 nonce/기존 DI-HMAC 대조까지만 구현했습니다. 전화번호는 다날 추가 계약에 따라 제공되지 않을 수 있어 있을 때만 검사합니다.

`IDV_ENABLED`를 켜기 전, 다날 실상점으로 인증 완료·미성년·취소·불일치·재사용·만료·중복 계정을 검증해야 합니다. 1회용 인증 요청과 nonce는 재사용할 수 없지만 로그인 JWT는 일반 로그인 세션 규칙을 따릅니다(로그인 JWT 자체를 매 인증마다 폐기하는 구현은 아닙니다).

## 4. 파일

- 미리보기 화면: `age.html`, `js/age-page.js`, `css/legal.css`
- 실연동 연결 지점(꺼짐): `js/identity-verify.js` (`IDV_ENABLED = false`)
- Edge Function(배포 안 함): `supabase/functions/identity-verify/handler.mjs`, `index.ts`, 대시보드용 `dashboard_single_file.ts` (`node tools/build_identity_verify_dashboard.mjs` 로 생성)
- SQL(실행 안 함): `supabase/identity_verify_staging.sql`, 확인용 `supabase/identity_verify_check_staging.sql`
- 테스트: `tools/test_identity_verify.mjs` (`npm run test:legal` 에 포함)

예전 `age-verify-v1` (CI 해시 방식, PR #614)은 지우지 않았습니다. DI 방식으로 확정되면 `age-gate.js` 를 `identity-verify` 로 옮기고 `age-verify-v1` 정리는 형님께 따로 여쭙니다.

## 5. 계약 후 켜는 순서 (테섭 먼저, 실섭은 형님 OK 후)

1. 형님: 테섭 SQL 편집기에서 `age_verify_staging.sql`(이미 했으면 생략) → `identity_verify_staging.sql` 실행, `identity_verify_check_staging.sql` 로 확인
2. 형님: 테섭 Supabase **Edge Functions → Secrets** 에 직접 입력 (채팅에 붙이지 않음)
   - `PORTONE_MODE` = `live` (다날은 테스트모드가 없음)
   - `PORTONE_API_SECRET_LIVE` (포트원 콘솔 V2 API Secret)
   - `PORTONE_STORE_ID_LIVE`
   - `IDV_DI_PEPPER` (32자 이상 무작위 문자열, 한 번 정하면 바꾸지 않음 — 바꾸면 기존 DI 해시와 비교 불가)
   - `IDV_ENABLED` = `true` (마지막에)
3. 형님: 대시보드에서 `identity-verify` 배포, **Verify JWT ON**, 코드는 `dashboard_single_file.ts`
4. 딩순이: 채널 키(공개 값)를 설정에 넣고 `IDV_ENABLED`, `age-gate.js` 연결, 포트원 SDK 주소(`https://cdn.portone.io`)를 CSP에 허용, 모바일 복귀 페이지 연결
5. 실제 휴대폰으로 성인·미성년·취소·재사용을 테섭에서 확인 → 형님 OK 후 실섭

### 서버 장애 시 동작

complete가 요청을 claim한 뒤 네트워크·DB 장애가 나면 ID는 `claimed`로 남으며 재사용을 막습니다. 인증 결과를 임의로 성공 처리하거나 재시도하면서 같은 ID를 재사용하지 않습니다. 새 prepare로 다시 인증해야 합니다. claimed 기록 정리·보유기간과 DI 해시 삭제/탈퇴 정책은 실연동 전에 개인정보처리방침과 함께 확정해야 합니다.

## 6. 사업자 주소 바꾸기 (아직 바꾸지 않음)

사업자 정보 원본은 `tools/company_info.mjs` 하나입니다. 메인 시작 화면(`index.html` 정적 HTML), `js/footer.js`, 공개 페이지(about/age/shop-info/terms/privacy)를 `tools/sync_company_info.mjs` 가 맞춥니다.

형님이 사업자등록증 주소 갱신을 확인해 주시면:

1. `tools/company_info.mjs` 에서 `export const ACTIVE_ADDRESS = 'current';` 한 줄을 `'next'` (또는 `'registered_old'`) 로 변경
2. `npm run sync:company`
3. `npm run test:legal` → 커밋 → 테섭 배포 → 확인 후 실섭(형님 OK)

- 현재: `서울시 성북구 보국문로 95, 303호`
- 새 주소 `next`: `서울특별시 성북구 보국문로 95, 303호 (정릉동, 스마트탑오피스)`
- 갱신 전 등록 주소 `registered_old`: `서울특별시 성북구 솔샘로6길 36-3, 501 (정릉동)` (사업순이 확인, 형님 미확인)

테섭 배포 뒤 제출용 캡처 다시 찍기: `npm run shoot:danal` → `/workspace/danal_caps_submit/`. 테섭 화면 주소가 활성 주소와 다르면 찍지 않고 멈춥니다.

제출용 깨끗한 화면: `/age?clean=1`, `/age?demo=pending&clean=1` 등. `clean=1` 은 미리보기 띠와 결과 미리보기 링크만 숨깁니다(TEST 배지는 캡처 스크립트에서만 숨김).

`npm run test:legal` 이 `sync_company_info.mjs --check` 로 어긋난 파일(옛 주소가 남은 곳)을 잡습니다. 되돌릴 때는 `'current'` 로 바꾸고 같은 순서를 밟으면 됩니다.
