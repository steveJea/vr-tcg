-- ===== 지정 거래 보완 + 등급 1단계 규칙 (인재 + 장비) (2026-12-14, 테섭) =====
-- 이 파일 하나만 실행하면 됨: 앞서 드린 trade_direct_fix1214_staging.sql · trade_fix1214b_staging.sql 내용을 합치고 장비를 규칙에 넣음 (둘 다 아직 실행 안 했어도 됨)
-- 선행: trade_direct.sql. 여러 번 실행해도 안전. 지우는 것 없음 (옛 인재 전용 검사 함수 text[] 판만 지우고 int[] 판으로 바꿈)
-- [지정 거래 보완]
-- 1) 받는 사람이 '원하는 물건'을 전부 내야만 수락됨
-- 2) 드링크만 보내는 지정 거래: 드링크 >= 원하는 물건들의 등급별 최소 드링크 합
-- 3) trade_my 에 지정 거래 정보 추가
-- [등급 1단계 규칙 — 형님 2026-12-14, 양쪽 모두 검사]
-- 4) 물건(인재·장비)을 주는 쪽은, 받는 물건(인재·장비) 중 가장 높은 등급보다 1단계 아래까지의 물건을 하나 이상 줘야 함
--    예) UR 을 받으려면 SR 이상 인재 또는 영웅 장비가 하나는 있어야 함. HR 이하 인재·희귀 이하 장비만으로는 불가 ('grade gap')
--    인재 등급: N 0 · R 1 · HR 2 · SR 3 · UR 4 · MR 5 · LR 6
--    장비 대응: 낡은·일반·고급 = N·R · 희귀 = HR · 영웅 = SR (거래 가격표 trade_band 가 같은 값: 낡은~고급=N·R, 희귀=HR, 영웅=SR)
--    적용: 일반 판매 글의 제안(trade_offer) · 제안 수락(trade_accept) · 지정 거래 보내기 · 지정 거래 수락 — 모두 양방향
--    물건을 안 주는 쪽(드링크·골드만)은 검사 안 함 → 기존 최소 드링크/가격 규칙 그대로

-- 인재 등급 순서: N 0 · R 1 · HR 2 · SR 3 · UR 4 · MR 5 · LR 6 (MR·LR 은 UR 위)
create or replace function public._trade_card_rank(p_card text) returns int language sql stable security definer set search_path = public as $$
  select case coalesce((select grade from story_card_pool where id = p_card), 'NORMAL')
    when 'NORMAL' then 0 when 'RARE' then 1 when 'HIGH RARE' then 2 when 'SUPER RARE' then 3
    when 'ULTRA RARE' then 4 when 'MYTHIC RARE' then 5 when 'LEGENDARY RARE' then 6 else 0 end $$;

-- 장비 등급 → 인재 등급 대응 (거래 가격표 trade_band 가 같은 값끼리 묶음):
--   낡은·일반·고급(tier 1~3) = N·R (0) · 희귀(4) = HR (2) · 영웅(5) = SR (3). 전설·심연(6·7)은 거래 불가라 null
create or replace function public._trade_gear_rank(p_tier int) returns int language sql immutable as $$
  select case when p_tier is null then null when p_tier <= 3 then 0 when p_tier = 4 then 2 when p_tier = 5 then 3 else null end $$;

-- 보관된 물건(인재 cards + 장비 gear)의 등급 목록
create or replace function public._trade_ranks(p_cards jsonb, p_gear jsonb) returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(array(select _trade_card_rank(x->'card'->>'id') from jsonb_array_elements(coalesce(p_cards, '[]'::jsonb)) x), '{}'::int[])
      || coalesce(array(select _trade_gear_rank((select tier from gear_defs where id = x->'row'->>'def_id')) from jsonb_array_elements(coalesce(p_gear, '[]'::jsonb)) x), '{}'::int[]) $$;

