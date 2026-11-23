// 사업자 정보 단일 원본. 화면(footer.js, 정적 HTML)은 tools/sync_company_info.mjs 가 이 값으로 맞춘다.
// 주소 바꾸는 법: ACTIVE_ADDRESS 한 줄만 'current' | 'next' | 'registered_old' 중 하나로 바꾸고 `npm run sync:company` → 커밋 → 배포.
export const ADDRESSES = Object.freeze({
  // 지금 사업자등록증 주소 (현재 표시)
  current: '서울시 성북구 보국문로 95, 303호',
  // 2026-11-25 전후 갱신 예정. 형님이 등록증 갱신을 확인하신 뒤에만 켠다.
  next: '서울특별시 성북구 보국문로 95, 303호 (정릉동, 스마트탑오피스)',
  // 갱신 전 등록 주소(사업순이 확인, 형님 미확인). 필요할 때만 선택.
  registered_old: '서울특별시 성북구 솔샘로6길 36-3, 501 (정릉동)',
});
export const ACTIVE_ADDRESS = 'current';

export const COMPANY = Object.freeze({
  name: '엔터인코드',
  ceo: '장윤석',
  brn: '738-44-01302',
  address: ADDRESSES[ACTIVE_ADDRESS],
  phone: '070-5275-5361',
  mailOrderNo: '2026-서울성북-1401',
});
