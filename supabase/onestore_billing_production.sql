-- =====================================================================
-- PRODUCTION ONLY — htarwisgkkphutxxnuak (DB 고유번호 7692130048193495360). 다른 DB에서는 STOP.
-- 원스토어 인앱결제 (IAP v21 + Server API v7) 스키마 · 멱등 정산 RPC (2026-12-21)
-- 선행: shop_v2_production.sql + 2026-12-19 운영 패키지 (원화 상품 23종)
-- 재실행 안전(멱등). 기존 주문·구매·우편·지갑은 지우지 않습니다.
-- =====================================================================
begin;

do $onestore_guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: onestore billing production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.shop_products') is null
     or to_regclass('public.shop_purchases') is null
     or to_regclass('public.shop_passes') is null
     or to_regclass('public.shop_mail_queue') is null
     or to_regprocedure('public._shop_mail(uuid,jsonb,text,text,text)') is null
     or to_regprocedure('public._shop_pass_mail_sync(uuid)') is null
     or to_regprocedure('public._shop_paid_before(uuid,text)') is null
     or to_regprocedure('public._shop_mail_payload(jsonb)') is null then
    raise exception 'STOP: install shop_v2 first';
  end if;
  if not exists (select 1 from public.shop_products where sku = 'sprem_10') then
    raise exception 'STOP: install 2026-12-19 production package first (shop_products 23종)';
  end if;
end $onestore_guard$;

-- 1) 원스토어 주문 기록 (nonce PK = 추측 불가 32바이트 hex, developerPayload 매칭 키)
create table if not exists public.onestore_orders (
  nonce text primary key
    check (nonce ~ '^[a-f0-9]{32,64}$'),
  user_id uuid not null references auth.users(id) on delete restrict,
  sku text not null references public.shop_products(sku),
  amount_krw integer not null check (amount_krw between 100 and 1000000),
  status text not null default 'pending' check (status in ('pending', 'paid', 'review', 'failed')),
  purchase_token text unique check (purchase_token is null or length(purchase_token) between 1 and 2048),
  receipt jsonb,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists onestore_orders_user_time on public.onestore_orders (user_id, created_at desc);

-- 2) 원스토어 영수증 정산 원장 (purchase_token PK = 100% 중복 지급 방지)
create table if not exists public.onestore_purchases (
  purchase_token text primary key check (length(purchase_token) between 1 and 2048),
  user_id uuid not null references auth.users(id) on delete restrict,
  sku text not null references public.shop_products(sku),
  order_nonce text references public.onestore_orders(nonce) on delete set null,
  purchase_id text check (purchase_id is null or length(purchase_id) between 1 and 128),
  amount_krw integer not null check (amount_krw between 100 and 1000000),
  sandbox boolean not null default false,
  shop_purchase_id bigint,
  first_bonus boolean not null default false,
  granted boolean not null default false,
  consumed boolean not null default false,
  consumed_at timestamptz,
  review_reason text,
  receipt jsonb not null,
  raw_onestore jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists onestore_purchases_user_time
  on public.onestore_purchases (user_id, created_at desc);
create index if not exists onestore_purchases_order_nonce
  on public.onestore_purchases (order_nonce) where order_nonce is not null;

-- 3) RLS 및 권한: 본인 조회만 허용, 쓰기·정산은 service_role / security definer RPC 전용
alter table public.onestore_orders enable row level security;
alter table public.onestore_purchases enable row level security;

revoke all on public.onestore_orders, public.onestore_purchases from public, anon, authenticated;
grant select on public.onestore_orders, public.onestore_purchases to authenticated;
grant all on public.onestore_orders, public.onestore_purchases to service_role;

drop policy if exists onestore_orders_own on public.onestore_orders;
create policy onestore_orders_own on public.onestore_orders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists onestore_purchases_own on public.onestore_purchases;
create policy onestore_purchases_own on public.onestore_purchases
  for select to authenticated using (user_id = auth.uid());