-- 원하는 물건(want_ids)의 등급 목록
create or replace function public._trade_want_ranks(p_want jsonb) returns int[] language sql stable security definer set search_path = public as $$
  select coalesce(array(select case when w->>'k' = 'card' then _trade_card_rank(w->>'id') else _trade_gear_rank((select tier from gear_defs where id = w->>'id')) end
                          from jsonb_array_elements(coalesce(p_want, '[]'::jsonb)) w), '{}'::int[]) $$;

-- 등급 1단계 규칙 (인재 + 장비): 물건(인재·장비)을 주는 쪽(p_give)은, 받는 물건 중 가장 높은 등급보다 1단계 아래까지만 허용
--  · 주는 쪽에 물건이 없으면(드링크·골드만) 검사 안 함 · 받는 쪽에 물건이 없으면 검사 안 함
drop function if exists public._trade_check_grade_gap(text[], text[]);
create or replace function public._trade_check_grade_gap(p_give int[], p_recv int[]) returns void language plpgsql immutable as $$
declare gmax int; rmax int;
begin
  select max(v) into gmax from unnest(coalesce(p_give, '{}'::int[])) v where v is not null;
  select max(v) into rmax from unnest(coalesce(p_recv, '{}'::int[])) v where v is not null;
  if gmax is null or rmax is null then return; end if;
  if gmax < rmax - 1 then raise exception 'grade gap'; end if;
end $$;

create or replace function public._trade_direct_min_drinks(p_want jsonb) returns int language plpgsql stable security definer set search_path = public as $$
declare w jsonb; g text; dm int; tot int := 0;
begin
  for w in select x from jsonb_array_elements(coalesce(p_want, '[]'::jsonb)) x loop
    if w->>'k' = 'card' then g := _trade_card_gkey(w->>'id'); else g := _trade_gear_gkey((select tier from gear_defs where id = w->>'id')); end if;
    if g is null then raise exception 'invalid want'; end if;
    select d_min into dm from trade_band where gkey = g;
    tot := tot + coalesce(dm, 0);
  end loop;
  return tot;
end $$;

