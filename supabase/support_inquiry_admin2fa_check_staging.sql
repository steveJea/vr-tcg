-- 확인용 (읽기 전용, SELECT 하나). ok = true 면 설치 정상.
-- google_required = true 면 관리자 구글 확인 켜짐. admins 에서 각 명단 계정의 가입·구글 연결·다른 소셜 연결 상태를 볼 수 있어요.
select
  ((select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042')
  and to_regclass('public.support_inquiries') is not null
  and to_regclass('public.admin_allowlist') is not null
  and to_regprocedure('public.support_inquiry_submit(text,text,text,text,text)') is not null
  and to_regprocedure('public.support_inquiry_mine(integer)') is not null
  and to_regprocedure('public.admin_inquiry_list(text,text,integer,integer)') is not null
  and to_regprocedure('public.admin_inquiry_update(bigint,text,text)') is not null
  and to_regprocedure('public._admin_google_session()') is not null
  and (select count(*) from public.admin_allowlist where email in ('stevejean77@gmail.com', 'notcold78@gmail.com', 'mbbs.art@gmail.com')) = 3
  and not has_table_privilege('authenticated', 'public.support_inquiries', 'select')
  and not has_function_privilege('anon', 'public.support_inquiry_submit(text,text,text,text,text)', 'execute') as ok,
  (select enabled from public.admin_settings where key = 'admin_require_google') as google_required,
  (select count(*) from public.support_inquiries) as inquiries,
  (select jsonb_agg(jsonb_build_object(
      'email', a.email,
      'account', exists (select 1 from auth.identities i where i.provider = 'google' and lower(i.identity_data->>'email') = a.email),
      'google_last_login_kst', (select to_char(max(i.last_sign_in_at) at time zone 'Asia/Seoul', 'MM-DD HH24:MI') from auth.identities i where i.provider = 'google' and lower(i.identity_data->>'email') = a.email),
      'other_logins', (select coalesce(jsonb_agg(distinct o.provider), '[]'::jsonb) from auth.identities i join auth.identities o on o.user_id = i.user_id and o.provider <> 'google'
                        where i.provider = 'google' and lower(i.identity_data->>'email') = a.email)
    ) order by a.email) from public.admin_allowlist a) as admins;
