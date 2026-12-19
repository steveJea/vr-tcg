#!/usr/bin/env python3
"""증표 소환 개편 (12/5 형님 시트 「증표뽑기」): 프리미엄 증표 소환 · 스페셜 증표 소환(픽업).
- 등급별 [조각 10개 / 완제] 확률 (아래 RATES). 같은 등급 안에서는 증표마다 같은 확률.
- 풀: 범용 59종 + 전용 증표(MR 제외, 조각도 안 나옴). 전용 증표 등급 = 정의된 등급.
- 천장 (인재 소환과 같은 방식): UR 완제 없이 50회째 = UR 완제 확정. 스페셜은 대상 아닌 UR 완제 2번 뒤 다음 UR 완제 = 대상 (세 번째 UR, 최대 150회).
- 스페셜 대상 UR = 인재 스페셜 소환 픽업(special_banners 의 최신 active 배너 pickup_id)의 전용 증표 → 픽업이 바뀌면 따라감.
- 완제 중복: 성급(형님 설계 예정) 전까지 sigil_dups 에 개수로만 쌓음 (변환 없음).
- 가격: 증표 소환권 1장 = 심연석 150 (소환권이 없으면 그 자리에서 심연석으로 교환해 소환). 인재 프리미엄/스페셜 소환권도 같은 교환.
- 상점: 프리미엄/스페셜 증표 소환권 10·25·45 (11,000 · 33,000 · 66,000원) · 심연석 상점 증표 소환권 150.
- 예전 10회 UR 이상 보장 · 50회 전용 조각 선택은 없앰. 일일 무료 1회는 프리미엄 확률로 1회.
출력: supabase/sigil_summon_staging.sql (+check) · shop-info.html 증표 확률 구간
사용: python3 tools/build_sigil_summon.py [--check]"""
import json, re, sys
G = '7703759698107299042'
src = open('js/sigil-v2.js', encoding='utf8').read()
V2 = json.loads(re.search(r'export const SIGIL_V2 = (\{.*\});', src).group(1))
GEN = json.loads(re.search(r'export const SIGIL_GEN = (\{.*\});', src).group(1))
GRADES = ['N', 'R', 'HR', 'SR', 'UR']
GNAME = {'N': 'NORMAL', 'R': 'RARE', 'HR': 'HIGH RARE', 'SR': 'SUPER RARE', 'UR': 'ULTRA RARE', 'TGT': '대상 UR'}
# (banner, grade, 조각 %, 완제 %) — 시트 그대로
RATES = {
    'prem': [('N', 0, 25), ('R', 0, 15), ('HR', 20, 10), ('SR', 17, 2), ('UR', 10, 1)],
    'spec': [('N', 0, 23), ('R', 0, 14), ('HR', 17, 9), ('SR', 15, 2), ('UR', 8, 1), ('TGT', 10, 1)],
}
for b, rows in RATES.items(): assert abs(sum(f + c for _, f, c in rows) - 100) < 1e-9, b
CFG = [('ss_frags', 10), ('ss_ceil', 50), ('ss_pick_after', 2), ('ss_gem', 150)]
POOL = [(g, 'gen', d['rarity']) for g, d in GEN.items()] + [(c, 'ex', d['rarity']) for c, d in V2.items() if d['rarity'] != 'MR']
assert all(r in GRADES for _, _, r in POOL)
CNT = {g: sum(1 for p in POOL if p[2] == g) for g in GRADES}
assert all(CNT.values()), CNT
PACKS = [('sprem_10', '프리미엄 증표 소환권 10', '월 3회', 11000, 3, 21, '{"sigil_tickets":10}'),
         ('sprem_25', '프리미엄 증표 소환권 25', '월 3회', 33000, 3, 22, '{"sigil_tickets":25}'),
         ('sprem_45', '프리미엄 증표 소환권 45', '월 2회', 66000, 2, 23, '{"sigil_tickets":45}'),
         ('sspec_10', '스페셜 증표 소환권 10', '월 3회', 11000, 3, 24, '{"sigil_sp_tickets":10}'),
         ('sspec_25', '스페셜 증표 소환권 25', '월 3회', 33000, 3, 25, '{"sigil_sp_tickets":25}'),
         ('sspec_45', '스페셜 증표 소환권 45', '월 2회', 66000, 2, 26, '{"sigil_sp_tickets":45}')]
GEMS = [('gem_sprem_ticket', '프리미엄 증표 소환권', 150, '{"sigil_tickets":1}', 4), ('gem_sspec_ticket', '스페셜 증표 소환권', 150, '{"sigil_sp_tickets":1}', 5)]

