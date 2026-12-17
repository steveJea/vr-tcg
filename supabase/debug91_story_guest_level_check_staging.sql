-- CHECK ONLY (read only). STAGING. debug sheet 89-91.
-- ok = true  -> battle_session_start_v2 uses the debug 91 rule (guest = account level capped by grade, no sheet floor).
-- ok = false -> the staging SQL debug91_story_guest_level_staging.sql has not been run yet.
select (
  (select prosrc like '%debug 91: story guest card level%' and prosrc not like '%story floorLv (js/story.js partyOf)%'
     from pg_proc where oid = to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)'))
) as ok;

-- debug 89/90 cause: SEC4 raid/guild-war test fixture cards (uid 'sec4fixture:...') were seeded at Lv80,
-- above the HIGH RARE max (Lv40). Lists them with the grade max. Read only.
select sp.user_id, o->>'uid' as uid, o->>'id' as id, o->>'level' as level,
       public._story_cap(coalesce(m.definition->>'grade','NORMAL'), coalesce((o->>'ex')::int,0)) as grade_cap
from public.story_progress sp
cross join lateral jsonb_array_elements(coalesce(sp.data->'owned','[]'::jsonb)) o
left join public.battle_card_meta_v2 m on m.id = o->>'id'
where o->>'uid' like 'sec4fixture:%'
order by sp.user_id, o->>'uid';

-- Any owned card above its grade max level (read only).
select sp.user_id, o->>'uid' as uid, o->>'id' as id, m.definition->>'grade' as grade, o->>'level' as level,
       public._story_cap(coalesce(m.definition->>'grade','NORMAL'), coalesce((o->>'ex')::int,0)) as grade_cap
from public.story_progress sp
cross join lateral jsonb_array_elements(coalesce(sp.data->'owned','[]'::jsonb)) o
left join public.battle_card_meta_v2 m on m.id = o->>'id'
where coalesce((o->>'level')::int,1) > public._story_cap(coalesce(m.definition->>'grade','NORMAL'), coalesce((o->>'ex')::int,0))
order by sp.user_id, o->>'id';
