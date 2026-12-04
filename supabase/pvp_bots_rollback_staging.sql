-- =====================================================================
-- PvP 봇(불량배001~100) 되돌리기 (테섭 전용). 생성: node tools/build_pvp_bots_sql.mjs (직접 고치지 마세요)
--   봇 계정·프로필·레벨·보유 카드·PvP 덱·점수 삭제 → 함수 패치 원문으로 → 우편 트리거·_pvp_is_bot·pvp_bots 표 삭제
--   플레이어가 봇과 싸운 기록(pvp_attempts 의 opp_user·opp_snap)과 그때 바뀐 플레이어 점수는 그대로 둠
--   시드가 중간에 끊겨 남은 봇 행(메일 pvp-bot-NNN@bots.invalid 인 계정)도 같이 지움
--   파일 전체가 DO 문장 하나 (임시표·begin/commit 없음). 여러 번 실행해도 안전.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.
-- =====================================================================
do $pvpbots_rollback$
declare bot_ids uuid[];
begin
 if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
  raise exception 'STOP: pvp bots rollback is staging cuyqchmdcnsgzkwyclji only; production htarwisgkkphutxxnuak forbidden';
 end if;
 if to_regclass('public.pvp_bots') is not null then
  select coalesce(array_agg(x), '{}') into bot_ids from (select user_id x from public.pvp_bots
   union select id from auth.users where email ~ '^pvp-bot-[0-9]{3}@bots\.invalid$' and raw_app_meta_data ->> 'pvp_bot' = 'true') t;
 else
  select coalesce(array_agg(id), '{}') into bot_ids from auth.users where email ~ '^pvp-bot-[0-9]{3}@bots\.invalid$' and raw_app_meta_data ->> 'pvp_bot' = 'true';
 end if;
 delete from public.pvp_ratings_v3 where user_id = any(bot_ids);
 delete from public.pvp_decks where user_id = any(bot_ids);
 delete from public.player_state where user_id = any(bot_ids);
 delete from public.story_progress where user_id = any(bot_ids);
 delete from public.profiles where id = any(bot_ids);
 if to_regclass('public.pvp_bots') is not null then delete from public.pvp_bots where user_id = any(bot_ids); end if;
 delete from auth.users where id = any(bot_ids) and email like 'pvp-bot-%@bots.invalid';

 declare src text; o text[] := array[$o$where p_search is null or p_search = ''$o$, $o$or coalesce(p.nickname, '') ilike '%' || p_search || '%'$o$]; n text[] := array[$n$where not public._pvp_is_bot(u.id) and (p_search is null or p_search = ''$n$, $n$or coalesce(p.nickname, '') ilike '%' || p_search || '%') /*pvp-bots*/$n$];
 begin
  src := pg_get_functiondef('public.admin_list_users(text,integer,integer)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; o text[] := array[$o$if not exists (select 1 from profiles where id = p_user) then raise exception 'invalid user'; end if;$o$]; n text[] := array[$n$if not exists (select 1 from profiles where id = p_user) or public._pvp_is_bot(p_user) then raise exception 'invalid user'; end if;$n$];
 begin
  src := pg_get_functiondef('public.friend_request(uuid)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; o text[] := array[$o$where p.id <> uid and (p.nickname ilike$o$]; n text[] := array[$n$where p.id <> uid and not public._pvp_is_bot(p.id) and (p.nickname ilike$n$];
 begin
  src := pg_get_functiondef('public.friends_search(text)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; o text[] := array[$o$where league=p_league and mode=p_mode and season=p_season and games_verified>0) t where t.user_id=u;$o$]; n text[] := array[$n$where league=p_league and mode=p_mode and season=p_season and games_verified>0 and not public._pvp_is_bot(user_id)) t where t.user_id=u;$n$];
 begin
  src := pg_get_functiondef('public.pvp_claim_reward(text,text,date)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; o text[] := array[$o$if a.opp_user is not null then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2$o$]; n text[] := array[$n$if a.opp_user is not null and not public._pvp_is_bot(a.opp_user) then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2$n$];
 begin
  src := pg_get_functiondef('public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;
 declare src text; o text[] := array[$o$left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=season_$o$, $o$perform public._pvp_rating_v3(opp,p_league,p_mode,season_);$o$, $o$update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_;$o$]; n text[] := array[$n$left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=(case when public._pvp_is_bot(x.user_id) then (select max(b.season) from public.pvp_ratings_v3 b where b.user_id=x.user_id and b.league=p_league and b.mode=p_mode and b.season<=season_) else season_ end)$n$, $n$if not public._pvp_is_bot(opp) then perform public._pvp_rating_v3(opp,p_league,p_mode,season_); end if;$n$, $n$update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_ and not public._pvp_is_bot(opp);$n$];
 begin
  src := pg_get_functiondef('public.pvp_start_v3(text,text,uuid,text,text)'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;

 drop trigger if exists pvp_bot_mail_block on public.player_mail;
 drop function if exists public._pvp_bot_mail_block();
 drop function if exists public._pvp_is_bot(uuid);
 drop table if exists public.pvp_bots;
end $pvpbots_rollback$;
