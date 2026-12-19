-- =====================================================================
-- 테스트용 (관리자 stevejean77@gmail.com 계정만): 전용 증표 40종 + 범용 증표 59종 조각을 각각 530개(제작 + LV6 까지) 더해 줌.
-- 다시 돌리면 530개씩 또 더해짐. STAGING ONLY. 선행: sigil_v2_staging.sql
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil v2 staging only; production forbidden';
  end if;
end $guard$;
insert into public.player_sigils (user_id, card_id, plus, frags)
select u.id, d.card_id, null, 530 from auth.users u cross join public.sigil_defs d
 where lower(u.email) = 'stevejean77@gmail.com' and d.card_id in ('10118', '10415', '10325', '10051', '10053', '10054', '10058', '10176', '10291', '10304', '10312', '10322', '10323', '10324', '10331', '10358', '10359', '10435', '10440', '10513', '10522', '10524', '10525', '10527', '10528', '10062', '10311', '10060', '10326', '10546', '10383', '10013', '10317', '10045', '10108', '10189', '10465', '10200', '10186', '10321')
on conflict (user_id, card_id) do update set frags = public.player_sigils.frags + 530;
insert into public.player_gsigils (user_id, gid, plus, frags)
select u.id, d.gid, null, 530 from auth.users u cross join public.sigil_gen_defs d where lower(u.email) = 'stevejean77@gmail.com'
on conflict (user_id, gid) do update set frags = public.player_gsigils.frags + 530;
commit;
select count(*) as sigils, min(frags) as min_frags from public.player_sigils s join auth.users u on u.id = s.user_id
 where lower(u.email) = 'stevejean77@gmail.com' and s.card_id in ('10118', '10415', '10325', '10051', '10053', '10054', '10058', '10176', '10291', '10304', '10312', '10322', '10323', '10324', '10331', '10358', '10359', '10435', '10440', '10513', '10522', '10524', '10525', '10527', '10528', '10062', '10311', '10060', '10326', '10546', '10383', '10013', '10317', '10045', '10108', '10189', '10465', '10200', '10186', '10321');
