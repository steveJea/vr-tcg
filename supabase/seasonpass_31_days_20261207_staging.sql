-- STAGING ONLY (cuyqchmdcnsgzkwyclji · DB 고유번호 7703759698107299042). 운영 DB 에서는 STOP.
-- 시즌패스(pass_1·pass_2·pass_3) 이용 기간만 30일 → 31일. 가격·즉시보상·매일보상·확률은 그대로.
-- 이미 구매한 패스의 시작일·종료일은 바꾸지 않음(소급 연장·이중 지급 없음). 이 파일을 실행한 뒤 새로 사는 패스만 31일.
-- 화면(js/shop.js «31일 이용»)·상품 안내(shop-info.html)·GCRB 설명서와 데이터를 맞추기 위함.
-- 선행: shop_products 표(shop_v2_staging 또는 동등 상점 설치). 한 번에 실행 · 재실행 안전.
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: season pass 31 days staging only';
  end if;
  if to_regclass('public.shop_products') is null then
    raise exception 'STOP: shop_products not installed';
  end if;
  if (select count(*) from public.shop_products where sku in ('pass_1','pass_2','pass_3') and tab='pass') <> 3 then
    raise exception 'STOP: pass_1 / pass_2 / pass_3 rows missing';
  end if;
end $guard$;

update public.shop_products
   set reward = jsonb_set(reward, '{days}', '31'::jsonb),
       blurb = replace(blurb, '30일', '31일')
 where sku in ('pass_1','pass_2','pass_3') and tab='pass';

commit;
select sku, blurb, price_krw, (reward->>'days')::int as days, reward->'first' as first, reward->'daily' as daily
  from public.shop_products
 where sku in ('pass_1','pass_2','pass_3')
 order by sku;