create or replace function public.trade_direct_list(p_target uuid, p_cards text[], p_gear bigint[], p_drinks int default 0, p_want text default '', p_want_ids jsonb default '[]'::jsonb, p_msg text default '') returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d int := coalesce(p_drinks, 0); r jsonb; lid bigint; nick text; msg text := left(btrim(coalesce(p_msg, '')), 200); l trade_listings; mind int;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_target is null or p_target = uid or not exists (select 1 from profiles where id = p_target) then raise exception 'invalid target'; end if;
  if d < 0 then raise exception 'invalid amount'; end if;
  mind := _trade_direct_min_drinks(_trade_want_ids(p_want_ids));   -- 원하는 물건 검사 (거래 못 하는 장비면 invalid want)
  begin perform _trade_gate(p_target); exception when others then raise exception 'target cannot trade'; end;
  if (select count(*) from trade_listings where seller = uid and target = p_target and status = 'open') >= 3 then raise exception 'too many direct'; end if;
  if d > 0 and _trade_drinks_today(uid, 'send') + d > _trade_cfg('daily_drink_send') then raise exception 'drink send limit'; end if;
  if d > _trade_cfg('escrow_max_drinks') then raise exception 'escrow limit'; end if;
  if coalesce(cardinality(p_cards), 0) + coalesce(cardinality(p_gear), 0) > 0 then
    r := trade_list3(p_cards, p_gear, p_want, null, null, p_want_ids);   -- 물건 보관 · 레벨/가입일 · 열린 글 수 · 최대 5개 검사 그대로
  else
    -- 드링크만: 드링크 > 0 + 원하는 물건 1개 이상 필수 (그냥 주는 선물 거래 방지)
    if d <= 0 then raise exception 'nothing to trade'; end if;
    if jsonb_array_length(_trade_want_ids(p_want_ids)) = 0 then raise exception 'want required'; end if;
    if d < mind then raise exception 'drink too low'; end if;   -- 드링크만 보낼 땐 원하는 물건 등급별 최소 드링크 합 이상
    perform _trade_gate(uid); perform _trade_lock_users(array[uid]);
    if (select count(*) from trade_listings where seller = uid and status = 'open') >= _trade_cfg('max_open_listings') then raise exception 'too many listings'; end if;
    insert into trade_listings (seller, want, cards, gear, want_ids, expires_at)
      values (uid, left(coalesce(btrim(p_want), ''), 100), '[]'::jsonb, '[]'::jsonb, _trade_want_ids(p_want_ids), now() + make_interval(hours => _trade_cfg('listing_hours'))) returning id into lid;
    r := jsonb_build_object('ok', true, 'listing_id', lid);
  end if;
  lid := (r->>'listing_id')::bigint;
  -- 등급 1단계 규칙 (인재끼리): 내가 주는 인재 ↔ 받기로 한 인재
  perform _trade_check_grade_gap(_trade_ranks((select cards from trade_listings where id = lid), (select gear from trade_listings where id = lid)),
                                _trade_want_ranks(_trade_want_ids(p_want_ids)));
  perform _trade_check_grade_gap(_trade_want_ranks(_trade_want_ids(p_want_ids)),
                                _trade_ranks((select cards from trade_listings where id = lid), (select gear from trade_listings where id = lid)));
  update trade_listings set target = p_target, give_drinks = d where id = lid and seller = uid returning * into l;
  if d > 0 then perform _item_add(uid, 'drink', -d, 0, 'trade_escrow', null, jsonb_build_object('listing', lid, 'direct', true)); end if;   -- 거래 가능 드링크 부족하면 전체 취소
  select nickname into nick from profiles where id = uid;
  insert into player_mail (user_id, kind, payload, reason, title, body, expires_at)
  values (p_target, 'msg', '{}'::jsonb, 'trade_direct', '🤝 ' || coalesce(nick, '플레이어') || '님의 지정 거래 제안',
          coalesce(nullif(msg, '') || E'\n\n', '') || '거래소 → 내 거래 → 받은 지정 거래에서 확인하고 수락할 수 있어요. (#' || lid || ')', l.expires_at);
  return r || jsonb_build_object('target', p_target, 'give_drinks', d);
end $$;

