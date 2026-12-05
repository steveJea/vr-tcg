-- ----- helpers & grant functions -----
create or replace function public._story_add_clear_bonus(p_uid uuid, p_chapter int, p_phase int, p_first boolean, p_drops jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare cfg public.story_phase_config; g int; b int; drops jsonb;
begin
  drops := coalesce(p_drops, '{}'::jsonb);
  if not coalesce(p_first, false) then return drops; end if;
  select * into cfg from public.story_phase_config where chapter = p_chapter and phase = p_phase;
  if not found then return drops; end if;
  g := greatest(0, coalesce(cfg.clear_gold, 0));
  b := greatest(0, coalesce(cfg.clear_blood, 0));
  if g = 0 and b = 0 then return drops; end if;
  perform public._wallet_add(p_uid, jsonb_strip_nulls(jsonb_build_object(
    'gold', case when g > 0 then to_jsonb(g) else null end,
    'blood', case when b > 0 then to_jsonb(b) else null end
  )), 'story_first_clear_bonus');
  return drops || jsonb_build_object(
    'gold', coalesce((drops->>'gold')::int, 0) + g,
    'blood', coalesce((drops->>'blood')::int, 0) + b
  );
end $$;
revoke all on function public._story_add_clear_bonus(uuid, int, int, boolean, jsonb) from public, anon, authenticated;

create or replace function public._story_complete_phase_e0(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d jsonb; cfg story_phase_config; b jsonb; cl jsonb; first boolean; rid text; ruid text; owned jsonb; ne jsonb;
        st jsonb; idx int; k int; ksum int := 0; bk int; bsum int := 0; gain int; g text; before int; res jsonb := '[]'::jsonb; seen int[] := '{}'; key text;
        rids text[] := '{}'; ruids text[] := '{}'; cid text;
begin
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  if cfg is null then raise exception 'invalid phase'; end if;
  d := _story_lock(uid);
  b := d->'battle';
  if b is null or (b->>'chapter')::int <> p_chapter or (b->>'phase')::int <> p_phase then raise exception 'battle not started'; end if;
  if extract(epoch from clock_timestamp()) - (b->>'at')::bigint < _story_min_battle_secs() then raise exception 'too fast'; end if;
  d := d - 'battle';
  cl := coalesce(d->'cleared'->(p_chapter::text), '[]'::jsonb);
  first := not cl @> to_jsonb(p_phase);
  owned := _story_owned(d);
  if first then
    if d->'cleared' is null or jsonb_typeof(d->'cleared') <> 'object' then d := jsonb_set(d, '{cleared}', '{}'::jsonb); end if;
    d := jsonb_set(d, array['cleared', p_chapter::text], cl || to_jsonb(p_phase));
    -- story-clear stat points retired: do not add cfg.points
    rids := coalesce(cfg.reward_cards, '{}'::text[]);
    if coalesce(array_length(rids, 1), 0) = 0 and cfg.reward_card is not null then
      rids := array[cfg.reward_card];
    end if;
    if coalesce(array_length(rids, 1), 0) > 0 then
      foreach cid in array rids loop
        continue when cid is null or cid = '';
        ne := _story_new_card(cid); ruids := ruids || (ne->>'uid'); owned := owned || jsonb_build_array(ne);
        if rid is null then rid := cid; ruid := ne->>'uid'; end if;
      end loop;
    elsif cfg.reward_grade is not null then
      select p.id into rid from story_card_pool p
        where p.grade = cfg.reward_grade and p.gacha and not exists (select 1 from jsonb_array_elements(owned) o where o->>'id' = p.id)
        order by random() limit 1;
      if rid is not null then ne := _story_new_card(rid); ruid := ne->>'uid'; ruids := ruids || ruid; rids := array[rid]; owned := owned || jsonb_build_array(ne); end if;
    end if;
  end if;
  if jsonb_typeof(p_stats) = 'array' and jsonb_array_length(p_stats) <= 30 then
    for st in select * from jsonb_array_elements(p_stats) loop
      continue when jsonb_typeof(st) <> 'object';
      key := coalesce(st->>'uid', st->>'id');
      continue when key is null or key = any(ruids) or (key = any(coalesce(rids, '{}'::text[])) and st->>'uid' is null);
      idx := _story_find(owned, key);
      continue when idx is null or idx = any(seen) or (owned->idx->>'uid') = any(ruids);
      seen := seen || idx;
      k := least(greatest(0, coalesce((st->>'kills')::int, 0)), greatest(0, cfg.enemy_count - ksum));
      ksum := ksum + k;
      bk := least(greatest(0, coalesce((st->>'blocks')::int, 0)), 3, greatest(0, cfg.enemy_count * 2 - bsum));
      bsum := bsum + bk;
      gain := (60 + 20 * k + 10 * bk) * (case when cfg.type = 'boss' then 2 else 1 end);
      select grade into g from story_card_pool where id = owned->idx->>'id';
      before := coalesce((owned->idx->>'level')::int, 1);
      owned := jsonb_set(owned, array[idx::text], _story_gain(owned->idx, gain, coalesce(g, 'NORMAL')));
      res := res || jsonb_build_object('uid', owned->idx->>'uid', 'id', owned->idx->>'id', 'kills', k, 'blocks', bk, 'exp', gain, 'from', before, 'level', (owned->idx->>'level')::int);
    end loop;
  end if;
  d := jsonb_set(d, '{owned}', owned);
  d := _story_save(uid, d);
  return jsonb_build_object('data', d, 'first', first, 'points', 0, 'reward_id', rid, 'reward_ids', to_jsonb(coalesce(rids, '{}'::text[])), 'reward_uid', ruid, 'exp', res);
end $$;
revoke all on function public._story_complete_phase_e0(int, int, jsonb) from public, anon, authenticated;

create or replace function public.story_complete_phase(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b jsonb; spent int; r jsonb; cfg story_phase_config; xp int; up jsonb; drops jsonb := null;
begin
  if uid is null then raise exception 'login required'; end if;
  select data->'battle' into b from story_progress where user_id = uid;
  spent := coalesce((b->>'stamina')::int, 0);
  r := _story_complete_phase_e0(p_chapter, p_phase, p_stats);
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  xp := spent * _player_xp_per_stamina() + case when coalesce((r->>'first')::boolean, false) then _player_first_bonus(cfg.type) else 0 end;
  perform _player_sync(uid);
  up := _player_add_xp(uid, xp, true);
  if to_regprocedure('public._guild_event(uuid,text,integer)') is not null then
    perform _guild_event(uid, 'phase', 1); perform _guild_event(uid, 'stamina', spent);
    if cfg.type = 'boss' then perform _guild_event(uid, 'boss', 1); end if;
  end if;
  if to_regprocedure('public._story_drops(uuid,integer,integer,boolean)') is not null then
    execute 'select public._story_drops($1, $2, $3, $4)' into drops using uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false);
  end if;
  drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false), drops);
  return r || jsonb_build_object('player', _player_json(uid) || jsonb_build_object('gained_xp', xp, 'levelups', up->'levelups', 'levelup_gold', up->'gold'),
                                'drops', drops, 'points', 0);
