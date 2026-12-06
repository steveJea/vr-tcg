-- STAGING 확인 · 영혼석 (soulstone_shop_staging.sql 실행 후). 읽기만 함. ok = true 이면 완료.
select (
   to_regclass('public.soulstone_rates') is not null and to_regclass('public.soulstone_items') is not null
   and to_regclass('public.soulstone_combines') is not null and to_regclass('public.soul_inventory') is not null
   and to_regclass('public.soulstone_pull_log') is not null and to_regclass('public.soulstone_buy_log') is not null
   and to_regclass('public.soulstone_combine_log') is not null
   and (select count(*) from public.soulstone_rates) = 7
   and (select count(*) from public.soulstone_items where active) = 12
   and (select count(*) from public.soulstone_combines where active) = 8
   and (select count(*) from public.story_card_pool where id in ('10311','10062','10060','10326')) = 4
   and (select count(*) from public.gear_defs where tier in (6, 7)) > 0
   and (select count(*) from public.gear_defs d where d.tier in (6, 7)) = (select count(*) from public.gear_event_grants g where g.event_key = 'soulstone_combine')
   and exists (select 1 from pg_trigger where tgname = 'soulstone_pull' and tgrelid = 'public.story_progress'::regclass and tgenabled <> 'D')
   and to_regprocedure('public.soulstone_status()') is not null and to_regprocedure('public.soulstone_pulls(text[])') is not null
   and to_regprocedure('public.soulstone_buy(text,text)') is not null and to_regprocedure('public.soul_combine(text,text)') is not null
   and has_function_privilege('authenticated', 'public.soulstone_buy(text,text)', 'execute')
   and not has_function_privilege('anon', 'public.soulstone_buy(text,text)', 'execute')
   and not has_function_privilege('anon', 'public.soul_combine(text,text)', 'execute')
   and not has_function_privilege('authenticated', 'public._soul_inv_add(uuid,text,bigint)', 'execute')
   and not has_table_privilege('authenticated', 'public.soul_inventory', 'select')
 ) as ok,
 (select count(*) from public.soulstone_items where active) as items,
 (select string_agg(grade || ' ' || amount, ', ' order by amount) from public.soulstone_rates) as rates,
 (select string_agg(id || ' ' || coalesce(name, '') || ' ' || grade, ', ' order by id) from public.story_card_pool where id in ('10311','10062','10060','10326')) as soul_cards,
 (select count(*) from public.gear_event_grants where event_key = 'soulstone_combine') as legend_abyss_gear;
