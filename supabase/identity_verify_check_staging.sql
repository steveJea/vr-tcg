-- identity_verify_staging.sql 확인용 (읽기 전용 단일 SELECT). staging ONLY.
select
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042' as is_staging,
  to_regclass('public.identity_verifications') is not null as has_requests,
  to_regclass('public.identity_verified_users') is not null as has_verified,
  (select relrowsecurity from pg_class where oid = to_regclass('public.identity_verifications')) as rls_requests,
  (select relrowsecurity from pg_class where oid = to_regclass('public.identity_verified_users')) as rls_verified,
  (select count(*) from pg_proc where proname in ('identity_verify_prepare', 'identity_verify_claim', 'identity_verify_finish')) = 3 as has_rpcs,
  case when to_regprocedure('public.identity_verify_finish(uuid, text, boolean, text, text)') is null then null else not has_function_privilege('authenticated', 'public.identity_verify_finish(uuid, text, boolean, text, text)', 'execute') end as finish_service_only,
  case when to_regclass('public.identity_verified_users') is null then null else not has_column_privilege('authenticated', 'public.identity_verified_users', 'di_hmac', 'select') end as di_hash_hidden;
