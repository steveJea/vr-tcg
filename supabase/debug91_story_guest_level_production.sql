-- PRODUCTION ONLY (for the later production batch, only with 형님's OK). Run in the production SQL Editor as one script. (debug sheet 89-91)
-- battle_session_start_v2: story card levels.
--   debug 91: the story "sheet level" auto-setting is removed.
--   * owned cards fight at their own saved level (the old floorLv raise to party.levels / loanLevel is gone)
--   * guest cards (guest: uid, not owned) fight at the account (player) level, capped at the card grade's
--     max level (e.g. account Lv100 + UR guest -> Lv60). party.fixedLevel (CH0 tutorial) is unchanged.
--   Matches js/story.js partyOf / guestOf. Saved card levels/EXP are unchanged (snapshot only).
--   No engine_hash change, no Edge Function redeploy.
-- Patches the installed body in place (pg_get_functiondef + replace). Safe to run more than once.
-- system_identifier 7692130048193495360.
do $$
declare
  f oid; src text; def_ text;
  old_guest text := $q$    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,case when not forced @> to_jsonb(cid) then (cfg->'loanLevel'->>cid)::int end,(pp->'levels'->>cid)::int,lv));$q$;
  new_guest text := $q$    -- debug 91: story guest card level = account (player) level, capped at the card grade's max level (account 100 + UR guest -> 60). Sheet levels (party.levels / loanLevel) no longer apply; party.fixedLevel stays (CH0 tutorial exception).
    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,greatest(1,least(lv,public._story_cap(coalesce((select definition->>'grade' from public.battle_card_meta_v2 where id=cid),'NORMAL'),0)))));$q$;
  old_floor text := $q$   -- story floorLv (js/story.js partyOf): an owned forced/loan card below the sheet level fights at the sheet level
   -- for this battle only (saved level untouched). The v7 replay must see the same level or it reads 'tampered'.
   if p_mode='story' and not coalesce((o->>'guest')::boolean,false) then
    v:=case when forced @> to_jsonb(cid) then case when pp->'fixedLevel' ? cid then null else pp->'levels'->>cid end
     when coalesce(cfg->'loan','[]') @> to_jsonb(cid) and not coalesce(pp->'guests','[]') @> to_jsonb(cid) then coalesce(cfg->'loanLevel'->>cid,pp->'levels'->>cid) end;
    if v ~ '^[0-9]{1,3}$' and coalesce((o->>'level')::int,1) < least(100,greatest(1,v::int)) then o:=jsonb_set(o,'{level}',to_jsonb(least(100,greatest(1,v::int)))); end if;
   end if;
$q$;
  new_floor text := $q$   -- debug 91: owned cards fight at their own saved level in story (sheet level floor removed).
$q$;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production only (staging forbidden)';
  end if;
  f := to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)');
  if f is null then raise exception 'STOP: battle_session_start_v2 not found'; end if;
  select prosrc into src from pg_catalog.pg_proc where oid = f;
  if src like '%debug 91: story guest card level%' then
    raise notice 'battle_session_start_v2 already uses debug 91 story levels; skip';
    return;
  end if;
  if (length(src) - length(replace(src, old_guest, ''))) / length(old_guest) <> 1
     or (length(src) - length(replace(src, old_floor, ''))) / length(old_floor) <> 1 then
    raise exception 'STOP: battle_session_start_v2 body differs from the expected body; not patched';
  end if;
  def_ := pg_catalog.pg_get_functiondef(f);
  def_ := replace(replace(def_, old_guest, new_guest), old_floor, new_floor);
  execute def_;
  raise notice 'battle_session_start_v2 patched (debug 91 story levels)';
end $$;
