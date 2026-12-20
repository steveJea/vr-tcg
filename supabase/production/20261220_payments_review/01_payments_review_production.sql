-- =====================================================================
-- 운영(PRODUCTION) 토스페이먼츠 테스트 결제창 — PG 심사·관리자 계정 전용 (2026-12-20)
-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB에서는 STOP.
-- 선행: shop_v2_production.sql + 2026-12-19 운영 패키지(shop_products 23종), 관리자 SQL(_admin_guard/admin_allowlist).
-- 전체를 한 번에 실행. 재실행 안전(멱등). 기존 주문·구매·우편·지갑은 지우지 않습니다.
-- 일반 유저의 원화 상품은 계속 '결제 준비 중' (shop_buy 는 운영에서 계속 차단).
-- =====================================================================
begin;
do $pre$ begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then raise exception 'STOP: production htarwisgkkphutxxnuak only'; end if;
 if to_regclass('public.shop_products') is null or to_regprocedure('public._shop_mail(uuid,jsonb,text,text,text)') is null
    or to_regprocedure('public._shop_pass_mail_sync(uuid)') is null or to_regprocedure('public._shop_paid_before(uuid,text)') is null
    or to_regprocedure('public._shop_mail_payload(jsonb)') is null then
  raise exception 'STOP: install shop_v2_production first'; end if;
 if to_regprocedure('public._admin_guard()') is null then raise exception 'STOP: install admin SQL first'; end if;
 if to_regprocedure('public._gem_add(uuid,integer,integer,text,text,jsonb)') is null then raise exception 'STOP: install game wallet first'; end if;
end $pre$;

-- ---------------------------------------------------------------------
-- 원본: supabase/payments_staging.sql (DB 고유번호만 운영으로 교체)
-- ---------------------------------------------------------------------
-- 스테이징 결제 스키마(payments_staging.sql)를 운영 DB 고유번호로 옮긴 사본. 운영 PG 심사용 테스트 결제 전용.
do $payments_guard$
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then raise exception 'STOP: payments production htarwisgkkphutxxnuak only'; end if;
 if to_regprocedure('public._gem_add(uuid,integer,integer,text,text,jsonb)') is null then raise exception 'Install game wallet first'; end if;
end $payments_guard$;

create table if not exists public.payment_products (
 id text primary key check(id ~ '^[a-z][a-z0-9_]{0,40}$'), name text not null check(length(name) between 1 and 70),
 amount integer not null check(amount between 100 and 1000000), paid_gems integer not null check(paid_gems between 0 and 100000),
 bonus_gems integer not null default 0 check(bonus_gems between 0 and 100000), currency text not null default 'KRW' check(currency='KRW'),
 active boolean not null default true, placeholder boolean not null default true check(placeholder), sort integer not null default 0
);
-- BM 2026-11-10 심연석 충전. 최초 설치에만 넣음. 재실행은 운영자가 바꾼 가격을 덮지 않음 (do nothing).
-- 이미 깔린 테스트 DB의 옛 수량(gem_1000 1,000+100, gem_3000 3,000+450)은 supabase/shop_bm_staging.sql 이 고친다.
-- gem_500 의 25는 표기 수량 525 안의 기본 보너스(유료 500+무료 25)이지, 첫 구매 2배와 별개다.
insert into public.payment_products(id,name,amount,paid_gems,bonus_gems,sort) values
 ('gem_100','심연석 100',1100,100,0,1),('gem_500','심연석 525',5500,500,25,2),
 ('gem_1000','심연석 1,050',11000,1050,0,3),('gem_3000','심연석 3,200',33000,3200,0,4),
 ('gem_55000','심연석 5,500',55000,5500,0,5)
on conflict(id) do nothing;
create table if not exists public.payment_orders (
 order_id text primary key default ('vrs_'||replace(gen_random_uuid()::text,'-','')) check(order_id ~ '^vrs_[a-f0-9]{32}$'),
 user_id uuid not null references auth.users(id) on delete restrict, request_id uuid not null,
 product_id text not null references public.payment_products(id), order_name text not null,
 amount integer not null check(amount between 100 and 1000000), currency text not null check(currency='KRW'),
 paid_gems integer not null check(paid_gems>=0), bonus_gems integer not null check(bonus_gems>=0),
 status text not null default 'pending' check(status in ('pending','paid')), payment_key text unique check(length(payment_key) between 1 and 200),
 created_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null default (clock_timestamp()+interval '30 minutes'),
 bound_at timestamptz, paid_at timestamptz, receipt jsonb, unique(user_id,request_id),
 check((status='paid')=(receipt is not null and paid_at is not null)), check(status<>'paid' or payment_key is not null)
);
create index if not exists payment_orders_user_time on public.payment_orders(user_id,created_at desc);
-- 첫 구매 2배(BM 2026-11-10, 3배는 아님)를 정산 때 주문 스냅샷에 반영했는지. 환불은 이 스냅샷과 원장을 맞춘다.
alter table public.payment_orders add column if not exists first_bonus boolean not null default false;
alter table public.payment_products enable row level security;
alter table public.payment_orders enable row level security;
revoke all on public.payment_products,public.payment_orders from public,anon,authenticated;
grant select on public.payment_products,public.payment_orders to authenticated;
grant all on public.payment_products,public.payment_orders to service_role;
drop policy if exists payment_products_read on public.payment_products;
create policy payment_products_read on public.payment_products for select to authenticated using(active);
drop policy if exists payment_orders_own on public.payment_orders;
create policy payment_orders_own on public.payment_orders for select to authenticated using(user_id=auth.uid());

