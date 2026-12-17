-- CHECK ONLY (read only). STAGING. debug sheet 91 (revised).
-- ok = true -> battle_session_start_v2 uses debug 91b: owned cards keep own level; guest = stage-set level if any, else account level capped by grade max.
select (
  (select prosrc like '%debug 91b: story guest card level%' and prosrc not like '%story floorLv (js/story.js partyOf)%'
     from pg_proc where oid = to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)'))
) as ok;