end $$;
revoke all on function public.story_complete_phase(int, int, jsonb) from public, anon;
grant execute on function public.story_complete_phase(int, int, jsonb) to authenticated;

create or replace function public._phase2_old_story_complete_phase(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b jsonb; spent int; r jsonb; cfg story_phase_config; xp int; up jsonb; drops jsonb := null;
begin
  if uid is null then raise exception 'login required'; end if;
  select data->'battle' into b from story_progress where user_id = uid;
  spent := coalesce((b->>'stamina')::int, 0);
  r := _story_complete_phase_e0(p_chapter, p_phase, p_stats);
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  xp := spent * _player_xp_per_stamina() + case when coalesce((r->>'first')::boolean, false) then _player_first_bonus(cfg.type) else 0 end;
  perform _player_sync(uid);
  up := _player_add_xp(uid, xp, true);
  if to_regprocedure('public._guild_event(uuid,text,integer)') is not null then
    perform _guild_event(uid, 'phase', 1); perform _guild_event(uid, 'stamina', spent);
    if cfg.type = 'boss' then perform _guild_event(uid, 'boss', 1); end if;
  end if;
  if to_regprocedure('public._story_drops(uuid,integer,integer,boolean)') is not null then
    execute 'select public._story_drops($1, $2, $3, $4)' into drops using uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false);
  end if;
  drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false), drops);
  return r || jsonb_build_object('player', _player_json(uid) || jsonb_build_object('gained_xp', xp, 'levelups', up->'levelups', 'levelup_gold', up->'gold'),
                                'drops', drops, 'points', 0);
