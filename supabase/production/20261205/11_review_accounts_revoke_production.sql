-- PRODUCTION ONLY. 되돌리기(필요할 때만): 11 번으로 부여한 심의용 계정의 성인인증 표시를 거둔다.
--   · 그 계정이 나중에 실제 본인인증(identity_verified_users)을 했다면 그 계정은 그대로 둔다.
--   · 곧 오픈 허용 이메일(maintenance.allow_emails)에서도 그 계정 이메일을 뺀다. 다른 허용 이메일은 그대로.
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.review_age_grants') is null then raise exception 'STOP: nothing to revoke'; end if;
end $guard$;
update public.maintenance m
   set allow_emails = coalesce((select array_agg(x order by x) from unnest(m.allow_emails) x
                                  where lower(x) not in (select lower(u.email) from public.review_age_grants g join auth.users u on u.id = g.user_id)), '{}'::text[]),
       updated_at = clock_timestamp()
 where id = 1;
update public.profiles p set age_verified = false, age_verified_at = null
  from public.review_age_grants g
 where p.id = g.user_id
   and (to_regclass('public.identity_verified_users') is null
        or not exists (select 1 from public.identity_verified_users v where v.user_id = g.user_id));
delete from public.review_age_grants;
commit;
select count(*) as grants_left from public.review_age_grants;
