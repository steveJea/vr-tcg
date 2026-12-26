-- =====================================================================
-- 관리자 계정을 PvP · 전체 랭킹 · 거래(거래소·지정 거래·유저 검색)에서 제외 (테섭 전용, 2026-12-21)
--   · 관리자 = admin_allowlist 명단의 이메일 계정 (auth.users 이메일 또는 연결된 구글 계정 이메일)
--   · PvP: 매칭 상대 후보에서 관리자 제외, 랭킹·랭커 정보·시즌 순위 보상 계산에서 관리자 제외
--   · 랭킹: 아케이드(주간/전체 뷰) · 시련의 탑 · 스토리 · PvP · 조직 레이드 피해 순위에서 관리자 제외 (순위 다시 매김)
--   · 거래: 관리자 판매 글은 일반 유저 조회에서 제외, 관리자는 글 등록·제안·구매·지정 거래 대상이 될 수 없음,
--           지정 거래 상대 검색(trade_user_find)에서 관리자 제외
--   여러 번 실행해도 안전 (create or replace). 데이터 삭제 없음.
-- =====================================================================

create or replace function public._is_admin_account(p_uid uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if p_uid is null then return false; end if;
  if to_regclass('public.admin_allowlist') is not null then
    return exists (select 1 from auth.users u
                    where u.id = p_uid
                      and lower(coalesce(u.email, '')) in (select a.email from public.admin_allowlist a))
        or exists (select 1 from auth.identities i
                    where i.user_id = p_uid and i.provider = 'google'
                      and lower(coalesce(i.identity_data->>'email', '')) in (select a.email from public.admin_allowlist a));
  end if;
  -- 명단 표가 없는 DB: 기본 관리자 이메일
  return exists (select 1 from auth.users u
                  where u.id = p_uid
                    and lower(coalesce(u.email, '')) in ('stevejean77@gmail.com', 'notcold78@gmail.com', 'mbbs.art@gmail.com'));
end $$;
revoke all on function public._is_admin_account(uuid) from public, anon, authenticated;

-- 관리자 계정 id 목록 (아케이드 랭킹 뷰 전용. 뷰 안에서는 함수 실행 권한이 조회자에게 검사되므로 뷰로 둠)
-- 클라이언트는 직접 읽을 수 없음
create or replace view public._admin_account_ids with (security_invoker = false) as
  select u.id
    from auth.users u
   where lower(coalesce(u.email, '')) in (select a.email from public.admin_allowlist a)
      or exists (select 1 from auth.identities i
                  where i.user_id = u.id and i.provider = 'google'
                    and lower(coalesce(i.identity_data->>'email', '')) in (select a.email from public.admin_allowlist a));
revoke all on public._admin_account_ids from public, anon, authenticated;


-- PvP 매칭: 상대 후보에서 관리자 제외
CREATE OR REPLACE FUNCTION public.pvp_start_v3(p_league text, p_mode text, p_request uuid, p_control text, p_engine_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare u uuid:=auth.uid(); n int:=public._pvp_ok(p_league,p_mode); season_ date:=public._pvp_season(); me public.pvp_ratings_v3;
 a public.pvp_attempts; s public.pvp_sessions_v3; old_ record; cand record; mine jsonb; osnap jsonb; opp uuid; oname text; orat int; used_ int;
 ex numeric; dw_ int; dl_ int; seed_ bigint;
begin
 -- unlock-policy-v1
 perform public._unlock_require(public._unlock_pvp_key(p_league,p_mode));

 if u is null then raise exception 'login required'; end if;
 if p_league is null or p_mode is null or p_request is null or p_control is null or p_control not in('auto','actions') then raise exception 'invalid request'; end if;
 if not exists(select 1 from public.pvp_policy_v3 where enabled and engine_hash=p_engine_hash) then raise exception 'PvP verifier unavailable'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,season_);
 select * into s from public.pvp_sessions_v3 where user_id=u and request_id=p_request;
 if found then
  select * into a from public.pvp_attempts where id=s.id;
  if a.league<>p_league or a.mode<>p_mode or s.control<>p_control or s.engine_hash<>p_engine_hash then raise exception 'request conflict'; end if;
  return public._pvp_session_json_v3(a,s);
 end if;
 -- Explicitly starting another battle closes the prior one as a forfeit. One active per mode.
 for old_ in select a0.id from public.pvp_attempts a0 join public.pvp_sessions_v3 s0 using(id)
  where s0.user_id=u and s0.status='issued' and a0.league=p_league and a0.mode=p_mode loop
  select * into a from public.pvp_attempts where id=old_.id;
  -- Old seasons can no longer change ratings: reservation already final, only close the receipt.
  select * into s from public.pvp_sessions_v3 where id=old_.id;
  perform public._pvp_forfeit_v3(a,s);
 end loop;
 select count(*) into used_ from public.pvp_attempts where user_id=u and league=p_league and mode=p_mode and day=public._pvp_day();
 if used_>=10+public._pvp_extra(u,p_league,p_mode) then raise exception 'no attempts left'; end if;
 if exists(select 1 from public.pvp_attempts where user_id=u and league=p_league and mode=p_mode and created_at>clock_timestamp()-interval '2 seconds') then raise exception 'rate limited'; end if;
 mine:=public._pvp_decks_v3(u,p_league,p_mode);
 me:=public._pvp_rating_v3(u,p_league,p_mode,season_);
 for cand in select x.user_id,coalesce(r.rating,1000) rating from (
  select d.user_id from public.pvp_decks d where d.league=p_league and d.mode=p_mode and d.user_id<>u and not public._is_admin_account(d.user_id) and d.slot>=0 and d.slot<n
  group by d.user_id having count(*)=n) x left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=(case when public._pvp_is_bot(x.user_id) then (select max(b.season) from public.pvp_ratings_v3 b where b.user_id=x.user_id and b.league=p_league and b.mode=p_mode and b.season<=season_) else season_ end)
  order by abs(coalesce(r.rating,1000)-me.rating)+random()*60 limit 30 loop
  begin osnap:=public._pvp_decks_v3(cand.user_id,p_league,p_mode); opp:=cand.user_id; orat:=cand.rating; exit;
  exception when others then osnap:=null; end;
 end loop;
 if opp is null then
  select jsonb_agg((select jsonb_agg(c||jsonb_build_object('level',greatest(1,round(coalesce((c->>'level')::int,1)*0.9)::int),'boost','{}'::jsonb) order by ci)
   from jsonb_array_elements(dk) with ordinality t(c,ci)) order by di) into osnap from jsonb_array_elements(mine) with ordinality t(dk,di);
  oname:='봇'; orat:=me.rating;
 else select coalesce(nickname,'플레이어') into oname from public.profiles where id=opp; oname:=coalesce(oname,'플레이어'); end if;
 ex:=1/(1+power(10,(orat-me.rating)/400.0)); dw_:=greatest(1,round(32*(1-ex))::int); dl_:=greatest(1,round(32*ex)::int);
 if opp is null then dw_:=greatest(1,dw_/2); dl_:=greatest(1,dl_/2); end if;
 seed_:=floor(random()*2147483647)::bigint;
 insert into public.pvp_attempts(user_id,league,mode,season,day,opp_user,opp_name,seed,my_snap,opp_snap,my_rating,opp_rating,dw,dl)
 values(u,p_league,p_mode,season_,public._pvp_day(),opp,oname,seed_,mine,osnap,me.rating,orat,dw_,dl_) returning * into a;
 insert into public.pvp_sessions_v3(id,user_id,request_id,control,engine_hash,expires_at)
 values(a.id,u,p_request,p_control,p_engine_hash,least(clock_timestamp()+interval '1 hour',((season_+7)::timestamp at time zone 'Asia/Seoul'))) returning * into s;
 -- Preserve disconnect/quit penalty. Only verified replay can reverse this reserved loss.
 update public.pvp_ratings_v3 set rating=rating-dl_,losses=losses+1,updated_at=now() where user_id=u and league=p_league and mode=p_mode and season=season_;
 if opp is not null then
  if not public._pvp_is_bot(opp) then perform public._pvp_rating_v3(opp,p_league,p_mode,season_); end if;
  update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_ and not public._pvp_is_bot(opp);
 end if;
 return public._pvp_session_json_v3(a,s)||jsonb_build_object('left',9+public._pvp_extra(u,p_league,p_mode)-used_);
end $function$;

-- PvP 랭킹: 관리자 제외 (관리자 본인은 me = null → 순위 외)
CREATE OR REPLACE FUNCTION public.pvp_rankings(p_league text, p_mode text, p_season date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); s date := p_season; top jsonb; mine jsonb;
begin
  perform _pvp_ok(p_league, p_mode);
  with latest as (
    select distinct on (r.user_id) r.user_id, r.rating, r.wins, r.losses
      from pvp_ratings_v3 r
     where r.league = p_league and r.mode = p_mode and (s is null or r.season = s) and r.games_verified > 0 and not public._is_admin_account(r.user_id)
     order by r.user_id, r.season desc),
  t as (select user_id, rating, wins, losses, rank() over (order by rating desc, wins desc) rk from latest)
  select coalesce(jsonb_agg(jsonb_build_object('rank', rk, 'name', coalesce(p.nickname, '플레이어'), 'rating', rating, 'wins', wins, 'losses', losses,
           'me', t.user_id = uid, 'tier', _pvp_tier(rating),
           'abyss', exists (select 1 from pvp_titles x where x.user_id = t.user_id and x.title = 'abyss'),
           'title', coalesce(p.cosmo_title, 'recruit'), 'frame', coalesce(p.cosmo_frame, 'frame_basic'),
           'title_name', coalesce((select d->>'name' from jsonb_array_elements(_cosmo_title_defs()) d where d->>'id' = coalesce(p.cosmo_title, 'recruit')), '')) order by rk), '[]'::jsonb)
    into top from (select * from t order by rk limit 100) t left join profiles p on p.id = t.user_id;
  with latest as (
    select distinct on (r.user_id) r.user_id, r.rating, r.wins, r.losses
      from pvp_ratings_v3 r
     where r.league = p_league and r.mode = p_mode and (s is null or r.season = s) and r.games_verified > 0 and not public._is_admin_account(r.user_id)
     order by r.user_id, r.season desc),
  t as (select user_id, rating, wins, losses, rank() over (order by rating desc, wins desc) rk from latest)
  select jsonb_build_object('rank', rk, 'rating', rating, 'wins', wins, 'losses', losses, 'tier', _pvp_tier(rating)) into mine from t where t.user_id = uid;
  return jsonb_build_object('season', coalesce(s, _pvp_season()), 'top', top, 'me', mine);
end $function$;

-- PvP 랭커 정보: 랭킹과 같은 순서로 관리자 제외
CREATE OR REPLACE FUNCTION public.pvp_user_info(p_league text, p_mode text, p_rank integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); t uuid; g record; deck jsonb; lead text;
begin
  if uid is null then raise exception 'login required' using errcode = '42501'; end if;
  perform _pvp_ok(p_league, p_mode);
  if p_rank is null or p_rank < 1 or p_rank > 100 then raise exception 'bad rank'; end if;
  select x.user_id into t from (
    select user_id, row_number() over (order by rating desc, wins desc, user_id) rn from (
      select distinct on (r.user_id) r.user_id, r.rating, r.wins, r.losses
        from pvp_ratings_v3 r
       where r.league = p_league and r.mode = p_mode and r.games_verified > 0 and not public._is_admin_account(r.user_id)
       order by r.user_id, r.season desc) z) x where x.rn = p_rank;
  if t is null then raise exception 'not found'; end if;
  select o->>'id' into lead from story_progress sp, jsonb_array_elements(case when jsonb_typeof(sp.data->'owned') = 'array' then sp.data->'owned' else '[]'::jsonb end) o
    where sp.user_id = t and o->>'uid' = sp.data->>'leader' limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('slot', d.slot, 'cards',
      (select coalesce(jsonb_agg(jsonb_build_object('id', c->>'id', 'level', coalesce((c->>'level')::int, 1))), '[]'::jsonb)
         from jsonb_array_elements(case when jsonb_typeof(d.snap->'cards') = 'array' then d.snap->'cards' when jsonb_typeof(d.snap) = 'array' then d.snap else '[]'::jsonb end) c)) order by d.slot), '[]'::jsonb)
    into deck from pvp_decks d where d.user_id = t and d.league = p_league and d.mode = p_mode;
  select gg.name, gg.emblem into g from guild_members m join guilds gg on gg.id = m.guild_id where m.user_id = t;
  return jsonb_build_object('ok', true, 'rank', p_rank, 'me', t = uid,
    'name', coalesce((select nickname from profiles where id = t), '플레이어'),
    'level', coalesce((select level from player_state where user_id = t), 1),
    'leader', lead, 'decks', deck,
    'guild', case when g.name is null then null else jsonb_build_object('name', g.name, 'emblem', g.emblem) end);
