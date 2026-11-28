-- 읽기만 함. staging 전용. fix_story_final_special_tickets_staging.sql 적용 후 한 줄 확인.
-- 기대: ok=true
-- 이미 깬 계정 수(소급 없음)는 주석의 count 쿼리로 따로 확인.

-- 이미 이 페이즈를 깬 계정 수(소급 지급 없음). 읽기만 함.
-- select target, count(distinct user_id) as accounts
--   from public.battle_clear_receipts_v2
--  where mode='story' and target in ('19:13','20:13','21:14','22:14','23:16','24:14')
--  group by 1 order by 1;
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and position('special_tickets' in (select pg_catalog.pg_get_functiondef('public._clear_grant_v2(uuid,jsonb,text,text)'::regprocedure))) > 0
  and position('story_phase_v2' in (select pg_catalog.pg_get_functiondef('public._clear_grant_v2(uuid,jsonb,text,text)'::regprocedure))) > 0
  and position('specialTickets' in (select pg_catalog.pg_get_functiondef('public._story_ticket_sync(uuid)'::regprocedure))) > 0
  and position('settled_at >= now()' in (select pg_catalog.pg_get_functiondef('public._story_ticket_sync(uuid)'::regprocedure))) > 0
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=19 and phase=13 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=20 and phase=13 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=21 and phase=14 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=22 and phase=14 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=23 and phase=16 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=24 and phase=14 and variant='') = '10'
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=20 and phase=8 and variant='') is null
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=23 and phase=15 and variant='') is null
  and (select definition->>'specialTickets' from public.battle_story_defs_v2 where chapter=19 and phase=12 and variant='') is null
) as ok;
