# 2026-12-05(토) 10:00 KST 운영 배포 번들 (#747~#795, 테섭 36f40fa 기준)

게임분류심사 제출본으로 고정하는 버전. 곧 오픈 잠금은 배포 뒤에도 유지하고, 심사 접수 직후 `supabase/maintenance_off_production.sql` 로 해제.
전체 순서·롤백·확인은 `docs/RELEASE_2026-12-05.md` (런북).

## Edge Functions (운영 htarwisgkkphutxxnuak 만, JWT verification ON)
`functions/<이름>/dashboard_single_file.ts` 전체를 각 함수 index.ts 에 붙여넣고 Deploy.
- pvp-verify-v3 · guildbattle-verify-v4 · arcade-verify-v5 · story-tower-verify-v6 · story-direct-verify-v7
- 생성: `node tools/build_release_20261205.mjs` = 테섭 `supabase/functions/<이름>/dashboard_single_file.ts` + 공식 `productionBundle()` 규칙.
- 해시(앞 8자): pvp a9ef1cec · guild 57745a85 · arcade f9047535 · v6 ef13382e · v7 e6a70551 (= `supabase/sheet_skills1127_production.sql` 이 바꾸는 목표 해시)
- identity-verify(다날 본인인증): `supabase/functions/identity-verify/dashboard_single_file.ts` 를 그대로(운영 Origin 이미 포함). JWT ON.
- 쓰지 말 것: `supabase/functions/<5개>`(테섭 전용, 운영 503) · `production/20261128` 이전 폴더(옛 해시).

## 이 폴더 SQL (번호 순)
| 파일 | 내용 | 확인 |
|---|---|---|
| 10_identity_verify_production.sql | 본인인증 기록 표·RPC (DI 해시만, 게이트 안 켬) | 10_identity_verify_check_production.sql : 모든 칸 true |
| 11_review_accounts_age_verified_production.sql | 심의용 계정 3개 age_verified=true + 곧 오픈 허용 이메일 추가 (이메일 3개 채워서) | 11_review_accounts_check_production.sql : ok=true, 3, 3 |
| 11_review_accounts_revoke_production.sql | (되돌릴 때만) 위 부여 취소 | — |
| 20_ach_player_lv_production.sql | #783 업적 「모험가의 길」 서버 레벨 지급 | 20_ach_player_lv_check_production.sql : ok=true, grant_log_missing=0 |
| 30_age_gate_on_production.sql | 성인인증 게이트 켜기 (맨 마지막. 10·11 없으면 STOP) | 31_age_gate_after_check_production.sql |
| 30_age_gate_off_production.sql | 게이트 끄기 (문제 시 즉시) | 결과 enabled=false |

10·20·30 은 테섭 파일(`identity_verify_staging.sql`·`ach_player_lv_20261202_staging.sql`·`age_gate_on/off_staging.sql`)과 본문이 같고
DB 가드·문구만 운영으로 바뀐 생성물(직접 고치지 말 것). 30_on 에는 "10·11 먼저" 가드가 추가됨.
검사: `node tools/test_release_20261205.mjs` (+ `tools/test_ach_player_lv_sql.mjs` 로 같은 본문 동작 검사).
