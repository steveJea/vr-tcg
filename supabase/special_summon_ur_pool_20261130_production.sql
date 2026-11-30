-- PRODUCTION ONLY (htarwisgkkphutxxnuak). 한 번에 실행 · 재실행 안전. 저장/잔액/천장 기록은 안 지움.
-- 2026-11-30 형님 결정: 스페셜 그 외 UR = (gacha=true UR + 11/11 미공개 UR 6장) − 픽업. 하지혜 픽업 1% · 그 외 UR 1% · 천장 그대로.
-- 6장(10513·10522·10524·10525·10527·10528)은 gacha=false 유지(프리미엄·무료·UR 확정권은 story_premium_ur 그대로, 이 파일이 안 바꿈).
-- 이후 gacha=true 로 넣는 UR 은 목록 SQL 없이 스페셜 그 외 UR 에 자동 편입. NPC UR 은 story_card_pool 에 없음.
-- 하지혜 배너 hajihye-20261113 종료일을 2026-12-30 23:59:59 KST 로 연장.
-- 선행: special_summon_production.sql · card_newcards_1111.sql (6장의 story_card_pool 행).
-- 형님이 운영 SQL Editor 에서 직접 실행. 이 파일만으로 서버 풀·배너 연장은 적용됨(클라 배포와 별개).
-- 스테이징 파일은 special_summon_ur_pool_20261130_staging.sql.
do $patch$
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
  raise exception 'STOP: production htarwisgkkphutxxnuak only'; end if;
 if to_regclass('public.special_banners') is null or to_regclass('public.story_card_pool') is null
    or to_regprocedure('public.special_summon_status(text)') is null
    or to_regprocedure('public.special_summon_draw(text,integer)') is null then
  raise exception 'STOP: run special_summon_production.sql first'; end if;
create table if not exists public.story_special_ur_extra (
 id text primary key references public.story_card_pool(id)
);
alter table public.story_special_ur_extra enable row level security;
revoke all on public.story_special_ur_extra from public,anon,authenticated;
insert into public.story_special_ur_extra(id)
select id from public.story_card_pool
 where id in ('10513','10522','10524','10525','10527','10528') and grade='ULTRA RARE'
on conflict (id) do nothing;
if (select count(*) from public.story_special_ur_extra where id in ('10513','10522','10524','10525','10527','10528')) is distinct from 6 then
 raise exception 'STOP: special-only URs missing from story_card_pool (run card_newcards_1111.sql first)'; end if;
update public.special_banners set ends_at='2026-12-30 23:59:59+09' where id='hajihye-20261113';
if not found then raise exception 'STOP: banner hajihye-20261113 not found'; end if;
execute $ddl$create or replace function public._special_other_ur_pool(p_pickup text)
returns table(id text, name text, grade text)
language sql stable security definer set search_path=pg_catalog,public as $fn$
 select p.id, p.name, p.grade
 from public.story_card_pool p
 where p.grade='ULTRA RARE' and p.id is distinct from p_pickup
   and (coalesce(p.gacha,true) or exists(select 1 from public.story_special_ur_extra x where x.id=p.id)) $fn$;$ddl$;
execute $ddl$create or replace function public.special_summon_status(p_banner text default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $fn$
declare u uuid:=auth.uid(); b public.special_banners; t int; m int; o int;
begin
 if u is null then raise exception 'login required'; end if;
 if p_banner is null then
  select * into b from public.special_banners where active order by starts_at desc,id limit 1;
 else select * into b from public.special_banners where id=p_banner; end if;
 if b.id is null then return jsonb_build_object('ok',false,'reason','preparing'); end if;
 select tickets into t from public.special_wallet where user_id=u;
 select misses,off_urs into m,o from public.special_pity where user_id=u and banner_id=b.id;
 return jsonb_build_object('ok',true,'tickets',coalesce(t,0),'misses',coalesce(m,0),'off_urs',coalesce(o,0),'banner',public._special_banner_json(b),
  'pool',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'grade',p.grade) order by p.id),'[]'::jsonb)
    from public.story_card_pool p where p.grade in ('NORMAL','RARE','HIGH RARE','SUPER RARE') and coalesce(p.gacha,true)),
  'premium_ur',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'grade',p.grade) order by p.id),'[]'::jsonb)
    from public._special_other_ur_pool(b.pickup_id) p));
end $fn$;$ddl$;
execute $ddl$create or replace function public.special_summon_draw(p_banner text,p_count int) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $fn$
declare u uuid:=auth.uid(); b public.special_banners; t int; m int; o int; i int; bucket text; g text; cid text;
 d jsonb; owned jsonb; e jsonb; out jsonb:='[]'::jsonb; forced boolean; why text; pw int; ow int;