create or replace function public.trade_direct_accept(p_listing bigint, p_cards text[], p_gear bigint[], p_drinks int default 0, p_gold bigint default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l trade_listings; r jsonb; o bigint; oc jsonb; og jsonb;
begin
  perform _trade_gate(uid);
  select * into l from trade_listings where id = p_listing for update;
  if l.id is null or l.target is distinct from uid then raise exception 'listing not found'; end if;
  if l.status = 'open' and l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  perform _trade_lock_users(array[uid, l.seller] || array(select offerer from trade_offers where listing_id = l.id and status = 'pending'));
  select id into o from trade_offers where listing_id = l.id and offerer = uid and status = 'pending';
  if o is not null then perform _trade_refund_offer(o, 'cancelled'); end if;   -- 예전에 넣어 둔 제안이 있으면 돌려주고 새로
  r := trade_offer(l.id, p_cards, p_gear, coalesce(p_drinks, 0), coalesce(p_gold, 0));
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  -- 원하는 물건을 전부 냈는지 (인재 id · 장비 def id). 하나라도 빠지면 이 수락 전체가 취소돼 보관분도 그대로 돌아옴
  select cards, gear into oc, og from trade_offers where id = (r->>'offer_id')::bigint;
  if exists (select 1 from jsonb_array_elements(l.want_ids) w where not (
       (w->>'k' = 'card' and exists (select 1 from jsonb_array_elements(oc) x where x->'card'->>'id' = w->>'id'))
    or (w->>'k' = 'gear' and exists (select 1 from jsonb_array_elements(og) x where x->'row'->>'def_id' = w->>'id')))) then raise exception 'want not met'; end if;
  perform _trade_check_grade_gap(_trade_ranks(oc, og), _trade_ranks(l.cards, l.gear));
  perform _trade_check_grade_gap(_trade_ranks(l.cards, l.gear), _trade_ranks(oc, og));
  return _trade_accept_core(l.id, (r->>'offer_id')::bigint, l.seller, false) || jsonb_build_object('got_drinks', l.give_drinks - ceil(l.give_drinks * _trade_cfg('fee_pct') / 100.0)::int);
end $$;

create or replace function public.trade_my() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  perform trade_expire_due(10);
  return jsonb_build_object('ok', true,
    'listings', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'status', l.status, 'want', l.want, 'direct', l.target is not null, 'give_drinks', l.give_drinks, 'want_ids', l.want_ids,
        'target_name', case when l.target is not null then (select nickname from profiles where id = l.target) end, 'cards', l.cards, 'gear', l.gear, 'expires_at', l.expires_at, 'offer_id', l.offer_id,
        'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'status', o.status, 'cards', o.cards, 'gear', o.gear, 'drinks', o.drinks, 'gold', o.gold, 'created_at', o.created_at,
                     'nick', (select nickname from profiles where id = o.offerer)) order by o.id), '[]'::jsonb)
                   from trade_offers o where o.listing_id = l.id and (o.status = 'pending' or o.id = l.offer_id))) order by l.id desc), '[]'::jsonb)
      from (select * from trade_listings where seller = uid and (status = 'open' or closed_at > now() - interval '7 days') order by id desc limit 30) l),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'listing_id', o.listing_id, 'status', o.status, 'cards', o.cards, 'gear', o.gear, 'drinks', o.drinks, 'gold', o.gold,
        'fee_gold', o.fee_gold, 'created_at', o.created_at, 'closed_at', o.closed_at,
        'reoffer_at', case when o.status = 'rejected' then o.closed_at + make_interval(hours => _trade_cfg('reoffer_cooldown_hours')) end) order by o.id desc), '[]'::jsonb)
      from (select * from trade_offers where offerer = uid and (status = 'pending' or closed_at > now() - interval '7 days') order by id desc limit 50) o),
    'config', (select jsonb_object_agg(key, val) from trade_config),
    'bands', (select jsonb_agg(to_jsonb(b) order by gkey) from trade_band b));
end $$;

revoke all on function public._trade_direct_min_drinks(jsonb) from public, anon, authenticated;
revoke all on function public.trade_direct_list(uuid, text[], bigint[], int, text, jsonb, text), public.trade_direct_accept(bigint, text[], bigint[], int, bigint) from public, anon;
grant execute on function public.trade_direct_list(uuid, text[], bigint[], int, text, jsonb, text), public.trade_direct_accept(bigint, text[], bigint[], int, bigint) to authenticated;
revoke all on function public.trade_my() from public, anon;
grant execute on function public.trade_my() to authenticated;
notify pgrst, 'reload schema';