create or replace function public._payments_guard_v1() returns void language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then raise exception 'payments unavailable'; end if;
end $$;
create or replace function public.payment_create_v1(p_product text,p_request uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare u uuid:=auth.uid(); p public.payment_products; o public.payment_orders;
begin
 perform public._payments_guard_v1();
 if u is null then raise exception 'login required'; end if;
 if p_request is null or p_product is null then raise exception 'invalid order'; end if;
 perform pg_advisory_xact_lock(hashtextextended('payments:'||u::text,0));
 select * into o from public.payment_orders where user_id=u and request_id=p_request;
 if found then
  if o.product_id<>p_product then raise exception 'request conflict'; end if;
  return to_jsonb(o);
 end if;
 if (select count(*) from public.payment_orders where user_id=u and created_at>clock_timestamp()-interval '1 minute')>=10
 or (select count(*) from public.payment_orders where user_id=u and created_at>clock_timestamp()-interval '1 day')>=100 then raise exception 'rate limited'; end if;
 select * into p from public.payment_products where id=p_product and active for share;
 if not found then raise exception 'product unavailable'; end if;
 insert into public.payment_orders(user_id,request_id,product_id,order_name,amount,currency,paid_gems,bonus_gems)
 values(u,p_request,p.id,p.name,p.amount,p.currency,p.paid_gems,p.bonus_gems) returning * into o;
 return to_jsonb(o);
end $$;
-- Service-role only: binds the opaque provider key BEFORE contacting Toss. Retrying cannot substitute another key.
create or replace function public._payment_bind_v1(p_uid uuid,p_order text,p_key text,p_amount integer) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order and user_id=p_uid for update;
 if not found then raise exception 'order not found'; end if;
 if p_amount is null or p_amount<>o.amount or p_key is null or length(p_key) not between 1 and 200 then raise exception 'payment mismatch'; end if;
 if o.payment_key is not null and o.payment_key<>p_key then raise exception 'payment conflict'; end if;
 if o.payment_key is null and o.expires_at<clock_timestamp() then raise exception 'order expired'; end if;
 if o.payment_key is null then update public.payment_orders set payment_key=p_key,bound_at=clock_timestamp() where order_id=o.order_id returning * into o; end if;
 return to_jsonb(o);
end $$;
-- Trusted Edge calls only after authenticated Toss response; never accepts client-reported success.
create or replace function public._payment_settle_v1(p_uid uuid,p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_approved text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; g jsonb; r jsonb;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order and user_id=p_uid for update;
 if not found then raise exception 'order not found'; end if;
 if p_key is null or o.payment_key is distinct from p_key or p_amount is distinct from o.amount or p_currency is distinct from o.currency
 or p_status is distinct from 'DONE' or p_balance is distinct from o.amount or coalesce(p_approved,'')='' then raise exception 'payment mismatch'; end if;
 if o.status='paid' then return o.receipt; end if;
 -- 2× first purchase, once per SKU: listed grant PLUS an equal bonus (100 → 200). Not 3×.
 -- Built-in bonus (gem_500 +25 free) is part of the listed grant and is doubled with it.
 -- The order snapshot is doubled before the ledger insert so refunds still match d_paid/d_free.
 perform pg_advisory_xact_lock(hashtextextended('payments:'||p_uid::text,0));
 if not exists (select 1 from public.payment_orders where user_id=p_uid and product_id=o.product_id and status='paid' and order_id<>o.order_id) then
  update public.payment_orders set paid_gems=paid_gems*2, bonus_gems=bonus_gems*2, first_bonus=true where order_id=o.order_id returning * into o;
 end if;
 g:=public._gem_add(p_uid,o.bonus_gems,o.paid_gems,'iap','toss:'||o.order_id,jsonb_build_object('provider','toss-test','orderId',o.order_id,'amount',o.amount,'product',o.product_id,'firstBonus',o.first_bonus));
 if g is null then raise exception 'ledger conflict'; end if;
 r:=jsonb_build_object('ok',true,'orderId',o.order_id,'paidGems',o.paid_gems,'bonusGems',o.bonus_gems,'firstBonus',o.first_bonus,'wallet',g);
 update public.payment_orders set status='paid',paid_at=clock_timestamp(),receipt=r where order_id=o.order_id;
 return r;
end $$;
revoke all on function public._payments_guard_v1(),public.payment_create_v1(text,uuid),public._payment_bind_v1(uuid,text,text,integer),public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.payment_create_v1(text,uuid) to authenticated;
grant execute on function public._payment_bind_v1(uuid,text,text,integer),public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text) to service_role;

-- ---------------------------------------------------------------------
-- 원본: supabase/payments_refunds_staging.sql (DB 고유번호만 운영으로 교체)
-- ---------------------------------------------------------------------
-- Additive/re-runnable: preserves original receipts, orders, wallet and ledger.
do $guard$ begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then raise exception 'STOP: refunds production only'; end if;
 if to_regprocedure('public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text)') is null or to_regprocedure('public._admin_guard()') is null then raise exception 'Install payments and admin first'; end if;
end $guard$;
alter table public.payment_orders add column if not exists checkout_status text not null default 'open' check(checkout_status in ('open','canceled','failed','expired'));
alter table public.payment_orders add column if not exists closed_at timestamptz;
alter table public.payment_orders add column if not exists cancel_status text not null default 'none' check(cancel_status in ('none','processing','refunded','review'));
alter table public.payment_orders add column if not exists cancel_amount integer not null default 0 check(cancel_amount between 0 and amount);
alter table public.payment_orders add column if not exists canceled_at timestamptz;
-- status='paid' / original receipt remain historical proof of the original grant.
-- cancel_status is authoritative for subsequent refund/confirm operations.
create table if not exists public.payment_refunds (
 order_id text primary key references public.payment_orders(order_id) on delete restrict,
 actor_id uuid not null, state text not null default 'held' check(state in ('held','refunded','review')),
 amount integer not null check(amount>0), paid_gems integer not null check(paid_gems>=0), bonus_gems integer not null check(bonus_gems>=0),
 idempotency_key text not null unique, created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(), canceled_at timestamptz,
 cancel_amount integer not null default 0 check(cancel_amount between 0 and amount),
 provider_cancels jsonb, last_error text check(last_error in ('refund pending','provider mismatch','provider unavailable')), receipt jsonb
);
alter table public.payment_refunds enable row level security;
revoke all on public.payment_refunds from public,anon,authenticated;
grant all on public.payment_refunds to service_role;

-- Keep the original vetted grant/order logic; guard it under the SAME order row lock.
do $wrap$ begin
 if to_regprocedure('public._payment_create_base_v1(text,uuid)') is null then alter function public.payment_create_v1(text,uuid) rename to _payment_create_base_v1; end if;
 if to_regprocedure('public._payment_bind_base_v1(uuid,text,text,integer)') is null then alter function public._payment_bind_v1(uuid,text,text,integer) rename to _payment_bind_base_v1; end if;
 if to_regprocedure('public._payment_settle_base_v1(uuid,text,text,integer,text,text,integer,text)') is null then alter function public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text) rename to _payment_settle_base_v1; end if;
end $wrap$;
revoke all on function public._payment_create_base_v1(text,uuid),public._payment_bind_base_v1(uuid,text,text,integer),public._payment_settle_base_v1(uuid,text,text,integer,text,text,integer,text) from public,anon,authenticated,service_role;