def vals(rows): return ',\n'.join('  ' + r for r in rows)
rate_rows = [f"('{b}', '{g}', '{k}', {p})" for b, rows in RATES.items() for g, f, c in rows for k, p in (('frag', f), ('full', c))]
rate_keys = ', '.join(f"('{b}', '{g}', '{k}')" for b, rows in RATES.items() for g, f, c in rows for k in ('frag', 'full'))
pool_v = vals(f"('{i}', '{k}', '{r}')" for i, k, r in POOL)
pool_ids = ', '.join(f"'{i}'" for i, _, _ in POOL)

SQL = f"""-- =====================================================================
-- 증표 소환 개편 (staging, 12/5 형님 시트 「증표뽑기」): 프리미엄 증표 소환 · 스페셜 증표 소환(픽업)
-- 확률 (조각 10개 / 완제): 프리미엄 N 0/25 · R 0/15 · HR 20/10 · SR 17/2 · UR 10/1
--                         스페셜 N 0/23 · R 0/14 · HR 17/9 · SR 15/2 · UR(대상 제외) 8/1 · 대상 UR 10/1
-- 풀: 범용 {len(GEN)}종 + 전용 증표 {sum(1 for p in POOL if p[1] == 'ex')}종 (전용 MR 은 조각도 안 나옴). 같은 등급 안에서는 같은 확률.
-- 천장 (인재 소환과 같은 방식): UR 완제 없이 49회 → 50회째 UR 완제 확정 (어떤 UR 완제든 나오면 다시 0부터).
-- 스페셜: 대상 아닌 UR 완제가 2번 나온 뒤 다음 UR 완제 = 대상 (세 번째 UR = 최대 150회째). 픽업 배너별 기록.
-- 대상 UR = 인재 스페셜 소환 픽업(special_banners 최신 active 배너)의 전용 증표. 픽업이 바뀌면 자동으로 따라감.
-- 완제 중복 = sigil_dups 에 개수만 쌓음 (성급 나오면 사용). 소환권 1장 = 심연석 150 (없으면 그 자리에서 교환 소환).
-- 인재 프리미엄/스페셜 소환권도 심연석 150 / 1,500 으로 그 자리에서 교환 (summon_ticket_exchange).
-- 상점: 프리미엄/스페셜 증표 소환권 10·25·45 (11,000·33,000·66,000원, 테스트 지급 · 우편) · 심연석 상점 증표 소환권 150.
-- 예전 10회 UR 이상 보장 · 50회 전용 조각 선택은 없앰. 일일 무료 1회 = 프리미엄 확률 1회.
-- 선행: sigil_gacha_staging.sql · sigil_gen59_staging.sql · special_summon_staging.sql · shop_v2_staging.sql.
-- 지우는 것 없음 (예전 뽑기 표는 그대로 두고 안 씀). 여러 번 실행해도 안전.
-- STAGING ONLY. 생성: python3 tools/build_sigil_summon.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sigil summon staging only; production forbidden';
  end if;
  if to_regclass('public.sigil_gacha_state') is null or to_regclass('public.sigil_gen_defs') is null then raise exception 'STOP: run sigil_gacha_staging.sql · sigil_gen59_staging.sql first'; end if;
  if not exists (select 1 from public.sigil_gen_defs where gid = 'gs01') then raise exception 'STOP: run sigil_gen59_staging.sql first'; end if;
  if to_regclass('public.special_banners') is null or to_regclass('public.special_wallet') is null then raise exception 'STOP: run special_summon_staging.sql first'; end if;
  if to_regclass('public.shop_products') is null or to_regclass('public.shop_gem_items') is null or to_regprocedure('public._shop_mail_payload(jsonb)') is null
     or to_regprocedure('public.mail_msg_claim(bigint)') is null then raise exception 'STOP: run shop_v2_staging.sql first'; end if;
end $guard$;

-- 1) 표 -----------------------------------------------------------------------
alter table public.sigil_gacha_state add column if not exists sp_tickets int not null default 0;   -- 스페셜 증표 소환권 (tickets = 프리미엄 증표 소환권)
alter table public.sigil_gacha_state add column if not exists p_cnt int not null default 0;        -- 프리미엄: UR 완제 없이 뽑은 횟수 (천장)
create table if not exists public.sigil_spec_pity (   -- 스페셜: 인재 스페셜 소환(special_pity)과 같은 방식, 픽업 배너별
  user_id uuid not null references auth.users(id) on delete cascade, banner_id text not null,
  misses int not null default 0 check (misses >= 0),    -- UR 완제 없이 뽑은 횟수
  off_urs int not null default 0 check (off_urs >= 0),  -- 대상 아닌 UR 완제 수 (대상 나오면 0)
  primary key (user_id, banner_id));
do $ck$ begin
  alter table public.sigil_gacha_state drop constraint if exists sigil_gacha_state_sp_tickets_check;
  alter table public.sigil_gacha_state add constraint sigil_gacha_state_sp_tickets_check check (sp_tickets >= 0);
end $ck$;
create table if not exists public.sigil_summon_rates (
  banner text not null check (banner in ('prem', 'spec')), grade text not null check (grade in ('N', 'R', 'HR', 'SR', 'UR', 'TGT')),
  kind text not null check (kind in ('frag', 'full')), pct numeric not null check (pct >= 0), primary key (banner, grade, kind));
create table if not exists public.sigil_summon_pool (item text primary key, kind text not null check (kind in ('ex', 'gen')), rarity text not null check (rarity in ('N', 'R', 'HR', 'SR', 'UR')));
create table if not exists public.sigil_dups (     -- 완제 중복 (성급 재료로 보관)
  user_id uuid not null references auth.users(id) on delete cascade, kind text not null check (kind in ('ex', 'gen')), item text not null,
  n int not null default 0 check (n >= 0), primary key (user_id, kind, item));
insert into public.sigil_gacha_config (key, v) values
{vals(f"('{k}', {v})" for k, v in CFG)}
on conflict (key) do update set v = excluded.v;
insert into public.sigil_summon_rates (banner, grade, kind, pct) values
{vals(rate_rows)}
on conflict (banner, grade, kind) do update set pct = excluded.pct;
delete from public.sigil_summon_rates r where (r.banner, r.grade, r.kind) not in ({rate_keys});
insert into public.sigil_summon_pool (item, kind, rarity) values
{pool_v}
on conflict (item) do update set kind = excluded.kind, rarity = excluded.rarity;
delete from public.sigil_summon_pool where item not in ({pool_ids});
do $rls$ declare t text; begin
  alter table public.sigil_spec_pity enable row level security;
  revoke all on public.sigil_spec_pity from public, anon, authenticated;
  grant select on public.sigil_spec_pity to authenticated;
  drop policy if exists sigil_spec_pity_own on public.sigil_spec_pity;
  create policy sigil_spec_pity_own on public.sigil_spec_pity for select to authenticated using (user_id = auth.uid());
  foreach t in array array['sigil_summon_rates', 'sigil_summon_pool'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
  end loop;
  alter table public.sigil_dups enable row level security;
  revoke all on public.sigil_dups from public, anon, authenticated;
  grant select on public.sigil_dups to authenticated;
  drop policy if exists sigil_dups_own on public.sigil_dups;
  create policy sigil_dups_own on public.sigil_dups for select to authenticated using (user_id = auth.uid());
end $rls$;

-- 2) 내부 ---------------------------------------------------------------------
-- 스페셜 대상 UR: 인재 스페셜 소환 최신 active 배너의 픽업 인재 → 그 전용 증표 (MR·증표 없음이면 null = 스페셜 증표 소환 닫힘)
create or replace function public._ssum_target() returns text language sql stable security definer set search_path = public as $$
  select p.item from (select pickup_id from special_banners where active order by starts_at desc, id limit 1) b
  join sigil_summon_pool p on p.item = b.pickup_id and p.kind = 'ex' and p.rarity = 'UR' $$;
create or replace function public._ssum_banner() returns text language sql stable security definer set search_path = public as $$
  select id from special_banners where active order by starts_at desc, id limit 1 $$;
-- 완제 지급: 아직 없으면 LV1(plus 0)로 만들어 줌 (모아 둔 조각 그대로), 이미 있으면 중복 개수 +1. 반환 = 중복 여부
create or replace function public._ssum_full(p_uid uuid, p_kind text, p_id text) returns boolean language plpgsql security definer set search_path = public as $$
declare cur int; had boolean;
begin
  if p_kind = 'gen' then
    select plus, true into cur, had from player_gsigils where user_id = p_uid and gid = p_id for update;
    if cur is null then
      insert into player_gsigils (user_id, gid, plus, frags) values (p_uid, p_id, 0, 0) on conflict (user_id, gid) do update set plus = 0;
      return false;
    end if;
  else
    select plus, true into cur, had from player_sigils where user_id = p_uid and card_id = p_id for update;
    if cur is null then
      insert into player_sigils (user_id, card_id, plus, frags) values (p_uid, p_id, 0, 0) on conflict (user_id, card_id) do update set plus = 0;
      return false;
    end if;
  end if;
  insert into sigil_dups (user_id, kind, item, n) values (p_uid, p_kind, p_id, 1) on conflict (user_id, kind, item) do update set n = sigil_dups.n + 1;
  return true;
end $$;
-- p_n 번 소환 (p_banner = 'prem' | 'spec'). 반환 = 결과 배열
-- 천장은 인재 소환과 같은 방식: 'UR' = UR 완제(대상 포함).
--  프리미엄: UR 완제 없이 49회 → 50회째 랜덤 UR 완제 (어떤 UR 완제든 나오면 0부터)
--  스페셜(special_summon_draw 와 같음): UR 완제 없이 49회 → 50회째 UR 완제 확정 (대상:그 외 = 평소 완제 비율),
--   대상 아닌 UR 완제가 ss_pick_after(2)번 나온 뒤 다음 UR 완제는 대상 (= 세 번째 UR, 최대 150회째)
create or replace function public._ssum_roll(p_uid uuid, p_banner text, p_n int) returns jsonb language plpgsql security definer set search_path = public as $$
declare s sigil_gacha_state := _sgacha_state(p_uid); lim int := _sgacha_cfg('ss_ceil')::int; after int := _sgacha_cfg('ss_pick_after')::int;
  fr int := _sgacha_cfg('ss_frags')::int; tgt text; bid text; m int; o int := 0;
  res jsonb := '[]'::jsonb; gr text; isfull boolean; why text; r numeric; acc numeric; tot numeric; wt numeric; wo numeric; x record; it record; dup boolean;
begin
  if p_banner = 'spec' then
    tgt := _ssum_target(); bid := _ssum_banner(); if tgt is null then raise exception 'special closed'; end if;
    insert into sigil_spec_pity (user_id, banner_id) values (p_uid, bid) on conflict do nothing;
    select misses, off_urs into m, o from sigil_spec_pity where user_id = p_uid and banner_id = bid for update;
  else m := s.p_cnt; end if;
  select sum(z.pct) into tot from sigil_summon_rates z where z.banner = p_banner;
  select coalesce(sum(z.pct) filter (where z.grade = 'TGT'), 0), coalesce(sum(z.pct) filter (where z.grade = 'UR'), 0) into wt, wo
    from sigil_summon_rates z where z.banner = p_banner and z.kind = 'full';
  for i in 1..p_n loop
    why := null;
    r := random() * tot; acc := 0;
    for x in select z.grade g, z.kind k, z.pct from sigil_summon_rates z where z.banner = p_banner and z.pct > 0
        order by array_position(array['N', 'R', 'HR', 'SR', 'UR', 'TGT'], z.grade), z.kind loop
      gr := x.g; isfull := x.k = 'full'; acc := acc + x.pct; if r < acc then exit; end if;
    end loop;
    if m >= lim - 1 then   -- 천장: 이번은 UR 완제
      why := 'ur_pity';
      if not (isfull and gr in ('UR', 'TGT')) then
        isfull := true; gr := case when p_banner = 'spec' and wt + wo > 0 and random() * (wt + wo) < wt then 'TGT' else 'UR' end;
      end if;
    end if;
    if p_banner = 'spec' and isfull and gr = 'UR' and o >= after then gr := 'TGT'; why := 'pickup'; end if;   -- 대상 확정
    if gr = 'TGT' then select q.item, q.kind, q.rarity into it from sigil_summon_pool q where q.item = tgt;
    else select q.item, q.kind, q.rarity into it from sigil_summon_pool q where q.rarity = gr and q.item is distinct from tgt order by random() limit 1;
    end if;
    if isfull then dup := _ssum_full(p_uid, it.kind, it.item); else perform _sgacha_give(p_uid, it.kind, it.item, fr); dup := false; end if;
    if isfull and gr in ('UR', 'TGT') then m := 0; if gr = 'TGT' then o := 0; else o := o + 1; end if; else m := m + 1; end if;
    res := res || jsonb_build_array(jsonb_build_object('id', it.item, 'kind', it.kind, 'rarity', it.rarity, 'full', isfull, 'n', case when isfull then 1 else fr end,
      'dup', dup, 'ceil', why is not null, 'why', why, 'tgt', gr = 'TGT'));
  end loop;
  if p_banner = 'spec' then update sigil_spec_pity set misses = m, off_urs = o where user_id = p_uid and banner_id = bid;
  else update sigil_gacha_state set p_cnt = m where user_id = p_uid; end if;
  update sigil_gacha_state set pulls = pulls + p_n where user_id = p_uid;
  return res;
end $$;
create or replace function public._ssum_json(p_uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tickets', coalesce(s.tickets, 0), 'sp_tickets', coalesce(s.sp_tickets, 0), 'pulls', coalesce(s.pulls, 0),
    'p_cnt', coalesce(s.p_cnt, 0),
    's_cnt', coalesce((select misses from sigil_spec_pity sp where sp.user_id = p_uid and sp.banner_id = _ssum_banner()), 0),
    's_off', coalesce((select off_urs from sigil_spec_pity sp where sp.user_id = p_uid and sp.banner_id = _ssum_banner()), 0),
    'free_ready', s.free_day is distinct from _gem_day() and exists (select 1 from daily_progress dp where dp.user_id = p_uid and dp.day = _gem_day() and dp.claimed ? 'all'))
  from (select 1) x left join sigil_gacha_state s on s.user_id = p_uid $$;
revoke all on function public._ssum_target(), public._ssum_banner(), public._ssum_full(uuid, text, text), public._ssum_roll(uuid, text, int), public._ssum_json(uuid) from public, anon, authenticated;

-- 3) 공개 RPC -----------------------------------------------------------------
create or replace function public.ssum_status() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); tgt text := _ssum_target();
begin
  if uid is null then raise exception 'login required'; end if;
  return jsonb_build_object('ok', true,
    'cfg', (select jsonb_object_agg(key, v) from sigil_gacha_config where key like 'ss\\_%'),
    'target', case when tgt is null then null else jsonb_build_object('id', tgt, 'banner', _ssum_banner(), 'name', (select name from sigil_defs where card_id = tgt)) end,
    'rates', (select jsonb_agg(jsonb_build_object('banner', banner, 'grade', grade, 'kind', kind, 'pct', pct)
        order by banner, array_position(array['N', 'R', 'HR', 'SR', 'UR', 'TGT'], grade), kind) from sigil_summon_rates),
    'pool', (select jsonb_agg(jsonb_build_object('id', item, 'kind', kind, 'rarity', rarity) order by item) from sigil_summon_pool),
    'dups', (select coalesce(jsonb_object_agg(item, n), '{{}}'::jsonb) from sigil_dups where user_id = uid and n > 0)
  ) || _ssum_json(uid);
end $$;
-- 소환: p_banner 'prem' | 'spec' · p_n 1 | 10 · p_mode 'ticket' (증표 소환권) | 'gem' (모자란 소환권을 심연석 150×장 으로 그 자리 교환)
create or replace function public.ssum_pull(p_banner text, p_n int, p_mode text default 'ticket') returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s sigil_gacha_state; price int := 0; have int; res jsonb; w jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_banner not in ('prem', 'spec') or p_n not in (1, 10) or p_mode not in ('gem', 'ticket') then raise exception 'invalid request'; end if;
  perform pg_advisory_xact_lock(hashtext('gem:' || uid::text)); perform pg_advisory_xact_lock(hashtext('sgacha:' || uid::text));
  if p_banner = 'spec' and _ssum_target() is null then raise exception 'special closed'; end if;
  s := _sgacha_state(uid);
  if p_mode = 'ticket' then
    if (case when p_banner = 'prem' then s.tickets else s.sp_tickets end) < p_n then raise exception 'not enough ticket'; end if;
    if p_banner = 'prem' then update sigil_gacha_state set tickets = tickets - p_n where user_id = uid;
    else update sigil_gacha_state set sp_tickets = sp_tickets - p_n where user_id = uid; end if;
  else   -- 가진 소환권을 먼저 쓰고 모자란 장수만 심연석으로 교환
    have := least(p_n, case when p_banner = 'prem' then s.tickets else s.sp_tickets end);
    if p_banner = 'prem' then update sigil_gacha_state set tickets = tickets - have where user_id = uid;
    else update sigil_gacha_state set sp_tickets = sp_tickets - have where user_id = uid; end if;
    price := _sgacha_cfg('ss_gem')::int * (p_n - have);
    if price > 0 then w := _gem_spend(uid, price, 'sgacha:' || p_banner, jsonb_build_object('n', p_n - have)); end if;   -- 부족하면 'not enough gem'
  end if;
  res := _ssum_roll(uid, p_banner, p_n);
  insert into sigil_gacha_log (user_id, mode, pulls, spent, results) values (uid, p_banner || ':' || p_mode, p_n, price, res);
  return jsonb_build_object('ok', true, 'results', res, 'gem', w) || _ssum_json(uid);
end $$;
-- 예전 화면 호환: sgacha_pull = 프리미엄 증표 소환
create or replace function public.sgacha_pull(p_n int, p_mode text default 'gem') returns jsonb language plpgsql security definer set search_path = public as $$
begin return public.ssum_pull('prem', p_n, p_mode); end $$;
-- 무료 1회: 오늘 일일 미션 '모두 완료'를 받았을 때 하루 1번, 프리미엄 확률 1회 (천장 카운트 포함)
create or replace function public.sgacha_free() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s sigil_gacha_state; res jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  perform pg_advisory_xact_lock(hashtext('sgacha:' || uid::text));
  s := _sgacha_state(uid);
  if s.free_day = _gem_day() then raise exception 'already claimed'; end if;
  if not exists (select 1 from daily_progress dp where dp.user_id = uid and dp.day = _gem_day() and dp.claimed ? 'all') then raise exception 'not done'; end if;
  update sigil_gacha_state set free_day = _gem_day() where user_id = uid;
  res := _ssum_roll(uid, 'prem', 1);
  insert into sigil_gacha_log (user_id, mode, pulls, spent, results) values (uid, 'free', 1, 0, res);
  return jsonb_build_object('ok', true, 'results', res) || _ssum_json(uid);
end $$;
-- 예전 50회 전용 조각 선택: 없앰
create or replace function public.sgacha_pity_claim(p_card text) returns jsonb language plpgsql security definer set search_path = public as $$
begin raise exception 'removed'; end $$;
-- 인재 소환권 그 자리 교환: p_kind 'premium' (프리미엄 소환권) | 'special' (스페셜 소환권), p_n 1..10 장 × 심연석 150
create or replace function public.summon_ticket_exchange(p_kind text, p_n int) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); price int; w jsonb; t int;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_kind not in ('premium', 'special') or p_n is null or p_n < 1 or p_n > 10 then raise exception 'invalid request'; end if;
  perform pg_advisory_xact_lock(hashtext('gem:' || uid::text));
  price := _sgacha_cfg('ss_gem')::int * p_n;
  w := _gem_spend(uid, price, 'swap:' || p_kind, jsonb_build_object('n', p_n));
  if p_kind = 'premium' then
    insert into story_gacha (user_id, last_draw) values (uid, _gem_day() - 1) on conflict (user_id) do nothing;
    update story_gacha set tickets = tickets + p_n, updated_at = now() where user_id = uid returning tickets into t;
  else
    insert into special_wallet (user_id) values (uid) on conflict (user_id) do nothing;
    update special_wallet set tickets = tickets + p_n where user_id = uid returning tickets into t;
  end if;
  return jsonb_build_object('ok', true, 'kind', p_kind, 'n', p_n, 'spent', price, 'tickets', t, 'gem', w);
end $$;
revoke all on function public.ssum_status(), public.ssum_pull(text, int, text), public.sgacha_pull(int, text), public.sgacha_free(), public.sgacha_pity_claim(text), public.summon_ticket_exchange(text, int) from public, anon;
grant execute on function public.ssum_status(), public.ssum_pull(text, int, text), public.sgacha_pull(int, text), public.sgacha_free(), public.sgacha_pity_claim(text), public.summon_ticket_exchange(text, int) to authenticated;

-- 4) 상점: 증표 소환권 패키지 (원화, 테스트 지급 · 우편) · 심연석 상점 증표 소환권 ------------------
insert into public.shop_products (sku, tab, name, blurb, price_krw, month_max, acct_max, sort, reward, payment_sku) values
{vals(f"('{s}', 'pack', '{n}', '{b}', {p}, {m}, null, {o}, '{r}', null)" for s, n, b, p, m, o, r in PACKS)}
on conflict (sku) do update set tab = excluded.tab, name = excluded.name, blurb = excluded.blurb, price_krw = excluded.price_krw,
  month_max = excluded.month_max, acct_max = excluded.acct_max, sort = excluded.sort, active = true, reward = excluded.reward, payment_sku = excluded.payment_sku;
insert into public.shop_gem_items (sku, name, price_gem, reward, max_qty, sort) values
{vals(f"('{s}', '{n}', {p}, '{r}', 99, {o})" for s, n, p, r, o in GEMS)}
on conflict (sku) do update set name = excluded.name, price_gem = excluded.price_gem, reward = excluded.reward, max_qty = excluded.max_qty, sort = excluded.sort, active = true;
-- 우편 첨부 추가: sigil_tickets (프리미엄 증표 소환권) · sigil_sp_tickets (스페셜 증표 소환권). 나머지는 shop_v2 와 같음
create or replace function public._shop_mail_payload(d jsonb) returns jsonb language sql immutable set search_path=pg_catalog,public as $$
 select jsonb_strip_nulls(jsonb_build_object(
  'gem', nullif(coalesce((d->>'gem_free')::int,0),0),
  'gem_paid', nullif(coalesce((d->>'gem_paid')::int,0),0),
  'tickets', nullif(coalesce((d->>'tickets')::int,0),0),
  'special_tickets', nullif(coalesce((d->>'special_tickets')::int,0),0),
  'sigil_tickets', nullif(coalesce((d->>'sigil_tickets')::int,0),0),
  'sigil_sp_tickets', nullif(coalesce((d->>'sigil_sp_tickets')::int,0),0),
  'stamina', nullif(coalesce((d->>'stamina')::int,0),0),
  'drink', nullif(coalesce((d->>'drink')::int,0),0),
  'drink_bound', nullif(coalesce((d->>'drink_bound')::int,0),0),
  'card', nullif(d->>'card',''),
  'gear', nullif(d->>'gear',''),
  'cur', nullif(jsonb_strip_nulls(jsonb_build_object('gold',nullif(coalesce((d->>'gold')::int,0),0),'blood',nullif(coalesce((d->>'blood')::int,0),0),'shard',nullif(coalesce((d->>'shard')::int,0),0))),'{{}}'::jsonb)))
$$;
-- 우편 받기 래퍼 (한 번만 감쌈): 원래 받기 + 증표 소환권
do $wrap$
declare cur text;
begin
  select prosrc into cur from pg_proc where oid = to_regprocedure('public.mail_msg_claim(bigint)');
  if position('-- sigil-ticket-wrapper' in cur) = 0 then
    if to_regprocedure('public._mail_msg_claim_base_sigil_v1(bigint)') is not null then drop function public._mail_msg_claim_base_sigil_v1(bigint); end if;
    alter function public.mail_msg_claim(bigint) rename to _mail_msg_claim_base_sigil_v1;
    revoke all on function public._mail_msg_claim_base_sigil_v1(bigint) from public, anon, authenticated;
  end if;
end $wrap$;
create or replace function public.mail_msg_claim(p_id bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare uid uuid := auth.uid(); ml player_mail; p jsonb; r jsonb; got jsonb; a int; b int;
begin
 -- sigil-ticket-wrapper
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||uid::text));
 select * into ml from player_mail where id=p_id and user_id=uid and claimed_at is null and expires_at>now() for update;
 p := coalesce(ml.payload, '{{}}'::jsonb);
 r := public._mail_msg_claim_base_sigil_v1(p_id);
 if not coalesce((r->>'ok')::boolean,false) or ml.id is null then return r; end if;
 a := greatest(coalesce((p->>'sigil_tickets')::int, 0), 0); b := greatest(coalesce((p->>'sigil_sp_tickets')::int, 0), 0);
 if a > 0 or b > 0 then
  insert into sigil_gacha_state (user_id) values (uid) on conflict (user_id) do nothing;
  update sigil_gacha_state set tickets = tickets + a, sp_tickets = sp_tickets + b where user_id = uid;
  got := coalesce(r->'got','{{}}'::jsonb);
  if a > 0 then got := got || jsonb_build_object('sigil_tickets', a); end if;
  if b > 0 then got := got || jsonb_build_object('sigil_sp_tickets', b); end if;
  r := r || jsonb_build_object('got', got);
 end if;
 return r;
end $$;
revoke all on function public.mail_msg_claim(bigint) from public, anon;
grant execute on function public.mail_msg_claim(bigint) to authenticated;
-- 우편함 '모두 받기': shop_v2 와 같고 합계에 증표 소환권 추가
create or replace function public.mail_claim_all() returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare uid uuid := auth.uid(); m record; r jsonb; k text; x jsonb; tot jsonb := '{{}}'::jsonb; cur jsonb := '{{}}'::jsonb; n int := 0; skip int := 0; gear int := 0; cards int := 0; w jsonb;
begin
 -- shop-v2 · sigil tickets
 if uid is null then raise exception 'login required'; end if;
 perform public._mail_sync(uid);
 for m in select id from player_mail where user_id=uid and kind='msg' and claimed_at is null and expires_at>now() and payload<>'{{}}'::jsonb order by id limit 200 loop
  r := public.mail_msg_claim(m.id);
  if not coalesce((r->>'ok')::boolean,false) then skip := skip+1; continue; end if;
  n := n+1; if r ? 'wallet' and r->'wallet' <> 'null'::jsonb then w := r->'wallet'; end if;
  for k, x in select key, value from jsonb_each(coalesce(r->'got','{{}}'::jsonb)) loop
   if k in ('gem','gem_paid','tickets','ur_tickets','special_tickets','sigil_tickets','sigil_sp_tickets','stamina','drink','drink_bound') then tot := tot || jsonb_build_object(k, coalesce((tot->>k)::int,0) + (x#>>'{{}}')::int);
   elsif k='cur' then select cur || coalesce(jsonb_object_agg(e.key, coalesce((cur->>e.key)::bigint,0) + (e.value#>>'{{}}')::bigint),'{{}}'::jsonb) into cur from jsonb_each(x) e;
   elsif k='gear_id' then gear := gear+1;
   elsif k='card' then cards := cards+1; end if;
  end loop;
 end loop;
 if cur <> '{{}}'::jsonb then tot := tot || jsonb_build_object('cur', cur); end if;
 if gear > 0 then tot := tot || jsonb_build_object('gear', gear); end if;
 if cards > 0 then tot := tot || jsonb_build_object('cards', cards); end if;
 return jsonb_build_object('ok', true, 'claimed', n, 'skipped', skip, 'got', tot, 'wallet', w);
end $$;
revoke all on function public.mail_claim_all() from public, anon;
grant execute on function public.mail_claim_all() to authenticated;
commit;
"""
CHECK = f"""-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select count(*) from public.sigil_summon_pool) = {len(POOL)}
  and not exists (select 1 from public.sigil_summon_pool where rarity = 'MR')
  and (select sum(pct) from public.sigil_summon_rates where banner = 'prem') = 100
  and (select sum(pct) from public.sigil_summon_rates where banner = 'spec') = 100
  and (select count(*) from public.shop_products where sku in ({', '.join(f"'{p[0]}'" for p in PACKS)}) and active) = {len(PACKS)}
  and (select count(*) from public.shop_gem_items where sku in ({', '.join(f"'{g[0]}'" for g in GEMS)}) and active) = {len(GEMS)}
  and to_regprocedure('public.ssum_pull(text,integer,text)') is not null
  and to_regprocedure('public.summon_ticket_exchange(text,integer)') is not null
  and to_regprocedure('public._mail_msg_claim_base_sigil_v1(bigint)') is not null
) as ok;
"""
# shop-info.html 확률 공개 구간
def tbl(b):
    rows = ''.join(f'<tr><td>{GNAME[g]}</td><td>{f:g}%</td><td>{c:g}%</td><td>{CNT["UR"] - 1 if (b == "spec" and g == "UR") else (1 if g == "TGT" else CNT[g])}종</td></tr>' for g, f, c in RATES[b])
    return f'<table><thead><tr><th>등급</th><th>조각 10개</th><th>완제</th><th>종류</th></tr></thead><tbody>{rows}</tbody></table>'
