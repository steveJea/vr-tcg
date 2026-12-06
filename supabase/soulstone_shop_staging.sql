-- STAGING ONLY · 영혼석 (인재추가수급_해결 시트 · 2026-12-06 형님 결정) — 운영 실행 금지
-- 1) 붉은 별(EX)이 최대인 인재를 1장이라도 가진 상태에서 같은 인재가 또 뽑히면, 새 카드는 들어오지 않고 영혼석으로 바로 바뀜.
--    N 10 · R 30 · HR 40 · SR 60 · UR 100 · MR 200 · LR 500 (soulstone_rates 표에서 숫자만 고치면 됨)
--    적용: 프리미엄 소환(story_ticket_draw) · 하루 1회 무료(story_daily_draw) · 스페셜 소환(special_summon_draw) · UR 확정권(story_ur_ticket_draw) · 혼 결합(soul_combine)
--    방법: 뽑기 함수는 그대로 두고, story_progress 저장 직전 트리거(_soulstone_pull_trg) 한 곳에서 처리 (이번 저장에서 새로 생긴 카드만 · 소급 없음)
-- 2) 영혼석 상점: soulstone_items 표 (수량·가격·주간/월간 한도). 주간 = 한국 시간 월요일 00시 초기화, 월간 = 매달 1일.
-- 3) 혼 결합: soulstone_combines 표 (필요 개수 · 결과: 랜덤 SR/UR 인재 · 랜덤 전설/심연 장비 · 확정 인재)
-- 표 숫자는 SQL Editor 에서 update 로 바로 바꿀 수 있음. 이 파일을 다시 돌려도 이미 고친 숫자는 덮어쓰지 않음.
-- 이 파일 전체를 한 번에 실행. 재실행 안전(멱등). 유저 카드·지갑은 지우지 않음. 확인: soulstone_shop_check_staging.sql (ok = true)
begin;
do $guard$
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then raise exception 'STOP: soulstone staging only'; end if;
 if to_regclass('public.story_progress') is null or to_regclass('public.story_card_pool') is null or to_regclass('public.player_wallet') is null
    or to_regclass('public.player_gear_meta') is null or to_regclass('public.gear_defs') is null or to_regclass('public.gear_event_grants') is null
    or to_regprocedure('public._wallet_add(uuid,jsonb,text)') is null or to_regprocedure('public._gear_dust_add(uuid,bigint)') is null
    or to_regprocedure('public._gear_grant(uuid,text,text,boolean,text)') is null or to_regprocedure('public._story_max_ex(text)') is null
    or to_regprocedure('public._story_lock(uuid)') is null or to_regprocedure('public._story_save(uuid,jsonb)') is null
    or to_regprocedure('public._story_owned(jsonb)') is null or to_regprocedure('public._story_new_card(text)') is null then
  raise exception 'STOP: story/wallet/gear 기본 설치가 먼저 필요해요';
 end if;
end $guard$;

-- ── 설정 표 (숫자는 여기서만 고침) ─────────────────────────────────────────
create table if not exists public.soulstone_rates (
 grade text primary key check (grade in ('NORMAL','RARE','HIGH RARE','SUPER RARE','ULTRA RARE','MYTHIC RARE','LEGENDARY RARE')),
 amount integer not null check (amount between 0 and 100000)
);
insert into public.soulstone_rates (grade, amount) values
 ('NORMAL',10),('RARE',30),('HIGH RARE',40),('SUPER RARE',60),('ULTRA RARE',100),('MYTHIC RARE',200),('LEGENDARY RARE',500)
on conflict (grade) do nothing;

