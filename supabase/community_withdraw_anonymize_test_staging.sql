-- =====================================================================
-- 2026-11-25 커뮤니티 탈퇴 익명화 확인. STAGING ONLY (cuyqchmdcnsgzkwyclji).
-- system_identifier 7703759698107299042. 운영 금지.
--
-- 테스트 계정 1명만 대상:
--   uid 582af76e-0a39-4eda-bae1-915026d31c37
--   이메일 앞이 vr-ag-cwd-test- 일 때만 진행 (그 외 계정은 즉시 중단)
--   이미 account_withdraw_request 로 탈퇴 신청이 들어 있는 행만 처리
--
-- 하는 일: 이 uid 의 purge_at 만 당기고, public._account_withdraw_purge_one(uid) 만 호출.
-- account_withdraw_purge_due() 는 쓰지 않음 (다른 만료 계정까지 지워질 수 있음).
-- 여러 번 실행해도 안전: 이미 지워진 상태면 확인 결과만 다시 보여 줌.
-- pg_cron 이 없는 테섭에서도 실행되게, cron 조회는 있을 때만 동적 SQL 로 한다.
-- =====================================================================
begin;

do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: community withdraw anonymize test is staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

do $run$
declare
  v_uid constant uuid := '582af76e-0a39-4eda-bae1-915026d31c37';
  v_post constant bigint := 1;
  v_comment constant bigint := 1;
  v_email text;
  v_has_user boolean;
  v_has_withdraw boolean;
  v_post_author uuid;
  v_comment_author uuid;
  v_already boolean := false;
begin
  select u.email::text into v_email from auth.users u where u.id = v_uid;
  v_has_user := found;
  v_has_withdraw := exists (select 1 from public.account_withdrawals w where w.user_id = v_uid);
  select p.author_id into v_post_author from community.posts p where p.id = v_post;
  if not found then
    raise exception 'STOP: expected community post id % is missing', v_post;
  end if;
  select c.author_id into v_comment_author from community.comments c where c.id = v_comment;
  if not found then
    raise exception 'STOP: expected community comment id % is missing', v_comment;
  end if;

  if not v_has_user then
    if v_post_author is null
       and v_comment_author is null
       and not v_has_withdraw then
      v_already := true;
    else
      raise exception 'STOP: test uid % is not in auth.users and is not in the already-purged test state', v_uid;
    end if;
  else
    if v_email is null or v_email not like 'vr-ag-cwd-test-%' then
      raise exception 'STOP: uid % email does not match vr-ag-cwd-test-%%. refusing to touch it', v_uid;
    end if;
    if not v_has_withdraw then
      raise exception 'STOP: uid % has no account_withdrawals row. refusing to invent a withdrawal or purge an active account', v_uid;
    end if;
    if v_post_author is distinct from v_uid or v_comment_author is distinct from v_uid then
      raise exception 'STOP: expected community post % / comment % to belong to test uid % before purge', v_post, v_comment, v_uid;
    end if;

    update public.account_withdrawals
       set purge_at = clock_timestamp() - interval '1 second'
     where user_id = v_uid
       and purge_at > clock_timestamp();

    perform public._account_withdraw_purge_one(v_uid);
  end if;

  create temporary table if not exists _cwd_anonymize_test_run (
    already_purged boolean not null
  ) on commit preserve rows;
  delete from _cwd_anonymize_test_run;
  insert into _cwd_anonymize_test_run (already_purged) values (v_already);
end $run$;

commit;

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
  'already_purged', coalesce((select r.already_purged from _cwd_anonymize_test_run r limit 1), false),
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
