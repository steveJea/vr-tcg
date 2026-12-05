-- PRODUCTION ONLY — 읽기만. 에이전트는 실행하지 않음. 읽기만 함. fix_acquisitions_multi_reward_production.sql 적용 후 한 줄 확인.
-- 기대: ok=true
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and (select array_agg(a.attname::text order by a.attname)
         from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
        where c.conrelid = 'public.battle_acquisitions_v2'::regclass and c.contype = 'p') = array['card_id','session_id']
) as ok;
