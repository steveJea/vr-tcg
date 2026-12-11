-- 운영(실서버) 읽기 전용 확인 SQL. 아무것도 바꾸지 않습니다 (SELECT 만).
-- 형님 관리자 계정들이 실서버에서 본인인증(성인인증) 완료 상태인지 확인합니다.
select u.email,
       p.age_verified,
       p.age_verified_at,
       exists (select 1 from public.identity_verified_users v where v.user_id = u.id) as real_danal_verified,
       case when to_regclass('public.review_age_grants') is not null
            then exists (select 1 from public.review_age_grants g where g.user_id = u.id) else false end as admin_sql_grant,
       (select enabled from public.app_flags where key = 'age_verification_required') as gate_on
  from auth.users u
  join public.profiles p on p.id = u.id
 where lower(u.email) in ('mbbs.art@gmail.com', 'stevejean77@gmail.com', 'notcold78@gmail.com',
                          'stevejean7896@gmail.com', 'steve.chang7896@gmail.com', 'ag_vr_001@yahoo.com')
 order by u.email;
