-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select array_agg(a.attname::text order by a.attname)
         from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
        where c.conrelid = 'public.battle_acquisitions_v2'::regclass and c.contype = 'p') = array['card_id','session_id']
) as ok;
