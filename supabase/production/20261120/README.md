# 운영 검증 함수 복구 (2026-11-20 엔진 기준)

2026-11-24에 운영 프로젝트(`htarwisgkkphutxxnuak`)의 5개 검증 함수가
스테이징용 번들로 올라가 `staging verifier unavailable`(503)을 반환하고 있습니다.

이 폴더는 **이미 적용된 2026-11-20 운영 릴리스**(`51598b76`, 엔진 해시 SQL 포함)와
같은 엔진 해시를 쓰도록, `supabase/functions/.../dashboard_single_file.ts`를
공식 `productionBundle()` 규칙으로 변환한 운영 전용 파일입니다.

## 쓰지 말 것
- `supabase/functions/.../dashboard_single_file.ts` (스테이징 전용, 운영에 붙이면 503)
- `supabase/production/20261111/functions/...` (옛 엔진 해시)
- 현재 staging 브랜치 함수 (PSTEP 0.01 등, 운영 해시에 없음)

## 배포 (운영 프로젝트만)
Supabase 대시보드에서 프로젝트 이름이 운영(`htarwisgkkphutxxnuak`)인지 확인한 뒤,
각 함수의 `index.ts`를 아래 파일 **전체**로 교체하고 Deploy. **JWT verification ON**.

- `pvp-verify-v3`
- `guildbattle-verify-v4`
- `arcade-verify-v5`
- `story-tower-verify-v6`
- `story-direct-verify-v7`

SQL은 다시 실행하지 않습니다. 네이버 `naver-userinfo`는 건드리지 않습니다.
