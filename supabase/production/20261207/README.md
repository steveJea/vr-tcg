# 2026-12-07 시즌패스 31일

화면(`js/shop.js` «31일 이용»)·상품 안내(`shop-info.html`)·GCRB 설명서는 이미 31일입니다. 상점 데이터(`shop_products.reward.days`와 안내 문구)만 30일로 남아 있어 맞춥니다.

- 테섭 적용: 저장소 루트의 `supabase/seasonpass_31_days_20261207_staging.sql` 를 테섭 SQL Editor에서 실행한 뒤, `supabase/seasonpass_31_days_20261207_check_staging.sql` 로 `ok = true` 를 확인합니다.
- 본섭 적용: 형님 확인 후 이 폴더의 `seasonpass_31_days_production.sql` 를 운영 SQL Editor에서 실행하고, `seasonpass_31_days_check_production.sql` 로 확인합니다. 이 저장소에서 운영 SQL을 자동 실행하지 않습니다.

가격·보상·확률은 그대로입니다. 이미 구매한 패스의 기간은 소급하지 않고, 실행 이후 새로 사는 패스만 31일입니다.

예전 `supabase/seasonpass_31_staging.sql` 은 테섭 전용으로 31일 패치와 토스 테스트 결제를 함께 넣던 파일이고, 운영용은 만들어진 적이 없습니다. 이번 파일은 이용 기간만 바꿉니다. 상점 본문(`shop_v2_staging.sql` / `shop_v2_production.sql`)도 이제 31일이라, 나중에 상점 SQL을 다시 돌려도 30일로 돌아가지 않습니다.
