-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/guild_quest_claim_enable_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- =====================================================================
-- 조직 의뢰 보상 열기 (테섭 전용, 12/3). '지급 보류'였던 의뢰를 서버가 이미 남기는 기록으로만 세어서 [받기] 가능하게 함.
--   집결(checkin)   : guild_attendance (서버 guild_checkin 이 KST 하루 1줄)
--   인재 소환(draw) : story_gacha_log 의 kind daily·ticket·special·ur_ticket (서버 뽑기 함수만 씀, 우편 카드 'shop' 은 제외)
--   PvP 승리        : pvp_events_v3 win (서버 재계산 검증 + pvp_sessions_v3 verified/settled)
--   탑 오르기       : battle_events_v2 mode='tower' win (서버 재계산 검증 정산, 소탕 포함)
--   카드 강화       : wallet_log reason='card_levelup' (서버 story_card_levelup, 골드·피 실제 차감한 줄만)
--   균열 토벌       : 기존 그대로 (_guildbattle_raid_count_v4)
--   3개 완료 보너스 : 오늘 일일 3개를 위 검증으로 받았을 때만 (guild_claims 'dq:...:v4' 3개)
--   주간 공동 의뢰  : 위 종류는 조직원별 기록 합계 (가입 이후 것만), 집결은 그 조직에 남긴 집결 기록
-- 계속 보류: 행동력 소모(stamina) · 균열 정리(phase, 주간) — 서버에 '쓴 행동력/소탕 횟수' 기록 테이블이 없음.
-- 예전 progress 카운터·guild_weekly_contrib 는 근거로 쓰지 않음 (보류 종류 화면 표시용으로만 남김).
-- 지급은 기존 _guild_reward_v4 (reward_claims + guild_claims 중복 방지) · guildbattle 잠금 그대로.
-- 화면용: guild_quests() 가 의뢰마다 verified / held / claimable 를 내려줌. guild_dots() 도 claimable 기준.
-- 선행: security_phase4_raid_guildwar.sql. 삭제 없음, create or replace 중심, 여러 번 실행해도 안전.
-- 운영 ONLY (htarwisgkkphutxxnuak). 테섭 금지(테섭은 supabase/guild_quest_claim_enable_staging.sql).
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: guild quest claim enable is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
  if to_regprocedure('public._guild_reward_v4(uuid,bigint,jsonb,text,text)') is null or to_regprocedure('public._guildbattle_raid_count_v4(uuid,bigint,date,date)') is null then
    raise exception 'STOP: install security_phase4_raid_guildwar.sql first';
  end if;
end $guard$;

-- 조회 속도용 (없으면 만들기만)
create index if not exists story_gacha_log_user_at on public.story_gacha_log (user_id, created_at);
create index if not exists pvp_events_v3_user_day on public.pvp_events_v3 (user_id, day);

-- 서버 기록으로 셀 수 있는 의뢰 종류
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
create or replace function public._guild_quest_daily_n_v5(p_event text, p_uid uuid, p_gid bigint, p_day date) returns bigint
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
  select public._guild_quest_user_count_v5(p_event, p_uid, case when p_event = 'checkin' then null else p_gid end, p_day, p_day, null) $$;

-- 주간 내 기여: 토벌·집결은 이 조직에 남은 기록, 나머지는 이 조직 가입 이후 기록
create or replace function public._guild_quest_mine_v5(p_event text, p_uid uuid, p_gid bigint, p_week date) returns bigint
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
  select case when p_event in ('raid','checkin') then public._guild_quest_user_count_v5(p_event, p_uid, p_gid, p_week, p_week + 6, null)
              when public._guild_quest_verified_v5(p_event) then public._guild_quest_user_count_v5(p_event, p_uid, p_gid, p_week, p_week + 6,
                (select gm.joined_at from public.guild_members gm where gm.user_id = p_uid and gm.guild_id = p_gid))
              else null end $$;

