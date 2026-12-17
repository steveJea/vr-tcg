-- PRODUCTION ONLY. Run in the production SQL Editor as one script. (debug sheet 91, revised after 형님: keep stage-set guest levels)
-- Supersedes debug91_story_guest_level_production.sql. Safe whether or not that earlier file was run.
-- battle_session_start_v2, story card levels:
--   * owned cards fight at their own saved level (the old floorLv raise to party.levels / loanLevel stays removed).
--   * guest cards (guest: uid, not owned): a level the stage sets for that guest (party.fixedLevel, chapter loanLevel,
--     party.levels; e.g. CH8 안소라 Lv80, CH11 [염원] 최윤정, 19-13 김신현 Lv100) is kept.
--     If the stage sets none: account (player) level, capped at the card grade's max level (account Lv100 + UR guest -> Lv60).
--   Matches js/story.js partyOf / guestOf. Saved card levels/EXP unchanged (snapshot only). No engine_hash change, no Edge redeploy.
-- Accepts the pre-debug91 body (with the owned-card floor) or the debug91 body. Patches in place. Safe to run more than once.
-- system_identifier 7692130048193495360.
do $$
declare
  f oid; src text; def_ text;
  orig_guest text := $q$    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,case when not forced @> to_jsonb(cid) then (cfg->'loanLevel'->>cid)::int end,(pp->'levels'->>cid)::int,lv));$q$;
  d91_guest text := $q$    -- debug 91: story guest card level = account (player) level, capped at the card grade's max level (account 100 + UR guest -> 60). Sheet levels (party.levels / loanLevel) no longer apply; party.fixedLevel stays (CH0 tutorial exception).
    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,greatest(1,least(lv,public._story_cap(coalesce((select definition->>'grade' from public.battle_card_meta_v2 where id=cid),'NORMAL'),0)))));$q$;
  new_guest text := $q$    -- debug 91b: story guest card level. A level the stage sets for the guest (party.fixedLevel, loanLevel, party.levels) is kept; otherwise account (player) level capped at the card grade's max level (account 100 + UR guest -> 60).
    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,case when not forced @> to_jsonb(cid) then (cfg->'loanLevel'->>cid)::int end,(pp->'levels'->>cid)::int,greatest(1,least(lv,public._story_cap(coalesce((select definition->>'grade' from public.battle_card_meta_v2 where id=cid),'NORMAL'),0)))));$q$;
  orig_floor text := $q$   -- story floorLv (js/story.js partyOf): an owned forced/loan card below the sheet level fights at the sheet level
   -- for this battle only (saved level untouched). The v7 replay must see the same level or it reads 'tampered'.
   if p_mode='story' and not coalesce((o->>'guest')::boolean,false) then
    v:=case when forced @> to_jsonb(cid) then case when pp->'fixedLevel' ? cid then null else pp->'levels'->>cid end
     when coalesce(cfg->'loan','[]') @> to_jsonb(cid) and not coalesce(pp->'guests','[]') @> to_jsonb(cid) then coalesce(cfg->'loanLevel'->>cid,pp->'levels'->>cid) end;
    if v ~ '^[0-9]{1,3}$' and coalesce((o->>'level')::int,1) < least(100,greatest(1,v::int)) then o:=jsonb_set(o,'{level}',to_jsonb(least(100,greatest(1,v::int)))); end if;
   end if;
$q$;
  d91_floor text := $q$   -- debug 91: owned cards fight at their own saved level in story (sheet level floor removed).
$q$;
  n_orig int; n_d91 int;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production only (staging forbidden)';
  end if;
  f := to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)');
  if f is null then raise exception 'STOP: battle_session_start_v2 not found'; end if;
  select prosrc into src from pg_catalog.pg_proc where oid = f;
  if src like '%debug 91b: story guest card level%' then
    raise notice 'battle_session_start_v2 already uses debug 91b story levels; skip';
    return;
  end if;
  n_orig := (length(src) - length(replace(src, orig_guest, ''))) / length(orig_guest);
  n_d91 := (length(src) - length(replace(src, d91_guest, ''))) / length(d91_guest);
  def_ := pg_catalog.pg_get_functiondef(f);
  if n_orig = 1 and (length(src) - length(replace(src, orig_floor, ''))) / length(orig_floor) = 1 then
    def_ := replace(replace(def_, orig_guest, new_guest), orig_floor, d91_floor);
  elsif n_d91 = 1 and position(d91_floor in src) > 0 then
    def_ := replace(def_, d91_guest, new_guest);
  else
    raise exception 'STOP: battle_session_start_v2 body differs from both expected bodies; not patched';
  end if;
  execute def_;
  raise notice 'battle_session_start_v2 patched (debug 91b story levels)';
end $$;
