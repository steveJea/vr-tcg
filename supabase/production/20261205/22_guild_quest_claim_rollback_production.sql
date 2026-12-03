-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 손작성 되돌림: 22_guild_quest_claim_rollback_production.sql. #807 이전 함수(guild_quest_claim·guild_weekly_claim·guild_quests·guild_dots)로 되돌림. v5 집계 함수·인덱스는 삭제하지 않음. 여러 번 실행해도 안전.
-- 반드시 23 되돌림을 먼저 실행하세요. 이미 받은 의뢰 보상은 회수하지 않습니다.
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: guild quest claim rollback is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
create or replace function public.guild_quest_claim(p_slot int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid();m guild_members;q guild_daily_quests;p guild_quest_pool;r jsonb;
begin
 perform _guildbattle_guard_v4();perform pg_advisory_xact_lock(hashtext('guildbattle:v4'));
 select * into m from guild_members where user_id=u for update;if not found then raise exception 'not in guild';end if;
 select * into q from guild_daily_quests where user_id=u and day=_guild_day() and slot=p_slot for update;
 select * into p from guild_quest_pool where key=q.qkey;
 if p.event is distinct from 'raid' then raise exception 'reward verification pending';end if;
 if q.claimed_at is not null then raise exception 'already claimed';end if;
 if _guildbattle_raid_count_v4(u,m.guild_id,_guild_day(),_guild_day())<q.goal then raise exception 'not reached';end if;
 r:=_guild_reward_v4(u,m.guild_id,p.reward,'guild_daily','dq:'||_guild_day()||':'||p_slot);
 update guild_daily_quests set claimed_at=now() where user_id=u and day=_guild_day() and slot=p_slot;
 return guild_quests()||jsonb_build_object('got',p.reward,'wallet',r->'wallet');
end $$;

create or replace function public.guild_weekly_claim(p_slot int,p_tier int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid();m guild_members;q guild_weekly_quests;p guild_quest_pool;t jsonb;w date:=_guild_week();n bigint;r jsonb;
begin
 perform _guildbattle_guard_v4();perform pg_advisory_xact_lock(hashtext('guildbattle:v4'));
 select * into m from guild_members where user_id=u for update;if not found then raise exception 'not in guild';end if;
 select * into q from guild_weekly_quests where guild_id=m.guild_id and week=w and slot=p_slot for update;
 select * into p from guild_quest_pool where key=q.qkey;if p.event is distinct from 'raid' then raise exception 'reward verification pending';end if;
 select x into t from jsonb_array_elements(_guild_weekly_tiers()) x where (x->>'tier')::int=p_tier;if t is null then raise exception 'bad tier';end if;
 if _guildbattle_raid_count_v4(null,m.guild_id,w,w+6)*100<q.goal*p_tier then raise exception 'not reached';end if;
 if _guildbattle_raid_count_v4(u,m.guild_id,w,w+6)<ceil(q.goal*_guild_weekly_min_pct()) then raise exception 'contribution too low';end if;
 r:=_guild_reward_v4(u,m.guild_id,t->'reward','guild_weekly','wq:'||w||':'||p_slot||':'||p_tier);
 perform _guild_exp(m.guild_id,null,(t->>'exp')::int,'weekly_quest','wq:v4:'||w||':'||p_slot||':'||p_tier);
 return guild_quests()||jsonb_build_object('got',t->'reward','wallet',r->'wallet');
end $$;
revoke all on function public.guild_quest_claim(int),public.guild_weekly_claim(int,int) from public,anon;
grant execute on function public.guild_quest_claim(int),public.guild_weekly_claim(int,int) to authenticated;

create or replace function public.guild_quests() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare uid uuid := auth.uid(); m guild_members; d date := _guild_day(); w date := _guild_week();
begin
  m := _guild_me(uid);
  if m.user_id is null then raise exception 'not in guild'; end if;
  perform _guild_roll_daily(uid); perform _guild_roll_weekly(m.guild_id);
  return jsonb_build_object('ok', true, 'day', d, 'week', w, 'week_end', ((w + 7)::timestamp at time zone 'Asia/Seoul'),
    'daily', (select jsonb_agg(jsonb_build_object('slot', q.slot, 'key', q.qkey, 'label', p.label, 'icon', p.icon, 'event', p.event, 'goal', q.goal, 'progress', (case when p.event='raid' then _guildbattle_raid_count_v4(case when p.kind='daily' then uid else null end,m.guild_id,case when p.kind='daily' then d else w end,case when p.kind='daily' then d else w+6 end) else q.progress end),
                'reward', p.reward, 'claimed', q.claimed_at is not null) order by q.slot) from guild_daily_quests q join guild_quest_pool p on p.key = q.qkey where q.user_id = uid and q.day = d),
    'reroll_left', case when exists (select 1 from guild_daily_quests where user_id = uid and day = d and rerolled) then 0 else 1 end,
    'all_reward', _guild_daily_all_reward(), 'all_claimed', exists (select 1 from guild_claims where user_id = uid and ref = 'dqall:' || d),
    'weekly', (select jsonb_agg(jsonb_build_object('slot', q.slot, 'key', q.qkey, 'label', p.label, 'icon', p.icon, 'event', p.event, 'goal', q.goal, 'progress', (case when p.event='raid' then _guildbattle_raid_count_v4(case when p.kind='daily' then uid else null end,m.guild_id,case when p.kind='daily' then d else w end,case when p.kind='daily' then d else w+6 end) else q.progress end),
                'mine', case when p.event='raid' then _guildbattle_raid_count_v4(uid,m.guild_id,w,w+6) else coalesce((select amount from guild_weekly_contrib c where c.guild_id = q.guild_id and c.week = w and c.slot = q.slot and c.user_id = uid),0) end,
                'min', ceil(q.goal * _guild_weekly_min_pct())::int,
                'tiers', (select jsonb_agg(t || jsonb_build_object('reached', (case when p.event='raid' then _guildbattle_raid_count_v4(case when p.kind='daily' then uid else null end,m.guild_id,case when p.kind='daily' then d else w end,case when p.kind='daily' then d else w+6 end) else q.progress end) * 100 >= q.goal * (t->>'tier')::int,
                            'claimed', exists (select 1 from guild_claims where user_id = uid and ref = 'wq:' || w || ':' || q.slot || ':' || (t->>'tier') || case when p.event='raid' then ':v4' else '' end))) from jsonb_array_elements(_guild_weekly_tiers()) t),
                'top', (select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(pr.nickname, '조직원'), 'amount', c.amount) order by c.amount desc), '[]'::jsonb)
                        from (select * from guild_weekly_contrib c2 where c2.guild_id = q.guild_id and c2.week = w and c2.slot = q.slot order by amount desc limit 5) c left join profiles pr on pr.id = c.user_id))
              order by q.slot) from guild_weekly_quests q join guild_quest_pool p on p.key = q.qkey where q.guild_id = m.guild_id and q.week = w));
end $$;

create or replace function public.guild_dots() returns jsonb language plpgsql security definer set search_path = public as $$
declare rl jsonb; qs jsonb;
begin
  if (_guild_me(auth.uid())).user_id is null then return jsonb_build_object('ok', true, 'rally', false, 'quest', false); end if;
  rl := guild_rally(); qs := guild_quests();
  return jsonb_build_object('ok', true,
    'rally', not (rl->>'checked')::boolean or exists (select 1 from jsonb_array_elements(rl->'tiers') t where (t->>'reached')::boolean and not (t->>'claimed')::boolean)
             or ((rl->>'week_claimable')::boolean and not (rl->>'week_claimed')::boolean),
    'quest', exists (select 1 from jsonb_array_elements(qs->'daily') x where (x->>'progress')::int >= (x->>'goal')::int and not (x->>'claimed')::boolean)
             or exists (select 1 from jsonb_array_elements(qs->'weekly') x, jsonb_array_elements(x->'tiers') t where (t->>'reached')::boolean and not (t->>'claimed')::boolean and (x->>'mine')::int >= (x->>'min')::int));
end $$;
revoke all on function public.guild_dots() from public, anon;
grant execute on function public.guild_dots() to authenticated;

commit;
