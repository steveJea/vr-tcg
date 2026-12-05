# 2026-12-05(토) 10:00 KST 운영 배포 번들 (#747~#813, 테섭 4aaae228 기준)

릴리스 브랜치 `release/2026-12-05` = main(11/28 운영 + 곧 오픈 잠금) + 테섭 `4aaae228`(#813 조우 m0060–m0074까지) 병합. 곧 오픈 잠금 코드는 유지. #798·#799 레이드 상한, #807 조직 의뢰, #808 행동력·소탕 기록을 포함. 엔진 해시 중 guildbattle만 06에서 `dcfa5aa1` → `9d4498b0` 으로 바뀌고, pvp `0817368c` · arcade `470e744e` · v6 `99388503` · v7 `5ccec27d` 는 05와 동일.

게임분류심사 제출본으로 고정하는 버전. 곧 오픈 잠금은 배포 뒤에도 유지하고, 심사 접수 직후 `supabase/maintenance_off_production.sql` 로 해제.
전체 순서·롤백·확인은 `docs/RELEASE_2026-12-05.md` (런북).

## 미리 실행 vs 12/5 당일만
- **언제든(읽기 전용)**: 모든 `*_check_production.sql`. 적용 전에도 실행 가능(아직이면 ok=false 일 수 있음).
- **12/5 09:00에만, 함수 재배포 후**: `05` · `06`(guildbattle 새 번들 + 05 다음. 미리 실행하면 전투 검증이 어긋남) · `20` · `21` · `22` · `23` · 기존 시트/소환/클리어 보상 SQL · `fix_acquisitions_multi_reward`(클리어 보상 다음).
- **22·23은 엔진 해시를 바꾸지 않지만**, 미리 실행하면 잠금 중에도 들어갈 수 있는 계정(형님·심의용)이 의뢰 보상을 먼저 받을 수 있어 **12/5 09:00에만** 실행하는 것을 권장.
- **12/4까지 준비만**: 심의용 계정 로그인, Secrets(단 `IDV_ENABLED` 제외), 백업 확인. 적용 SQL은 돌리지 않음.
- **게이트(30)·본인인증(10·11)**: 당일 10:00 코드 배포 이후, 런북 4~5단계.

권장 09:00 순서: 함수 5개 재배포(새 guildbattle 포함) → sheet_skills1127 → 05 → 06+확인 → 스토리 시트 → 스페셜 소환 풀 → 20 → 21 → 22+확인 → 23+확인 → story_clear_rewards → fix_acquisitions_multi_reward.

## Edge Functions (운영 htarwisgkkphutxxnuak 만, JWT verification ON)
`functions/<이름>/dashboard_single_file.ts` 전체를 각 함수 index.ts 에 붙여넣고 Deploy.
- pvp-verify-v3 · guildbattle-verify-v4 · arcade-verify-v5 · story-tower-verify-v6 · story-direct-verify-v7
- 생성: `node tools/build_release_20261205.mjs` = 테섭 `supabase/functions/<이름>/dashboard_single_file.ts` + 공식 `productionBundle()` 규칙.
- 해시(앞 8자): pvp 0817368c · guild 9d4498b0 · arcade 470e744e · v6 99388503 · v7 5ccec27d
  (운영 해시 순서: 11/28 → `supabase/sheet_skills1127_production.sql`(#747) → `05_min_age18_hash_production.sql`(#796·#797) → `06_raid_hitcap30k_weak_production.sql`(#799, guildbattle만))
- 06을 되돌릴 때: `functions/guildbattle-verify-v4/dashboard_single_file.min_age18_dcfa5aa1.ts` (05 직후 번들)를 붙여 재배포.
- identity-verify(다날 본인인증): `supabase/functions/identity-verify/dashboard_single_file.ts` 를 그대로(운영 Origin 이미 포함). JWT ON.
- 쓰지 말 것: `supabase/functions/<5개>`(테섭 전용, 운영 503) · `production/20261128` 이전 폴더(옛 해시).

## 이 폴더 SQL (번호 순)
| 파일 | 내용 | 확인 / 되돌림 |
|---|---|---|
| 05_min_age18_hash_production.sql | #796·#797 인물 나이 18세 반영(7~14세 어린이 제외) 엔진 해시 5개 (sheet_skills1127 다음, 아니면 STOP) | 05_min_age18_hash_check_production.sql : ok=true |
| 06_raid_hitcap30k_weak_production.sql | #799 토벌 직접 피해 상한 30,000·지속 피해 6,000, 약점 ×1.25, guildbattle 해시 dcfa5aa1→9d4498b0 (05 다음, 새 함수 번들 재배포 후) | 06_raid_hitcap30k_weak_check_production.sql : ok=true / 되돌림 06_raid_hitcap30k_weak_rollback_production.sql + dcfa5aa1 번들 재배포 |
| 10_identity_verify_production.sql | 본인인증 기록 표·RPC (DI 해시만, 게이트 안 켬) | 10_identity_verify_check_production.sql : 모든 칸 true |
| 11_review_accounts_age_verified_production.sql | 심의용 계정 3개 age_verified=true + 곧 오픈 허용 이메일 추가 (이메일 3개 채워서) | 11_review_accounts_check_production.sql : ok=true, 3, 3 |
| 11_review_accounts_revoke_production.sql | (되돌릴 때만) 위 부여 취소 | — |
| 20_ach_player_lv_production.sql | #783 업적 「모험가의 길」 서버 레벨 지급 | 20_ach_player_lv_check_production.sql : ok=true, grant_log_missing=0 |
| 21_dispatch_uid_fix_production.sql | #804 파견 [즉시 보내기] uid 모호 참조 수정(변수명 v_uid, 해금 게이트 유지) | 21_dispatch_uid_fix_check_production.sql : ok=true |
| 22_guild_quest_claim_production.sql | #807 조직 의뢰 [받기]를 서버 기록(집결·소환·PvP·탑·강화·토벌)으로만 셈 | 22_guild_quest_claim_check_production.sql : ok=true / 되돌림 22_guild_quest_claim_rollback_production.sql (23을 먼저) |
| 23_guild_quest_stamina_phase_log_production.sql | #808 행동력 소모·균열 정리 기록 표·트리거·story_sweep 기록 (22 다음) | 23_guild_quest_stamina_phase_log_check_production.sql : ok=true / 되돌림 23_guild_quest_stamina_phase_log_rollback_production.sql (표 데이터는 삭제하지 않음) |
| 30_age_gate_on_production.sql | 성인인증 게이트 켜기 (맨 마지막. 10·11 없으면 STOP) | 31_age_gate_after_check_production.sql |
| 30_age_gate_off_production.sql | 게이트 끄기 (문제 시 즉시) | 결과 enabled=false |

05·06·10·20·21·22·23·30 의 적용·확인 파일은 테섭 파일과 본문이 같고 DB 가드·문구만 운영으로 바뀐 생성물(직접 고치지 말 것). 되돌림 SQL과 11 revoke 는 손작성. 30_on 에는 "10·11 먼저" 가드가 추가됨.
검사: `node tools/test_release_20261205.mjs` (+ `tools/test_ach_player_lv_sql.mjs` 로 같은 본문 동작 검사).