end $function$;

-- PvP 시즌 순위 보상: 순위 계산에서 관리자 제외
CREATE OR REPLACE FUNCTION public.pvp_claim_reward(p_league text, p_mode text, p_season date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ declare u uuid:=auth.uid(); rk int; rw jsonb; pay jsonb; begin
 if u is null then raise exception 'login required'; end if; perform public._pvp_ok(p_league,p_mode);
 if p_season is null or p_season>=public._pvp_season() then raise exception 'season not ended'; end if;
 if not exists(select 1 from public.pvp_policy_v3 where enabled) then raise exception 'reward verification pending'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,p_season);
 select t.rk into rk from (select user_id,rank() over(order by rating desc,wins desc) rk from public.pvp_ratings_v3
  where league=p_league and mode=p_mode and season=p_season and games_verified>0 and not public._pvp_is_bot(user_id) and not public._is_admin_account(user_id)) t where t.user_id=u;
 if rk is null then raise exception 'not ranked'; end if;
 if exists(select 1 from public.pvp_reward_claims where user_id=u and league=p_league and mode=p_mode and season=p_season) then raise exception 'already claimed'; end if;
 select reward into rw from public.pvp_reward_table where league=p_league and mode=p_mode and rk between rank_from and rank_to order by rank_from limit 1;
 if rw is null then raise exception 'no reward'; end if;
 insert into public.pvp_reward_claims(user_id,league,mode,season,rank,reward) values(u,p_league,p_mode,p_season,rk,rw);
 pay:=public._pvp_grant_v3(u,rw,'pvp_rank_v3',p_league||':'||p_mode||':'||p_season,p_league,p_mode,p_season);
 return jsonb_build_object('ok',true,'season',p_season,'rank',rk,'reward',rw,'settlement',pay);