-- item: 받는 것. blood·shard·soul = 지갑 재화, dust = 장비 가루, 그 밖(soul_*) = 영혼석 상점 전용 보관함(soul_inventory)
create table if not exists public.soulstone_items (
 sku text primary key check (sku ~ '^[a-z][a-z0-9_]{0,40}$'),
 name text not null,
 item text not null check (item ~ '^[a-z][a-z0-9_]{0,40}$' and item <> 'soulstone'),
 qty integer not null check (qty between 1 and 100000),
 price integer not null check (price between 1 and 1000000),
 limit_period text not null default 'none' check (limit_period in ('none','week','month')),
 limit_n integer not null default 0 check (limit_n >= 0),
 sort integer not null default 0,
 active boolean not null default true
);
insert into public.soulstone_items (sku, name, item, qty, price, limit_period, limit_n, sort) values
 ('soul_sr','SR 인재의 혼','soul_sr',10,50,'none',0,10),
 ('soul_ur','UR 인재의 혼','soul_ur',10,50,'none',0,20),
 ('blood','순수한 피','blood',10,30,'week',10,30),
 ('shard','이상한 조각','shard',10,30,'week',10,40),
 ('soul','각성자의 혼','soul',10,30,'week',10,50),
 ('dust','장비 가루','dust',10,40,'week',10,60),
 ('soul_weapon_legend','전설 무기의 혼','soul_weapon_legend',10,50,'none',0,70),
 ('soul_weapon_abyss','심연 무기의 혼','soul_weapon_abyss',5,100,'none',0,80),
 ('soul_10311','이지영의 영혼','soul_10311',5,100,'month',10,90),
 ('soul_10062','김신현의 영혼','soul_10062',5,100,'month',10,100),
 ('soul_10060','김성진의 영혼','soul_10060',5,100,'month',10,110),
 ('soul_10326','[각성]임유리의 영혼','soul_10326',5,100,'month',10,120)
on conflict (sku) do nothing;

-- 결합: need 개 → kind 결과 (card_grade = 그 등급 뽑기 대상 인재 중 랜덤 · card = 그 인재 확정 · gear_tier = 그 단계 장비 중 랜덤)
create table if not exists public.soulstone_combines (
 item text primary key check (item ~ '^soul_[a-z0-9_]{1,40}$'),
 need integer not null check (need between 1 and 100000),
 kind text not null check (kind in ('card_grade','card','gear_tier')),
 target text not null,
 active boolean not null default true
);
insert into public.soulstone_combines (item, need, kind, target) values
 ('soul_sr',60,'card_grade','SUPER RARE'),
 ('soul_ur',100,'card_grade','ULTRA RARE'),
 ('soul_weapon_legend',100,'gear_tier','6'),
 ('soul_weapon_abyss',300,'gear_tier','7'),
 ('soul_10311',300,'card','10311'),
 ('soul_10062',300,'card','10062'),
 ('soul_10060',300,'card','10060'),
 ('soul_10326',300,'card','10326')
on conflict (item) do nothing;

