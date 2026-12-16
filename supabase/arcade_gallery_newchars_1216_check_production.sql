-- 읽기만 함. production 전용. arcade_gallery_newchars_1216_production.sql 실행 후 한 줄 확인. 기대: ok=true, missing=0, arcade_cards=43
select ((select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and to_regclass('public.arcade_gallery_cards') is not null
  and (select count(*) from public.arcade_gallery_cards where card_id between '10556' and '10598') = 43
  and position('arcade_gallery_cards' in pg_get_functiondef(to_regprocedure('public._arcade_gallery_v5(bigint,uuid,jsonb)'))) > 0
  and position('_arcade_gallery_v5' in pg_get_functiondef(to_regprocedure('public._arcade_close_v5(public.arcade_sessions_v5,jsonb,jsonb)'))) > 0
  and exists (select 1 from pg_trigger where tgrelid = 'public.arcade_gallery_v5'::regclass and tgname = 'arcade_gallery_card_ok_v5')
  and not exists (select 1 from pg_constraint where conrelid = 'public.arcade_gallery_v5'::regclass and contype = 'f' and confrelid = 'public.reward_card_catalog'::regclass)
  and not has_function_privilege('authenticated', 'public._arcade_gallery_v5(bigint,uuid,jsonb)', 'execute')
  and (select count(*) from public.arcade_records_v5 r
       where r.verified and r.result = 'win' and exists (select 1 from auth.users u where u.id = r.user_id)
         and (exists (select 1 from public.reward_card_catalog c where c.card_id = r.mvp_id)
              or exists (select 1 from public.arcade_gallery_cards a where a.card_id = r.mvp_id))
         and not exists (select 1 from public.arcade_gallery_v5 a where a.session_id = r.session_id)) = 0) as ok,
  (select count(*) from public.arcade_records_v5 r
   where r.verified and r.result = 'win' and exists (select 1 from auth.users u where u.id = r.user_id)
     and (exists (select 1 from public.reward_card_catalog c where c.card_id = r.mvp_id)
          or exists (select 1 from public.arcade_gallery_cards a where a.card_id = r.mvp_id))
     and not exists (select 1 from public.arcade_gallery_v5 a where a.session_id = r.session_id))::int as missing,
  (select count(*) from public.arcade_gallery_v5 a where a.card_id between '10556' and '10598')::int as newchar_registered,
  (select count(*) from public.gallery g where g.card_id = '10580')::int as gyuri_gallery_rows;
