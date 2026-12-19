-- 게이트 켠 뒤 확인 (읽기 전용 단일 SELECT). 형님 계정으로 운영에서 본인인증 1회 성공한 뒤 실행.
-- 기대: gate_on=true, real_verified>=1(형님 본인인증 성공), review_ok=3, last_status='verified'.
-- real_verified=0 이거나 last_status 가 'failed'/'claimed' 로 남으면 → 30_age_gate_off_production.sql 실행 후 코드(화면에 나온 '코드: ...')를 알려 주세요.
select
  (select enabled from public.app_flags where key = 'age_verification_required') as gate_on,
  (select count(*) from public.identity_verified_users) as real_verified,
  (select count(*) from public.review_age_grants g join public.profiles p on p.id = g.user_id where p.age_verified) as review_ok,
  (select status from public.identity_verifications order by created_at desc limit 1) as last_status,
  (select fail_code from public.identity_verifications order by created_at desc limit 1) as last_fail_code,
  (select count(*) from public.identity_verifications where created_at > now() - interval '1 hour') as tries_last_hour,
  (select count(*) from public.profiles where age_verified) as all_age_verified;
