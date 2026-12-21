-- =====================================================================
-- PRODUCTION ONLY — htarwisgkkphutxxnuak (DB 고유번호 7692130048193495360). 테섭 DB에서는 STOP.
-- 구글 플레이 인앱결제 1단계 스키마 · 멱등 정산 RPC (2026-12-21)
-- 선행: shop_v2_production.sql + 2026-12-19 운영 패키지 (원화 상품 23종)
-- 재실행 안전(멱등). 기존 주문·구매·우편·지갑은 지우지 않습니다.
-- =====================================================================
begin;

do $play_guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: play billing production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.shop_products') is null
     or to_regclass('public.shop_purchases') is null
     or to_regclass('public.shop_passes') is null
     or to_regclass('public.shop_mail_queue') is null
     or to_regprocedure('public._shop_mail(uuid,jsonb,text,text,text)') is null
     or to_regprocedure('public._shop_pass_mail_sync(uuid)') is null
     or to_regprocedure('public._shop_paid_before(uuid,text)') is null
     or to_regprocedure('public._shop_mail_payload(jsonb)') is null then
    raise exception 'STOP: install shop_v2_production first';
  end if;
  if not exists (select 1 from public.shop_products where sku = 'sprem_10') then
    raise exception 'STOP: install 2026-12-19 production package first (shop_products 23종)';
  end if;
end $play_guard$;

-- 1) 구글 플레이 주문 기록 (토스 payment_orders와 분리, purchase_token 길이 제한 회피)
create table if not exists public.play_orders (
  order_id text primary key default ('vrp_' || replace(gen_random_uuid()::text, '-', ''))
    check (order_id ~ '^vrp_[a-f0-9]{32}$'),
  user_id uuid not null references auth.users(id) on delete restrict,
  product_id text not null references public.shop_products(sku),
  package_name text not null default 'kr.co.entincode.abyssgate'
    check (length(package_name) between 3 and 150),
  amount_krw integer not null check (amount_krw between 100 and 1000000),
  status text not null default 'pending' check (status in ('pending', 'paid', 'review', 'failed')),
  purchase_token text unique check (purchase_token is null or length(purchase_token) between 1 and 2048),
  play_order_id text check (play_order_id is null or length(play_order_id) between 1 and 128),
  created_at timestamptz not null default clock_timestamp(),
  paid_at timestamptz,
  receipt jsonb
);
create index if not exists play_orders_user_time on public.play_orders (user_id, created_at desc);

-- 2) 구글 플레이 영수증 정산 원장 (purchase_token PK = 100% 중복 지급 방지)
create table if not exists public.google_play_purchases (
  purchase_token text primary key check (length(purchase_token) between 1 and 2048),
  user_id uuid not null references auth.users(id) on delete restrict,
  product_id text not null references public.shop_products(sku),
  package_name text not null default 'kr.co.entincode.abyssgate'
    check (length(package_name) between 3 and 150),
  play_order_id text check (play_order_id is null or length(play_order_id) between 1 and 128),
  order_id text references public.play_orders(order_id) on delete set null,
  amount_krw integer not null check (amount_krw between 100 and 1000000),
  purchase_state integer not null check (purchase_state in (0, 1, 2)),
  consumption_state integer not null default 0 check (consumption_state in (0, 1)),
  acknowledgement_state integer not null default 0 check (acknowledgement_state in (0, 1)),
  purchase_type integer,
  is_test boolean not null default false,
  shop_purchase_id bigint,
  first_bonus boolean not null default false,
  granted boolean not null default false,
  consumed boolean not null default false,
  consumed_at timestamptz,
  review_reason text,
  receipt jsonb not null,
  raw_google jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists google_play_purchases_user_time
  on public.google_play_purchases (user_id, created_at desc);
create index if not exists google_play_purchases_play_order
  on public.google_play_purchases (play_order_id) where play_order_id is not null;

-- 3) RLS 및 권한: 본인 조회만 허용, 쓰기·정산은 service_role 전용
alter table public.play_orders enable row level security;
alter table public.google_play_purchases enable row level security;