end $function$;

-- 스토리 랭킹: 관리자 제외
CREATE OR REPLACE FUNCTION public.story_rankings()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); top jsonb; mine jsonb;
begin
  with c as (
    select s.user_id, s.updated_at, (k.key)::int ch, max((v.value)::int) ph, count(*) n
      from story_progress s, jsonb_each(case when jsonb_typeof(s.data->'cleared') = 'object' then s.data->'cleared' else '{}'::jsonb end) k,
           jsonb_array_elements_text(case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end) v
     where k.key ~ '^[0-9]{1,3}$' and v.value ~ '^[0-9]{1,3}$'
     group by s.user_id, s.updated_at, k.key),
  b as (select distinct on (user_id) user_id, updated_at, ch, ph from c order by user_id, ch desc),
  tot as (select user_id, sum(n)::int total from c group by user_id),
  t as (select b.*, tot.total, rank() over (order by ch desc, ph desc) rk, row_number() over (order by ch desc, ph desc, tot.total desc, b.updated_at) rn
          from b join tot using (user_id) where not public._is_admin_account(b.user_id))
  select coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', coalesce(p.nickname, '플레이어'), 'ch', ch, 'ph', ph, 'total', total, 'me', t.user_id = uid,
                     'title', coalesce(p.cosmo_title, 'recruit'), 'frame', coalesce(p.cosmo_frame, 'frame_basic'),
                     'title_name', coalesce((select d->>'name' from jsonb_array_elements(_cosmo_title_defs()) d where d->>'id' = coalesce(p.cosmo_title, 'recruit')), '')) order by rn)
                     from (select * from t order by rn limit 50) t left join profiles p on p.id = t.user_id), '[]'::jsonb),
         (select jsonb_build_object('rank', rk, 'ch', ch, 'ph', ph, 'total', total) from t where t.user_id = uid)
    into top, mine;
  return jsonb_build_object('top', top, 'me', mine);
end $function$;

-- 시련의 탑 랭킹: 관리자 제외
CREATE OR REPLACE FUNCTION public.tower_rankings(p_tower text DEFAULT 'normal'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); top jsonb; mine jsonb;
begin
  if p_tower not in ('normal', 'wind', 'ice', 'fire', 'light', 'dark') then raise exception 'bad tower'; end if;
  with t as (select g.user_id, g.best_floor, g.clears, rank() over (order by g.best_floor desc) rk, row_number() over (order by g.best_floor desc, g.updated_at) rn
             from tower_progress g where g.tower = p_tower and g.best_floor > 0 and not public._is_admin_account(g.user_id))
  select coalesce(jsonb_agg(jsonb_build_object('rank', rk, 'name', coalesce(p.nickname, '플레이어'), 'floor', best_floor, 'me', t.user_id = uid,
           'title', coalesce(p.cosmo_title, 'recruit'), 'frame', coalesce(p.cosmo_frame, 'frame_basic'),
           'title_name', coalesce((select d->>'name' from jsonb_array_elements(_cosmo_title_defs()) d where d->>'id' = coalesce(p.cosmo_title, 'recruit')), '')) order by rn), '[]'::jsonb)
    into top from (select * from t order by rn limit 50) t left join profiles p on p.id = t.user_id;
  with t as (select g.user_id, g.best_floor, rank() over (order by g.best_floor desc) rk
             from tower_progress g where g.tower = p_tower and g.best_floor > 0 and not public._is_admin_account(g.user_id))
  select jsonb_build_object('rank', rk, 'floor', best_floor) into mine from t where t.user_id = uid;
  return jsonb_build_object('top', top, 'me', mine);
end $function$;

-- 아케이드 랭킹 뷰 (주간/전체): 관리자 제외 후 순위 다시 매김 (열 구성 그대로)
create or replace view public.rankings_weekly
with (security_invoker = false) as
select
  row_number() over (order by sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end) desc,
                              count(*) filter (where m.result = 'win') desc,
                              min(m.created_at)) as rank,
  p.nickname,
  sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end)::int as score,
  (count(*) filter (where m.result = 'win'))::int as wins,
  (count(*) filter (where m.result = 'draw'))::int as draws,
  (count(*) filter (where m.result not in ('win','draw')))::int as losses,
  (m.user_id = auth.uid()) as is_me
from public.arcade_records_v5 m
join public.profiles p on p.id = m.user_id
where m.created_at >= (date_trunc('week', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')
  and not exists (select 1 from public._admin_account_ids a where a.id = m.user_id)
group by m.user_id, p.nickname;

create or replace view public.rankings_all
with (security_invoker = false) as
select
  row_number() over (order by sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end) desc,
                              count(*) filter (where m.result = 'win') desc,
                              min(m.created_at)) as rank,
  p.nickname,
  sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end)::int as score,
  (count(*) filter (where m.result = 'win'))::int as wins,
  (count(*) filter (where m.result = 'draw'))::int as draws,
  (count(*) filter (where m.result not in ('win','draw')))::int as losses,
  (m.user_id = auth.uid()) as is_me
from public.arcade_records_v5 m
join public.profiles p on p.id = m.user_id
where not exists (select 1 from public._admin_account_ids a where a.id = m.user_id)
group by m.user_id, p.nickname;

