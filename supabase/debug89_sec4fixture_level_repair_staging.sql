-- STAGING ONLY. debug sheet 89/90.
-- Cause: the SEC4 raid/guild-war test seed (supabase/staging_seed_raid_guildwar.sql) added five HIGH RARE
-- fixture copies (uid 'sec4fixture:<user>:<n>': 10231 안지윤, 10267 유가을, 10350 전중혁, 10413 최윤아, 10414 최윤정)
-- at Lv80. HIGH RARE max is Lv40, and the owned list / story pick shows the highest-level copy of each card,
-- so those cards showed Lv80 although they were never leveled.
-- This sets ONLY those fixture copies that are above their grade max down to the grade max. Other cards untouched.
-- Run the check file debug91_story_guest_level_check_staging.sql before and after.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: this file is for staging only (production forbidden)';
  end if;
end $$;

update public.story_progress sp
   set data = jsonb_set(sp.data, '{owned}', (
     select jsonb_agg(
       case when o->>'uid' like 'sec4fixture:%'
             and coalesce((o->>'level')::int, 1) > public._story_cap(coalesce(m.definition->>'grade', 'NORMAL'), coalesce((o->>'ex')::int, 0))
         then jsonb_set(o, '{level}', to_jsonb(public._story_cap(coalesce(m.definition->>'grade', 'NORMAL'), coalesce((o->>'ex')::int, 0))))
         else o end
       order by n)
     from jsonb_array_elements(coalesce(sp.data->'owned', '[]'::jsonb)) with ordinality x(o, n)
     left join public.battle_card_meta_v2 m on m.id = o->>'id'))
 where exists (select 1 from jsonb_array_elements(coalesce(sp.data->'owned', '[]'::jsonb)) o where o->>'uid' like 'sec4fixture:%');