SHOP = f"""    <!-- sigil-gacha-rates:start (생성: python3 tools/build_sigil_summon.py) -->
      <h3>증표 소환 확률</h3>
      <p>증표 소환권 1장 = 1회 (소환권이 없으면 심연석 150개 = 1회). 같은 등급 안에서는 증표마다 같은 확률입니다. 전용 MR 증표는 나오지 않습니다.</p>
      <h4>프리미엄 증표 소환</h4>
      {tbl('prem')}
      <p>천장: UR 완제 없이 50회째 소환은 랜덤 UR 완제 확정(UR 완제가 나오면 다시 0부터).</p>
      <h4>스페셜 증표 소환</h4>
      {tbl('spec')}
      <p>대상 UR = 현재 스페셜 소환 픽업 인재의 전용 증표. 천장: UR 완제 없이 50회째 소환은 UR 완제 확정(대상·그 외는 평소 완제 비율). 대상 아닌 UR 완제가 2번 나오면 다음 UR 완제는 대상 UR(세 번째 UR, 최대 150회째).</p>
      <p>이미 가진 증표의 완제가 나오면 중복으로 보관됩니다. 일일 미션을 모두 완료한 날에는 프리미엄 증표 소환 1회가 무료입니다(천장 횟수 포함).</p>
    <!-- sigil-gacha-rates:end -->"""
OUT = {'supabase/sigil_summon_staging.sql': SQL, 'supabase/sigil_summon_check_staging.sql': CHECK}
page = open('shop-info.html', encoding='utf8').read()
m = re.search(r'    <!-- sigil-gacha-rates:start.*?<!-- sigil-gacha-rates:end -->', page, re.S)
newpage = page.replace(m.group(0), SHOP)
if '--check' in sys.argv:
    bad = [f for f, s in OUT.items() if open(f, encoding='utf8').read() != s] + (['shop-info.html'] if newpage != page else [])
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sigil_summon.py')
else:
    for f, s in OUT.items(): open(f, 'w', encoding='utf8').write(s)
    open('shop-info.html', 'w', encoding='utf8').write(newpage)
print('sigil summon:', len(POOL), 'pool', CNT)
