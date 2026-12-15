-- =====================================================================
-- 전용 증표 해제 (staging, 디버그 시트 86번): 만든 전용 증표를 인재에서 뺐다가 다시 끼울 수 있게 함
-- 1) player_sigils.off (기본 false = 지금처럼 만들면 바로 장착). true = 해제 (조각·성급·레벨은 그대로)
-- 2) sigil_off(p_card, p_off): 해제 / 다시 장착
-- 3) gear_status 에 off 추가 · 전투 스냅샷(_gear_snap)은 해제한 전용 증표를 빼고 (범용 증표는 그대로 낄 수 있음)
-- 4) gsigil_equip: 전용을 해제한 인재에는 범용 증표를 낄 수 있음
-- 선행: sigil_grow_staging.sql. 지우는 것 없음. 여러 번 실행해도 안전. STAGING ONLY.
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil off staging only; production forbidden';
  end if;
  if to_regclass('public.player_sigils') is null or to_regclass('public.player_gsigils') is null or to_regprocedure('public.sgrow_status()') is null then
    raise exception 'STOP: run sigil_grow_staging.sql first'; end if;
end $guard$;

alter table public.player_sigils add column if not exists off boolean not null default false;

create or replace function public.sigil_off(p_card text, p_off boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_sigils;
begin
  if uid is null then raise exception 'login required'; end if;
  select * into s from player_sigils where user_id = uid and card_id = p_card for update;
  if not found or s.plus is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  update player_sigils set off = coalesce(p_off, false) where user_id = uid and card_id = p_card;
  return jsonb_build_object('ok', true, 'card', p_card, 'off', coalesce(p_off, false));
end $$;
revoke all on function public.sigil_off(text, boolean) from public, anon;
grant execute on function public.sigil_off(text, boolean) to authenticated;

-- gear_v1.sql 의 gear_status 그대로 + sigils[].off
create or replace function public.gear_status() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m player_gear_meta; nx gear_slot_price;
begin
  if uid is null then raise exception 'login required'; end if;
  m := _gear_meta(uid);
  select * into nx from gear_slot_price where slots_from = m.slots + 1;
  return jsonb_build_object(
    'slots', m.slots, 'dust', m.dust,
    'count', (select count(*) from player_gear where user_id = uid),
    'next_expand', case when nx.slots_from is null then null else jsonb_build_object('to', nx.slots_to, 'gem', nx.gem) end,
    'gear', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'def', g.def_id, 'plus', g.plus, 'opts', g.opts, 'locked', g.locked, 'card', g.equipped_card) order by g.id)
                      from player_gear g where g.user_id = uid), '[]'::jsonb),
    'sigils', coalesce((select jsonb_agg(jsonb_build_object('card', s.card_id, 'plus', s.plus, 'frags', s.frags, 'off', s.off)) from player_sigils s where s.user_id = uid), '[]'::jsonb),
    'mail', (select count(*) from player_mail where user_id = uid and claimed_at is null and expires_at > now()));
end $$;
revoke all on function public.gear_status() from public, anon;
grant execute on function public.gear_status() to authenticated;

-- sigil_v2_staging.sql 의 gsigil_equip 와 같고, 전용 증표를 만들어도 해제(off)한 인재면 범용을 낄 수 있음
create or replace function public.gsigil_equip(p_gid text, p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_gsigils;
begin
  if uid is null then raise exception 'login required'; end if;
  select * into s from player_gsigils where user_id = uid and gid = p_gid for update;
  if not found or s.plus is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  if p_card is null then update player_gsigils set equipped_card = null where user_id = uid and gid = p_gid; return jsonb_build_object('ok', true, 'gid', p_gid, 'card', null); end if;
  if not exists (select 1 from story_progress sp, jsonb_array_elements(case when jsonb_typeof(sp.data->'owned') = 'array' then sp.data->'owned' else '[]'::jsonb end) o
                 where sp.user_id = uid and o->>'id' = p_card) then return jsonb_build_object('ok', false, 'reason', 'card not owned'); end if;
  if exists (select 1 from player_sigils where user_id = uid and card_id = p_card and plus is not null and not off) then return jsonb_build_object('ok', false, 'reason', 'exclusive'); end if;
  update player_gsigils set equipped_card = null where user_id = uid and equipped_card = p_card and gid <> p_gid;
  update player_gsigils set equipped_card = p_card where user_id = uid and gid = p_gid;
  return jsonb_build_object('ok', true, 'gid', p_gid, 'card', p_card);
end $$;
revoke all on function public.gsigil_equip(text, text) from public, anon;
grant execute on function public.gsigil_equip(text, text) to authenticated;

-- sigil_grow_staging.sql 의 전투 스냅샷과 같고, 해제한 전용 증표(off)는 뺌
create or replace function public._gear_snap(p_user uuid, p_card text) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'gear', coalesce((select jsonb_agg(jsonb_build_object('def', g.def_id, 'stat', d.main_stat, 'pct', d.main_pct, 'plus', g.plus, 'opts', g.opts) order by d.slot)
                      from player_gear g join gear_defs d on d.id = g.def_id where g.user_id = p_user and g.equipped_card = p_card), '[]'::jsonb),
    'sigil', (select to_jsonb(s.plus) from player_sigils s where s.user_id = p_user and s.card_id = p_card and s.plus is not null and not s.off),
    'sigLv', (select to_jsonb(s.lv) from player_sigils s where s.user_id = p_user and s.card_id = p_card and s.plus is not null and not s.off),
    'gsig', (select jsonb_build_object('id', x.gid, 'plus', x.plus, 'lv', x.lv) from player_gsigils x where x.user_id = p_user and x.equipped_card = p_card and x.plus is not null limit 1))
$$;
revoke all on function public._gear_snap(uuid, text) from public, anon, authenticated;
commit;
