-- =====================================================================
-- 읽기만 함. STAGING ONLY (cuyqchmdcnsgzkwyclji).
-- system_identifier 7703759698107299042. 운영 금지.
-- 대상 uid 582af76e-0a39-4eda-bae1-915026d31c37 (이메일 vr-ag-cwd-test-% ). 읽기만 하므로 계정은 지우지 않음.
-- community_withdraw_anonymize_test_staging.sql 적용 전/후 확인용.
-- 적용 전 기대: ok=false, post_list_author=커뮤탈퇴7675, auth_user_gone=false
-- 적용 후 기대: ok=true, post_list_author='탈퇴한 회원', auth_user_gone=true
-- cron_last_runs 는 참고용. 이번 삭제는 수동 호출이라 cron 기록에 안 남을 수 있음.
-- =====================================================================
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: community withdraw anonymize check is staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

select jsonb_build_object(
  'ok',
      not exists (select 1 from auth.users u where u.id = '582af76e-0a39-4eda-bae1-915026d31c37')
      and not exists (select 1 from public.account_withdrawals w where w.user_id = '582af76e-0a39-4eda-bae1-915026d31c37')
      and (select p.author_id is null from community.posts p where p.id = 1)
      and (select c.author_id is null from community.comments c where c.id = 1)
      and (select v.author_nickname from community.post_list v where v.id = 1) is not distinct from '탈퇴한 회원'
      and (select v.author_nickname from community.comment_list v where v.post_id = 1 and v.id = 1) is not distinct from '탈퇴한 회원'
      and not exists (select 1 from community.likes l where l.user_id = '582af76e-0a39-4eda-bae1-915026d31c37')
      and (select p.like_count from community.posts p where p.id = 1) = 0
      and (select p.comment_count from community.posts p where p.id = 1) = 1,
  'staging_guard_ok', (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042',
  'uid', '582af76e-0a39-4eda-bae1-915026d31c37',
  'auth_user_gone', not exists (select 1 from auth.users u where u.id = '582af76e-0a39-4eda-bae1-915026d31c37'),
  'withdrawal_row_gone', not exists (select 1 from public.account_withdrawals w where w.user_id = '582af76e-0a39-4eda-bae1-915026d31c37'),
  'profile_gone', not exists (select 1 from public.profiles p where p.id = '582af76e-0a39-4eda-bae1-915026d31c37'),
  'post_id', 1,
  'comment_id', 1,
  'post_author_id_null', (select p.author_id is null from community.posts p where p.id = 1),
  'comment_author_id_null', (select c.author_id is null from community.comments c where c.id = 1),
  'post_list_author', (select v.author_nickname from community.post_list v where v.id = 1),
  'comment_list_author', (select v.author_nickname from community.comment_list v where v.post_id = 1 and v.id = 1),
  'post_list_shows_withdrawn', (select v.author_nickname from community.post_list v where v.id = 1) is not distinct from '탈퇴한 회원',
  'comment_list_shows_withdrawn', (select v.author_nickname from community.comment_list v where v.post_id = 1 and v.id = 1) is not distinct from '탈퇴한 회원',
  'likes_for_user_gone', not exists (select 1 from community.likes l where l.user_id = '582af76e-0a39-4eda-bae1-915026d31c37'),
  'likes_on_post', (select count(*)::int from community.likes l where l.post_id = 1),
  'like_count', (select p.like_count from community.posts p where p.id = 1),
  'comment_count', (select p.comment_count from community.posts p where p.id = 1),
  'storage_bucket', 'community-images',
  'storage_object_count', (select count(*)::int from storage.objects o where o.bucket_id = 'community-images' and o.name like '582af76e-0a39-4eda-bae1-915026d31c37/%'),
  'storage_objects', coalesce((
    select jsonb_agg(jsonb_build_object('name', o.name, 'owner', o.owner, 'created_at', o.created_at) order by o.name)
      from storage.objects o
     where o.bucket_id = 'community-images'
       and o.name like '582af76e-0a39-4eda-bae1-915026d31c37/%'
  ), '[]'::jsonb),
  'cron_job_present', case
    when to_regclass('cron.job') is null then false
    else exists (select 1 from cron.job j where j.jobname = 'account_withdraw_purge')
  end,
  'cron_last_runs', case
    when to_regclass('cron.job_run_details') is null then '[]'::jsonb
    else coalesce((
      select jsonb_agg(jsonb_build_object(
               'status', x.status,
               'start_time', x.start_time,
               'end_time', x.end_time,
               'return_message', x.return_message
             ) order by x.start_time desc)
        from (
          select d.status, d.start_time, d.end_time, left(coalesce(d.return_message, ''), 200) as return_message
            from cron.job j
            join cron.job_run_details d on d.jobid = j.jobid
           where j.jobname = 'account_withdraw_purge'
           order by d.start_time desc nulls last
           limit 5
        ) x
    ), '[]'::jsonb)
  end
) as result;
