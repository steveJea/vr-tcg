-- Production only: 스토리 마지막 페이즈(19-13·20-13·21-14·22-14·23-16·24-14) 첫 클리어 때 스페셜 소환권 10장 추가 지급.
-- 기존 챕터 완료 보상(일반 소환권 10·심연석 50)은 그대로. 재클리어·재검증·허브 동기화·이미 깬 계정에는 소급하지 않음
-- (영수증 settled_at >= now() 인 이번 트랜잭션 첫 클리어만, reward_claims story_phase_v2 로 1회).
-- 지급량은 battle_story_defs_v2.definition.specialTickets 를 읽음. 이후 챕터는 스토리 데이터에 specialTickets 만 넣으면 됨(새 SQL 불필요).
-- 엔진 해시·Edge Function 변경 없음. 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: story finale special tickets update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

end $$;

create or replace function public._clear_grant_v2(u uuid,rw jsonb,kind text,ref_ text) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare prior public.reward_claims; res jsonb:='{}'; k text; v jsonb; w jsonb; tk int; g jsonb; spt int;
begin
 if kind not in ('tutorial_v2','chapter_v2','star_v2','tower_v2','story_phase_v2') then raise exception 'invalid grant kind'; end if;
 for k,v in select * from jsonb_each(rw) loop
  if k not in ('gold','blood','shard','soul','gem','tickets','special_tickets') or jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]+$' or v::numeric>2147483647 then raise exception 'invalid reward'; end if;
  if k='special_tickets' and v::numeric>1000 then raise exception 'invalid reward'; end if;
 end loop;
 perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into prior from public.reward_claims where user_id=u and reward_kind=kind and source_or_period=ref_;
 if found then return prior.result; end if;
 insert into public.reward_claims(user_id,reward_kind,source_or_period,reward,rule_version) values(u,kind,ref_,rw,3);
 w:=rw-'gem'-'tickets'-'special_tickets'; if w<>'{}' then res:=res||jsonb_build_object('wallet',public._wallet_add(u,w,kind)); end if;
 if coalesce((rw->>'gem')::int,0)>0 then
  g:=public._gem_add(u,(rw->>'gem')::int,0,kind,'p2:'||ref_,jsonb_build_object('validation','plausibility-v3'));
  res:=res||jsonb_build_object('gem',g->'gem');
 end if;
 if coalesce((rw->>'tickets')::int,0)>0 then
  insert into public.story_gacha(user_id,last_draw) values(u,public._gem_day()-1) on conflict do nothing;
  update public.story_gacha set tickets=tickets+(rw->>'tickets')::int,updated_at=now() where user_id=u returning tickets into tk;
  res:=res||jsonb_build_object('tickets',tk);
 end if;
 if coalesce((rw->>'special_tickets')::int,0)>0 then
  if to_regclass('public.special_wallet') is null then raise exception 'special_wallet missing'; end if;
  insert into public.special_wallet(user_id) values(u) on conflict do nothing;
  update public.special_wallet set tickets=tickets+(rw->>'special_tickets')::int where user_id=u returning tickets into spt;
  res:=res||jsonb_build_object('special_tickets',spt);
 end if;
 res:=res||jsonb_build_object('gave',rw);
 update public.reward_claims set result=res where user_id=u and reward_kind=kind and source_or_period=ref_;
 return res;
end $$;

create or replace function public._story_ticket_sync(uid uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare ch int; got int[]; added int:=0; chapters jsonb:='[]'; rw jsonb; r jsonb; tk int;
 rec record; special_added int:=0; special_phases jsonb:='[]'; spt int:=0;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||uid::text));
 insert into public.story_gacha(user_id,last_draw) values(uid,public._gem_day()-1) on conflict do nothing;
 select ticket_chapters into got from public.story_gacha where user_id=uid for update;
 if public._clear_enabled_v2('story') then
 for ch in select chapter from public.story_phase_config c group by chapter having bool_and(exists(
  select 1 from public.battle_clear_receipts_v2 v where v.user_id=uid and v.mode='story' and v.target=c.chapter::text||':'||c.phase::text)) order by chapter loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='chapter_v2' and source_or_period='chapter:'||ch) then continue; end if;
  rw:=jsonb_build_object('tickets',case when ch=any(got) then 0 else 10 end,'gem',case when exists(
   select 1 from public.gem_ledger where user_id=uid and ref='chapter:'||ch) then 0 else public._gem_chapter_reward() end);
  r:=public._clear_grant_v2(uid,rw,'chapter_v2','chapter:'||ch);
  if not ch=any(got) then got:=got||ch; end if;
  added:=added+(rw->>'tickets')::int; chapters:=chapters||to_jsonb(ch);
 end loop;
 -- 페이즈 정의 specialTickets: 이번 트랜잭션에서 처음 생긴 스토리 영수증만 지급(재클리어·허브 동기화·이미 깬 계정 소급 없음)
 for rec in
  select d.chapter, d.phase, (d.chapter::text||':'||d.phase::text) as target, (d.definition->>'specialTickets')::int as n
    from public.battle_clear_receipts_v2 v
    join public.battle_story_defs_v2 d
      on d.variant='' and v.mode='story' and v.target=d.chapter::text||':'||d.phase::text
   where v.user_id=uid and v.settled_at >= now()
     and (d.definition->>'specialTickets') ~ '^[0-9]+$'
     and (d.definition->>'specialTickets')::int > 0
 loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='story_phase_v2' and source_or_period='story:'||rec.target) then
    continue;
  end if;
  r:=public._clear_grant_v2(uid,jsonb_build_object('special_tickets',rec.n),'story_phase_v2','story:'||rec.target);
  special_added:=special_added+rec.n;
  special_phases:=special_phases||to_jsonb(rec.target);
 end loop;
 end if;
 update public.story_gacha set ticket_chapters=got where user_id=uid returning tickets into tk;
 if to_regclass('public.special_wallet') is not null then
  select tickets into spt from public.special_wallet where user_id=uid;
 end if;
 return jsonb_build_object('tickets',tk,'added',added,'chapters',chapters,
  'special_tickets',coalesce(spt,0),'special_added',special_added,'special_phases',special_phases,
  'reward_held',not public._clear_enabled_v2('story'));
end $$;

  -- 카탈로그에 specialTickets 반영(이후 챕터는 스토리 데이터·카탈로그 재생성만 하면 됨).
  update public.battle_story_defs_v2
     set definition = definition || '{"specialTickets":10}'::jsonb
   where (chapter, phase) in ((19,13),(20,13),(21,14),(22,14),(23,16),(24,14))
     and coalesce((definition->>'specialTickets')::int,0) is distinct from 10;

notify pgrst, 'reload schema';
