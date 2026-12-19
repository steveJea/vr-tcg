# 운영 이관 패키지 (2026-12-19 22:00 KST)

`origin/staging`(12/8 이후 154개 커밋)을 운영(`main`, `ag.violenceroyale.com`, Supabase `htarwisgkkphutxxnuak`)으로 이관하기 위한 SQL 및 Edge Function 운영 번들입니다.

## 실행 순서 (2026-12-19 22:00 KST)
1. **점검 ON**: `supabase/maintenance_on_production.sql` 실행
2. **사전 점검**: `00_pre_check_production.sql` 실행 → `ok = true` 확인
3. **스키마·데이터 적용**: `01_schema_and_data_production.sql` 실행
4. **Edge Function 5종 배포** (Supabase 운영 대시보드 `htarwisgkkphutxxnuak`에 아래 5개 파일 배포):
   - `functions/pvp-verify-v3/dashboard_single_file.ts`
   - `functions/guildbattle-verify-v4/dashboard_single_file.ts`
   - `functions/arcade-verify-v5/dashboard_single_file.ts`
   - `functions/story-tower-verify-v6/dashboard_single_file.ts`
   - `functions/story-direct-verify-v7/dashboard_single_file.ts`
5. **엔진 해시 5종 + 전투 검증 강화**: `02_functions_and_hashes_production.sql` 실행
6. **PR 머지 및 프론트 배포**: `release/2026-12-19` → `main` 머지 (Cloudflare Pages 자동 배포 완료 확인)
7. **사후 검증**: `99_post_check_production.sql` 실행 → `ok = true` 확인
8. **점검 OFF**: `supabase/maintenance_off_production.sql` 실행

## 재생성 및 검증
```bash
node tools/build_release_20261219.mjs --check
node tools/test_release_20261219.mjs
```