-- ── 보유·기록 ─────────────────────────────────────────────────────────────
create table if not exists public.soul_inventory (
 user_id uuid not null references auth.users(id) on delete cascade,
 item text not null,
 qty bigint not null default 0 check (qty >= 0),
 updated_at timestamptz not null default now(),
 primary key (user_id, item)
);
create table if not exists public.soulstone_pull_log (
 card_uid text primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 card_id text not null, grade text, amount integer not null, source text not null,
 created_at timestamptz not null default clock_timestamp()
);
create index if not exists soulstone_pull_log_user on public.soulstone_pull_log (user_id, created_at desc);
create table if not exists public.soulstone_buy_log (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 sku text not null, item text not null, qty integer not null, price integer not null,
 period date, req text,
 created_at timestamptz not null default clock_timestamp()
);
create index if not exists soulstone_buy_log_user on public.soulstone_buy_log (user_id, sku, period);
create unique index if not exists soulstone_buy_log_req on public.soulstone_buy_log (user_id, req) where req is not null;
create table if not exists public.soulstone_combine_log (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 item text not null, spent integer not null, result jsonb not null, req text,
 created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists soulstone_combine_log_req on public.soulstone_combine_log (user_id, req) where req is not null;

alter table public.soulstone_rates enable row level security;
alter table public.soulstone_items enable row level security;
alter table public.soulstone_combines enable row level security;
alter table public.soul_inventory enable row level security;
alter table public.soulstone_pull_log enable row level security;
alter table public.soulstone_buy_log enable row level security;
alter table public.soulstone_combine_log enable row level security;
revoke all on public.soulstone_rates, public.soulstone_items, public.soulstone_combines, public.soul_inventory,
 public.soulstone_pull_log, public.soulstone_buy_log, public.soulstone_combine_log from public, anon, authenticated;

-- 전설·심연 장비는 이벤트 등록분만 지급 가능(_gear_grant) → 결합 전용 이벤트 키로 등록
insert into public.gear_event_grants (event_key, def_id, starts_at, ends_at, note)
select 'soulstone_combine', d.id, timestamptz '2026-01-01 00:00+09', timestamptz '2100-01-01 00:00+09', '영혼석 상점 무기의 혼 결합'
from public.gear_defs d where d.tier in (6, 7)
on conflict (event_key, def_id) do nothing;

-- ── 도우미 ────────────────────────────────────────────────────────────────
create or replace function public._soulstone_period(p text) returns date language sql stable set search_path = pg_catalog, public as $$
 select case p when 'week' then date_trunc('week', now() at time zone 'Asia/Seoul')::date
               when 'month' then date_trunc('month', now() at time zone 'Asia/Seoul')::date end $$;

create or replace function public._soul_inv_add(p_uid uuid, p_item text, p_n bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare q bigint;
begin
 if p_uid is null then raise exception 'login required'; end if;
 insert into soul_inventory (user_id, item) values (p_uid, p_item) on conflict (user_id, item) do nothing;
 update soul_inventory set qty = qty + p_n, updated_at = now() where user_id = p_uid and item = p_item and qty + p_n >= 0 returning qty into q;
 if q is null then raise exception 'not enough %', p_item; end if;
 return q;
end $$;

create or replace function public._soulstone_ex(o jsonb) returns int language sql immutable set search_path = pg_catalog, public as $$
 select case when jsonb_typeof(o->'ex') = 'number' then floor((o->>'ex')::numeric)::int
             when (o->>'ex') ~ '^[0-9]{1,6}(\.[0-9]+)?$' then floor((o->>'ex')::numeric)::int else 0 end $$;

-- 뽑기 중복 → 영혼석. story_progress 저장 직전, 뽑기·결합 함수 안에서 저장할 때만 동작.
-- 이번 저장에서 새로 생긴 카드(이전 저장에 없던 uid, EX 0) 중, 이전 저장에 같은 인재가 EX 최대로 1장이라도 있으면 빼고 영혼석 지급.
create or replace function public._soulstone_pull_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare ctx text; src text; oo jsonb; nw jsonb; keep jsonb := '[]'::jsonb; e jsonb; maxed text[]; olds text[]; g text; amt int; total bigint := 0; hit boolean := false;
begin
 if new.data->'owned' is not distinct from old.data->'owned' then return new; end if;
 get diagnostics ctx = pg_context;
 src := substring(ctx from '(story_ticket_draw|story_daily_draw|special_summon_draw|story_ur_ticket_draw|soul_combine)');
 if src is null then return new; end if;
 oo := case when jsonb_typeof(old.data->'owned') = 'array' then old.data->'owned' else '[]'::jsonb end;
 nw := case when jsonb_typeof(new.data->'owned') = 'array' then new.data->'owned' else '[]'::jsonb end;
 select coalesce(array_agg(distinct o->>'id'), '{}') into maxed
   from jsonb_array_elements(oo) o join story_card_pool p on p.id = o->>'id'
  where jsonb_typeof(o) = 'object' and public._soulstone_ex(o) >= _story_max_ex(p.grade);
 if cardinality(maxed) = 0 then return new; end if;
 select coalesce(array_agg(o->>'uid'), '{}') into olds from jsonb_array_elements(oo) o where jsonb_typeof(o) = 'object';
 for e in select x from jsonb_array_elements(nw) with ordinality t(x, n) order by n loop
  amt := null;
  if jsonb_typeof(e) = 'object' and (e->>'id') = any(maxed) and coalesce(e->>'uid', '') <> '' and not ((e->>'uid') = any(olds))
     and public._soulstone_ex(e) = 0 then
   select p.grade, r.amount into g, amt from story_card_pool p join soulstone_rates r on r.grade = p.grade where p.id = e->>'id';
  end if;
  if amt is null then keep := keep || jsonb_build_array(e); continue; end if;
  insert into soulstone_pull_log (card_uid, user_id, card_id, grade, amount, source) values (e->>'uid', new.user_id, e->>'id', g, amt, src)
   on conflict (card_uid) do nothing;
  total := total + amt; hit := true;
 end loop;
 if not hit then return new; end if;
 if total > 0 then perform _soul_inv_add(new.user_id, 'soulstone', total); end if;
 new.data := jsonb_set(new.data, '{owned}', keep);
 return new;
exception when others then
 -- 변환에서 오류가 나도 뽑기 자체는 막지 않음 (이번 저장은 예전처럼 카드 그대로 · 영혼석 기록도 함께 취소)
 raise warning 'soulstone convert skipped: %', sqlerrm;
 return new;
end $$;
drop trigger if exists soulstone_pull on public.story_progress;
create trigger soulstone_pull before update of data on public.story_progress for each row execute function public._soulstone_pull_trg();

-- ── 공개 RPC ──────────────────────────────────────────────────────────────
-- 상점 화면: 영혼석 · 보유 혼 · 상품(이번 주/달 구매 수) · 결합표
create or replace function public.soulstone_status() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); inv jsonb; items jsonb; comb jsonb;
begin
 if uid is null then raise exception 'login required'; end if;
 select coalesce(jsonb_object_agg(item, qty), '{}'::jsonb) into inv from soul_inventory where user_id = uid;
 select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'name', i.name, 'item', i.item, 'qty', i.qty, 'price', i.price,
   'limit', case when i.limit_period = 'none' then null else jsonb_build_object('period', i.limit_period, 'max', i.limit_n,
     'used', (select count(*) from soulstone_buy_log b where b.user_id = uid and b.sku = i.sku and b.period = _soulstone_period(i.limit_period))) end)
   order by i.sort, i.sku), '[]'::jsonb) into items from soulstone_items i where i.active;
 select coalesce(jsonb_agg(jsonb_build_object('item', c.item, 'need', c.need, 'kind', c.kind, 'target', c.target,
   'name', coalesce((select i.name from soulstone_items i where i.item = c.item order by i.sort limit 1), c.item)) order by c.item), '[]'::jsonb)
   into comb from soulstone_combines c where c.active;
 return jsonb_build_object('ok', true, 'soulstone', coalesce((inv->>'soulstone')::bigint, 0), 'inv', inv, 'items', items, 'combines', comb);
