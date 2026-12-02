-- 11_review_accounts_age_verified_production.sql 확인 (읽기 전용 단일 SELECT). 기대: ok=true, grants=3, verified=3.
select
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and to_regclass('public.review_age_grants') is not null
  and (select count(*) from public.review_age_grants) = 3
  and (select count(*) from public.review_age_grants g join public.profiles p on p.id = g.user_id where p.age_verified) = 3
  and not has_table_privilege('authenticated', 'public.review_age_grants', 'select')
  and not has_table_privilege('anon', 'public.review_age_grants', 'select') as ok,
  (select count(*) from public.review_age_grants) as grants,
  (select count(*) from public.review_age_grants g join public.profiles p on p.id = g.user_id where p.age_verified) as verified;
