-- ===== 지정 거래 보완 (2026-12-14, 테섭) =====
-- 선행: trade_direct.sql (이 파일이 trade_direct_list · trade_direct_accept · trade_my 를 교체). 여러 번 실행해도 안전. 지우는 것 없음
-- 1) 받는 사람이 '원하는 물건'을 전부 내야만 수락됨. 예전엔 원하는 물건은 표시만 하고 확인을 안 해서, 아무거나(드링크 1개도) 내도 바로 거래가 끝났음
-- 2) 드링크만 보내는 지정 거래: 드링크 >= 원하는 물건들의 등급별 최소 드링크 합 (trade_band.d_min, 일반 판매 글의 '최소 가격'과 같은 기준)
--    예) UR 인재 → 100, HR → 5, SR → 20, N·R → 1. 부족하면 'drink too low'. 거래 못 하는 장비(전설·심연)를 원하면 'invalid want'
--    물건을 함께 보내는 지정 거래는 물건이 값이라서 최소 드링크 없음 (물건끼리 수수료는 그대로)
-- 3) trade_my(내 거래)에 지정 거래 정보(받는 사람 · 보낸 드링크 · 원하는 물건) 추가 — 응답 모양 그대로 + 필드 3개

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