revoke all on public.play_orders, public.google_play_purchases from public, anon, authenticated;
grant select on public.play_orders, public.google_play_purchases to authenticated;
grant all on public.play_orders, public.google_play_purchases to service_role;

drop policy if exists play_orders_own on public.play_orders;
create policy play_orders_own on public.play_orders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists google_play_purchases_own on public.google_play_purchases;
create policy google_play_purchases_own on public.google_play_purchases
  for select to authenticated using (user_id = auth.uid());

-- 4) 가드 함수
create or replace function public._play_billing_guard_v1()
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'play billing unavailable';
  end if;
end $$;

-- 5) 결제창 호출 전 사전 점검 (로그인 본인만 호출 가능)
create or replace function public.play_billing_check_v1(p_product text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  u uuid := auth.uid();
  p public.shop_products;
  mon date;
  today date;
begin
  perform public._play_billing_guard_v1();
  if u is null then raise exception 'login required'; end if;
  if p_product is null or length(p_product) = 0 then raise exception 'invalid item'; end if;
  select * into p from public.shop_products where sku = p_product and active;
  if not found then raise exception 'product unavailable'; end if;
  mon := public._shop_month();
  today := public._shop_day();
  if p.month_max is not null and (select count(*) from public.shop_purchases x where x.user_id = u and x.sku = p.sku and x.ym = mon) >= p.month_max then
    raise exception 'monthly limit';
  end if;
  if p.acct_max is not null and (select count(*) from public.shop_purchases x where x.user_id = u and x.sku = p.sku) >= p.acct_max then
    raise exception 'account limit';
  end if;
  if coalesce((p.reward->>'pass')::boolean, false)
     and exists (select 1 from public.shop_passes x where x.user_id = u and x.sku = p.sku and x.ends_on >= today and x.revoked_on is null) then
    raise exception 'pass active';
  end if;
  return jsonb_build_object('ok', true, 'sku', p.sku, 'name', p.name, 'amount', p.price_krw, 'tab', p.tab);
end $$;

-- 6) 멱등 정산·지급 RPC (service_role 전용 · 기존 _payment_settle_v1 규칙 그대로 우편함 지급)
create or replace function public._play_billing_settle_v1(
  p_uid uuid,
  p_token text,
  p_product text,
  p_package text,
  p_play_order_id text,
  p_purchase_state integer,
  p_consumption_state integer default 0,
  p_ack_state integer default 0,
  p_purchase_type integer default null,
  p_raw jsonb default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  gp public.google_play_purchases;
  p public.shop_products;
  o public.play_orders;
  mon date;
  today date;
  pid bigint;
  g jsonb;
  doubled boolean := false;
  days int;
  s int;
  start_on date;
  it jsonb;
  k int;
  r jsonb;
  problem text;
  is_test_flag boolean := coalesce(p_purchase_type = 0, false);
  pkg text := coalesce(nullif(trim(p_package), ''), 'kr.co.entincode.abyssgate');
  play_oid text := nullif(trim(coalesce(p_play_order_id, '')), '');
begin
  perform public._play_billing_guard_v1();
  if p_uid is null then raise exception 'login required'; end if;
  if p_token is null or length(p_token) not between 1 and 2048 then raise exception 'invalid token'; end if;
  if p_product is null or length(p_product) = 0 then raise exception 'invalid item'; end if;
  if p_purchase_state is distinct from 0 then raise exception 'payment not completed'; end if;

  -- 동일 토큰·유저 직렬화 (동시 중복 호출 차단)
  perform pg_advisory_xact_lock(hashtext('play:' || p_token));
  perform pg_advisory_xact_lock(hashtext('gem:' || p_uid::text));
  perform pg_advisory_xact_lock(hashtextextended('payments:' || p_uid::text, 0));

  -- 멱등 확인: 이미 정산된 purchase_token이면 기존 영수증 반환 (절대 이중 지급 없음)
  select * into gp from public.google_play_purchases where purchase_token = p_token for update;
  if found then
    if gp.user_id <> p_uid then raise exception 'purchase token conflict'; end if;
    if gp.product_id <> p_product then raise exception 'payment mismatch'; end if;
    return gp.receipt || jsonb_build_object('duplicate', true, 'consumed', gp.consumed);
  end if;

  select * into p from public.shop_products where sku = p_product and active for share;
  if not found then raise exception 'product unavailable'; end if;

  mon := public._shop_month();
  today := public._shop_day();

  -- 결제 진행 중 한도가 찬 경우: 지급 보류(review) 기록 후 반환
  if p.month_max is not null and (select count(*) from public.shop_purchases x where x.user_id = p_uid and x.sku = p.sku and x.ym = mon) >= p.month_max then
    problem := 'monthly limit';
  end if;
  if problem is null and p.acct_max is not null and (select count(*) from public.shop_purchases x where x.user_id = p_uid and x.sku = p.sku) >= p.acct_max then
    problem := 'account limit';
  end if;
  if problem is null and coalesce((p.reward->>'pass')::boolean, false)
     and exists (select 1 from public.shop_passes x where x.user_id = p_uid and x.sku = p.sku and x.ends_on >= today and x.revoked_on is null) then
    problem := 'pass active';
  end if;

  if problem is not null then
    insert into public.play_orders (user_id, product_id, package_name, amount_krw, status, purchase_token, play_order_id, paid_at)
    values (p_uid, p.sku, pkg, p.price_krw, 'review', p_token, play_oid, clock_timestamp())
    returning * into o;

    r := jsonb_build_object(
      'ok', true, 'provider', 'google_play', 'orderId', o.order_id, 'playOrderId', play_oid,
      'kind', case when p.tab = 'pass' then 'pass' else 'shop' end,
      'sku', p.sku, 'name', p.name, 'amount', p.price_krw, 'tab', p.tab,
      'mailed', false, 'granted', false, 'reason', problem, 'review', true,
      'isTest', is_test_flag, 'duplicate', false, 'consumed', false
    );
    update public.play_orders set receipt = r where order_id = o.order_id;
    insert into public.google_play_purchases (
      purchase_token, user_id, product_id, package_name, play_order_id, order_id, amount_krw,
      purchase_state, consumption_state, acknowledgement_state, purchase_type, is_test,
      granted, consumed, review_reason, receipt, raw_google
    ) values (
      p_token, p_uid, p.sku, pkg, play_oid, o.order_id, p.price_krw,
      p_purchase_state, coalesce(p_consumption_state, 0), coalesce(p_ack_state, 0), p_purchase_type, is_test_flag,
      false, (coalesce(p_consumption_state, 0) = 1), problem, r, p_raw
    );
    return r;
  end if;

  -- 상점 v2 지급 규칙(_payment_settle_v1과 동일)
  insert into public.shop_purchases (user_id, sku, ym) values (p_uid, p.sku, mon) returning id into pid;

  if coalesce((p.reward->>'pass')::boolean, false) then
    days := coalesce((p.reward->>'days')::int, 31);
    if days < 1 or days > 90 then raise exception 'invalid grant'; end if;
    select coalesce(max(x.seq), 0) + 1 into s from public.shop_passes x where x.user_id = p_uid and x.sku = p.sku;
    start_on := today;
    insert into public.shop_passes (user_id, sku, seq, starts_on, ends_on)
    values (p_uid, p.sku, s, start_on, start_on + (days - 1));
    perform public._shop_mail(
      p_uid, coalesce(p.reward->'first', '{}'::jsonb),
      p.name || ' 구매 보상',
      '상점에서 구매한 시즌패스 즉시 보상이에요. 매일 보상은 날짜별로 따로 와요.',
      'shop:' || pid || ':0'
    );
    perform public._shop_pass_mail_sync(p_uid);
  else
    g := p.reward - 'first_double' - 'later' - 'pass' - 'days' - 'first' - 'daily';
    if coalesce((p.reward->>'first_double')::boolean, false)
       and not exists (select 1 from public.shop_purchases x where x.user_id = p_uid and x.sku = p.sku and x.first_bonus and x.id <> pid)
       and not public._shop_paid_before(p_uid, p.payment_sku) then
      doubled := true;
      g := g || jsonb_build_object(
        'gem_paid', coalesce((g->>'gem_paid')::int, 0) * 2,
        'gem_free', coalesce((g->>'gem_free')::int, 0) * 2
      );
      update public.shop_purchases set first_bonus = true where id = pid;
    end if;
    perform public._shop_mail(
      p_uid, g,
      p.name || case when doubled then ' (첫 구매 2배)' else '' end,
      case when p.reward ? 'later' then '상점 구매 1일차 보상이에요. 다음 보상은 날짜별로 와요.' else '상점에서 구매한 상품이에요.' end,
      'shop:' || pid || ':1'
    );
    for it in select value from jsonb_array_elements(coalesce(p.reward->'later', '[]'::jsonb)) loop
      k := (it->>'day')::int;
      if k is null or k < 2 or k > 31 then raise exception 'invalid grant'; end if;
      insert into public.shop_mail_queue (user_id, mail_key, deliver_on, title, body, payload)
      values (p_uid, 'shop:' || pid || ':' || k, today + (k - 1), p.name || ' ' || k || '일차 보상', '상점 구매 ' || k || '일차 보상이에요.', public._shop_mail_payload(it->'grant'))
      on conflict do nothing;
    end loop;
  end if;

  insert into public.play_orders (user_id, product_id, package_name, amount_krw, status, purchase_token, play_order_id, paid_at)
  values (p_uid, p.sku, pkg, p.price_krw, 'paid', p_token, play_oid, clock_timestamp())
  returning * into o;

  r := jsonb_build_object(
    'ok', true, 'provider', 'google_play', 'orderId', o.order_id, 'playOrderId', play_oid,
    'kind', case when p.tab = 'pass' then 'pass' else 'shop' end,
    'sku', p.sku, 'name', p.name, 'amount', p.price_krw, 'tab', p.tab,
    'mailed', true, 'granted', true, 'firstBonus', doubled, 'purchaseId', pid,
    'isTest', is_test_flag, 'duplicate', false, 'consumed', (coalesce(p_consumption_state, 0) = 1)
  );
  update public.play_orders set receipt = r where order_id = o.order_id;

  insert into public.google_play_purchases (
    purchase_token, user_id, product_id, package_name, play_order_id, order_id, amount_krw,
    purchase_state, consumption_state, acknowledgement_state, purchase_type, is_test,
    shop_purchase_id, first_bonus, granted, consumed, consumed_at, receipt, raw_google
  ) values (
    p_token, p_uid, p.sku, pkg, play_oid, o.order_id, p.price_krw,
    p_purchase_state, coalesce(p_consumption_state, 0), coalesce(p_ack_state, 0), p_purchase_type, is_test_flag,
    pid, doubled, true, (coalesce(p_consumption_state, 0) = 1),
    case when coalesce(p_consumption_state, 0) = 1 then clock_timestamp() else null end,
    r, p_raw
  );

  return r;
end $$;

-- 7) 소모 완료 표시 RPC (service_role 전용)
create or replace function public._play_billing_mark_consumed_v1(p_token text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform public._play_billing_guard_v1();
  if p_token is null or length(p_token) not between 1 and 2048 then
    raise exception 'invalid token';
  end if;
  update public.google_play_purchases
     set consumed = true,
         consumption_state = 1,
         consumed_at = coalesce(consumed_at, clock_timestamp())
   where purchase_token = p_token;
  return jsonb_build_object('ok', true, 'consumed', found);
end $$;

-- 8) RPC 실행 권한 고정
revoke all on function
  public._play_billing_guard_v1(),
  public.play_billing_check_v1(text),
  public._play_billing_settle_v1(uuid, text, text, text, text, integer, integer, integer, integer, jsonb),
  public._play_billing_mark_consumed_v1(text)
from public, anon, authenticated;

grant execute on function public.play_billing_check_v1(text) to authenticated;
grant execute on function
  public._play_billing_settle_v1(uuid, text, text, text, text, integer, integer, integer, integer, jsonb),
  public._play_billing_mark_consumed_v1(text)
to service_role;

notify pgrst, 'reload schema';
commit;

select 'production play billing installed (play_orders + google_play_purchases)' as result;