-- 주간 조직 합계: 토벌·집결은 조직 기록 전체, 나머지는 지금 조직원들의 가입 이후 기록 합
create or replace function public._guild_quest_guild_total_v5(p_event text, p_gid bigint, p_week date) returns bigint
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
  select case when p_event = 'raid' then public._guildbattle_raid_count_v4(null, p_gid, p_week, p_week + 6)
              when p_event = 'checkin' then (select count(*) from public.guild_attendance a where a.guild_id = p_gid and a.day between p_week and p_week + 6)
              when public._guild_quest_verified_v5(p_event) then (select coalesce(sum(public._guild_quest_user_count_v5(p_event, gm.user_id, p_gid, p_week, p_week + 6, gm.joined_at)), 0)::bigint
                from public.guild_members gm where gm.guild_id = p_gid)
              else null end $$;

-- 오늘 일일 의뢰 중 검증 지급(:v4)으로 받은 칸 수
create or replace function public._guild_quest_daily_paid_v5(p_uid uuid, p_day date) returns int
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
  select count(*)::int from public.guild_daily_quests dq
  where dq.user_id = p_uid and dq.day = p_day and dq.claimed_at is not null
    and exists (select 1 from public.guild_claims c where c.user_id = p_uid and c.ref = 'dq:' || p_day || ':' || dq.slot || ':v4') $$;

revoke all on function public._guild_quest_verified_v5(text), public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz),
  public._guild_quest_daily_n_v5(text,uuid,bigint,date), public._guild_quest_mine_v5(text,uuid,bigint,date),
  public._guild_quest_guild_total_v5(text,bigint,date), public._guild_quest_daily_paid_v5(uuid,date) from public, anon, authenticated;
do $acl$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function public._guild_quest_verified_v5(text), public._guild_quest_user_count_v5(text,uuid,bigint,date,date,timestamptz),
      public._guild_quest_daily_n_v5(text,uuid,bigint,date), public._guild_quest_mine_v5(text,uuid,bigint,date),
      public._guild_quest_guild_total_v5(text,bigint,date), public._guild_quest_daily_paid_v5(uuid,date) from service_role;
  end if;
end $acl$;

