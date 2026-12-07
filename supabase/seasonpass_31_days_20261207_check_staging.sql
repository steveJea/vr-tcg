-- STAGING 확인 (읽기 전용) · seasonpass_31_days_20261207_staging.sql 적용 후 실행. ok = true 면 정상.
-- 아무것도 바꾸지 않습니다. 이미 산 패스의 종료일은 이 확인에 넣지 않습니다(소급하지 않음).
select
  ((select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
   and to_regclass('public.shop_products') is not null
   and (select count(*) from public.shop_products where sku in ('pass_1','pass_2','pass_3') and tab='pass' and active
          and (reward->>'days')::int = 31
          and blurb like '%31일%'
          and position('30일' in blurb) = 0
          and price_krw = case sku when 'pass_1' then 5500 when 'pass_2' then 22000 when 'pass_3' then 44000 end) = 3
  ) as ok,
  (select string_agg(sku||'='||(reward->>'days')||':'||price_krw, ',' order by sku)
     from public.shop_products where sku in ('pass_1','pass_2','pass_3')) as pass_days_prices,
  (select string_agg(sku||':'||blurb, ' | ' order by sku)
     from public.shop_products where sku in ('pass_1','pass_2','pass_3')) as blurbs;
