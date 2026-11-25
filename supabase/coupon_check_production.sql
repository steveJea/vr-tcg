-- 확인용 (읽기 전용, SELECT 하나). coupon_production.sql 실행 뒤. ok = true 면 설치 정상.
-- coupons 에 최근 쿠폰 10개(코드·사용 수·한도·만료·상태)가 보여요.
select
  ((select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360')
  and to_regclass('public.coupons') is not null
  and to_regclass('public.coupon_redemptions') is not null
  and to_regclass('public.coupon_attempts') is not null
  and to_regprocedure('public.coupon_redeem(text)') is not null
  and to_regprocedure('public.admin_coupon_create(text,text,text,jsonb,integer,timestamp with time zone,text)') is not null
  and to_regprocedure('public.admin_coupon_list(integer)') is not null
  and to_regprocedure('public.admin_coupon_set_active(bigint,boolean)') is not null
  and (select bool_and(c.relrowsecurity) from pg_class c where c.oid in (to_regclass('public.coupons'), to_regclass('public.coupon_redemptions'), to_regclass('public.coupon_attempts')))
  and not has_table_privilege('anon', 'public.coupons', 'select')
  and not has_table_privilege('authenticated', 'public.coupons', 'select')
  and not has_table_privilege('authenticated', 'public.coupon_redemptions', 'select')
  and not has_table_privilege('authenticated', 'public.coupon_attempts', 'select')
  and not has_function_privilege('anon', 'public.coupon_redeem(text)', 'execute')
  and has_function_privilege('authenticated', 'public.coupon_redeem(text)', 'execute')
  and not has_function_privilege('anon', 'public.admin_coupon_create(text,text,text,jsonb,integer,timestamp with time zone,text)', 'execute') as ok,
  (select count(*) from public.coupons) as coupons,
  (select count(*) from public.coupon_redemptions) as redemptions,
  (select count(*) from public.coupon_attempts where not ok and at > now() - interval '1 day') as failed_24h,
  (select jsonb_agg(jsonb_build_object('code', c.code, 'used', c.used_count, 'max', c.max_uses, 'active', c.active,
      'expires_kst', to_char(c.expires_at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI'), 'payload', c.payload) order by c.id desc)
     from (select * from public.coupons order by id desc limit 10) c) as recent;
