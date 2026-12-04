-- =====================================================================
-- 테스트용 (관리자 stevejean77@gmail.com 계정만): 증표 뽑기권 100장. 실행할 때마다 100장씩 더해 줌 (심연석으로도 뽑기 가능).
-- 선행: sigil_gacha_staging.sql. STAGING ONLY. 생성: python3 tools/build_sigil_gacha.py
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil gacha admin grant staging only; production forbidden';
  end if;
  if to_regclass('public.sigil_gacha_state') is null then raise exception 'STOP: run sigil_gacha_staging.sql first'; end if;
end $guard$;
insert into public.sigil_gacha_state (user_id, tickets)
select u.id, 100 from auth.users u where lower(u.email) = 'stevejean77@gmail.com'
on conflict (user_id) do update set tickets = public.sigil_gacha_state.tickets + 100;
commit;
select count(*) as admin_rows, coalesce(min(tickets), 0) as min_tickets from public.sigil_gacha_state s join auth.users u on u.id = s.user_id where lower(u.email) = 'stevejean77@gmail.com';