create or replace function public.payment_create_v1(p_product text,p_request uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public._payments_guard_v1();
 if auth.uid() is null then raise exception 'login required'; end if;
 -- Abrupt tab/browser termination has no reliable client callback. Lazy server expiry.
 update public.payment_orders set checkout_status='expired',closed_at=clock_timestamp()
 where user_id=auth.uid() and status='pending' and checkout_status='open' and payment_key is null and expires_at<clock_timestamp();
 return public._payment_create_base_v1(p_product,p_request);
end $$;
create or replace function public._payment_bind_v1(p_uid uuid,p_order text,p_key text,p_amount integer) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order and user_id=p_uid for update;
 if not found then raise exception 'order not found'; end if;
 if o.cancel_status<>'none' then raise exception 'payment refunded'; end if;
 if o.checkout_status<>'open' then raise exception 'payment closed'; end if;
 return public._payment_bind_base_v1(p_uid,p_order,p_key,p_amount);
end $$;
create or replace function public._payment_settle_v1(p_uid uuid,p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_approved text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order and user_id=p_uid for update;
 if not found then raise exception 'order not found'; end if;
 if o.cancel_status<>'none' then raise exception 'payment refunded'; end if;
 if o.checkout_status<>'open' then raise exception 'payment closed'; end if;
 return public._payment_settle_base_v1(p_uid,p_order,p_key,p_amount,p_currency,p_status,p_balance,p_approved);
end $$;

-- This is ONLY abandoning an unapproved checkout, never a player money-refund RPC.
-- A client fail/cancel hint cannot modify an order already bound/paid by confirm.
create or replace function public.payment_abandon_v1(p_order text,p_reason text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders;
begin
 perform public._payments_guard_v1();
 if auth.uid() is null then raise exception 'login required'; end if;
 if p_reason is null or p_reason not in ('canceled','failed') then raise exception 'invalid request'; end if;
 select * into o from public.payment_orders where order_id=p_order and user_id=auth.uid() for update;
 if not found then raise exception 'order not found'; end if;
 if o.status='paid' or o.payment_key is not null then return jsonb_build_object('ok',true,'state','confirmation_required'); end if;
 if o.checkout_status='open' then
  update public.payment_orders set checkout_status=case when expires_at<clock_timestamp() then 'expired' else p_reason end,closed_at=clock_timestamp() where order_id=o.order_id returning * into o;
 end if;
 return jsonb_build_object('ok',true,'state',o.checkout_status);
end $$;

create or replace function public.admin_payment_orders_v1() returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public._payments_guard_v1(); perform public._admin_guard();
 update public.payment_orders set checkout_status='expired',closed_at=clock_timestamp()
 where status='pending' and checkout_status='open' and payment_key is null and expires_at<clock_timestamp();
 return jsonb_build_object('ok',true,'orders',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb) from
 (select o.order_id,o.order_name,o.amount,o.paid_gems,o.bonus_gems,o.status,o.checkout_status,o.cancel_status,o.cancel_amount,o.created_at,o.paid_at,o.canceled_at,
  coalesce(nullif(btrim(p.nickname),''),o.user_id::text) as buyer
  from public.payment_orders o left join public.profiles p on p.id=o.user_id order by o.created_at desc limit 100) t));
end $$;
create or replace function public.admin_payment_refund_lookup_v1(p_order text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds;
begin
 perform public._payments_guard_v1(); perform public._admin_guard();
 select * into o from public.payment_orders where order_id=p_order;
 if not found then raise exception 'order not found'; end if;
 select * into r from public.payment_refunds where order_id=p_order;
 return jsonb_build_object('order',to_jsonb(o),'refund',case when r.order_id is null then null else to_jsonb(r) end);
end $$;
create or replace function public.admin_payment_refund_prepare_v1(p_order text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds; w public.player_wallet; g public.gem_ledger; held jsonb; used_free bigint; used_paid bigint;
begin
 perform public._payments_guard_v1(); perform public._admin_guard();
 select * into o from public.payment_orders where order_id=p_order for update;
 if not found then raise exception 'order not found'; end if;
 select * into r from public.payment_refunds where order_id=p_order;
 if found then return jsonb_build_object('order',to_jsonb(o),'refund',to_jsonb(r)); end if;
 if o.status<>'paid' or o.payment_key is null or o.cancel_status<>'none' then raise exception 'refund not eligible'; end if;
 if o.paid_at+interval '7 days'<clock_timestamp() then raise exception 'refund cs review'; end if;
 -- Same wallet row lock as ALL gem spends/grants; no spend/refund TOCTOU.
 select * into w from public.player_wallet where user_id=o.user_id for update;
 if not found then raise exception 'refund cs review'; end if;
 select * into g from public.gem_ledger where user_id=o.user_id and ref='toss:'||o.order_id;
 if not found or g.d_paid<>o.paid_gems or g.d_free<>o.bonus_gems then raise exception 'refund cs review'; end if;
 -- Conservative FIFO eligibility, evaluated from immutable ledger IDs, not clock times.
 -- Later topups/rewards cannot hide consumption of this earlier purchased bundle.
 -- Refund/administrative debits also count conservatively; ambiguous cases go to CS.
 select coalesce(sum(greatest(-d_free,0)),0),coalesce(sum(greatest(-d_paid,0)),0) into used_free,used_paid
 from public.gem_ledger where user_id=o.user_id and id>g.id;
 if w.gem_paid<o.paid_gems or w.gem_free<o.bonus_gems or used_paid>g.paid_after-o.paid_gems
 or (o.bonus_gems>0 and used_free>g.free_after-o.bonus_gems) then raise exception 'refund cs review'; end if;
 held:=public._gem_add(o.user_id,-o.bonus_gems,-o.paid_gems,'refund_hold','toss-refund-hold:'||o.order_id,jsonb_build_object('orderId',o.order_id,'actor',auth.uid()));
 if held is null then raise exception 'refund cs review'; end if;
 insert into public.payment_refunds(order_id,actor_id,amount,paid_gems,bonus_gems,idempotency_key)
 values(o.order_id,auth.uid(),o.amount,o.paid_gems,o.bonus_gems,'vr-refund-'||o.order_id) returning * into r;
 update public.payment_orders set cancel_status='processing' where order_id=o.order_id returning * into o;
 return jsonb_build_object('order',to_jsonb(o),'refund',to_jsonb(r));
end $$;

-- Trusted Edge only, AFTER authenticated Toss re-fetch validates the entire cancellation.
create or replace function public._payment_refund_finish_v1(p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_cancels jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds; total bigint; at timestamptz; out jsonb;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order for update;
 select * into r from public.payment_refunds where order_id=p_order for update;
 if o.order_id is null or r.order_id is null then raise exception 'refund not eligible'; end if;
 if p_key is distinct from o.payment_key or p_amount is distinct from o.amount or p_currency is distinct from o.currency
 or p_status is distinct from 'CANCELED' or p_balance is distinct from 0 or jsonb_typeof(p_cancels) is distinct from 'array' then raise exception 'payment mismatch'; end if;
 if jsonb_array_length(p_cancels) not between 1 and 20 then raise exception 'payment mismatch'; end if;
 if exists(select 1 from jsonb_array_elements(p_cancels) x where x->>'cancelStatus' is distinct from 'DONE' or coalesce((x->>'cancelAmount')::integer,0)<=0 or coalesce(x->>'transactionKey','')='' or coalesce(x->>'canceledAt','')='') then raise exception 'payment mismatch'; end if;
 select sum((x->>'cancelAmount')::integer),max((x->>'canceledAt')::timestamptz) into total,at from jsonb_array_elements(p_cancels) x;
 if total is distinct from o.amount::bigint or (select count(distinct x->>'transactionKey') from jsonb_array_elements(p_cancels) x)<>jsonb_array_length(p_cancels) then raise exception 'payment mismatch'; end if;
 if r.state='refunded' then return r.receipt; end if;
 if not exists(select 1 from public.gem_ledger where user_id=o.user_id and ref='toss-refund-hold:'||o.order_id and d_free=-o.bonus_gems and d_paid=-o.paid_gems) then raise exception 'refund cs review'; end if;
 out:=jsonb_build_object('ok',true,'state','refunded','orderId',o.order_id,'amount',o.amount,'paidGems',o.paid_gems,'bonusGems',o.bonus_gems);
 update public.payment_refunds set state='refunded',cancel_amount=o.amount,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels,last_error=null,receipt=out where order_id=p_order;
 update public.payment_orders set cancel_status='refunded',cancel_amount=o.amount,canceled_at=at where order_id=p_order;
 return out;
end $$;
create or replace function public._payment_refund_note_v1(p_order text,p_error text) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public._payments_guard_v1();
 if p_error is null or p_error not in ('refund pending','provider mismatch','provider unavailable') then raise exception 'invalid request'; end if;
 -- Order-first lock order is shared by prepare/finish/confirm, avoiding lock inversion.
 perform 1 from public.payment_orders where order_id=p_order for update;
 update public.payment_refunds set last_error=p_error,updated_at=clock_timestamp(),state=case when p_error='provider mismatch' then 'review' else state end where order_id=p_order and state<>'refunded';
 update public.payment_orders set cancel_status='review' where order_id=p_order and cancel_status<>'refunded' and p_error='provider mismatch' and exists(select 1 from public.payment_refunds where order_id=p_order);
end $$;

revoke all on function public.payment_create_v1(text,uuid),public._payment_bind_v1(uuid,text,text,integer),public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text),public.payment_abandon_v1(text,text),public.admin_payment_orders_v1(),public.admin_payment_refund_lookup_v1(text),public.admin_payment_refund_prepare_v1(text),public._payment_refund_finish_v1(text,text,integer,text,text,integer,jsonb),public._payment_refund_note_v1(text,text) from public,anon,authenticated;
grant execute on function public.payment_create_v1(text,uuid),public.payment_abandon_v1(text,text),public.admin_payment_orders_v1(),public.admin_payment_refund_lookup_v1(text),public.admin_payment_refund_prepare_v1(text) to authenticated;
grant execute on function public._payment_bind_v1(uuid,text,text,integer),public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text),public._payment_refund_finish_v1(text,text,integer,text,text,integer,jsonb),public._payment_refund_note_v1(text,text) to service_role;

-- ---------------------------------------------------------------------
-- 원본: supabase/payments_webhook_staging.sql (DB 고유번호만 운영으로 교체)
-- ---------------------------------------------------------------------
-- Additive/re-runnable. Does not reset orders, receipts, wallet, or ledger.
-- Dashboard/external Toss cancels are reconciled from a service-role call that already
-- re-fetched the payment. This function does not trust a browser or webhook body.
do $guard$ begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then raise exception 'STOP: webhook production only'; end if;
 if to_regclass('public.payment_refunds') is null
 or to_regprocedure('public._payment_refund_finish_v1(text,text,integer,text,text,integer,jsonb)') is null
 or to_regprocedure('public._admin_guard()') is null then raise exception 'Install refunds first'; end if;
end $guard$;

alter table public.payment_orders add column if not exists cancel_origin text;
alter table public.payment_orders drop constraint if exists payment_orders_cancel_origin_check;
alter table public.payment_orders add constraint payment_orders_cancel_origin_check check (cancel_origin is null or cancel_origin in ('admin','toss'));
alter table public.payment_orders add column if not exists cancel_source text;
alter table public.payment_orders add column if not exists provider_status text;
alter table public.payment_orders add column if not exists provider_mid text;
alter table public.payment_orders drop constraint if exists payment_orders_cancel_source_check;
alter table public.payment_orders add constraint payment_orders_cancel_source_check check (cancel_source is null or cancel_source in ('admin','external'));
alter table public.payment_orders drop constraint if exists payment_orders_provider_status_check;
alter table public.payment_orders add constraint payment_orders_provider_status_check check (provider_status is null or provider_status in ('DONE','CANCELED','PARTIAL_CANCELED'));
alter table public.payment_orders drop constraint if exists payment_orders_provider_mid_check;
alter table public.payment_orders add constraint payment_orders_provider_mid_check check (provider_mid is null or provider_mid ~ '^[A-Za-z0-9_-]{1,64}$');

alter table public.payment_refunds add column if not exists source text;
update public.payment_refunds set source='admin' where source is null;
alter table public.payment_refunds alter column source set default 'admin';
alter table public.payment_refunds alter column source set not null;
alter table public.payment_refunds drop constraint if exists payment_refunds_source_check;
alter table public.payment_refunds add constraint payment_refunds_source_check check (source in ('admin','external'));
alter table public.payment_refunds alter column actor_id drop not null;
alter table public.payment_refunds drop constraint if exists payment_refunds_last_error_check;
alter table public.payment_refunds add constraint payment_refunds_last_error_check check (last_error is null or last_error in ('refund pending','provider mismatch','provider unavailable','external partial','external spent'));

-- Same full-cancel proof as the admin path. Also records who completed it.
create or replace function public._payment_refund_finish_v1(p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_cancels jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds; total bigint; at timestamptz; out jsonb;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order for update;
 select * into r from public.payment_refunds where order_id=p_order for update;
 if o.order_id is null or r.order_id is null then raise exception 'refund not eligible'; end if;
 if p_key is distinct from o.payment_key or p_amount is distinct from o.amount or p_currency is distinct from o.currency
 or p_status is distinct from 'CANCELED' or p_balance is distinct from 0 or jsonb_typeof(p_cancels) is distinct from 'array' then raise exception 'payment mismatch'; end if;
 if jsonb_array_length(p_cancels) not between 1 and 20 then raise exception 'payment mismatch'; end if;
 if exists(select 1 from jsonb_array_elements(p_cancels) x where x->>'cancelStatus' is distinct from 'DONE' or coalesce((x->>'cancelAmount')::integer,0)<=0 or coalesce(x->>'transactionKey','')='' or coalesce(x->>'canceledAt','')='') then raise exception 'payment mismatch'; end if;
 select sum((x->>'cancelAmount')::integer),max((x->>'canceledAt')::timestamptz) into total,at from jsonb_array_elements(p_cancels) x;
 if total is distinct from o.amount::bigint or (select count(distinct x->>'transactionKey') from jsonb_array_elements(p_cancels) x)<>jsonb_array_length(p_cancels) then raise exception 'payment mismatch'; end if;
 if r.state='refunded' then return r.receipt; end if;
 if not exists(select 1 from public.gem_ledger where user_id=o.user_id and ref='toss-refund-hold:'||o.order_id and d_free=-o.bonus_gems and d_paid=-o.paid_gems) then raise exception 'refund cs review'; end if;
 out:=jsonb_build_object('ok',true,'state','refunded','orderId',o.order_id,'amount',o.amount,'paidGems',o.paid_gems,'bonusGems',o.bonus_gems);
 update public.payment_refunds set state='refunded',cancel_amount=o.amount,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels,last_error=null,receipt=out where order_id=p_order;
 update public.payment_orders set cancel_status='refunded',cancel_amount=o.amount,canceled_at=at,cancel_source=coalesce(cancel_source,'admin'),provider_status='CANCELED',
  cancel_origin=case
   when cancel_origin='admin' or exists(select 1 from public.payment_refunds q where q.order_id=p_order and q.actor_id is not null and q.idempotency_key='vr-refund-'||p_order) then 'admin'
   when cancel_origin='toss' or exists(select 1 from public.payment_refunds q where q.order_id=p_order and q.idempotency_key='vr-external-'||p_order) then 'toss'
   else 'admin' end where order_id=p_order;
 return out;
end $$;

-- Approval-time Payment.secret. Not a webhook HMAC key. Never selected into the admin order list.
create table if not exists public.payment_provider_secrets (
 order_id text primary key references public.payment_orders(order_id) on delete restrict,
 secret text not null check (char_length(secret) between 1 and 50 and secret !~ '[[:cntrl:]]')
);
alter table public.payment_provider_secrets enable row level security;
revoke all on public.payment_provider_secrets from public,anon,authenticated;
grant all on public.payment_provider_secrets to service_role;

create or replace function public._payment_remember_secret_v1(p_order text,p_key text,p_secret text) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders;
begin
 perform public._payments_guard_v1();
 if p_secret is null or char_length(p_secret) not between 1 and 50 or p_secret ~ '[[:cntrl:]]' then raise exception 'payment mismatch'; end if;
 select * into o from public.payment_orders where order_id=p_order and status='paid' and payment_key=p_key;
 if not found then raise exception 'order not found'; end if;
 insert into public.payment_provider_secrets(order_id,secret) values(o.order_id,p_secret)
 on conflict(order_id) do update set secret=excluded.secret where public.payment_provider_secrets.secret=excluded.secret;
 if exists(select 1 from public.payment_provider_secrets where order_id=o.order_id and secret is distinct from p_secret) then raise exception 'payment mismatch'; end if;
end $$;

create or replace function public._payment_provider_key_v1(p_order text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; s text;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order;
 if not found or o.status<>'paid' or o.payment_key is null then return null; end if;
 select secret into s from public.payment_provider_secrets where order_id=o.order_id;
 return jsonb_build_object('order_id',o.order_id,'payment_key',o.payment_key,'amount',o.amount,'currency',o.currency,'secret',s);
end $$;

-- Service role only. p_* values are the Edge's authenticated Toss GET, never the webhook JSON.
create or replace function public._payment_external_reconcile_v1(p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_cancels jsonb,p_mid text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds; w public.player_wallet; g public.gem_ledger; held jsonb; out jsonb;
 total bigint; at timestamptz; used_free bigint; used_paid bigint; unused boolean:=false; already boolean:=false;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order for update;
 if not found or o.status<>'paid' or o.payment_key is null then return jsonb_build_object('ok',true,'state','ignored'); end if;
 if p_key is distinct from o.payment_key or p_amount is distinct from o.amount or p_currency is distinct from o.currency then raise exception 'payment mismatch'; end if;
 if p_mid is null or p_mid !~ '^[A-Za-z0-9_-]{1,64}$' then raise exception 'payment mismatch'; end if;
 if o.provider_mid is null then update public.payment_orders set provider_mid=p_mid where order_id=o.order_id; o.provider_mid:=p_mid;
 elsif o.provider_mid is distinct from p_mid then raise exception 'payment mismatch'; end if;
 select * into r from public.payment_refunds where order_id=o.order_id for update;
 if p_status='DONE' and p_balance is not distinct from o.amount and coalesce(jsonb_array_length(p_cancels),0)=0 then
  return jsonb_build_object('ok',true,'state',case when o.cancel_status='none' then 'open' else o.cancel_status end,'stale',o.cancel_status<>'none');
 end if;
 if p_status not in ('CANCELED','PARTIAL_CANCELED') or jsonb_typeof(p_cancels) is distinct from 'array' or jsonb_array_length(p_cancels) not between 1 and 20 then raise exception 'payment mismatch'; end if;
 if exists(select 1 from jsonb_array_elements(p_cancels) x where x->>'cancelStatus' is distinct from 'DONE' or coalesce((x->>'cancelAmount')::integer,0)<=0 or coalesce(x->>'transactionKey','')='' or coalesce(x->>'canceledAt','')='') then raise exception 'payment mismatch'; end if;
 select sum((x->>'cancelAmount')::integer),max((x->>'canceledAt')::timestamptz) into total,at from jsonb_array_elements(p_cancels) x;
 if (select count(distinct x->>'transactionKey') from jsonb_array_elements(p_cancels) x)<>jsonb_array_length(p_cancels) or total is null or total<=0 or total>o.amount then raise exception 'payment mismatch'; end if;
 if p_status='PARTIAL_CANCELED' then
  if p_balance is null or p_balance<=0 or p_balance>=o.amount or total is distinct from (o.amount-p_balance)::bigint then raise exception 'payment mismatch'; end if;
  -- An in-flight admin hold must keep its retry path. Ask Toss to deliver this notice again.
  if o.cancel_status='processing' or r.state='held' then return jsonb_build_object('ok',true,'state','processing','retry',true); end if;
  if r.state='refunded' or o.cancel_status='refunded' then
   update public.payment_refunds set last_error='external partial',cancel_amount=total::integer,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels where order_id=o.order_id;
   update public.payment_orders set provider_status='PARTIAL_CANCELED',cancel_amount=total::integer,canceled_at=coalesce(canceled_at,at),cancel_source=coalesce(cancel_source,'external'),
    cancel_origin=case when cancel_origin='admin' or exists(select 1 from public.payment_refunds q where q.order_id=o.order_id and q.actor_id is not null and q.idempotency_key='vr-refund-'||o.order_id) then 'admin' else coalesce(cancel_origin,'toss') end where order_id=o.order_id;
   return jsonb_build_object('ok',true,'state','review','reason','external partial','reclaimed',true);
  end if;
  if r.order_id is null then
   insert into public.payment_refunds(order_id,actor_id,state,amount,paid_gems,bonus_gems,idempotency_key,source,cancel_amount,canceled_at,provider_cancels,last_error)
   values(o.order_id,null,'review',o.amount,o.paid_gems,o.bonus_gems,'vr-external-'||o.order_id,'external',total::integer,at,p_cancels,'external partial');
  else
   update public.payment_refunds set state='review',source=case when source='admin' then source else 'external' end,cancel_amount=total::integer,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels,last_error='external partial' where order_id=o.order_id and state<>'refunded';
  end if;
  update public.payment_orders set cancel_status='review',cancel_amount=total::integer,canceled_at=at,cancel_source=coalesce(cancel_source,'external'),provider_status='PARTIAL_CANCELED',
   cancel_origin=case when cancel_origin='admin' or exists(select 1 from public.payment_refunds q where q.order_id=o.order_id and q.actor_id is not null and q.idempotency_key='vr-refund-'||o.order_id) then 'admin' else coalesce(cancel_origin,'toss') end where order_id=o.order_id;
  return jsonb_build_object('ok',true,'state','review','reason','external partial','reclaimed',false);
 end if;
 if p_status is distinct from 'CANCELED' or p_balance is distinct from 0 or total is distinct from o.amount::bigint then raise exception 'payment mismatch'; end if;
 if r.state='refunded' then
  update public.payment_orders set provider_status='CANCELED',cancel_amount=o.amount,canceled_at=coalesce(canceled_at,at) where order_id=o.order_id;
  return r.receipt;
 end if;
 select exists(select 1 from public.gem_ledger where user_id=o.user_id and ref='toss-refund-hold:'||o.order_id and d_free=-o.bonus_gems and d_paid=-o.paid_gems) into already;
 if r.order_id is not null and already then
  return public._payment_refund_finish_v1(o.order_id,o.payment_key,o.amount,o.currency,'CANCELED',0,p_cancels);
 end if;
 if not already then
  -- Same conservative FIFO as admin prepare. A later top-up does not prove this bundle is unused.
  select * into w from public.player_wallet where user_id=o.user_id for update;
  select * into g from public.gem_ledger where user_id=o.user_id and ref='toss:'||o.order_id;
  if w.user_id is not null and g.id is not null and g.d_paid=o.paid_gems and g.d_free=o.bonus_gems then
   select coalesce(sum(greatest(-d_free,0)),0),coalesce(sum(greatest(-d_paid,0)),0) into used_free,used_paid from public.gem_ledger where user_id=o.user_id and id>g.id;
   unused:=w.gem_paid>=o.paid_gems and w.gem_free>=o.bonus_gems and used_paid<=g.paid_after-o.paid_gems and (o.bonus_gems=0 or used_free<=g.free_after-o.bonus_gems);
  end if;
  if unused then
   begin
    held:=public._gem_add(o.user_id,-o.bonus_gems,-o.paid_gems,'refund_hold','toss-refund-hold:'||o.order_id,jsonb_build_object('orderId',o.order_id,'source','external'));
   exception when others then
    if position('not enough gem' in sqlerrm)=0 then raise; end if;
    held:=null;
   end;
   select exists(select 1 from public.gem_ledger where user_id=o.user_id and ref='toss-refund-hold:'||o.order_id and d_free=-o.bonus_gems and d_paid=-o.paid_gems) into already;
  end if;
 end if;
 if not already then
  if r.order_id is null then
   insert into public.payment_refunds(order_id,actor_id,state,amount,paid_gems,bonus_gems,idempotency_key,source,cancel_amount,canceled_at,provider_cancels,last_error)
   values(o.order_id,null,'review',o.amount,o.paid_gems,o.bonus_gems,'vr-external-'||o.order_id,'external',o.amount,at,p_cancels,'external spent');
  else
   update public.payment_refunds set state='review',source=case when source='admin' then source else 'external' end,cancel_amount=o.amount,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels,last_error='external spent' where order_id=o.order_id and state<>'refunded';
  end if;
  update public.payment_orders set cancel_status='review',cancel_amount=o.amount,canceled_at=at,cancel_source=coalesce(cancel_source,'external'),provider_status='CANCELED',
   cancel_origin=case when cancel_origin='admin' or exists(select 1 from public.payment_refunds q where q.order_id=o.order_id and q.actor_id is not null and q.idempotency_key='vr-refund-'||o.order_id) then 'admin' else coalesce(cancel_origin,'toss') end where order_id=o.order_id and cancel_status<>'refunded';
  return jsonb_build_object('ok',true,'state','review','reason','external spent','reclaimed',false);
 end if;
 out:=jsonb_build_object('ok',true,'state','refunded','orderId',o.order_id,'amount',o.amount,'paidGems',o.paid_gems,'bonusGems',o.bonus_gems);
 if r.order_id is null then
  insert into public.payment_refunds(order_id,actor_id,state,amount,paid_gems,bonus_gems,idempotency_key,source,cancel_amount,canceled_at,provider_cancels,last_error,receipt)
  values(o.order_id,null,'refunded',o.amount,o.paid_gems,o.bonus_gems,'vr-external-'||o.order_id,'external',o.amount,at,p_cancels,null,out);
 else
  update public.payment_refunds set state='refunded',source=case when source='admin' then source else 'external' end,cancel_amount=o.amount,canceled_at=at,updated_at=clock_timestamp(),provider_cancels=p_cancels,last_error=null,receipt=out where order_id=o.order_id;
 end if;
 update public.payment_orders set cancel_status='refunded',cancel_amount=o.amount,canceled_at=at,cancel_source=coalesce(cancel_source,'external'),provider_status='CANCELED',
  cancel_origin=case when cancel_origin='admin' or exists(select 1 from public.payment_refunds q where q.order_id=o.order_id and q.actor_id is not null and q.idempotency_key='vr-refund-'||o.order_id) then 'admin' else coalesce(cancel_origin,'toss') end where order_id=o.order_id;
 return out;
end $$;

-- Admin initiation is recorded here, before any webhook. A later webhook must not replace it.
create or replace function public.admin_payment_refund_prepare_v1(p_order text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; r public.payment_refunds; w public.player_wallet; g public.gem_ledger; held jsonb; used_free bigint; used_paid bigint;
begin
 perform public._payments_guard_v1(); perform public._admin_guard();
 select * into o from public.payment_orders where order_id=p_order for update;
 if not found then raise exception 'order not found'; end if;
 select * into r from public.payment_refunds where order_id=p_order;
 if found then return jsonb_build_object('order',to_jsonb(o),'refund',to_jsonb(r)); end if;
 if o.status<>'paid' or o.payment_key is null or o.cancel_status<>'none' then raise exception 'refund not eligible'; end if;
 if o.paid_at+interval '7 days'<clock_timestamp() then raise exception 'refund cs review'; end if;
 select * into w from public.player_wallet where user_id=o.user_id for update;
 if not found then raise exception 'refund cs review'; end if;
 select * into g from public.gem_ledger where user_id=o.user_id and ref='toss:'||o.order_id;
 if not found or g.d_paid<>o.paid_gems or g.d_free<>o.bonus_gems then raise exception 'refund cs review'; end if;
 select coalesce(sum(greatest(-d_free,0)),0),coalesce(sum(greatest(-d_paid,0)),0) into used_free,used_paid
 from public.gem_ledger where user_id=o.user_id and id>g.id;
 if w.gem_paid<o.paid_gems or w.gem_free<o.bonus_gems or used_paid>g.paid_after-o.paid_gems
 or (o.bonus_gems>0 and used_free>g.free_after-o.bonus_gems) then raise exception 'refund cs review'; end if;
 held:=public._gem_add(o.user_id,-o.bonus_gems,-o.paid_gems,'refund_hold','toss-refund-hold:'||o.order_id,jsonb_build_object('orderId',o.order_id,'actor',auth.uid()));
 if held is null then raise exception 'refund cs review'; end if;
 insert into public.payment_refunds(order_id,actor_id,amount,paid_gems,bonus_gems,idempotency_key,source)
 values(o.order_id,auth.uid(),o.amount,o.paid_gems,o.bonus_gems,'vr-refund-'||o.order_id,'admin') returning * into r;
 update public.payment_orders set cancel_status='processing',cancel_origin=case when cancel_origin is null then 'admin' else cancel_origin end where order_id=o.order_id returning * into o;
 return jsonb_build_object('order',to_jsonb(o),'refund',to_jsonb(r));
end $$;

create or replace function public.admin_payment_orders_v1() returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public._payments_guard_v1(); perform public._admin_guard();
 update public.payment_orders set checkout_status='expired',closed_at=clock_timestamp()
 where status='pending' and checkout_status='open' and payment_key is null and expires_at<clock_timestamp();
 return jsonb_build_object('ok',true,'orders',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb) from
 (select o.order_id,o.order_name,o.amount,o.paid_gems,o.bonus_gems,o.status,o.checkout_status,o.cancel_status,o.cancel_amount,o.created_at,o.paid_at,o.canceled_at,o.cancel_source,o.cancel_origin,o.provider_status,
  coalesce(nullif(btrim(p.nickname),''),o.user_id::text) as buyer
  from public.payment_orders o left join public.profiles p on p.id=o.user_id order by o.created_at desc limit 100) t));
end $$;

-- Backfill only rows whose refund key shows who started the cancel. Status alone is not evidence.
update public.payment_orders o set cancel_origin='admin'
where o.cancel_origin is null and exists(select 1 from public.payment_refunds r where r.order_id=o.order_id and r.actor_id is not null and r.idempotency_key='vr-refund-'||o.order_id);
update public.payment_orders o set cancel_origin='toss'
where o.cancel_origin is null and exists(select 1 from public.payment_refunds r where r.order_id=o.order_id and r.actor_id is null and r.source='external' and r.idempotency_key='vr-external-'||o.order_id);

revoke all on function public._payment_refund_finish_v1(text,text,integer,text,text,integer,jsonb),public._payment_remember_secret_v1(text,text,text),public._payment_provider_key_v1(text),public._payment_external_reconcile_v1(text,text,integer,text,text,integer,jsonb,text),public.admin_payment_refund_prepare_v1(text),public.admin_payment_orders_v1() from public,anon,authenticated;
grant execute on function public.admin_payment_refund_prepare_v1(text),public.admin_payment_orders_v1() to authenticated;
grant execute on function public._payment_refund_finish_v1(text,text,integer,text,text,integer,jsonb),public._payment_remember_secret_v1(text,text,text),public._payment_provider_key_v1(text),public._payment_external_reconcile_v1(text,text,integer,text,text,integer,jsonb,text) to service_role;
grant execute on function public.admin_payment_orders_v1() to authenticated;

-- ---------------------------------------------------------------------
-- 운영 전용 추가분 (2026-12-20): 토스페이먼츠 '테스트 키' 결제창 — PG 심사·관리자 계정만
--  · 운영에서는 라이브 키가 나오기 전까지 테스트 키만 씁니다. 테스트 결제는 실제 돈이 빠지지 않으므로
--    아래 허용 계정(관리자 + payment_review_testers 명단)만 주문 생성·승인·지급이 됩니다.
--  · 일반 유저는 서버(Edge)·DB 양쪽에서 막히고, 상점 원화 버튼도 '결제 준비 중'으로 남습니다.
--  · 지급은 상점 v2 규칙 그대로 📮 우편함 (첫 구매 2배 · 월/계정 한도 · 패스 활성 확인 · 팝업 2·3일차 예약).
--  · 결제 상품(payment_products)은 운영 shop_products 의 활성 원화 상품 23종과 가격을 그대로 맞춥니다.
-- 재실행 안전. 주문·구매 기록·우편·지갑은 지우지 않습니다.
-- ---------------------------------------------------------------------

-- 기존 표가 옛 제약으로 이미 있어도 23종을 받을 수 있게 제약을 넓힘 (여러 번 실행 안전)
alter table public.payment_products drop constraint if exists payment_products_id_check;
alter table public.payment_products add constraint payment_products_id_check check(id ~ '^[a-z][a-z0-9_]{0,40}$');
alter table public.payment_products drop constraint if exists payment_products_paid_gems_check;
alter table public.payment_products add constraint payment_products_paid_gems_check check(paid_gems between 0 and 100000);
alter table public.payment_orders drop constraint if exists payment_orders_product_id_fkey;
alter table public.payment_orders add constraint payment_orders_product_id_fkey foreign key (product_id) references public.payment_products(id);
alter table public.payment_orders drop constraint if exists payment_orders_paid_gems_check;
alter table public.payment_orders add constraint payment_orders_paid_gems_check check(paid_gems>=0);
alter table public.payment_refunds drop constraint if exists payment_refunds_paid_gems_check;
alter table public.payment_refunds add constraint payment_refunds_paid_gems_check check(paid_gems>=0);
alter table public.payment_orders add column if not exists shop_sku text;
alter table public.payment_orders add column if not exists shop_purchase_id bigint;

-- 결제 상품 = 운영 상점 원화 상품 (가격·이름 동기화). 상점에서 비활성인 상품은 결제도 비활성.
insert into public.payment_products(id,name,amount,paid_gems,bonus_gems,sort,active)
select p.sku, p.name, p.price_krw,
       case when p.tab='charge' then coalesce((p.reward->>'gem_paid')::int,0) else 0 end,
       case when p.tab='charge' then coalesce((p.reward->>'gem_free')::int,0) else 0 end,
       p.sort, p.active
  from public.shop_products p
on conflict (id) do update set name=excluded.name, amount=excluded.amount, paid_gems=excluded.paid_gems,
  bonus_gems=excluded.bonus_gems, sort=excluded.sort, active=excluded.active;
update public.payment_products pp set active=false
 where not exists (select 1 from public.shop_products p where p.sku=pp.id and p.active);

-- 테스트 결제 허용 계정 명단 (PG 심사용 계정 등). 관리자(admin_allowlist)는 자동 허용.
create table if not exists public.payment_review_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  note text not null default '',
  added_at timestamptz not null default clock_timestamp()
);
alter table public.payment_review_testers enable row level security;
revoke all on public.payment_review_testers from public, anon, authenticated;
grant all on public.payment_review_testers to service_role;

create or replace function public._payment_review_allowed_uid_v1(p_uid uuid) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,public,auth as $$
begin
 if p_uid is null then return false; end if;
 if exists (select 1 from public.payment_review_testers t where t.user_id=p_uid) then return true; end if;
 if to_regclass('public.admin_allowlist') is not null then
  return exists (select 1 from auth.users u join public.admin_allowlist a on lower(a.email)=lower(u.email)
                  where u.id=p_uid and u.email_confirmed_at is not null);
 end if;
 return false;
end $$;
revoke all on function public._payment_review_allowed_uid_v1(uuid) from public, anon, authenticated;
grant execute on function public._payment_review_allowed_uid_v1(uuid) to service_role;

-- 로그인한 본인이 테스트 결제 허용 계정인지 (상점 버튼 표시용)
create or replace function public.payment_review_allowed_v1() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,auth as $$
begin
 perform public._payments_guard_v1();
 if auth.uid() is null then return jsonb_build_object('ok',true,'allowed',false); end if;
 return jsonb_build_object('ok',true,'allowed',public._payment_review_allowed_uid_v1(auth.uid()));
end $$;
revoke all on function public.payment_review_allowed_v1() from public, anon;
grant execute on function public.payment_review_allowed_v1() to authenticated;

-- Edge 전용: 주문 주인 계정이 허용 계정인지 (승인·지급 직전 확인)
create or replace function public._payment_review_order_allowed_v1(p_uid uuid, p_order text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,auth as $$
begin
 perform public._payments_guard_v1();
 return jsonb_build_object('ok',true,'allowed',
   exists (select 1 from public.payment_orders o where o.order_id=p_order and o.user_id=p_uid)
   and public._payment_review_allowed_uid_v1(p_uid));
end $$;
revoke all on function public._payment_review_order_allowed_v1(uuid,text) from public, anon, authenticated;
grant execute on function public._payment_review_order_allowed_v1(uuid,text) to service_role;

-- 주문 생성: 허용 계정만. 상점 상품의 현재 가격·한도를 주문 시점에 확인.
create or replace function public.payment_create_v1(p_product text,p_request uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare u uuid:=auth.uid(); p public.shop_products; o public.payment_orders; mon date; today date;
begin
 perform public._payments_guard_v1();
 if u is null then raise exception 'login required'; end if;
 if not public._payment_review_allowed_uid_v1(u) then raise exception 'payment not ready'; end if;
 if p_request is null or p_product is null then raise exception 'invalid order'; end if;
 perform pg_advisory_xact_lock(hashtextextended('payments:'||u::text,0));
 update public.payment_orders set checkout_status='expired',closed_at=clock_timestamp()
  where user_id=u and status='pending' and checkout_status='open' and payment_key is null and expires_at<clock_timestamp();
 select * into o from public.payment_orders where user_id=u and request_id=p_request;
 if found then
  if o.product_id<>p_product then raise exception 'request conflict'; end if;
  return to_jsonb(o);
 end if;
 if (select count(*) from public.payment_orders where user_id=u and created_at>clock_timestamp()-interval '1 minute')>=10
 or (select count(*) from public.payment_orders where user_id=u and created_at>clock_timestamp()-interval '1 day')>=100 then raise exception 'rate limited'; end if;
 select * into p from public.shop_products where sku=p_product and active for share;
 if not found or not exists (select 1 from public.payment_products pp where pp.id=p_product and pp.active and pp.amount=p.price_krw) then raise exception 'product unavailable'; end if;
 mon := public._shop_month(); today := public._shop_day();
 if p.month_max is not null and (select count(*) from public.shop_purchases x where x.user_id=u and x.sku=p.sku and x.ym=mon) >= p.month_max then raise exception 'monthly limit'; end if;
 if p.acct_max is not null and (select count(*) from public.shop_purchases x where x.user_id=u and x.sku=p.sku) >= p.acct_max then raise exception 'account limit'; end if;
 if coalesce((p.reward->>'pass')::boolean,false) and exists (select 1 from public.shop_passes x where x.user_id=u and x.sku=p.sku and x.ends_on>=today and x.revoked_on is null) then raise exception 'pass active'; end if;
 insert into public.payment_orders(user_id,request_id,product_id,order_name,amount,currency,paid_gems,bonus_gems,shop_sku)
 values(u,p_request,p.sku,p.name,p.price_krw,'KRW',
   case when p.tab='charge' then coalesce((p.reward->>'gem_paid')::int,0) else 0 end,
   case when p.tab='charge' then coalesce((p.reward->>'gem_free')::int,0) else 0 end,
   p.sku) returning * into o;
 return to_jsonb(o);
end $$;

-- 승인 정산: 허용 계정의 주문만. 상점 v2 지급 규칙(우편)으로 한 번만 지급. 같은 주문 재확인은 같은 영수증만 돌려줌.
create or replace function public._payment_settle_v1(p_uid uuid,p_order text,p_key text,p_amount integer,p_currency text,p_status text,p_balance integer,p_approved text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare o public.payment_orders; p public.shop_products; mon date; today date; pid bigint; g jsonb;
 doubled boolean:=false; days int; s int; start_on date; it jsonb; k int; r jsonb; problem text;
begin
 perform public._payments_guard_v1();
 select * into o from public.payment_orders where order_id=p_order and user_id=p_uid for update;
 if not found then raise exception 'order not found'; end if;
 if o.cancel_status<>'none' then raise exception 'payment refunded'; end if;
 if o.checkout_status<>'open' then raise exception 'payment closed'; end if;
 if p_key is null or o.payment_key is distinct from p_key or p_amount is distinct from o.amount or p_currency is distinct from o.currency
 or p_status is distinct from 'DONE' or p_balance is distinct from o.amount or coalesce(p_approved,'')='' then raise exception 'payment mismatch'; end if;
 if o.status='paid' then return o.receipt; end if;
 if not public._payment_review_allowed_uid_v1(p_uid) then raise exception 'payment not ready'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||p_uid::text));
 perform pg_advisory_xact_lock(hashtextextended('payments:'||p_uid::text,0));
 mon := public._shop_month(); today := public._shop_day();
 select * into p from public.shop_products where sku=o.product_id;
 if p.sku is null or p.price_krw<>o.amount then raise exception 'payment mismatch'; end if;
 -- 결제창을 연 뒤 한도가 찬 경우: 돈(테스트)은 승인됐지만 지급하지 않고 확인 필요로 기록
 if p.month_max is not null and (select count(*) from public.shop_purchases x where x.user_id=p_uid and x.sku=p.sku and x.ym=mon) >= p.month_max then problem := 'monthly limit'; end if;
 if p.acct_max is not null and (select count(*) from public.shop_purchases x where x.user_id=p_uid and x.sku=p.sku) >= p.acct_max then problem := 'account limit'; end if;
 if coalesce((p.reward->>'pass')::boolean,false) and exists (select 1 from public.shop_passes x where x.user_id=p_uid and x.sku=p.sku and x.ends_on>=today and x.revoked_on is null) then problem := 'pass active'; end if;
 if problem is not null then
  r := jsonb_build_object('ok',true,'orderId',o.order_id,'kind','shop','sku',p.sku,'name',p.name,'amount',o.amount,'mailed',false,'granted',false,'reason',problem,'review',true,'test',true);
  update public.payment_orders set status='paid',paid_at=clock_timestamp(),receipt=r where order_id=o.order_id;
  return r;
 end if;
 insert into public.shop_purchases (user_id, sku, ym) values (p_uid, p.sku, mon) returning id into pid;
 if coalesce((p.reward->>'pass')::boolean, false) then
  days := coalesce((p.reward->>'days')::int, 31);
  if days < 1 or days > 90 then raise exception 'invalid grant'; end if;
  select coalesce(max(x.seq),0)+1 into s from public.shop_passes x where x.user_id=p_uid and x.sku=p.sku;
  start_on := today;
  insert into public.shop_passes (user_id, sku, seq, starts_on, ends_on) values (p_uid, p.sku, s, start_on, start_on + (days - 1));
  perform public._shop_mail(p_uid, coalesce(p.reward->'first','{}'::jsonb), p.name||' 구매 보상', '상점에서 구매한 시즌패스 즉시 보상이에요. 매일 보상은 날짜별로 따로 와요.', 'shop:'||pid||':0');
  perform public._shop_pass_mail_sync(p_uid);
 else
  g := p.reward - 'first_double' - 'later' - 'pass' - 'days' - 'first' - 'daily';
  if coalesce((p.reward->>'first_double')::boolean, false)
     and not exists (select 1 from public.shop_purchases x where x.user_id=p_uid and x.sku=p.sku and x.first_bonus and x.id<>pid)
     and not public._shop_paid_before(p_uid, p.payment_sku) then
   doubled := true;
   g := g || jsonb_build_object('gem_paid', coalesce((g->>'gem_paid')::int,0)*2, 'gem_free', coalesce((g->>'gem_free')::int,0)*2);
   update public.shop_purchases set first_bonus=true where id=pid;
  end if;
  perform public._shop_mail(p_uid, g, p.name||case when doubled then ' (첫 구매 2배)' else '' end,
   case when p.reward ? 'later' then '상점 구매 1일차 보상이에요. 다음 보상은 날짜별로 와요.' else '상점에서 구매한 상품이에요.' end, 'shop:'||pid||':1');
  for it in select value from jsonb_array_elements(coalesce(p.reward->'later','[]'::jsonb)) loop
   k := (it->>'day')::int;
   if k is null or k < 2 or k > 31 then raise exception 'invalid grant'; end if;
   insert into public.shop_mail_queue (user_id, mail_key, deliver_on, title, body, payload)
   values (p_uid, 'shop:'||pid||':'||k, today + (k-1), p.name||' '||k||'일차 보상', '상점 구매 '||k||'일차 보상이에요.', public._shop_mail_payload(it->'grant'))
   on conflict do nothing;
  end loop;
 end if;
 r := jsonb_build_object('ok',true,'orderId',o.order_id,'kind',case when p.tab='pass' then 'pass' else 'shop' end,'sku',p.sku,'name',p.name,'amount',o.amount,
   'tab',p.tab,'mailed',true,'granted',true,'firstBonus',doubled,'purchaseId',pid,'test',true);
 update public.payment_orders set status='paid',paid_at=clock_timestamp(),receipt=r,shop_purchase_id=pid,
   first_bonus=doubled,
   paid_gems=case when doubled then paid_gems*2 else paid_gems end,
   bonus_gems=case when doubled then bonus_gems*2 else bonus_gems end
  where order_id=o.order_id;
 return r;
end $$;

revoke all on function public.payment_create_v1(text,uuid),public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.payment_create_v1(text,uuid) to authenticated;
grant execute on function public._payment_settle_v1(uuid,text,text,integer,text,text,integer,text) to service_role;

notify pgrst,'reload schema';
commit;
select 'production payments review checkout installed (test key, allowlisted accounts only)' as result;