-- 4) 가드 함수
create or replace function public._onestore_billing_guard_v1()
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'onestore billing unavailable';
  end if;
end $$;

-- 5) 주문 nonce 사전 발급 + 한도 점검 (로그인 본인만 호출 가능)
create or replace function public.onestore_billing_create_order_v1(p_product text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  u uuid := auth.uid();
  p public.shop_products;
  mon date;
  today date;
  v_nonce text;
begin
  perform public._onestore_billing_guard_v1();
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

  -- 추측 불가 32바이트(64 hex) nonce 생성
  v_nonce := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.onestore_orders (nonce, user_id, sku, amount_krw, status)
  values (v_nonce, u, p.sku, p.price_krw, 'pending');

  return jsonb_build_object(
    'ok', true,
    'nonce', v_nonce,
    'sku', p.sku,
    'name', p.name,
    'amount', p.price_krw,
    'tab', p.tab
  );
end $$;

-- 6) 주문 상태 조회 (로그인 본인 주문만 조회)
create or replace function public.onestore_billing_order_status_v1(p_nonce text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  u uuid := auth.uid();
  o public.onestore_orders;
begin
  perform public._onestore_billing_guard_v1();
  if u is null then raise exception 'login required'; end if;
  if p_nonce is null or p_nonce !~ '^[a-f0-9]{32,64}$' then raise exception 'invalid order'; end if;

  select * into o from public.onestore_orders where nonce = p_nonce and user_id = u;
  if not found then raise exception 'order not found'; end if;

  return jsonb_build_object(
    'ok', true,
    'nonce', o.nonce,
    'sku', o.sku,
    'status', o.status,
    'granted', coalesce((o.receipt->>'granted')::boolean, false),
    'firstBonus', coalesce((o.receipt->>'firstBonus')::boolean, false),
    'reason', o.receipt->>'reason',
    'receipt', o.receipt,
    'updatedAt', o.updated_at
  );
end $$;

-- 7) 멱등 정산·지급 RPC (service_role 전용 · play_billing_production.sql 우편함 지급 규칙과 동일)
create or replace function public._onestore_billing_settle_v1(
  p_nonce text,
  p_token text,
  p_product text,
  p_purchase_id text default null,
  p_sandbox boolean default false,
  p_consumption_state integer default 0,
  p_raw jsonb default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  op public.onestore_purchases;
  o public.onestore_orders;
  p public.shop_products;
  u uuid;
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
  os_pid text := nullif(trim(coalesce(p_purchase_id, '')), '');
begin
  perform public._onestore_billing_guard_v1();
  if p_nonce is null or p_nonce !~ '^[a-f0-9]{32,64}$' then raise exception 'invalid order'; end if;
  if p_token is null or length(p_token) not between 1 and 2048 then raise exception 'invalid token'; end if;
  if p_product is null or length(p_product) = 0 then raise exception 'invalid item'; end if;

  -- 동일 토큰·주문 직렬화
  perform pg_advisory_xact_lock(hashtext('onestore:' || p_token));
  perform pg_advisory_xact_lock(hashtext('onestore_order:' || p_nonce));

  -- 1) 주문 조회 (developerPayload === nonce 매칭)
  select * into o from public.onestore_orders where nonce = p_nonce for update;
  if not found then raise exception 'order not found'; end if;
  if o.sku <> p_product then raise exception 'payment mismatch'; end if;
  u := o.user_id;

  -- 유저 직렬화 (동시 중복 호출 차단)
  perform pg_advisory_xact_lock(hashtext('gem:' || u::text));
  perform pg_advisory_xact_lock(hashtextextended('payments:' || u::text, 0));

  -- 2) 멱등 확인: 이미 정산된 purchase_token이면 기존 영수증 반환 (절대 이중 지급 없음)
  select * into op from public.onestore_purchases where purchase_token = p_token for update;
  if found then
    if op.user_id <> u then raise exception 'purchase token conflict'; end if;
    if op.sku <> p_product then raise exception 'payment mismatch'; end if;
    return op.receipt || jsonb_build_object('duplicate', true, 'consumed', op.consumed);
  end if;

  -- 같은 주문에 이미 다른 토큰이 정산됐는지 확인
  if o.status in ('paid', 'review') and o.purchase_token is not null and o.purchase_token <> p_token then
    raise exception 'order already settled';
  end if;

  select * into p from public.shop_products where sku = p_product and active for share;
  if not found then raise exception 'product unavailable'; end if;

  mon := public._shop_month();
  today := public._shop_day();

  -- 결제 진행 중 한도가 찬 경우: 지급 보류(review) 기록 후 반환
  if p.month_max is not null and (select count(*) from public.shop_purchases x where x.user_id = u and x.sku = p.sku and x.ym = mon) >= p.month_max then
    problem := 'monthly limit';
  end if;
  if problem is null and p.acct_max is not null and (select count(*) from public.shop_purchases x where x.user_id = u and x.sku = p.sku) >= p.acct_max then
    problem := 'account limit';
  end if;
  if problem is null and coalesce((p.reward->>'pass')::boolean, false)
     and exists (select 1 from public.shop_passes x where x.user_id = u and x.sku = p.sku and x.ends_on >= today and x.revoked_on is null) then
    problem := 'pass active';
  end if;

  if problem is not null then
    r := jsonb_build_object(
      'ok', true, 'provider', 'onestore', 'orderNonce', o.nonce, 'purchaseId', os_pid,
      'kind', case when p.tab = 'pass' then 'pass' else 'shop' end,
      'sku', p.sku, 'name', p.name, 'amount', p.price_krw, 'tab', p.tab,
      'mailed', false, 'granted', false, 'reason', problem, 'review', true,
      'sandbox', coalesce(p_sandbox, false), 'duplicate', false, 'consumed', (coalesce(p_consumption_state, 0) = 1)
    );
    update public.onestore_orders
       set status = 'review', purchase_token = p_token, receipt = r, updated_at = clock_timestamp()
     where nonce = o.nonce;
    insert into public.onestore_purchases (
      purchase_token, user_id, sku, order_nonce, purchase_id, amount_krw, sandbox,
      granted, consumed, consumed_at, review_reason, receipt, raw_onestore
    ) values (
      p_token, u, p.sku, o.nonce, os_pid, p.price_krw, coalesce(p_sandbox, false),
      false, (coalesce(p_consumption_state, 0) = 1),
      case when coalesce(p_consumption_state, 0) = 1 then clock_timestamp() else null end,
      problem, r, p_raw
    );
    return r;
  end if;

  -- 상점 v2 지급 규칙(_play_billing_settle_v1과 동일)
  insert into public.shop_purchases (user_id, sku, ym) values (u, p.sku, mon) returning id into pid;

  if coalesce((p.reward->>'pass')::boolean, false) then
    days := coalesce((p.reward->>'days')::int, 31);
    if days < 1 or days > 90 then raise exception 'invalid grant'; end if;
    select coalesce(max(x.seq), 0) + 1 into s from public.shop_passes x where x.user_id = u and x.sku = p.sku;
    start_on := today;
    insert into public.shop_passes (user_id, sku, seq, starts_on, ends_on)
    values (u, p.sku, s, start_on, start_on + (days - 1));
    perform public._shop_mail(
      u, coalesce(p.reward->'first', '{}'::jsonb),
      p.name || ' 구매 보상',
      '상점에서 구매한 시즌패스 즉시 보상이에요. 매일 보상은 날짜별로 따로 와요.',
      'shop:' || pid || ':0'
    );
    perform public._shop_pass_mail_sync(u);
  else
    g := p.reward - 'first_double' - 'later' - 'pass' - 'days' - 'first' - 'daily';
    if coalesce((p.reward->>'first_double')::boolean, false)
       and not exists (select 1 from public.shop_purchases x where x.user_id = u and x.sku = p.sku and x.first_bonus and x.id <> pid)
       and not public._shop_paid_before(u, p.payment_sku) then
      doubled := true;
      g := g || jsonb_build_object(
        'gem_paid', coalesce((g->>'gem_paid')::int, 0) * 2,
        'gem_free', coalesce((g->>'gem_free')::int, 0) * 2
      );
      update public.shop_purchases set first_bonus = true where id = pid;
    end if;
    perform public._shop_mail(
      u, g,
      p.name || case when doubled then ' (첫 구매 2배)' else '' end,
      case when p.reward ? 'later' then '상점 구매 1일차 보상이에요. 다음 보상은 날짜별로 와요.' else '상점에서 구매한 상품이에요.' end,
      'shop:' || pid || ':1'
    );
    for it in select value from jsonb_array_elements(coalesce(p.reward->'later', '[]'::jsonb)) loop
      k := (it->>'day')::int;
      if k is null or k < 2 or k > 31 then raise exception 'invalid grant'; end if;
      insert into public.shop_mail_queue (user_id, mail_key, deliver_on, title, body, payload)
      values (u, 'shop:' || pid || ':' || k, today + (k - 1), p.name || ' ' || k || '일차 보상', '상점 구매 ' || k || '일차 보상이에요.', public._shop_mail_payload(it->'grant'))
      on conflict do nothing;
    end loop;
  end if;

  r := jsonb_build_object(
    'ok', true, 'provider', 'onestore', 'orderNonce', o.nonce, 'purchaseId', os_pid,
    'kind', case when p.tab = 'pass' then 'pass' else 'shop' end,
    'sku', p.sku, 'name', p.name, 'amount', p.price_krw, 'tab', p.tab,
    'mailed', true, 'granted', true, 'firstBonus', doubled, 'shopPurchaseId', pid,
    'sandbox', coalesce(p_sandbox, false), 'duplicate', false, 'consumed', (coalesce(p_consumption_state, 0) = 1)
  );

  update public.onestore_orders
     set status = 'paid', purchase_token = p_token, receipt = r, updated_at = clock_timestamp()
   where nonce = o.nonce;

  insert into public.onestore_purchases (
    purchase_token, user_id, sku, order_nonce, purchase_id, amount_krw, sandbox,
    shop_purchase_id, first_bonus, granted, consumed, consumed_at, receipt, raw_onestore
  ) values (
    p_token, u, p.sku, o.nonce, os_pid, p.price_krw, coalesce(p_sandbox, false),
    pid, doubled, true, (coalesce(p_consumption_state, 0) = 1),
    case when coalesce(p_consumption_state, 0) = 1 then clock_timestamp() else null end,
    r, p_raw
  );

  return r;