end $$;

-- 뽑기 결과 화면: 이번에 뽑힌 카드 uid 중 영혼석으로 바뀐 것 { uid: 영혼석 }
create or replace function public.soulstone_pulls(p_uids text[]) returns jsonb
language sql stable security definer set search_path = public as $$
 select coalesce(jsonb_object_agg(l.card_uid, l.amount), '{}'::jsonb) from soulstone_pull_log l
  where l.user_id = auth.uid() and l.card_uid = any((coalesce(p_uids, '{}'::text[]))[1:50]) $$;

-- 구매 1회. p_req(요청 id)가 같으면 다시 사지 않음 (버튼 두 번 눌림 방지)
create or replace function public.soulstone_buy(p_sku text, p_req text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it soulstone_items; per date; used int;
begin
 if uid is null then raise exception 'login required'; end if;
 if p_req is not null and (length(p_req) > 64 or p_req !~ '^[A-Za-z0-9_-]+$') then raise exception 'invalid request'; end if;
 perform pg_advisory_xact_lock(hashtext('soulstone:' || uid::text));
 if p_req is not null and exists (select 1 from soulstone_buy_log where user_id = uid and req = p_req) then
  return soulstone_status() || jsonb_build_object('bought', p_sku, 'repeat', true);
 end if;
 select * into it from soulstone_items where sku = p_sku and active;
 if it.sku is null then raise exception 'invalid item'; end if;
 if (select count(*) from soulstone_buy_log where user_id = uid and created_at > clock_timestamp() - interval '1 minute') >= 60 then raise exception 'rate limited'; end if;
 per := _soulstone_period(it.limit_period);
 if it.limit_period <> 'none' then
  select count(*) into used from soulstone_buy_log where user_id = uid and sku = it.sku and period = per;
  if used >= it.limit_n then raise exception '% limit', case it.limit_period when 'week' then 'weekly' else 'monthly' end; end if;
 end if;
 begin
  perform _soul_inv_add(uid, 'soulstone', -it.price);
 exception when raise_exception then raise exception 'not enough soulstone';
 end;
 if it.item in ('blood', 'shard', 'soul') then perform _wallet_add(uid, jsonb_build_object(it.item, it.qty), 'soulstone_shop');
 elsif it.item = 'dust' then perform _gear_dust_add(uid, it.qty);
 else perform _soul_inv_add(uid, it.item, it.qty);
 end if;
 insert into soulstone_buy_log (user_id, sku, item, qty, price, period, req) values (uid, it.sku, it.item, it.qty, it.price, per, p_req);
 return soulstone_status() || jsonb_build_object('bought', it.sku, 'item', it.item, 'got', it.qty);
end $$;

-- 결합 1회: need 개 사용 → 인재 1명(가방 = 인재 목록, 최대 EX 보유 중이면 영혼석으로) 또는 장비 1개(가방이 차면 우편함)
create or replace function public.soul_combine(p_item text, p_req text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c soulstone_combines; cid text; g text; d jsonb; e jsonb; r jsonb; did text; dn text; amt int; got jsonb;
begin
 if uid is null then raise exception 'login required'; end if;
 if p_req is not null and (length(p_req) > 64 or p_req !~ '^[A-Za-z0-9_-]+$') then raise exception 'invalid request'; end if;
 perform pg_advisory_xact_lock(hashtext('soulstone:' || uid::text));
 if p_req is not null then
  select result into got from soulstone_combine_log where user_id = uid and req = p_req;
  if got is not null then return soulstone_status() || jsonb_build_object('got', got, 'repeat', true); end if;
 end if;
 select * into c from soulstone_combines where item = p_item and active;
 if c.item is null then raise exception 'invalid item'; end if;
 begin
  perform _soul_inv_add(uid, c.item, -c.need);
 exception when raise_exception then raise exception 'not enough souls';
 end;
 if c.kind in ('card_grade', 'card') then
  if c.kind = 'card' then select id, grade into cid, g from story_card_pool where id = c.target;
  else select id, grade into cid, g from story_card_pool where grade = c.target and coalesce(gacha, true) order by random() limit 1;
  end if;
  if cid is null then raise exception 'empty pool for %', c.target; end if;
  d := _story_lock(uid);
  e := _story_new_card(cid);
  perform _story_save(uid, jsonb_set(d, '{owned}', _story_owned(d) || jsonb_build_array(e)));
  select amount into amt from soulstone_pull_log where card_uid = e->>'uid';
  got := jsonb_build_object('type', 'card', 'card_id', cid, 'grade', g, 'uid', e->>'uid', 'soulstone', coalesce(amt, 0));
 else
  select id, name into did, dn from gear_defs where tier = c.target::int and not raid_only order by random() limit 1;
  if did is null then raise exception 'empty pool for %', c.target; end if;
  insert into gear_event_grants (event_key, def_id, starts_at, ends_at, note)
   values ('soulstone_combine', did, timestamptz '2026-01-01 00:00+09', timestamptz '2100-01-01 00:00+09', '영혼석 상점 무기의 혼 결합')
   on conflict (event_key, def_id) do nothing;
  r := _gear_grant(uid, did, 'event', true, 'soulstone_combine');
  got := jsonb_build_object('type', 'gear', 'def_id', did, 'name', dn, 'tier', c.target::int, 'mail', coalesce((r->>'mail')::boolean, false));
 end if;
 insert into soulstone_combine_log (user_id, item, spent, result, req) values (uid, c.item, c.need, got, p_req);
 return soulstone_status() || jsonb_build_object('got', got);
end $$;

revoke all on function public._soulstone_ex(jsonb), public._soulstone_period(text), public._soul_inv_add(uuid, text, bigint), public._soulstone_pull_trg() from public, anon, authenticated;
revoke all on function public.soulstone_status(), public.soulstone_pulls(text[]), public.soulstone_buy(text, text), public.soul_combine(text, text) from public, anon;
grant execute on function public.soulstone_status(), public.soulstone_pulls(text[]), public.soulstone_buy(text, text), public.soul_combine(text, text) to authenticated;

commit;
notify pgrst, 'reload schema';
