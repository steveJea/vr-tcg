-- 확인 전용 (읽기만): 일반 스토리 소탕 2성 조건이 적용됐는지
select
  position('sweep needs 2 stars' in pg_get_functiondef('public.story_sweep(integer,integer,integer)'::regprocedure)) > 0 as star_check_on,
  position('_sweep2_prev_story_sweep' in pg_get_functiondef('public.story_sweep(integer,integer,integer)'::regprocedure)) > 0 as calls_prev,
  to_regprocedure('public._sweep2_prev_story_sweep(integer,integer,integer)') is not null as prev_saved,
  has_function_privilege('authenticated', 'public.story_sweep(int,int,int)', 'execute') as auth_can_sweep,
  not has_function_privilege('anon', 'public.story_sweep(int,int,int)', 'execute') as anon_blocked;