revoke all on public.rankings_weekly, public.rankings_all from anon, authenticated;
grant select on public.rankings_weekly, public.rankings_all to anon, authenticated;


-- 조직 레이드 피해 순위: 관리자 제외
CREATE OR REPLACE FUNCTION public._raid_status_v4()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); m guild_members; g guilds; w date := _raid_week_v4(); r guild_raids_v4; N jsonb := _raid_numbers_v4(); used int; best bigint; fought boolean; open_id bigint;
begin
  m := _guild_me(uid);
  if m.user_id is null then raise exception 'not in guild'; end if;
  select * into g from guilds where id = m.guild_id;
  r := _raid_get_v4(m.guild_id, w);
  select count(*), coalesce(max(damage) filter (where kind = 'fight' and finished_at is not null and not voided and guild_id=m.guild_id and week=w), 0), bool_or(kind = 'fight' and finished_at is not null and not voided and guild_id=m.guild_id and week=w)
    into used, best, fought from guild_raid_attempts_v4 where user_id = uid and day = _raid_day_v4();
  return jsonb_build_object('ok', true, 'week', w, 'ends_at', _raid_end_v4(w), 'ended', _raid_now_v4() >= _raid_end_v4(w),
    'difficulty', r.difficulty, 'guild_level', g.level, 'diff_level', N->'diff_level', 'diff_mult', N->'diff_mult',
    'can_set_diff', m.role in ('boss', 'officer') and r.total_damage = 0 and not exists(select 1 from guild_raid_attempts_v4 where guild_id=m.guild_id and week=w),
    'stage', r.stage, 'hp_max', r.hp_max, 'hp_left', r.hp_left, 'total_damage', r.total_damage, 'boss', _raid_boss_v4(r.stage), 'next_boss', _raid_boss_v4(r.stage + 1),
    'attempts_left', greatest(0, (N->>'attempts_per_day')::int - _guildbattle_used_v4(uid,'raid')), 'best_today', best, 'can_sweep', coalesce(fought, false) and best > 0,
    'sweep_damage', best * (N->>'sweep_pct')::int / 100,
    'ranking', (select coalesce(jsonb_agg(jsonb_build_object('user_id', d.user_id, 'name', coalesce(p.nickname, '조직원'), 'damage', d.damage, 'attempts', d.attempts, 'me', d.user_id = uid) order by d.damage desc, d.user_id), '[]'::jsonb)
                from guild_raid_damage_v4 d left join profiles p on p.id = d.user_id where d.guild_id = m.guild_id and d.week = w and d.damage > 0 and not public._is_admin_account(d.user_id)),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('stage', s.stage, 'boss', _raid_boss_v4(s.stage), 'cleared', s.cleared_at is not null,
                 'reward', _raid_stage_reward_v4(r.difficulty, s.stage), 'claimed', exists (select 1 from guild_claims c where c.user_id = uid and c.ref = 'raidst:' || w || ':' || s.stage || ':v4')) order by s.stage), '[]'::jsonb)
               from guild_raid_stages_v4 s where s.guild_id = m.guild_id and s.week = w),
    'rank_rewards', N->'rank', 'member_reward', N->'member', 'claimable', _raid_claimable_v4());
end $function$;

-- 조직 레이드 순위 보상: 순위 계산에서 관리자 제외
CREATE OR REPLACE FUNCTION public._raid_claim_v4()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); m guild_members; w date; s record; rr guild_raids_v4; got jsonb := '{}'::jsonb; rw jsonb; k text; rk int;
begin
  m := _guild_me(uid);
  if m.user_id is null then raise exception 'not in guild'; end if;
  foreach w in array array[_raid_week_v4() - 7, _raid_week_v4()] loop
    select * into rr from guild_raids_v4 where guild_id = m.guild_id and week = w;
    if rr.guild_id is null then continue; end if;
    for s in select * from guild_raid_stages_v4 where guild_id = m.guild_id and week = w and cleared_at is not null and m.joined_at <= cleared_at order by stage loop
      if exists (select 1 from guild_claims where user_id = uid and ref = 'raidst:' || w || ':' || s.stage || ':v4') then continue; end if;
      rw := _raid_stage_reward_v4(rr.difficulty, s.stage);
      perform _guild_reward_v4(uid, m.guild_id, rw, 'raid_stage', 'raidst:' || w || ':' || s.stage);
      for k in select jsonb_object_keys(rw) loop got := jsonb_set(got, array[k], to_jsonb(coalesce((got->>k)::int, 0) + (rw->>k)::int)); end loop;
    end loop;
    if exists(select 1 from guild_raid_damage_v4 where guild_id=m.guild_id and week=w and damage>0) and _raid_now_v4() >= _raid_end_v4(w) and m.joined_at <= _raid_end_v4(w) - make_interval(hours => (_raid_numbers_v4()->>'join_hours')::int)
       and not exists (select 1 from guild_claims where user_id = uid and ref = 'raidrk:' || w || ':v4') then
      select x.rk into rk from (select user_id, row_number() over (order by damage desc, user_id) rk from guild_raid_damage_v4 where guild_id = m.guild_id and week = w and damage > 0 and not public._is_admin_account(user_id)) x where x.user_id = uid;
      rw := _raid_numbers_v4()->'member';
      if rk is not null then
        for k in select jsonb_object_keys(_raid_rank_reward_v4(rk)) loop rw := jsonb_set(rw, array[k], to_jsonb(coalesce((rw->>k)::int, 0) + (_raid_rank_reward_v4(rk)->>k)::int)); end loop;
      end if;
      perform _guild_reward_v4(uid, m.guild_id, rw || jsonb_build_object('rank', rk), 'raid_rank', 'raidrk:' || w);
      for k in select jsonb_object_keys(rw) loop got := jsonb_set(got, array[k], to_jsonb(coalesce((got->>k)::int, 0) + (rw->>k)::int)); end loop;
      got := got || jsonb_build_object('rank', rk);
    end if;
  end loop;
  if got = '{}'::jsonb then raise exception 'nothing to claim'; end if;
  return _raid_status_v4() || jsonb_build_object('got', got);
end $function$;