-- 일일 의뢰 보상 (p_slot 1~3) · 3개 완료 보너스 (p_slot = 0)
create or replace function public.guild_quest_claim(p_slot int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid := auth.uid(); m guild_members; q guild_daily_quests; p guild_quest_pool; r jsonb; d date := _guild_day();
begin
  perform _guildbattle_guard_v4(); perform pg_advisory_xact_lock(hashtext('guildbattle:v4'));
  select * into m from guild_members where user_id = u for update; if not found then raise exception 'not in guild'; end if;
  if p_slot = 0 then
    if exists (select 1 from guild_claims where user_id = u and ref in ('dqall:' || d, 'dqall:' || d || ':v4')) then raise exception 'already claimed'; end if;
    if _guild_quest_daily_paid_v5(u, d) < 3 then raise exception 'not reached'; end if;
    r := _guild_reward_v4(u, m.guild_id, _guild_daily_all_reward(), 'guild_daily', 'dqall:' || d);
    return guild_quests() || jsonb_build_object('got', _guild_daily_all_reward(), 'wallet', r->'wallet');
  end if;
  select * into q from guild_daily_quests where user_id = u and day = d and slot = p_slot for update;
  if not found then raise exception 'no quest'; end if;
  select * into p from guild_quest_pool where key = q.qkey;
  if not _guild_quest_verified_v5(p.event) then raise exception 'reward verification pending'; end if;
  if q.claimed_at is not null then raise exception 'already claimed'; end if;
  if coalesce(_guild_quest_daily_n_v5(p.event, u, m.guild_id, d), 0) < q.goal then raise exception 'not reached'; end if;
  r := _guild_reward_v4(u, m.guild_id, p.reward, 'guild_daily', 'dq:' || d || ':' || p_slot);
  update guild_daily_quests set claimed_at = now() where user_id = u and day = d and slot = p_slot;
  return guild_quests() || jsonb_build_object('got', p.reward, 'wallet', r->'wallet');
end $$;

-- 주간 공동 의뢰 보상 (p_tier = 50 | 100 | 150). 조직 합계 + 내 기여 1% 이상. 조직 세력은 조직당 한 번
create or replace function public.guild_weekly_claim(p_slot int, p_tier int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid := auth.uid(); m guild_members; q guild_weekly_quests; p guild_quest_pool; t jsonb; w date := _guild_week(); r jsonb;
begin
  perform _guildbattle_guard_v4(); perform pg_advisory_xact_lock(hashtext('guildbattle:v4'));
  select * into m from guild_members where user_id = u for update; if not found then raise exception 'not in guild'; end if;
  select * into q from guild_weekly_quests where guild_id = m.guild_id and week = w and slot = p_slot for update;
  if not found then raise exception 'no quest'; end if;
  select * into p from guild_quest_pool where key = q.qkey;
  if not _guild_quest_verified_v5(p.event) then raise exception 'reward verification pending'; end if;
  select x into t from jsonb_array_elements(_guild_weekly_tiers()) x where (x->>'tier')::int = p_tier; if t is null then raise exception 'bad tier'; end if;
  if exists (select 1 from guild_claims where user_id = u and ref in ('wq:' || w || ':' || p_slot || ':' || p_tier, 'wq:' || w || ':' || p_slot || ':' || p_tier || ':v4')) then raise exception 'already claimed'; end if;
  if coalesce(_guild_quest_guild_total_v5(p.event, m.guild_id, w), 0) * 100 < q.goal * p_tier then raise exception 'not reached'; end if;
  if coalesce(_guild_quest_mine_v5(p.event, u, m.guild_id, w), 0) < ceil(q.goal * _guild_weekly_min_pct()) then raise exception 'contribution too low'; end if;
  r := _guild_reward_v4(u, m.guild_id, t->'reward', 'guild_weekly', 'wq:' || w || ':' || p_slot || ':' || p_tier);
  perform _guild_exp(m.guild_id, null, (t->>'exp')::int, 'weekly_quest', 'wq:v4:' || w || ':' || p_slot || ':' || p_tier);
  return guild_quests() || jsonb_build_object('got', t->'reward', 'wallet', r->'wallet');
end $$;
revoke all on function public.guild_quest_claim(int), public.guild_weekly_claim(int,int) from public, anon;
grant execute on function public.guild_quest_claim(int), public.guild_weekly_claim(int,int) to authenticated;

-- 의뢰 상태. 의뢰마다 verified(서버 기록으로 셈) · held(아직 보류) · claimable(지금 받을 수 있음)
create or replace function public.guild_quests() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare uid uuid := auth.uid(); m guild_members; d date := _guild_day(); w date := _guild_week(); minp numeric := _guild_weekly_min_pct();
  dq jsonb; wq jsonb; paid int; all_c boolean;
begin
  m := _guild_me(uid);
  if m.user_id is null then raise exception 'not in guild'; end if;
  perform _guild_roll_daily(uid); perform _guild_roll_weekly(m.guild_id);
  select jsonb_agg(jsonb_build_object('slot', q.slot, 'key', q.qkey, 'label', p.label, 'icon', p.icon, 'event', p.event, 'goal', q.goal,
           'progress', case when x.ok then least(x.n, q.goal) else q.progress end,
           'verified', x.ok, 'held', not x.ok, 'claimable', x.ok and q.claimed_at is null and x.n >= q.goal,
           'reward', p.reward, 'claimed', q.claimed_at is not null) order by q.slot)
    into dq
    from guild_daily_quests q join guild_quest_pool p on p.key = q.qkey
    cross join lateral (select _guild_quest_verified_v5(p.event) ok,
                               case when _guild_quest_verified_v5(p.event) then coalesce(_guild_quest_daily_n_v5(p.event, uid, m.guild_id, d), 0) else 0 end n) x
   where q.user_id = uid and q.day = d;
  paid := _guild_quest_daily_paid_v5(uid, d);
  all_c := exists (select 1 from guild_claims where user_id = uid and ref in ('dqall:' || d, 'dqall:' || d || ':v4'));
  select jsonb_agg(jsonb_build_object('slot', q.slot, 'key', q.qkey, 'label', p.label, 'icon', p.icon, 'event', p.event, 'goal', q.goal,
           'progress', x.tot, 'mine', x.mine, 'min', ceil(q.goal * minp)::int,
           'verified', x.ok, 'held', not x.ok,
           'tiers', (select jsonb_agg(tt.t || jsonb_build_object('reached', y.rch, 'claimed', y.clm,
                                       'claimable', x.ok and y.rch and not y.clm and x.mine >= ceil(q.goal * minp)) order by tt.i)
                       from jsonb_array_elements(_guild_weekly_tiers()) with ordinality tt(t, i)
                       cross join lateral (select x.tot * 100 >= q.goal * (tt.t->>'tier')::int rch,
                                                  exists (select 1 from guild_claims c where c.user_id = uid
                                                          and c.ref in ('wq:' || w || ':' || q.slot || ':' || (tt.t->>'tier'), 'wq:' || w || ':' || q.slot || ':' || (tt.t->>'tier') || ':v4')) clm) y),
           'top', case when x.ok then
                    (select coalesce(jsonb_agg(jsonb_build_object('name', z.nm, 'amount', z.amt) order by z.amt desc), '[]'::jsonb)
                       from (select coalesce(pr.nickname, '조직원') nm, _guild_quest_mine_v5(p.event, gm.user_id, m.guild_id, w) amt
                               from guild_members gm left join profiles pr on pr.id = gm.user_id where gm.guild_id = m.guild_id
                              order by 2 desc nulls last limit 5) z where z.amt > 0)
                  else (select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(pr.nickname, '조직원'), 'amount', c.amount) order by c.amount desc), '[]'::jsonb)
                          from (select * from guild_weekly_contrib c2 where c2.guild_id = q.guild_id and c2.week = w and c2.slot = q.slot order by amount desc limit 5) c
                          left join profiles pr on pr.id = c.user_id) end)
         order by q.slot)
    into wq
    from guild_weekly_quests q join guild_quest_pool p on p.key = q.qkey
    cross join lateral (select _guild_quest_verified_v5(p.event) ok,
                               case when _guild_quest_verified_v5(p.event) then coalesce(_guild_quest_guild_total_v5(p.event, m.guild_id, w), 0) else q.progress end tot,
                               case when _guild_quest_verified_v5(p.event) then coalesce(_guild_quest_mine_v5(p.event, uid, m.guild_id, w), 0)
                                    else coalesce((select amount from guild_weekly_contrib c where c.guild_id = q.guild_id and c.week = w and c.slot = q.slot and c.user_id = uid), 0) end mine) x
   where q.guild_id = m.guild_id and q.week = w;
  return jsonb_build_object('ok', true, 'day', d, 'week', w, 'week_end', ((w + 7)::timestamp at time zone 'Asia/Seoul'),
    'daily', dq,
    'reroll_left', case when exists (select 1 from guild_daily_quests where user_id = uid and day = d and rerolled) then 0 else 1 end,
    'all_reward', _guild_daily_all_reward(), 'all_claimed', all_c, 'all_paid', paid, 'all_claimable', paid >= 3 and not all_c,
    'weekly', wq);
