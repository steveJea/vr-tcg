-- 확인용 (읽기 전용): ok = true 면 정상 (sigil_off_1215_staging.sql 실행 뒤)
select to_regprocedure('public.sigil_off(text,boolean)') is not null
   and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_sigils' and column_name = 'off')
   and pg_get_functiondef('public.gear_status()'::regprocedure) like '%''off'', s.off%'
   and pg_get_functiondef('public._gear_snap(uuid,text)'::regprocedure) like '%not s.off%' as ok;