-- 거래소 목록: 관리자 판매 글은 본인 외에는 안 보임
CREATE OR REPLACE FUNCTION public.trade_board(p_limit integer DEFAULT 50, p_before bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  perform trade_expire_due(10);
  return jsonb_build_object('ok', true, 'listings', (select coalesce(jsonb_agg(_trade_listing_json(l, uid) order by l.id desc), '[]'::jsonb)
    from (select l.* from trade_listings l where status = 'open' and expires_at > now() and (target is null or target = uid or seller = uid) and (seller = uid or not public._is_admin_account(l.seller)) and (p_before is null or id < p_before) order by id desc limit greatest(1, least(p_limit, 100))) l));
end $function$;

-- 거래소 검색(trade_search): 관리자 판매 글 제외
CREATE OR REPLACE FUNCTION public.trade_search(p_q text DEFAULT ''::text, p_card_ids text[] DEFAULT NULL::text[], p_type text DEFAULT 'all'::text, p_gkeys text[] DEFAULT NULL::text[], p_buy_only boolean DEFAULT false, p_sort text DEFAULT 'new'::text, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); q text := nullif(btrim(coalesce(p_q, '')), ''); lim int := greatest(1, least(coalesce(p_limit, 30), 50)); off int := greatest(0, least(coalesce(p_offset, 0), 2000)); res jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  if q is not null then q := '%' || replace(replace(replace(left(q, 30), '\', '\\'), '%', '\%'), '_', '\_') || '%'; end if;
  perform trade_expire_due(10);
  with base as (
    select l.*, (select count(*) from trade_offers o where o.listing_id = l.id and o.status = 'pending') as n_off,
           coalesce(l.buy_drinks::numeric, l.buy_gold::numeric / 100) as price_key   -- 골드 100 = 드링크 1 로 대충 비교 (정렬용)
      from trade_listings l
     where l.status = 'open' and l.expires_at > now()
       and (l.target is null or l.target = uid or l.seller = uid)
       and (l.seller = uid or not public._is_admin_account(l.seller))
       and (coalesce(p_type, 'all') = 'all' or (p_type = 'card' and jsonb_array_length(l.cards) > 0) or (p_type = 'gear' and jsonb_array_length(l.gear) > 0))
       and (p_gkeys is null or cardinality(p_gkeys) = 0 or exists (select 1 from jsonb_array_elements(l.cards || l.gear) x where x->>'gkey' = any(p_gkeys)))
       and (not coalesce(p_buy_only, false) or l.buy_drinks is not null or l.buy_gold is not null)
       and ((q is null and (p_card_ids is null or cardinality(p_card_ids) = 0))
            or (p_card_ids is not null and cardinality(p_card_ids) > 0 and exists (select 1 from jsonb_array_elements(l.cards) x where x->'card'->>'id' = any(p_card_ids)))
            or (q is not null and exists (select 1 from jsonb_array_elements(l.gear) x join gear_defs d on d.id = (x->'row'->>'def_id') where d.name ilike q)))
  ), page as (
    select id, row_number() over (order by
              case when p_sort = 'end' then extract(epoch from expires_at) end asc nulls last,
              case when p_sort = 'hot' then n_off end desc nulls last,
              case when p_sort = 'price' then price_key end asc nulls last,
              id desc) as ord
      from base
  )
  select jsonb_build_object('ok', true, 'offset', off,
      'more', exists (select 1 from page where ord = off + lim + 1),
      'listings', coalesce((select jsonb_agg(_trade_listing_json(t, uid) order by p.ord) from page p join trade_listings t on t.id = p.id where p.ord > off and p.ord <= off + lim), '[]'::jsonb))
    into res;
  return res;
end $function$;

-- 거래소 검색(trade_search2): 관리자 판매 글 제외
CREATE OR REPLACE FUNCTION public.trade_search2(p_q text DEFAULT ''::text, p_card_ids text[] DEFAULT NULL::text[], p_type text DEFAULT 'all'::text, p_gkeys text[] DEFAULT NULL::text[], p_buy_only boolean DEFAULT false, p_sort text DEFAULT 'new'::text, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0, p_want_in text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); q text := nullif(btrim(coalesce(p_q, '')), ''); lim int := greatest(1, least(coalesce(p_limit, 30), 50)); off int := greatest(0, least(coalesce(p_offset, 0), 2000)); res jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  if q is not null then q := '%' || replace(replace(replace(left(q, 30), '\', '\\'), '%', '\%'), '_', '\_') || '%'; end if;
  perform trade_expire_due(10);
  with base as (
    select l.*, (select count(*) from trade_offers o where o.listing_id = l.id and o.status = 'pending') as n_off,
           coalesce(l.buy_drinks::numeric, l.buy_gold::numeric / 100) as price_key   -- 골드 100 = 드링크 1 로 대충 비교 (정렬용)
      from trade_listings l
     where l.status = 'open' and l.expires_at > now()
       and (l.target is null or l.target = uid or l.seller = uid)
       and (l.seller = uid or not public._is_admin_account(l.seller))
       and (coalesce(p_type, 'all') = 'all' or (p_type = 'card' and jsonb_array_length(l.cards) > 0) or (p_type = 'gear' and jsonb_array_length(l.gear) > 0))
       and (p_gkeys is null or cardinality(p_gkeys) = 0 or exists (select 1 from jsonb_array_elements(l.cards || l.gear) x where x->>'gkey' = any(p_gkeys)))
       and (p_want_in is null or cardinality(p_want_in) = 0 or exists (select 1 from jsonb_array_elements(l.want_ids) w where w->>'id' = any(p_want_in)))
       and (not coalesce(p_buy_only, false) or l.buy_drinks is not null or l.buy_gold is not null)
       and ((q is null and (p_card_ids is null or cardinality(p_card_ids) = 0))
            or (p_card_ids is not null and cardinality(p_card_ids) > 0 and exists (select 1 from jsonb_array_elements(l.cards) x where x->'card'->>'id' = any(p_card_ids)))
            or (q is not null and exists (select 1 from jsonb_array_elements(l.gear) x join gear_defs d on d.id = (x->'row'->>'def_id') where d.name ilike q)))
  ), page as (
    select id, row_number() over (order by
              case when p_sort = 'end' then extract(epoch from expires_at) end asc nulls last,
              case when p_sort = 'hot' then n_off end desc nulls last,
              case when p_sort = 'price' then price_key end asc nulls last,
              id desc) as ord
      from base
  )
  select jsonb_build_object('ok', true, 'offset', off,
      'more', exists (select 1 from page where ord = off + lim + 1),
      'listings', coalesce((select jsonb_agg(_trade_listing_json(t, uid) order by p.ord) from page p join trade_listings t on t.id = p.id where p.ord > off and p.ord <= off + lim), '[]'::jsonb))
    into res;
  return res;
end $function$;

-- 받은 지정 거래: 관리자가 보낸 지정 거래는 안 보임
CREATE OR REPLACE FUNCTION public.trade_direct_inbox()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  perform trade_expire_due(10);
  return jsonb_build_object('ok', true, 'listings', (select coalesce(jsonb_agg(_trade_listing_json(l, uid) order by l.id desc), '[]'::jsonb)
    from (select * from trade_listings where target = uid and status = 'open' and not public._is_admin_account(seller) and expires_at > now() order by id desc limit 30) l));
end $function$;

-- 지정 거래 상대 검색: 관리자 제외
CREATE OR REPLACE FUNCTION public.trade_user_find(p_q text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); q text := btrim(coalesce(p_q, ''));
begin
  if uid is null then raise exception 'login required'; end if;
  if char_length(q) < 1 then return jsonb_build_object('ok', true, 'users', '[]'::jsonb); end if;
  q := replace(replace(replace(left(q, 20), '\', '\\'), '%', '\%'), '_', '\_');
  return jsonb_build_object('ok', true, 'users', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nick', p.nickname) order by (p.nickname = btrim(p_q)) desc, p.nickname), '[]'::jsonb)
    from (select id, nickname from profiles where id <> uid and not public._is_admin_account(id) and nickname ilike q || '%' order by (nickname = btrim(p_q)) desc, nickname limit 10) p));
end $function$;

-- 거래소 글 등록: 관리자 차단
CREATE OR REPLACE FUNCTION public.trade_list(p_cards text[], p_gear bigint[], p_want text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); n int := coalesce(cardinality(p_cards), 0) + coalesce(cardinality(p_gear), 0); c jsonb; g jsonb; lid bigint;
begin
  perform _trade_gate(uid);
  if public._is_admin_account(uid) then raise exception '거래할 수 없는 대상이에요.'; end if;   -- 관리자 계정은 거래소 글 등록 불가
  perform _trade_lock_users(array[uid]);
  if n < 1 then raise exception 'nothing to trade'; end if;
  if n > _trade_cfg('max_items') then raise exception 'too many items'; end if;
  if (select count(*) from trade_listings where seller = uid and status = 'open') >= _trade_cfg('max_open_listings') then raise exception 'too many listings'; end if;
  c := _trade_take_cards(uid, p_cards); g := _trade_take_gear(uid, p_gear);
  insert into trade_listings (seller, want, cards, gear, expires_at)
    values (uid, left(coalesce(btrim(p_want), ''), 100), c, g, now() + make_interval(hours => _trade_cfg('listing_hours'))) returning id into lid;
  return jsonb_build_object('ok', true, 'listing_id', lid);
end $function$;

-- 거래소 제안: 관리자가 제안하거나 관리자 글에 제안 불가
CREATE OR REPLACE FUNCTION public.trade_offer(p_listing bigint, p_cards text[], p_gear bigint[], p_drinks integer DEFAULT 0, p_gold bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); l trade_listings; n int := coalesce(cardinality(p_cards), 0) + coalesce(cardinality(p_gear), 0); c jsonb; g jsonb; oid bigint; fee bigint := 0; lk jsonb;
begin
  perform _trade_gate(uid);
  p_drinks := coalesce(p_drinks, 0); p_gold := coalesce(p_gold, 0);
  if p_drinks < 0 or p_gold < 0 then raise exception 'invalid amount'; end if;
  if n = 0 and p_drinks = 0 and p_gold = 0 then raise exception 'nothing to offer'; end if;
  if n > _trade_cfg('max_items') then raise exception 'too many items'; end if;
  select * into l from trade_listings where id = p_listing for update;
  if l.id is null then raise exception 'listing not found'; end if;
  if l.status = 'open' and l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  if l.seller = uid then raise exception 'own listing'; end if;
  if public._is_admin_account(uid) or public._is_admin_account(l.seller) then raise exception '거래할 수 없는 대상이에요.'; end if;
  perform _trade_lock_users(array[uid]);
  if exists (select 1 from trade_offers where listing_id = l.id and offerer = uid and status = 'pending') then raise exception 'already offered'; end if;
  if exists (select 1 from trade_offers where listing_id = l.id and offerer = uid and status = 'rejected'
             and closed_at > now() - make_interval(hours => _trade_cfg('reoffer_cooldown_hours'))) then raise exception 'reoffer cooldown'; end if;
  if (select count(*) from trade_offers where offerer = uid and status = 'pending') >= _trade_cfg('max_open_offers') then raise exception 'too many offers'; end if;
  if (select count(*) from trade_offers where listing_id = l.id and status = 'pending') >= _trade_cfg('max_pending_per_listing') then raise exception 'listing full'; end if;
  if (select coalesce(sum(drinks), 0) from trade_offers where offerer = uid and status = 'pending') + p_drinks > _trade_cfg('escrow_max_drinks') then raise exception 'escrow limit'; end if;
  if (select coalesce(sum(gold), 0) from trade_offers where offerer = uid and status = 'pending') + p_gold > _trade_cfg('escrow_max_gold') then raise exception 'escrow limit'; end if;
  c := _trade_take_cards(uid, p_cards); g := _trade_take_gear(uid, p_gear);
  lk := l.cards || l.gear;
  perform _trade_check_price(lk, c || g, p_drinks, p_gold);
  -- 물건끼리만: 제안자가 받을 물건(글 물건) 등급별 고정 골드를 미리 보관
  if p_drinks = 0 and p_gold = 0 then
    select coalesce(sum(b.fix_fee), 0) into fee from jsonb_array_elements(lk) x join trade_band b on b.gkey = x->>'gkey';
  end if;
  if p_drinks > 0 then perform _item_add(uid, 'drink', -p_drinks, 0, 'trade_escrow', null, jsonb_build_object('listing', l.id)); end if;
  if p_gold + fee > 0 then perform _wallet_add(uid, jsonb_build_object('gold', -(p_gold + fee)), 'trade_escrow'); end if;
  -- 등급 1단계 규칙 (카드끼리 바꿀 때): 제안자 쪽 · 판매자 쪽 모두
  perform _trade_check_grade_gap(_trade_ranks(c, g), _trade_ranks(l.cards, l.gear));
  perform _trade_check_grade_gap(_trade_ranks(l.cards, l.gear), _trade_ranks(c, g));
  insert into trade_offers (listing_id, offerer, cards, gear, drinks, gold, fee_gold) values (l.id, uid, c, g, p_drinks, p_gold, fee) returning id into oid;
  return jsonb_build_object('ok', true, 'offer_id', oid, 'fee_gold', fee);
end $function$;

-- 즉시 구매: 관리자가 사거나 관리자 글 구매 불가
CREATE OR REPLACE FUNCTION public.trade_buy(p_listing bigint, p_drinks integer DEFAULT 0, p_gold bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); l trade_listings; r jsonb;
begin
  perform _trade_gate(uid);
  select * into l from trade_listings where id = p_listing for update;   -- 동시 구매·수락·내리기와 줄 세움
  if l.id is null then raise exception 'listing not found'; end if;
  if l.status = 'open' and l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  if l.seller = uid then raise exception 'own listing'; end if;
  if public._is_admin_account(uid) or public._is_admin_account(l.seller) then raise exception '거래할 수 없는 대상이에요.'; end if;
  if l.buy_drinks is null and l.buy_gold is null then raise exception 'no buy price'; end if;
  if coalesce(l.buy_drinks, 0) <> coalesce(p_drinks, 0) or coalesce(l.buy_gold, 0) <> coalesce(p_gold, 0) then raise exception 'price changed'; end if;
  if exists (select 1 from trade_offers where listing_id = l.id and offerer = uid and status = 'pending') then raise exception 'already offered'; end if;
  perform _trade_lock_users(array[uid, l.seller] || array(select offerer from trade_offers where listing_id = l.id and status = 'pending'));   -- 한 번에 uuid 순서로
  r := trade_offer(l.id, '{}'::text[], '{}'::bigint[], coalesce(l.buy_drinks, 0), coalesce(l.buy_gold, 0));   -- 구매자 재화 보관 (한도·범위 검사 그대로)
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  return _trade_accept_core(l.id, (r->>'offer_id')::bigint, l.seller, true);   -- 실패하면 위 보관까지 전부 되돌아감
end $function$;

-- 제안 수락(즉시 구매 포함 공통): 판매자·제안자 중 관리자가 있으면 차단
CREATE OR REPLACE FUNCTION public._trade_accept_core(p_listing bigint, p_offer bigint, p_seller uuid, p_buy_now boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := p_seller; l trade_listings; o trade_offers; pct int := _trade_cfg('fee_pct'); fd int := 0; fg bigint := 0; sfee bigint := 0;
        it jsonb; m1 int; m2 int; sig jsonb := '[]'::jsonb; s jsonb; oid bigint; n int := 0; day_start timestamptz := ((now() at time zone 'Asia/Seoul')::date::timestamp at time zone 'Asia/Seoul');
begin
  if uid is null then raise exception 'login required'; end if;
  select * into l from trade_listings where id = p_listing for update;
  if l.id is null or l.seller <> uid then raise exception 'listing not found'; end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  if l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  select * into o from trade_offers where id = p_offer and listing_id = l.id;
  if public._is_admin_account(l.seller) or (o.id is not null and public._is_admin_account(o.offerer)) then raise exception '거래할 수 없는 대상이에요.'; end if;
  if o.id is null then raise exception 'offer not found'; end if;
  perform _trade_lock_users(array[uid] || array(select offerer from trade_offers where listing_id = l.id and status = 'pending'));
  select * into o from trade_offers where id = p_offer for update;
  if o.status <> 'pending' then raise exception 'offer closed'; end if;
  -- 하루 한도 · 같은 상대 반복
  if (select count(*) from trade_log where (seller = uid or buyer = uid) and created_at >= day_start) >= _trade_cfg('daily_trades')
     or (select count(*) from trade_log where (seller = o.offerer or buyer = o.offerer) and created_at >= day_start) >= _trade_cfg('daily_trades') then raise exception 'daily trade limit'; end if;
  if (select count(*) from trade_log where ((seller = uid and buyer = o.offerer) or (seller = o.offerer and buyer = uid)) and created_at > now() - interval '7 days') >= _trade_cfg('same_partner_7d') then raise exception 'same partner limit'; end if;
  -- 물건끼리만: 판매자도 받는 물건 등급별 고정 골드
  if o.drinks = 0 and o.gold = 0 then
    select coalesce(sum(b.fix_fee), 0) into sfee from jsonb_array_elements(o.cards || o.gear) x join trade_band b on b.gkey = x->>'gkey';
    if sfee > 0 then perform _wallet_add(uid, jsonb_build_object('gold', -sfee), 'trade_fee'); end if;
  end if;
  update trade_offers set status = 'accepted', closed_at = now() where id = o.id;
  update trade_listings set status = 'done', closed_at = now(), offer_id = o.id where id = l.id;
  -- 물건 교환
  perform _trade_give_cards(o.offerer, l.cards, true);
  perform _trade_give_cards(uid, o.cards, true);
  m1 := _trade_give_gear(o.offerer, l.gear, true);
  m2 := _trade_give_gear(uid, o.gear, true);
  for it in select x from jsonb_array_elements(l.cards) x loop
    s := _trade_sigil_move(uid, o.offerer, it->'card'->>'id'); if s is not null then sig := sig || jsonb_build_array(s || jsonb_build_object('to', 'buyer')); end if;
  end loop;
  for it in select x from jsonb_array_elements(o.cards) x loop
    s := _trade_sigil_move(o.offerer, uid, it->'card'->>'id'); if s is not null then sig := sig || jsonb_build_array(s || jsonb_build_object('to', 'seller')); end if;
  end loop;
  -- 재화: 판매자에게 (10% 올림 소각)
  if o.drinks > 0 then fd := ceil(o.drinks * pct / 100.0)::int; perform _item_add(uid, 'drink', o.drinks - fd, 0, 'trade_recv', null, jsonb_build_object('offer', o.id, 'fee', fd)); end if;
  if o.gold > 0 then fg := ceil(o.gold * pct / 100.0)::bigint; perform _wallet_add(uid, jsonb_build_object('gold', o.gold - fg), 'trade_recv'); end if;
  insert into trade_log (listing_id, offer_id, seller, buyer, seller_gave, buyer_gave, fees)
  values (l.id, o.id, uid, o.offerer, jsonb_build_object('cards', l.cards, 'gear', l.gear),
          jsonb_build_object('cards', o.cards, 'gear', o.gear, 'drinks', o.drinks, 'gold', o.gold),
          jsonb_build_object('drinks', fd, 'gold', fg, 'fix_buyer', o.fee_gold, 'fix_seller', sfee, 'mailed', m1 + m2, 'sigils', sig));
  if p_buy_now then update trade_log set buy_now = true where offer_id = o.id; end if;
  -- 나머지 제안 환불
  for oid in select id from trade_offers where listing_id = l.id and status = 'pending' order by id loop
    if _trade_refund_offer(oid, 'refunded') then n := n + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'buy_now', p_buy_now, 'mailed_buyer', m1, 'drinks', o.drinks - fd, 'gold', o.gold - fg, 'fee_drinks', fd, 'fee_gold', fg + sfee, 'refunded', n, 'mailed', m2, 'sigils', sig);
end $function$;

-- 지정 거래 보내기: 본인 또는 상대가 관리자면 차단 (드링크만 보내는 경우 포함)
CREATE OR REPLACE FUNCTION public.trade_direct_list(p_target uuid, p_cards text[], p_gear bigint[], p_drinks integer DEFAULT 0, p_want text DEFAULT ''::text, p_want_ids jsonb DEFAULT '[]'::jsonb, p_msg text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); d int := coalesce(p_drinks, 0); r jsonb; lid bigint; nick text; msg text := left(btrim(coalesce(p_msg, '')), 200); l trade_listings; mind int;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_target is null or p_target = uid or not exists (select 1 from profiles where id = p_target) then raise exception 'invalid target'; end if;
  if d < 0 then raise exception 'invalid amount'; end if;
  if public._is_admin_account(uid) or public._is_admin_account(p_target) then raise exception '거래할 수 없는 대상이에요.'; end if;
  mind := _trade_direct_min_drinks(_trade_want_ids(p_want_ids));   -- 원하는 물건 검사 (거래 못 하는 장비면 invalid want)
  begin perform _trade_gate(p_target); exception when others then raise exception 'target cannot trade'; end;
  if (select count(*) from trade_listings where seller = uid and target = p_target and status = 'open') >= 3 then raise exception 'too many direct'; end if;
  if d > 0 and _trade_drinks_today(uid, 'send') + d > _trade_cfg('daily_drink_send') then raise exception 'drink send limit'; end if;
  if d > _trade_cfg('escrow_max_drinks') then raise exception 'escrow limit'; end if;
  if coalesce(cardinality(p_cards), 0) + coalesce(cardinality(p_gear), 0) > 0 then
    r := trade_list3(p_cards, p_gear, p_want, null, null, p_want_ids);   -- 물건 보관 · 레벨/가입일 · 열린 글 수 · 최대 5개 검사 그대로
  else
    -- 드링크만: 드링크 > 0 + 원하는 물건 1개 이상 필수 (그냥 주는 선물 거래 방지)
    if d <= 0 then raise exception 'nothing to trade'; end if;
    if jsonb_array_length(_trade_want_ids(p_want_ids)) = 0 then raise exception 'want required'; end if;
    if d < mind then raise exception 'drink too low'; end if;   -- 드링크만 보낼 땐 원하는 물건 등급별 최소 드링크 합 이상
    perform _trade_gate(uid); perform _trade_lock_users(array[uid]);
    if (select count(*) from trade_listings where seller = uid and status = 'open') >= _trade_cfg('max_open_listings') then raise exception 'too many listings'; end if;
    insert into trade_listings (seller, want, cards, gear, want_ids, expires_at)
      values (uid, left(coalesce(btrim(p_want), ''), 100), '[]'::jsonb, '[]'::jsonb, _trade_want_ids(p_want_ids), now() + make_interval(hours => _trade_cfg('listing_hours'))) returning id into lid;
    r := jsonb_build_object('ok', true, 'listing_id', lid);
  end if;
  lid := (r->>'listing_id')::bigint;
  -- 등급 1단계 규칙 (카드끼리): 내가 주는 카드 ↔ 받기로 한 카드
  perform _trade_check_grade_gap(_trade_ranks((select cards from trade_listings where id = lid), (select gear from trade_listings where id = lid)),
                                _trade_want_ranks(_trade_want_ids(p_want_ids)));
  perform _trade_check_grade_gap(_trade_want_ranks(_trade_want_ids(p_want_ids)),
                                _trade_ranks((select cards from trade_listings where id = lid), (select gear from trade_listings where id = lid)));
  update trade_listings set target = p_target, give_drinks = d where id = lid and seller = uid returning * into l;
  if d > 0 then perform _item_add(uid, 'drink', -d, 0, 'trade_escrow', null, jsonb_build_object('listing', lid, 'direct', true)); end if;   -- 거래 가능 드링크 부족하면 전체 취소
  select nickname into nick from profiles where id = uid;
  insert into player_mail (user_id, kind, payload, reason, title, body, expires_at)
  values (p_target, 'msg', '{}'::jsonb, 'trade_direct', '🤝 ' || coalesce(nick, '플레이어') || '님의 지정 거래 제안',
          coalesce(nullif(msg, '') || E'\n\n', '') || '거래소 → 내 거래 → 받은 지정 거래에서 확인하고 수락할 수 있어요. (#' || lid || ')', l.expires_at);
  return r || jsonb_build_object('target', p_target, 'give_drinks', d);
end $function$;

-- 지정 거래 수락: 받는 사람 또는 보낸 사람이 관리자면 차단
CREATE OR REPLACE FUNCTION public.trade_direct_accept(p_listing bigint, p_cards text[], p_gear bigint[], p_drinks integer DEFAULT 0, p_gold bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); l trade_listings; r jsonb; o bigint; oc jsonb; og jsonb;
begin
  perform _trade_gate(uid);
  select * into l from trade_listings where id = p_listing for update;
  if l.id is null or l.target is distinct from uid then raise exception 'listing not found'; end if;
  if l.status = 'open' and l.expires_at <= now() then perform _trade_close_listing(l.id, 'expired'); return jsonb_build_object('ok', false, 'reason', 'listing closed'); end if;
  if l.status <> 'open' then raise exception 'listing closed'; end if;
  if public._is_admin_account(uid) or public._is_admin_account(l.seller) then raise exception '거래할 수 없는 대상이에요.'; end if;
  perform _trade_lock_users(array[uid, l.seller] || array(select offerer from trade_offers where listing_id = l.id and status = 'pending'));
  select id into o from trade_offers where listing_id = l.id and offerer = uid and status = 'pending';
  if o is not null then perform _trade_refund_offer(o, 'cancelled'); end if;   -- 예전에 넣어 둔 제안이 있으면 돌려주고 새로
  r := trade_offer(l.id, p_cards, p_gear, coalesce(p_drinks, 0), coalesce(p_gold, 0));
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  -- 원하는 물건을 전부 냈는지 (카드 id · 장비 def id). 하나라도 빠지면 이 수락 전체가 취소돼 보관분도 그대로 돌아옴
  select cards, gear into oc, og from trade_offers where id = (r->>'offer_id')::bigint;
  if exists (select 1 from jsonb_array_elements(l.want_ids) w where not (
       (w->>'k' = 'card' and exists (select 1 from jsonb_array_elements(oc) x where x->'card'->>'id' = w->>'id'))
    or (w->>'k' = 'gear' and exists (select 1 from jsonb_array_elements(og) x where x->'row'->>'def_id' = w->>'id')))) then raise exception 'want not met'; end if;
  perform _trade_check_grade_gap(_trade_ranks(oc, og), _trade_ranks(l.cards, l.gear));
  perform _trade_check_grade_gap(_trade_ranks(l.cards, l.gear), _trade_ranks(oc, og));
  return _trade_accept_core(l.id, (r->>'offer_id')::bigint, l.seller, false) || jsonb_build_object('got_drinks', l.give_drinks - ceil(l.give_drinks * _trade_cfg('fee_pct') / 100.0)::int);
end $function$;
