-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 손작성 되돌림: 23_guild_quest_stamina_phase_log_rollback_production.sql. 트리거 제거, story_sweep 을 #808 이전으로, 집계 함수를 #807 값으로 복원. guild_quest_ledger_v5 데이터·표는 삭제하지 않음. 여러 번 실행해도 안전.
-- 22보다 먼저 되돌리세요. 이미 쌓인 기록 표는 그대로 둡니다.
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: guild quest stamina/phase log rollback is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
do $trg$
begin
  if to_regclass('public.battle_events_v2') is not null then
    execute 'drop trigger if exists guild_quest_story_v5 on public.battle_events_v2';
  end if;
end $trg$;
drop function if exists public._guild_quest_story_trg_v5();
create or replace function public.story_sweep(p_chapter int,p_phase int,p_runs int default 1) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if not public._clear_enabled_v2('story') then raise exception 'reward verification pending'; end if;
 if not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='story' and target=p_chapter::text||':'||p_phase::text) then raise exception 'verified clear required for sweep'; end if;
 return public._phase2_old_story_sweep(p_chapter,p_phase,p_runs);
end $$;
revoke all on function public.story_sweep(int,int,int) from public, anon;
grant execute on function public.story_sweep(int,int,int) to authenticated;

create or replace function public._guild_quest_verified_v5(p_event text) returns boolean language sql immutable set search_path=pg_catalog,public,pg_temp as $$
  select coalesce(p_event in ('raid','checkin','draw','pvp_win','tower','levelup'), false) $$;

-- 한 사람의 기록 수. p_from~p_to = KST 날짜. p_since = 이 시각 이후 것만 (주간: 조직 가입 시각). p_gid = 균열 토벌·집결의 조직 (null 이면 조직 상관없음, 집결만)
create or replace function public._guild_quest_user_count_v5(p_event text, p_uid uuid, p_gid bigint, p_from date, p_to date, p_since timestamptz) returns bigint
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
  select case p_event
    when 'raid' then public._guildbattle_raid_count_v4(p_uid, p_gid, p_from, p_to)
    when 'checkin' then (select count(*) from public.guild_attendance a
        where a.user_id = p_uid and a.day between p_from and p_to and (p_gid is null or a.guild_id = p_gid))
    when 'draw' then (select count(*) from public.story_gacha_log l
        where l.user_id = p_uid and l.kind in ('daily','ticket','special','ur_ticket')
          and l.created_at >= (p_from::timestamp at time zone 'Asia/Seoul') and l.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Seoul')
          and l.created_at >= coalesce(p_since, '-infinity'::timestamptz))
    when 'pvp_win' then (select count(*) from public.pvp_events_v3 e
        join public.pvp_sessions_v3 s on s.id = e.session_id and s.user_id = e.user_id
        join public.pvp_attempts pa on pa.id = e.session_id
        where e.user_id = p_uid and e.win and s.verified and s.status = 'settled' and pa.verified is true and pa.win
          and e.day between p_from and p_to and pa.reported_at >= coalesce(p_since, '-infinity'::timestamptz))
    when 'tower' then (select count(*) from public.battle_events_v2 e
        join public.battle_sessions_v2 s on s.id = e.session_id and s.user_id = e.user_id
        where e.user_id = p_uid and e.mode = 'tower' and e.win and s.status = 'settled'
          and e.day between p_from and p_to and s.finished_at >= coalesce(p_since, '-infinity'::timestamptz))
    when 'levelup' then (select count(*) from public.wallet_log w
        where w.user_id = p_uid and w.reason = 'card_levelup'
          and (coalesce((w.delta->>'gold')::bigint, 0) < 0 or coalesce((w.delta->>'blood')::bigint, 0) < 0)
          and w.created_at >= (p_from::timestamp at time zone 'Asia/Seoul') and w.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Seoul')
          and w.created_at >= coalesce(p_since, '-infinity'::timestamptz))
    else null end $$;

-- 일일: 오늘 내 기록 (집결은 어느 조직이든 하루 1번, 토벌은 지금 조직)

commit;
