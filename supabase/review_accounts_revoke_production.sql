-- PRODUCTION ONLY (htarwisgkkphutxxnuak). 심의용 로그인 계정(review_accounts_production.sql 로 만든 것) 정리: 실서버 오픈 뒤 실행.
--   · 곧 오픈 허용 이메일에서 빼고, 성인인증 부여 기록과 로그인 계정을 지운다. 일반 플레이어 계정은 건드리지 않는다(부여 사유가 'gcrb review login account' 인 계정만).
--   · 지울 계정이 어떤 테이블 때문에 막히면 전체가 취소되고(아무것도 안 지워짐) 오류가 나요. 그때는 알려 주세요.
begin;
do $revoke$
declare ids uuid[]; mails text[];
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.review_age_grants') is null then raise exception 'STOP: 정리할 심의용 계정이 없어요'; end if;
  select array_agg(g.user_id), array_agg(lower(u.email)) into ids, mails
    from public.review_age_grants g join auth.users u on u.id = g.user_id
   where g.reason like 'gcrb review login account%';
  if ids is null then return; end if;
  update public.maintenance
     set allow_emails = coalesce((select array_agg(x order by x) from unnest(coalesce(allow_emails, '{}'::text[])) x where lower(x) <> all(mails)), '{}'::text[]),
         updated_at = clock_timestamp()
   where id = 1;
  delete from public.review_age_grants where user_id = any(ids);
  delete from auth.users where id = any(ids);
end $revoke$;
commit;
select count(*) as remaining_review_accounts from public.review_age_grants where reason like 'gcrb review login account%';