-- ===== 일반 거래: 제안 · 수락 =====
create or replace function public.trade_offer(p_listing bigint, p_cards text[], p_gear bigint[], p_drinks int default 0, p_gold bigint default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l trade_listings; n int := coalesce(cardinality(p_cards), 0) + coalesce(cardinality(p_gear), 0); c jsonb; g jsonb; oid bigint; fee bigint := 0; lk jsonb;
begin
  perform _trade_gate(uid);
  p_drinks := coalesce(p_drinks, 0); p_gold := coalesce(p_gold, 0);
  if p_drinks < 0 or p_gold < 0 then raise exception 'invalid amount'; end if;
  if n = 0 and p_drinks = 0 and p_gold = 0 then raise exception 'nothing to offer'; end if;
  if n > _trade_cfg('max_items') then raise exception 'too many items'; end if;
  select * into l from trade_listings where id = p_listing for update;
  if l.id is null then raise exception 'listing not found'; end if;
  if l.status = 'open' and l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  if l.seller = uid then raise exception 'own listing'; end if;
  perform _trade_lock_users(array[uid]);
  if exists (select 1 from trade_offers where listing_id = l.id and offerer = uid and status = 'pending') then raise exception 'already offered'; end if;
  if exists (select 1 from trade_offers where listing_id = l.id and offerer = uid and status = 'rejected'
             and closed_at > now() - make_interval(hours => _trade_cfg('reoffer_cooldown_hours'))) then raise exception 'reoffer cooldown'; end if;
  if (select count(*) from trade_offers where offerer = uid and status = 'pending') >= _trade_cfg('max_open_offers') then raise exception 'too many offers'; end if;
  if (select count(*) from trade_offers where listing_id = l.id and status = 'pending') >= _trade_cfg('max_pending_per_listing') then raise exception 'listing full'; end if;
  if (select coalesce(sum(drinks), 0) from trade_offers where offerer = uid and status = 'pending') + p_drinks > _trade_cfg('escrow_max_drinks') then raise exception 'escrow limit'; end if;
  if (select coalesce(sum(gold), 0) from trade_offers where offerer = uid and status = 'pending') + p_gold > _trade_cfg('escrow_max_gold') then raise exception 'escrow limit'; end if;
  c := _trade_take_cards(uid, p_cards); g := _trade_take_gear(uid, p_gear);
  lk := l.cards || l.gear;
  perform _trade_check_price(lk, c || g, p_drinks, p_gold);
  -- 물건끼리만: 제안자가 받을 물건(글 물건) 등급별 고정 골드를 미리 보관
  if p_drinks = 0 and p_gold = 0 then
    select coalesce(sum(b.fix_fee), 0) into fee from jsonb_array_elements(lk) x join trade_band b on b.gkey = x->>'gkey';
  end if;
  if p_drinks > 0 then perform _item_add(uid, 'drink', -p_drinks, 0, 'trade_escrow', null, jsonb_build_object('listing', l.id)); end if;
  if p_gold + fee > 0 then perform _wallet_add(uid, jsonb_build_object('gold', -(p_gold + fee)), 'trade_escrow'); end if;
  -- 등급 1단계 규칙 (인재끼리 바꿀 때): 제안자 쪽 · 판매자 쪽 모두
  perform _trade_check_grade_gap(_trade_ranks(c, g), _trade_ranks(l.cards, l.gear));
  perform _trade_check_grade_gap(_trade_ranks(l.cards, l.gear), _trade_ranks(c, g));
  insert into trade_offers (listing_id, offerer, cards, gear, drinks, gold, fee_gold) values (l.id, uid, c, g, p_drinks, p_gold, fee) returning id into oid;
  return jsonb_build_object('ok', true, 'offer_id', oid, 'fee_gold', fee);
end $$;

create or replace function public.trade_accept(p_listing bigint, p_offer bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare l trade_listings; o trade_offers;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select * into l from trade_listings where id = p_listing;
  select * into o from trade_offers where id = p_offer and listing_id = p_listing;
  if l.id is not null and o.id is not null then   -- 규칙 전에 들어온 제안도 수락 때 검사 (최종 판단은 _trade_accept_core)
    perform _trade_check_grade_gap(_trade_ranks(o.cards, o.gear), _trade_ranks(l.cards, l.gear));
    perform _trade_check_grade_gap(_trade_ranks(l.cards, l.gear), _trade_ranks(o.cards, o.gear));
  end if;
  return _trade_accept_core(p_listing, p_offer, auth.uid(), false);
end $$;

revoke all on function public._trade_card_rank(text), public._trade_gear_rank(int), public._trade_ranks(jsonb, jsonb), public._trade_want_ranks(jsonb), public._trade_check_grade_gap(int[], int[]) from public, anon, authenticated;
revoke all on function public.trade_offer(bigint, text[], bigint[], int, bigint), public.trade_accept(bigint, bigint) from public, anon;
grant execute on function public.trade_offer(bigint, text[], bigint[], int, bigint), public.trade_accept(bigint, bigint) to authenticated;
notify pgrst, 'reload schema';