begin
 if u is null then raise exception 'login required'; end if;
 if p_count is null or p_count not in (1,10) then raise exception 'invalid count'; end if;
 -- Same gem lock as shop grants; wallet serializes single/ten-pull and every banner for this user.
 perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into b from public.special_banners where id=p_banner for share;
 if b.id is null or not b.active or now()<b.starts_at or (b.ends_at is not null and now()>=b.ends_at) then
  return jsonb_build_object('ok',false,'reason','closed'); end if;
 perform public._special_grade(0,b.rates); -- fail closed invalid config, including pity-only pulls
 pw:=(b.rates->>'pickup')::int; ow:=(b.rates->>'other_ur')::int;
 if not exists(select 1 from public.story_card_pool where id=b.pickup_id and grade='ULTRA RARE') then raise exception 'invalid pickup'; end if;
 insert into public.special_wallet(user_id) values(u) on conflict do nothing;
 select tickets into t from public.special_wallet where user_id=u for update;
 if t<p_count then return jsonb_build_object('ok',false,'reason','special_tickets','tickets',t); end if;
 insert into public.special_pity(user_id,banner_id) values(u,b.id) on conflict do nothing;
 select misses,off_urs into m,o from public.special_pity where user_id=u and banner_id=b.id for update;
 d:=public._story_lock(u); owned:=public._story_owned(d);
 for i in 1..p_count loop
  -- UR 천장: UR 없이 pity_limit-1 회 → 이번은 UR 확정. 어떤 UR인지는 평소 비율(pickup:other_ur).
  why:=null; forced:=m>=b.pity_limit-1;
  bucket:=public._special_grade(random(),b.rates);
  if forced and bucket not in ('pickup','other_ur') then
   why:='ur_pity'; bucket:=case when pw+ow=0 or random()*(pw+ow)<pw then 'pickup' else 'other_ur' end;
  elsif forced then why:='ur_pity'; end if;
  -- 픽업 확정: 픽업 아닌 UR pickup_after 번 뒤 다음 UR은 픽업
  if bucket='other_ur' and o>=b.pickup_after then bucket:='pickup'; why:='pickup'; end if;
  cid:=null;
  if bucket='pickup' then cid:=b.pickup_id; g:='ULTRA RARE';
  elsif bucket='other_ur' then
   g:='ULTRA RARE';
   select p.id into cid from public._special_other_ur_pool(b.pickup_id) p order by random() limit 1;
  else
   g:=bucket; select p.id into cid from public.story_card_pool p where p.grade=g and coalesce(p.gacha,true) order by random() limit 1;
  end if;
  if cid is null then raise exception 'empty pool for %',bucket; end if;
  if g='ULTRA RARE' then m:=0; if cid=b.pickup_id then o:=0; else o:=o+1; end if; else m:=m+1; end if;
  e:=public._story_new_card(cid); owned:=owned||jsonb_build_array(e);
  out:=out||jsonb_build_array(jsonb_build_object('card_id',cid,'uid',e->>'uid','grade',g,'guaranteed',why is not null,'guarantee',why));
  insert into public.special_summon_log(user_id,banner_id,card_id,grade,guaranteed,guarantee) values(u,b.id,cid,g,why is not null,why);
  insert into public.story_gacha_log(user_id,card_id,grade,kind) values(u,cid,g,'special');
 end loop;
 perform public._story_save(u,jsonb_set(d,'{owned}',owned));
 update public.special_wallet set tickets=t-p_count where user_id=u;
 update public.special_pity set misses=m,off_urs=o where user_id=u and banner_id=b.id;
 return jsonb_build_object('ok',true,'cards',out,'tickets',t-p_count,'misses',m,'off_urs',o,'banner',public._special_banner_json(b));
end $fn$;$ddl$;
revoke all on function public._special_other_ur_pool(text) from public,anon,authenticated;
revoke all on function public.special_summon_status(text),public.special_summon_draw(text,int) from public,anon;
grant execute on function public.special_summon_status(text),public.special_summon_draw(text,int) to authenticated;
end $patch$;
notify pgrst, 'reload schema';

-- 확인: 배너 종료일 · 그 외 UR 수/목록(22명) · 6장 gacha 그대로 false · 프리미엄 UR 11명 유지 · NPC UR 없음
select b.id, b.pickup_id,
       b.ends_at at time zone 'Asia/Seoul' as ends_kst,
       b.active,
       (select count(*) from public._special_other_ur_pool(b.pickup_id)) as other_ur_n,
       (select string_agg(p.id || ' ' || coalesce(p.name, ''), ', ' order by p.id)
          from public._special_other_ur_pool(b.pickup_id) p) as other_ur_list
  from public.special_banners b
 where b.id='hajihye-20261113';
select id, name, gacha from public.story_card_pool
 where id in ('10513','10522','10524','10525','10527','10528')
 order by id;
select count(*) as premium_ur_n from public.story_premium_ur;
select id from public.story_card_pool where id in ('10503','10504','10517','10535');
