-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.sigil_grade) = 6
  and (select count(*) from public.sigil_level_cost) = 99
  and (select sum(seal) from public.sigil_level_cost) = 20
  and (select count(*) from public.sigil_rarity) = 99
  and (select count(*) from public.sigil_mat_drop) = 2
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_sigils' and column_name = 'lv')
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_gsigils' and column_name = 'lv')
  and to_regprocedure('public.sigil_levelup(text,text,integer)') is not null
  and to_regprocedure('public.sgrow_status()') is not null
  and exists (select 1 from pg_trigger where tgname = 'sgrow_story' and not tgisinternal)
  and exists (select 1 from pg_trigger where tgname = 'sgrow_tower' and not tgisinternal)
  and position('sigLv' in pg_get_functiondef('public._gear_snap(uuid,text)'::regprocedure)) > 0
  and position('_sgrow_drop' in pg_get_functiondef('public.story_sweep(integer,integer,integer)'::regprocedure)) > 0
) as ok;
