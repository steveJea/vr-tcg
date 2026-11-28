-- =====================================================================
-- 읽기만 함. STAGING ONLY (cuyqchmdcnsgzkwyclji).
-- system_identifier 7703759698107299042. 운영 금지.
-- 대상 uid 582af76e-0a39-4eda-bae1-915026d31c37 (이메일 vr-ag-cwd-test-% ). 읽기만 하므로 계정은 지우지 않음.
-- community_withdraw_anonymize_test_staging.sql 적용 전/후 확인용.
-- 적용 전 기대: ok=false, post_list_author=커뮤탈퇴7675, auth_user_gone=false
-- 적용 후 기대: ok=true, post_list_author='탈퇴한 회원', auth_user_gone=true
-- cron 조회는 pg_cron 이 있을 때만 동적 SQL 로 한다. 없으면 cron_job_present=null, cron_last_runs='cron schema missing'.
-- =====================================================================
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: community withdraw anonymize check is staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

-- cron.job / cron.job_run_details 는 정적 SQL로 참조하면 확장이 없을 때 파싱 단계에서 42P01 이 난다.
-- 있을 때만 EXECUTE 로 읽고, 없으면 cron_job_present=null, cron_last_runs='cron schema missing'.
do $cron$
declare
  v_present boolean := null;
  v_runs jsonb := to_jsonb('cron schema missing'::text);
begin
  if to_regclass('cron.job') is not null then
    execute $q$select exists (select 1 from cron.job j where j.jobname = 'account_withdraw_purge')$q$
      into v_present;
    if to_regclass('cron.job_run_details') is not null then
      execute $q$
        select coalesce((
          select jsonb_agg(jsonb_build_object(
                   'status', x.status,
                   'start_time', x.start_time,
                   'end_time', x.end_time,
                   'return_message', x.return_message
                 ) order by x.start_time desc)
            from (
              select d.status, d.start_time, d.end_time,
                     left(coalesce(d.return_message, ''), 200) as return_message
                from cron.job j
                join cron.job_run_details d on d.jobid = j.jobid
               where j.jobname = 'account_withdraw_purge'
               order by d.start_time desc nulls last
               limit 5
            ) x
        ), '[]'::jsonb)
      $q$ into v_runs;
    else
      v_runs := '[]'::jsonb;
    end if;
  end if;

  create temporary table if not exists _cwd_cron_probe (
    job_present boolean,
    last_runs jsonb not null
  ) on commit preserve rows;
  delete from _cwd_cron_probe;
  insert into _cwd_cron_probe (job_present, last_runs) values (v_present, v_runs);
end $cron$;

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
  'cron_job_present', (select p.job_present from _cwd_cron_probe p limit 1),
  'cron_last_runs', (select p.last_runs from _cwd_cron_probe p limit 1)
) as result;