end $$;
revoke all on function public.guild_quests() from public, anon;
grant execute on function public.guild_quests() to authenticated;

-- 조직 홈 빨간 점: 의뢰는 서버가 '받을 수 있음' 으로 판단한 것만
create or replace function public.guild_dots() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare rl jsonb; qs jsonb;
begin
  if (_guild_me(auth.uid())).user_id is null then return jsonb_build_object('ok', true, 'rally', false, 'quest', false); end if;
  rl := guild_rally(); qs := guild_quests();
  return jsonb_build_object('ok', true,
    'rally', not (rl->>'checked')::boolean or exists (select 1 from jsonb_array_elements(rl->'tiers') t where (t->>'reached')::boolean and not (t->>'claimed')::boolean)
             or ((rl->>'week_claimable')::boolean and not (rl->>'week_claimed')::boolean),
    'quest', coalesce((qs->>'all_claimable')::boolean, false)
             or exists (select 1 from jsonb_array_elements(coalesce(qs->'daily', '[]'::jsonb)) x where coalesce((x->>'claimable')::boolean, false))
             or exists (select 1 from jsonb_array_elements(coalesce(qs->'weekly', '[]'::jsonb)) x, jsonb_array_elements(coalesce(x->'tiers', '[]'::jsonb)) t
                        where coalesce((t->>'claimable')::boolean, false)));
end $$;
revoke all on function public.guild_dots() from public, anon;
grant execute on function public.guild_dots() to authenticated;
commit;
-- 확인: supabase/production/20261205/22_guild_quest_claim_check_production.sql (ok = true 면 정상)
