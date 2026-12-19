# 2026-11-28 실섭 배포 번들 (#677~#746, 테섭 e06e2c19 기준)

#747~#750(11/27 스킬 시트 30장 · 전투정리2 11/28 · 3-2 대여 수정)은 들어 있지 않습니다. 다음 주 배포.

## Edge Functions (운영 프로젝트 htarwisgkkphutxxnuak 만, JWT verification ON)
`functions/<이름>/dashboard_single_file.ts` 전체를 각 함수 index.ts 에 붙여넣고 Deploy.
- pvp-verify-v3 · guildbattle-verify-v4 · arcade-verify-v5 · story-tower-verify-v6 · story-direct-verify-v7
- 생성: e06e2c19 의 `supabase/functions/<이름>/dashboard_single_file.ts` 에 공식 `productionBundle()` 규칙
  (스테이징 프로젝트 id → htarwisgkkphutxxnuak, "staging verifier unavailable" → "production verifier unavailable")만 적용.
  같은 규칙으로 51598b76 원본을 변환하면 20261120 복구본(1a1fb63b)과 바이트 단위로 같음을 확인함.
- 쓰지 말 것: `supabase/functions/...`(스테이징 전용, 운영에 붙이면 503), `production/20261111`, `production/20261120`(옛 해시).
- naver-userinfo 는 11/20 이후 변경 없음 → 재배포 불필요. identity-verify(다날 본인인증)는 IDV_ENABLED=false 라 만들지 않음.
- 해시(앞 8자): pvp 3a138362 · guild 0ddd7f34 · arcade 2eb1ba9c · v6 a1a8e166 · v7 95c51573

## SQL (이 폴더)
1. `01_cards_skills_production.sql` → `01_cards_skills_check_production.sql` (ok=true)
2. `02_story_ch17_24_production.sql` → `02_story_ch17_24_check_production.sql` (ok=true, phases=71, defs_20_24=71)
3. 함수 5개 재배포 뒤 `03_engine_hash_production.sql` → `03_engine_hash_check_production.sql` (ok=true)

01·02 는 11/20 운영본(51598b76)과 e06e2c19 의 전체 설치본(tools/build_staging_sql.mjs 로 새로 만든 것)을
오프라인 PGlite 에서 비교한 차이 그대로이며, 11/20 기준 DB 에 적용하면 e06e2c19 와 카탈로그·카드·스킬 메타가 같아짐을 확인함.
02 가 CH17~24 최종 정의를 통째로 넣으므로 #737~#741·#743·#744 운영 SQL 은 들어 있는 셈(다시 돌려도 결과 같음).
#742 fix_story_final_special_tickets_production.sql 은 함수 2개(_clear_grant_v2 · _story_ticket_sync)를 바꾸므로 따로 실행.
skill_lv_pstep_hash_production.sql 은 03 이 대신함(중간 해시라 돌리면 STOP).