end $$;

create or replace function public.story_complete_scene(p_chapter int, p_phase int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  uid uuid := auth.uid(); d jsonb; cfg public.story_phase_config; cl jsonb; first boolean; prev int;
  need int; lv int; tickets jsonb; owned jsonb; ne jsonb; rid text; ruid text; rids text[] := '{}'; cid text;
  drops jsonb := '{}'::jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into cfg from public.story_phase_config where chapter = p_chapter and phase = p_phase;
  if cfg is null or coalesce(cfg.enemy_count, 0) <> 0 then raise exception 'invalid scene phase'; end if;
  need := public._player_unlock_level('chapter_' || p_chapter);
  begin
    lv := coalesce((public._player_json(uid)->>'level')::int, 1);
  exception when others then lv := 1; end;
  if need is not null and lv < need then raise exception 'level required: level %', need; end if;
  d := public._story_lock(uid);
  cl := coalesce(d->'cleared'->(p_chapter::text), '[]'::jsonb);
  if p_phase > 1 then
    prev := p_phase - 1;
    if not cl @> to_jsonb(prev) then raise exception 'previous phase not cleared'; end if;
  end if;
  first := not cl @> to_jsonb(p_phase);
  owned := public._story_owned(d);
  if first then
    if d->'cleared' is null or jsonb_typeof(d->'cleared') <> 'object' then d := jsonb_set(d, '{cleared}', '{}'::jsonb); end if;
    d := jsonb_set(d, array['cleared', p_chapter::text], cl || to_jsonb(p_phase));
    -- story-clear stat points retired: do not add cfg.points
    rids := coalesce(cfg.reward_cards, '{}'::text[]);
    if coalesce(array_length(rids, 1), 0) = 0 and cfg.reward_card is not null then
      rids := array[cfg.reward_card];
    end if;
    if coalesce(array_length(rids, 1), 0) > 0 then
      foreach cid in array rids loop
        continue when cid is null or cid = '';
        ne := public._story_new_card(cid); owned := owned || jsonb_build_array(ne);
        if rid is null then rid := cid; ruid := ne->>'uid'; end if;
        insert into public.gallery(user_id, card_id, count, mvp_count) values (uid, cid, 0, 0) on conflict do nothing;
      end loop;
      d := jsonb_set(d, '{owned}', owned);
    end if;
  end if;
  d := public._story_save(uid, d);
  -- Scene phases have no battle session, so no battle_clear_receipts_v2 row. Record access here so
  -- battle_session_start_v2 (_clear_access_v2) opens the next phase. Access only (no stars).
  insert into public.battle_legacy_access_v2 as a (user_id, cleared)
    values (uid, jsonb_build_object(p_chapter::text, jsonb_build_array(p_phase)))
  on conflict (user_id) do update set cleared = jsonb_set(a.cleared, array[p_chapter::text],
    case when jsonb_typeof(a.cleared->(p_chapter::text)) = 'array' then a.cleared->(p_chapter::text) else '[]'::jsonb end || to_jsonb(p_phase))
  where not coalesce(a.cleared->(p_chapter::text), '[]'::jsonb) @> to_jsonb(p_phase);
  if first then
    drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, true, '{}'::jsonb);
  end if;
  begin tickets := public._story_ticket_sync(uid); exception when others then tickets := null; end;
  return jsonb_build_object('data', d, 'first', first, 'points', 0, 'reward_id', rid, 'reward_ids', to_jsonb(coalesce(rids, '{}'::text[])),
    'reward_uid', ruid, 'chapter_reward', tickets, 'exp', '[]'::jsonb, 'drops', drops);
