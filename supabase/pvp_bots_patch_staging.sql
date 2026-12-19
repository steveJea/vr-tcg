-- =====================================================================
-- PvP 봇(불량배001~100) 1단계: 구분 표 + 함수 패치 (테섭 전용). 생성: node tools/build_pvp_bots_sql.mjs (직접 고치지 마세요)
--   pvp_bots 표(봇 계정 id 목록) · _pvp_is_bot() · 우편 차단 트리거 · 아래 함수의 문장 1곳씩 교체
--   pvp_start_v3(text,text,uuid,text,text): 매칭: 봇은 가장 최근 시즌 점수로 후보 정렬
--   pvp_start_v3(text,text,uuid,text,text): 시작: 봇은 새 시즌 점수 행을 만들지 않음
--   pvp_start_v3(text,text,uuid,text,text): 시작: 봇 방어 예약승(점수 +dl/2, def_wins) 없음
--   pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb): 정산: 플레이어가 이겨도 봇 점수·방어 기록 그대로
--   pvp_claim_reward(text,text,date): 시즌 순위 보상: 봇을 빼고 순위 계산
--   friends_search(text): 친구 검색에서 봇 제외
--   friend_request(uuid): 봇에게 친구 신청 불가
--   admin_list_users(text,integer,integer): 관리자 계정 목록에서 봇 제외 (1/2)
--   admin_list_users(text,integer,integer): 관리자 계정 목록에서 봇 제외 (2/2)
--   PvP 엔진 해시(pvp_policy_v3)·엔진 JS 는 건드리지 않음. 여러 번 실행해도 안전 (이미 바뀐 곳은 건너뜀).
--   파일 전체가 DO 문장 하나: 중간에 실패하면 아무것도 안 바뀜 (편집기가 문장을 나눠 실행해도 안전)
--   다음: pvp_bots_seed_staging.sql → pvp_bots_check_staging.sql. 되돌리기: pvp_bots_rollback_staging.sql
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.
-- =====================================================================
do $pvpbots_patch$
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
  raise exception 'STOP: pvp bots patch is staging cuyqchmdcnsgzkwyclji only; production htarwisgkkphutxxnuak forbidden';
 end if;

 create table if not exists public.pvp_bots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  no int not null unique check (no between 1 and 100),
  nickname text not null unique,
  created_at timestamptz not null default now());
 alter table public.pvp_bots enable row level security;
 revoke all on public.pvp_bots from public, anon, authenticated;

 execute $f$create or replace function public._pvp_is_bot(p_uid uuid) returns boolean language sql stable security definer
  set search_path = pg_catalog, public, pg_temp as $$ select exists (select 1 from public.pvp_bots where user_id = p_uid) $$$f$;
 revoke all on function public._pvp_is_bot(uuid) from public, anon, authenticated;

 -- 우편: 봇 앞으로 들어오는 우편 줄은 버림 (전체 우편 복사·시즌패스·관리자 개별 우편 모두)
 execute $f$create or replace function public._pvp_bot_mail_block() returns trigger language plpgsql security definer
  set search_path = pg_catalog, public, pg_temp as $$
  begin
   if public._pvp_is_bot(new.user_id) then return null; end if;
   return new;
  end $$$f$;
 revoke all on function public._pvp_bot_mail_block() from public, anon, authenticated;
 drop trigger if exists pvp_bot_mail_block on public.player_mail;
 create trigger pvp_bot_mail_block before insert on public.player_mail for each row execute function public._pvp_bot_mail_block();

 declare src text; k int; o text[] := array[$o$left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=season_$o$, $o$perform public._pvp_rating_v3(opp,p_league,p_mode,season_);$o$, $o$update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_;$o$]; n text[] := array[$n$left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=(case when public._pvp_is_bot(x.user_id) then (select max(b.season) from public.pvp_ratings_v3 b where b.user_id=x.user_id and b.league=p_league and b.mode=p_mode and b.season<=season_) else season_ end)$n$, $n$if not public._pvp_is_bot(opp) then perform public._pvp_rating_v3(opp,p_league,p_mode,season_); end if;$n$, $n$update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_ and not public._pvp_is_bot(opp);$n$];
 begin
  src := pg_get_functiondef('public.pvp_start_v3(text,text,uuid,text,text)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.pvp_start_v3(text,text,uuid,text,text)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; k int; o text[] := array[$o$if a.opp_user is not null then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2$o$]; n text[] := array[$n$if a.opp_user is not null and not public._pvp_is_bot(a.opp_user) then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2$n$];
 begin
  src := pg_get_functiondef('public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; k int; o text[] := array[$o$where league=p_league and mode=p_mode and season=p_season and games_verified>0) t where t.user_id=u;$o$]; n text[] := array[$n$where league=p_league and mode=p_mode and season=p_season and games_verified>0 and not public._pvp_is_bot(user_id)) t where t.user_id=u;$n$];
 begin
  src := pg_get_functiondef('public.pvp_claim_reward(text,text,date)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.pvp_claim_reward(text,text,date)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; k int; o text[] := array[$o$where p.id <> uid and (p.nickname ilike$o$]; n text[] := array[$n$where p.id <> uid and not public._pvp_is_bot(p.id) and (p.nickname ilike$n$];
 begin
  src := pg_get_functiondef('public.friends_search(text)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.friends_search(text)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; k int; o text[] := array[$o$if not exists (select 1 from profiles where id = p_user) then raise exception 'invalid user'; end if;$o$]; n text[] := array[$n$if not exists (select 1 from profiles where id = p_user) or public._pvp_is_bot(p_user) then raise exception 'invalid user'; end if;$n$];
 begin
  src := pg_get_functiondef('public.friend_request(uuid)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.friend_request(uuid)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; k int; o text[] := array[$o$where p_search is null or p_search = ''$o$, $o$or coalesce(p.nickname, '') ilike '%' || p_search || '%'$o$]; n text[] := array[$n$where not public._pvp_is_bot(u.id) and (p_search is null or p_search = ''$n$, $n$or coalesce(p.nickname, '') ilike '%' || p_search || '%') /*pvp-bots*/$n$];
 begin
  src := pg_get_functiondef('public.admin_list_users(text,integer,integer)'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', 'public.admin_list_users(text,integer,integer)', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;

 if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31') then
  raise exception 'STOP: PvP 엔진 해시가 예상(0817368c)과 다름 — 봇 패치 중단';
 end if;
end $pvpbots_patch$;
