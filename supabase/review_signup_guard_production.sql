-- PRODUCTION ONLY (htarwisgkkphutxxnuak). (선택·권장) 이메일 방식 자체 가입 막기.
--   · 운영 인증 설정은 지금 이메일 방식이 켜져 있고 가입도 열려 있어서, 주소만 알면 누구나 이메일로 가입 요청을 보낼 수 있어요(화면에는 그 길이 없음).
--   · 이 트리거는 이메일 방식 새 계정 생성을 막는다. 구글 등 다른 로그인 가입과 기존 계정 로그인은 그대로.
--   · 심의용 계정은 review_accounts_production.sql 이 같은 실행 안에서 표시를 켜고 만들기 때문에 통과한다. 이 SQL 은 계정을 만들기 전에 먼저 실행해도, 나중에 해도 돼요.
--   · 되돌리기: drop trigger if exists review_block_email_signup on auth.users;
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
end $guard$;
create or replace function public.review_block_email_signup() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') = 'email'
     and coalesce(current_setting('app.review_account', true), '') <> 'on' then
    raise exception 'email signup is closed' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.review_block_email_signup() from public, anon, authenticated;
drop trigger if exists review_block_email_signup on auth.users;
create trigger review_block_email_signup before insert on auth.users
  for each row execute function public.review_block_email_signup();
commit;
select tgname, tgenabled from pg_trigger where tgname = 'review_block_email_signup' and not tgisinternal;