end $$;
revoke all on function public.story_complete_scene(int, int) from public, anon;
grant execute on function public.story_complete_scene(int, int) to authenticated;

create or replace function public._story_ticket_sync(uid uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare ch int; got int[]; added int:=0; chapters jsonb:='[]'; rw jsonb; r jsonb; tk int;
 rec record; special_added int:=0; special_phases jsonb:='[]'; spt int:=0;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||uid::text));
 insert into public.story_gacha(user_id,last_draw) values(uid,public._gem_day()-1) on conflict do nothing;
 select ticket_chapters into got from public.story_gacha where user_id=uid for update;
 if public._clear_enabled_v2('story') then
 for ch in
  select c.chapter from public.story_phase_config c
  group by c.chapter
  having bool_and(
    case
      when coalesce(c.enemy_count, 0) = 0 then
        public._clear_access_v2(uid, 'story', c.chapter::text||':'||c.phase::text)
        or coalesce((
          select s.data->'cleared'->(c.chapter::text) @> to_jsonb(c.phase)
          from public.story_progress s where s.user_id = uid
        ), false)
      else exists(
        select 1 from public.battle_clear_receipts_v2 v
        where v.user_id=uid and v.mode='story' and v.target=c.chapter::text||':'||c.phase::text)
    end)
  order by c.chapter
 loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='chapter_v2' and source_or_period='chapter:'||ch) then continue; end if;
  rw:=jsonb_build_object('tickets',case when ch=any(got) then 0 else 10 end,'gem',case when exists(
   select 1 from public.gem_ledger where user_id=uid and ref='chapter:'||ch) then 0 else public._gem_chapter_reward() end);
  r:=public._clear_grant_v2(uid,rw,'chapter_v2','chapter:'||ch);
  if not ch=any(got) then got:=got||ch; end if;
  added:=added+(rw->>'tickets')::int; chapters:=chapters||to_jsonb(ch);
 end loop;
 -- 페이즈 정의 specialTickets: 이번 트랜잭션에서 처음 생긴 스토리 영수증만 지급(재클리어·허브 동기화·이미 깬 계정 소급 없음)
 for rec in
  select d.chapter, d.phase, (d.chapter::text||':'||d.phase::text) as target, (d.definition->>'specialTickets')::int as n
    from public.battle_clear_receipts_v2 v
    join public.battle_story_defs_v2 d
      on d.variant='' and v.mode='story' and v.target=d.chapter::text||':'||d.phase::text
   where v.user_id=uid and v.settled_at >= now()
     and (d.definition->>'specialTickets') ~ '^[0-9]+$'
     and (d.definition->>'specialTickets')::int > 0
 loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='story_phase_v2' and source_or_period='story:'||rec.target) then
    continue;
  end if;
  r:=public._clear_grant_v2(uid,jsonb_build_object('special_tickets',rec.n),'story_phase_v2','story:'||rec.target);
  special_added:=special_added+rec.n;
  special_phases:=special_phases||to_jsonb(rec.target);
 end loop;
 end if;
 update public.story_gacha set ticket_chapters=got where user_id=uid returning tickets into tk;
 if to_regclass('public.special_wallet') is not null then
  select tickets into spt from public.special_wallet where user_id=uid;
 end if;
 return jsonb_build_object('tickets',tk,'added',added,'chapters',chapters,
  'special_tickets',coalesce(spt,0),'special_added',special_added,'special_phases',special_phases,
  'reward_held',not public._clear_enabled_v2('story'));
end $$;
