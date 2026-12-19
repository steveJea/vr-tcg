-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/guild_quest_stamina_phase_log_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- =====================================================================
-- 조직 의뢰 2차 (테섭 전용, 12/3): '행동력 소모'(일일·주간) · '균열 정리'(주간) 도 서버 기록으로 세서 [받기] 열기.
-- 새 기록 guild_quest_ledger_v5 (서버만 씀, 이 SQL 실행 시점부터 쌓임 — 예전 진행도 숫자는 근거로 안 씀):
--   스토리 페이즈 승리 : battle_events_v2 에 서버 검증 승리(mode='story', win)가 들어갈 때 트리거로
--                       행동력 = 그 전투 세션(battle_sessions_v2)에 서버가 정한 cost, 균열 정리 = 1
--   스토리 소탕       : story_sweep 이 성공하면 행동력 = 서버가 차감한 양, 균열 정리 = 소탕 횟수
--   (탑·아케이드는 행동력을 쓰지 않음. 전투 재계산 엔진·해시는 그대로)
-- 기록이 실패해도 전투 정산·소탕은 막지 않음 (경고만).
-- 선행: 22_guild_quest_claim_production.sql (#807). 삭제 없음, create or replace 중심, 여러 번 실행해도 안전.
-- 운영 ONLY (htarwisgkkphutxxnuak). 테섭 금지(테섭은 supabase/guild_quest_stamina_phase_log_staging.sql).
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: guild quest stamina/phase log is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
  if to_regprocedure('public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz)') is null then
    raise exception 'STOP: run 22_guild_quest_claim_production.sql first';
  end if;
  if to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is null or to_regclass('public.battle_events_v2') is null then
    raise exception 'STOP: install security_phase2_clears.sql first';
  end if;
end $guard$;

-- 1) 새 기록 (서버 함수·트리거만 씀)
create table if not exists public.guild_quest_ledger_v5 (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('stamina','phase')),
  amount int not null check (amount > 0),
  source text not null check (source in ('story_clear','story_sweep')),
  source_id text not null,
  day date not null,
  at timestamptz not null default clock_timestamp(),
  unique (source, source_id, kind));
create index if not exists guild_quest_ledger_v5_user_day on public.guild_quest_ledger_v5 (user_id, kind, day);
alter table public.guild_quest_ledger_v5 enable row level security;
revoke all on public.guild_quest_ledger_v5 from public, anon, authenticated;
do $acl$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then revoke all on public.guild_quest_ledger_v5 from service_role; end if;
end $acl$;

create or replace function public._guild_quest_log_v5(p_uid uuid, p_source text, p_source_id text, p_stamina int, p_phase int) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
  if p_uid is null or p_source_id is null then return; end if;
  begin
    if coalesce(p_stamina, 0) > 0 then
      insert into guild_quest_ledger_v5 (user_id, kind, amount, source, source_id, day) values (p_uid, 'stamina', p_stamina, p_source, p_source_id, _guild_day()) on conflict do nothing;
    end if;
    if coalesce(p_phase, 0) > 0 then
      insert into guild_quest_ledger_v5 (user_id, kind, amount, source, source_id, day) values (p_uid, 'phase', p_phase, p_source, p_source_id, _guild_day()) on conflict do nothing;
    end if;
  exception when others then
    raise warning '[guild_quest_log_v5] %', sqlerrm;
  end;
end $$;

-- 2) 스토리 페이즈 승리: 서버 검증 정산이 battle_events_v2 에 승리를 넣을 때
create or replace function public._guild_quest_story_trg_v5() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare c int;
begin
  if new.mode = 'story' and new.win and (tg_op = 'INSERT' or not coalesce(old.win, false)) then
    begin
      select greatest(coalesce((s.snapshot->>'cost')::int, 0), 0) into c from battle_sessions_v2 s
       where s.id = new.session_id and s.user_id = new.user_id and s.mode = 'story';
      if found then perform _guild_quest_log_v5(new.user_id, 'story_clear', new.session_id::text, c, 1); end if;
    exception when others then
      raise warning '[guild_quest_story_trg_v5] %', sqlerrm;
    end;
  end if;
  return null;
end $$;
drop trigger if exists guild_quest_story_v5 on public.battle_events_v2;
create trigger guild_quest_story_v5 after insert or update of win on public.battle_events_v2
  for each row execute function public._guild_quest_story_trg_v5();

-- 3) 스토리 소탕: security_phase2_clears.sql 의 story_sweep 과 같고, 성공 뒤 기록 한 줄만 추가
create or replace function public.story_sweep(p_chapter int,p_phase int,p_runs int default 1) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); r jsonb; begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if not public._clear_enabled_v2('story') then raise exception 'reward verification pending'; end if;
 if not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='story' and target=p_chapter::text||':'||p_phase::text) then raise exception 'verified clear required for sweep'; end if;
 r:=public._phase2_old_story_sweep(p_chapter,p_phase,p_runs);
 perform public._guild_quest_log_v5(u,'story_sweep',gen_random_uuid()::text,(r->>'stamina')::int,p_runs);
 return r;
end $$;
revoke all on function public.story_sweep(int,int,int) from public, anon;
grant execute on function public.story_sweep(int,int,int) to authenticated;

-- 4) 의뢰 집계: 행동력·균열 정리도 검증 종류로 (나머지는 #807 과 같음)
create or replace function public._guild_quest_verified_v5(p_event text) returns boolean language sql immutable set search_path=pg_catalog,public,pg_temp as $$
  select coalesce(p_event in ('raid','checkin','draw','pvp_win','tower','levelup','stamina','phase'), false) $$;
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
    when 'stamina' then (select coalesce(sum(g.amount), 0)::bigint from public.guild_quest_ledger_v5 g
        where g.user_id = p_uid and g.kind = 'stamina' and g.day between p_from and p_to and g.at >= coalesce(p_since, '-infinity'::timestamptz))
    when 'phase' then (select coalesce(sum(g.amount), 0)::bigint from public.guild_quest_ledger_v5 g
        where g.user_id = p_uid and g.kind = 'phase' and g.day between p_from and p_to and g.at >= coalesce(p_since, '-infinity'::timestamptz))
    else null end $$;

revoke all on function public._guild_quest_log_v5(uuid,text,text,int,int), public._guild_quest_story_trg_v5(),
  public._guild_quest_verified_v5(text), public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz) from public, anon, authenticated;
do $acl2$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function public._guild_quest_log_v5(uuid,text,text,int,int), public._guild_quest_story_trg_v5(),
      public._guild_quest_verified_v5(text), public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz) from service_role;
  end if;
end $acl2$;
commit;
-- 확인: supabase/production/20261205/23_guild_quest_stamina_phase_log_check_production.sql (ok = true 면 정상)
