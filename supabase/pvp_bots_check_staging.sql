-- 확인용 (읽기 전용): pvp_bots_patch_staging.sql + pvp_bots_seed_staging.sql 실행 뒤 ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and to_regclass('public.pvp_bots') is not null
  and (select count(*) from public.pvp_bots) = 100
  and (select count(*) from public.pvp_bots b join public.profiles p on p.id = b.user_id and p.nickname = b.nickname and p.nick_set) = 100
  and (select count(*) from public.pvp_bots b join auth.users u on u.id = b.user_id and u.banned_until > now() and coalesce(u.encrypted_password, '') = '') = 100
  and (select count(*) from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id) = 1000
  and (select count(distinct r.user_id) from public.pvp_ratings_v3 r join public.pvp_bots b on b.user_id = r.user_id where r.games_verified > 0 and r.rating between 800 and 1400) = 100
  and not exists (select 1 from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id cross join lateral jsonb_array_elements(d.snap) c
                   join public.pvp_card_meta m on m.id = c->>'id' where m.grade in ('MYTHIC RARE','LEGENDARY RARE') or (d.league = 'hr' and m.grade = 'ULTRA RARE'))
  and position('_pvp_is_bot' in pg_get_functiondef('public.pvp_start_v3(text,text,uuid,text,text)'::regprocedure)) > 0
  and position('_pvp_is_bot' in pg_get_functiondef('public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)'::regprocedure)) > 0
  and position('_pvp_is_bot' in pg_get_functiondef('public.pvp_claim_reward(text,text,date)'::regprocedure)) > 0
  and position('_pvp_is_bot' in pg_get_functiondef('public.friends_search(text)'::regprocedure)) > 0
  and position('_pvp_is_bot' in pg_get_functiondef('public.friend_request(uuid)'::regprocedure)) > 0
  and position('_pvp_is_bot' in pg_get_functiondef('public.admin_list_users(text,integer,integer)'::regprocedure)) > 0
  and exists (select 1 from pg_trigger where tgname = 'pvp_bot_mail_block' and tgrelid = 'public.player_mail'::regclass)
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31'
  and not has_function_privilege('authenticated', 'public._pvp_is_bot(uuid)', 'execute')
  and not has_table_privilege('authenticated', 'public.pvp_bots', 'select')
) as ok,
 (select count(*) from public.pvp_bots) as bots,
 (select count(distinct d.user_id) from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id cross join lateral jsonb_array_elements(d.snap) c
   join public.pvp_card_meta m on m.id = c->>'id' where m.grade = 'ULTRA RARE') as ur_bots;