end $$;

-- 8) 소모 완료 표시 RPC (service_role 전용)
create or replace function public._onestore_billing_mark_consumed_v1(p_token text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform public._onestore_billing_guard_v1();
  if p_token is null or length(p_token) not between 1 and 2048 then
    raise exception 'invalid token';
  end if;
  update public.onestore_purchases
     set consumed = true,
         consumed_at = coalesce(consumed_at, clock_timestamp())
   where purchase_token = p_token;
  return jsonb_build_object('ok', true, 'consumed', found);
end $$;

-- 9) RPC 실행 권한 고정
revoke all on function
  public._onestore_billing_guard_v1(),
  public.onestore_billing_create_order_v1(text),
  public.onestore_billing_order_status_v1(text),
  public._onestore_billing_settle_v1(text, text, text, text, boolean, integer, jsonb),
  public._onestore_billing_mark_consumed_v1(text)
from public, anon, authenticated;

grant execute on function
  public.onestore_billing_create_order_v1(text),
  public.onestore_billing_order_status_v1(text)
to authenticated;

grant execute on function
  public._onestore_billing_settle_v1(text, text, text, text, boolean, integer, jsonb),
  public._onestore_billing_mark_consumed_v1(text)
to service_role;

notify pgrst, 'reload schema';
commit;

select 'production onestore billing installed (onestore_orders + onestore_purchases)' as result;
