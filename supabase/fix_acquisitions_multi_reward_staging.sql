-- STAGING ONLY (system_identifier 7703759698107299042). Run in the staging SQL Editor as one script.
-- Story phases with TWO reward cards (9-18: 10413+10414, 17-15: 10341+10117) failed to save the clear
-- ("server settlement failed"): battle_direct_settle_v7 inserts one battle_acquisitions_v2 row per reward card,
-- but that table's primary key was only (session_id), so the 2nd insert raised unique_violation and the whole settle rolled back.
-- Fix: primary key becomes (session_id, card_id). No function change, no engine_hash change, no Edge redeploy. Safe to run many times.
do $guard$
declare pk text; cols text[];
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: this file is for staging only (production forbidden)';
  end if;
  if to_regclass('public.battle_acquisitions_v2') is null then raise exception 'STOP: battle_acquisitions_v2 not found'; end if;
  select c.conname, array_agg(a.attname::text order by a.attname) into pk, cols
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
   where c.conrelid = 'public.battle_acquisitions_v2'::regclass and c.contype = 'p'
   group by c.conname;
  if pk is null then
    alter table public.battle_acquisitions_v2 add primary key (session_id, card_id);
  elsif cols = array['session_id'] then
    execute format('alter table public.battle_acquisitions_v2 drop constraint %I', pk);
    alter table public.battle_acquisitions_v2 add primary key (session_id, card_id);
  elsif cols <> array['card_id','session_id'] then
    raise exception 'STOP: unexpected primary key on battle_acquisitions_v2: %', cols;
  end if;
end $guard$;
notify pgrst, 'reload schema';
