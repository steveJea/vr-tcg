-- =====================================================================
-- 증표 뽑기 (staging, 12/4): 1회 = 증표 조각 10개 · 심연석 300 / 10회 2,700 / 증표 뽑기권 1장 = 1회.
-- 확률 (12/5 임시): 범용 N 30% · R 22.5% · HR 15% · SR 10% · UR 5% · 전용 SR/UR 15% (보유 인재가 있으면 그 중에서) · 전용 MR 2.5%.
-- 천장: UR 이상이 안 나온 채 9회 지나면 10회째 UR 이상 확정 · 누적 50회마다 전용 증표 1종 선택 + 조각 50개.
-- 무료: 일일 미션 '모두 완료'를 받은 날 무료 1회 (조각 5개, 누적 횟수에 포함).
-- 같이 하는 것: 스토리 보스 소탕 조각 드롭을 전용 40종 전체로 (15%, 하루 3개) · 범용 조각 교환(3:1) · 조직/PvP 상점 주간 범용 조각 선택.
-- 선행: sigil_v2_staging.sql (범용 증표 표). 삭제 없음. 여러 번 실행해도 안전. 확률·가격은 아래 표가 기준 (shop-info.html 과 같게).
-- STAGING ONLY. 생성: python3 tools/build_sigil_gacha.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil gacha staging only; production forbidden';
  end if;
  if to_regclass('public.sigil_gen_defs') is null then raise exception 'STOP: run sigil_v2_staging.sql first'; end if;
end $guard$;

-- 1) 표 -----------------------------------------------------------------------
create table if not exists public.sigil_gacha_config (key text primary key, v numeric not null);
create table if not exists public.sigil_gacha_cat (cat text primary key, ord int not null, pct numeric not null check (pct > 0), forced_w numeric not null default 0, label text not null);
create table if not exists public.sigil_gacha_pool (cat text not null references public.sigil_gacha_cat(cat), item text not null, kind text not null check (kind in ('ex', 'gen')),
  rarity text not null check (rarity in ('N', 'R', 'HR', 'SR', 'UR', 'MR')), primary key (cat, item));
create table if not exists public.sigil_gacha_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tickets int not null default 0 check (tickets >= 0),     -- 증표 뽑기권
  pulls int not null default 0,                            -- 누적 뽑기 횟수 (무료 포함)
  since_ur int not null default 0,                         -- UR 이상 이후 뽑은 횟수 (천장)
  pity_claimed int not null default 0,                     -- 50회 선택 받은 횟수
  free_day date                                            -- 무료 뽑기 받은 날 (KST)
);
create table if not exists public.sigil_gacha_log (
  id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null, pulls int not null, spent int not null default 0, results jsonb not null, created_at timestamptz not null default now()
);
create index if not exists sigil_gacha_log_user on public.sigil_gacha_log (user_id, id desc);
insert into public.sigil_gacha_config (key, v) values
  ('price_1', 300),
  ('price_10', 2700),
  ('frags', 10),
  ('free_frags', 5),
  ('pity_ur', 10),
  ('pity_pick', 50),
  ('pick_frags', 50)
on conflict (key) do update set v = excluded.v;
-- 확률 표 (범용 N·R·HR·SR·UR · 전용). 표에 없는 예전 구간·항목(범용 MR 등)은 지움
alter table public.sigil_gacha_pool drop constraint if exists sigil_gacha_pool_rarity_check;
alter table public.sigil_gacha_pool add constraint sigil_gacha_pool_rarity_check check (rarity in ('N', 'R', 'HR', 'SR', 'UR', 'MR'));
insert into public.sigil_gacha_cat (cat, ord, pct, forced_w, label) values
  ('gen_n', 1, 30, 0, '범용 N'),
  ('gen_r', 2, 22.5, 0, '범용 R'),
  ('gen_hr', 3, 15, 0, '범용 HR'),
  ('gen_sr', 4, 10, 0, '범용 SR'),
  ('gen_ur', 5, 5, 30, '범용 UR'),
  ('ex', 6, 15, 15, '전용 SR·UR'),
  ('mr_ex', 7, 2.5, 2.5, '전용 MR')
on conflict (cat) do update set ord = excluded.ord, pct = excluded.pct, forced_w = excluded.forced_w, label = excluded.label;
delete from public.sigil_gacha_pool p where not exists (select 1 from (values ('gen_n', 'gs01'), ('gen_n', 'gs02'), ('gen_n', 'gs03'), ('gen_n', 'gs04'), ('gen_n', 'gs05'), ('gen_n', 'gs06'), ('gen_n', 'gs07'), ('gen_n', 'gs08'), ('gen_n', 'gs09'), ('gen_n', 'gs10'), ('gen_n', 'gs11'), ('gen_r', 'gs12'), ('gen_r', 'gs13'), ('gen_r', 'gs14'), ('gen_r', 'gs15'), ('gen_r', 'gs16'), ('gen_r', 'gs17'), ('gen_r', 'gs18'), ('gen_r', 'gs19'), ('gen_r', 'gs20'), ('gen_r', 'gs21'), ('gen_hr', 'gs22'), ('gen_hr', 'gs23'), ('gen_hr', 'gs24'), ('gen_hr', 'gs25'), ('gen_hr', 'gs26'), ('gen_hr', 'gs27'), ('gen_hr', 'gs28'), ('gen_hr', 'gs29'), ('gen_hr', 'gs30'), ('gen_hr', 'gs31'), ('gen_hr', 'gs32'), ('gen_sr', 'gs33'), ('gen_sr', 'gs34'), ('gen_sr', 'gs35'), ('gen_sr', 'gs36'), ('gen_sr', 'gs37'), ('gen_sr', 'gs38'), ('gen_sr', 'gs39'), ('gen_sr', 'gs40'), ('gen_sr', 'gs41'), ('gen_sr', 'gs42'), ('gen_sr', 'gs43'), ('gen_ur', 'gs44'), ('gen_ur', 'gs45'), ('gen_ur', 'gs46'), ('gen_ur', 'gs47'), ('gen_ur', 'gs48'), ('gen_ur', 'gs49'), ('gen_ur', 'gs50'), ('gen_ur', 'gs51'), ('gen_ur', 'gs52'), ('gen_ur', 'gs53'), ('gen_ur', 'gs54'), ('gen_ur', 'gs55'), ('gen_ur', 'gs56'), ('gen_ur', 'gs57'), ('gen_ur', 'gs58'), ('gen_ur', 'gs59'), ('ex', '10118'), ('ex', '10415'), ('ex', '10325'), ('ex', '10051'), ('ex', '10053'), ('ex', '10054'), ('ex', '10058'), ('ex', '10176'), ('ex', '10291'), ('ex', '10304'), ('ex', '10312'), ('ex', '10322'), ('ex', '10323'), ('ex', '10324'), ('ex', '10331'), ('ex', '10358'), ('ex', '10359'), ('ex', '10435'), ('ex', '10440'), ('ex', '10513'), ('ex', '10522'), ('ex', '10524'), ('ex', '10525'), ('ex', '10527'), ('ex', '10528'), ('mr_ex', '10062'), ('mr_ex', '10311'), ('mr_ex', '10060'), ('mr_ex', '10326'), ('mr_ex', '10546'), ('ex', '10383'), ('ex', '10013'), ('ex', '10317'), ('ex', '10045'), ('ex', '10108'), ('ex', '10189'), ('ex', '10465'), ('ex', '10200'), ('ex', '10186'), ('ex', '10321')) v(cat, item) where v.cat = p.cat and v.item = p.item);
delete from public.sigil_gacha_cat c where c.cat not in ('gen_n', 'gen_r', 'gen_hr', 'gen_sr', 'gen_ur', 'ex', 'mr_ex');
insert into public.sigil_gacha_pool (cat, item, kind, rarity) values
  ('gen_n', 'gs01', 'gen', 'N'),
  ('gen_n', 'gs02', 'gen', 'N'),
  ('gen_n', 'gs03', 'gen', 'N'),
  ('gen_n', 'gs04', 'gen', 'N'),
  ('gen_n', 'gs05', 'gen', 'N'),
  ('gen_n', 'gs06', 'gen', 'N'),
  ('gen_n', 'gs07', 'gen', 'N'),
  ('gen_n', 'gs08', 'gen', 'N'),
  ('gen_n', 'gs09', 'gen', 'N'),
  ('gen_n', 'gs10', 'gen', 'N'),
  ('gen_n', 'gs11', 'gen', 'N'),
  ('gen_r', 'gs12', 'gen', 'R'),
  ('gen_r', 'gs13', 'gen', 'R'),
  ('gen_r', 'gs14', 'gen', 'R'),
  ('gen_r', 'gs15', 'gen', 'R'),
  ('gen_r', 'gs16', 'gen', 'R'),
  ('gen_r', 'gs17', 'gen', 'R'),
  ('gen_r', 'gs18', 'gen', 'R'),
  ('gen_r', 'gs19', 'gen', 'R'),
  ('gen_r', 'gs20', 'gen', 'R'),
  ('gen_r', 'gs21', 'gen', 'R'),
  ('gen_hr', 'gs22', 'gen', 'HR'),
  ('gen_hr', 'gs23', 'gen', 'HR'),
  ('gen_hr', 'gs24', 'gen', 'HR'),
  ('gen_hr', 'gs25', 'gen', 'HR'),
  ('gen_hr', 'gs26', 'gen', 'HR'),
  ('gen_hr', 'gs27', 'gen', 'HR'),
  ('gen_hr', 'gs28', 'gen', 'HR'),
  ('gen_hr', 'gs29', 'gen', 'HR'),
  ('gen_hr', 'gs30', 'gen', 'HR'),
  ('gen_hr', 'gs31', 'gen', 'HR'),
  ('gen_hr', 'gs32', 'gen', 'HR'),
  ('gen_sr', 'gs33', 'gen', 'SR'),
  ('gen_sr', 'gs34', 'gen', 'SR'),
  ('gen_sr', 'gs35', 'gen', 'SR'),
  ('gen_sr', 'gs36', 'gen', 'SR'),
  ('gen_sr', 'gs37', 'gen', 'SR'),
  ('gen_sr', 'gs38', 'gen', 'SR'),
  ('gen_sr', 'gs39', 'gen', 'SR'),
  ('gen_sr', 'gs40', 'gen', 'SR'),
  ('gen_sr', 'gs41', 'gen', 'SR'),
  ('gen_sr', 'gs42', 'gen', 'SR'),
  ('gen_sr', 'gs43', 'gen', 'SR'),
  ('gen_ur', 'gs44', 'gen', 'UR'),
  ('gen_ur', 'gs45', 'gen', 'UR'),
  ('gen_ur', 'gs46', 'gen', 'UR'),
  ('gen_ur', 'gs47', 'gen', 'UR'),
  ('gen_ur', 'gs48', 'gen', 'UR'),
  ('gen_ur', 'gs49', 'gen', 'UR'),
  ('gen_ur', 'gs50', 'gen', 'UR'),
  ('gen_ur', 'gs51', 'gen', 'UR'),
  ('gen_ur', 'gs52', 'gen', 'UR'),
  ('gen_ur', 'gs53', 'gen', 'UR'),
  ('gen_ur', 'gs54', 'gen', 'UR'),
  ('gen_ur', 'gs55', 'gen', 'UR'),
  ('gen_ur', 'gs56', 'gen', 'UR'),
  ('gen_ur', 'gs57', 'gen', 'UR'),
  ('gen_ur', 'gs58', 'gen', 'UR'),
  ('gen_ur', 'gs59', 'gen', 'UR'),
  ('ex', '10118', 'ex', 'SR'),
  ('ex', '10415', 'ex', 'SR'),
  ('ex', '10325', 'ex', 'UR'),
  ('ex', '10051', 'ex', 'UR'),
  ('ex', '10053', 'ex', 'UR'),
  ('ex', '10054', 'ex', 'UR'),
  ('ex', '10058', 'ex', 'UR'),
  ('ex', '10176', 'ex', 'UR'),
  ('ex', '10291', 'ex', 'UR'),
  ('ex', '10304', 'ex', 'UR'),
  ('ex', '10312', 'ex', 'UR'),
  ('ex', '10322', 'ex', 'UR'),
  ('ex', '10323', 'ex', 'UR'),
  ('ex', '10324', 'ex', 'UR'),
  ('ex', '10331', 'ex', 'UR'),
  ('ex', '10358', 'ex', 'UR'),
  ('ex', '10359', 'ex', 'UR'),
  ('ex', '10435', 'ex', 'UR'),
  ('ex', '10440', 'ex', 'UR'),
  ('ex', '10513', 'ex', 'UR'),
  ('ex', '10522', 'ex', 'UR'),
  ('ex', '10524', 'ex', 'UR'),
  ('ex', '10525', 'ex', 'UR'),
  ('ex', '10527', 'ex', 'UR'),
  ('ex', '10528', 'ex', 'UR'),
  ('mr_ex', '10062', 'ex', 'MR'),
  ('mr_ex', '10311', 'ex', 'MR'),
  ('mr_ex', '10060', 'ex', 'MR'),
  ('mr_ex', '10326', 'ex', 'MR'),
  ('mr_ex', '10546', 'ex', 'MR'),
  ('ex', '10383', 'ex', 'SR'),
  ('ex', '10013', 'ex', 'SR'),
  ('ex', '10317', 'ex', 'SR'),
  ('ex', '10045', 'ex', 'SR'),
  ('ex', '10108', 'ex', 'SR'),
  ('ex', '10189', 'ex', 'SR'),
  ('ex', '10465', 'ex', 'SR'),
  ('ex', '10200', 'ex', 'SR'),
  ('ex', '10186', 'ex', 'SR'),
  ('ex', '10321', 'ex', 'SR')
on conflict (cat, item) do update set kind = excluded.kind, rarity = excluded.rarity;
do $rls$ declare t text; begin
  foreach t in array array['sigil_gacha_config', 'sigil_gacha_cat', 'sigil_gacha_pool'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
  end loop;
  foreach t in array array['sigil_gacha_state', 'sigil_gacha_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t || '_own', t);
  end loop;
end $rls$;

-- 획득처 표시: 전용 40종 모두 '증표 뽑기' · '스토리 보스 소탕'
do $src$ begin
  alter table public.sigil_sources drop constraint if exists sigil_sources_source_check;
  alter table public.sigil_sources add constraint sigil_sources_source_check check (source in ('story_boss', 'raid_select', 'guild_shop', 'pvp_shop', 'event', 'exchange', 'gacha'));
end $src$;
insert into public.sigil_sources (card_id, source)
  select c, s from unnest(array['10118', '10415', '10325', '10051', '10053', '10054', '10058', '10176', '10291', '10304', '10312', '10322', '10323', '10324', '10331', '10358', '10359', '10435', '10440', '10513', '10522', '10524', '10525', '10527', '10528', '10062', '10311', '10060', '10326', '10546', '10383', '10013', '10317', '10045', '10108', '10189', '10465', '10200', '10186', '10321']) c, unnest(array['gacha', 'story_boss']) s
  where exists (select 1 from public.sigil_defs d where d.card_id = c)
on conflict do nothing;

-- 2) 내부 ---------------------------------------------------------------------
create or replace function public._sgacha_cfg(p_key text) returns numeric language sql stable set search_path = public as $$ select v from sigil_gacha_config where key = p_key $$;
create or replace function public._sgacha_owned(p_uid uuid) returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct o->>'id'), '{}'::text[]) from story_progress sp, jsonb_array_elements(case when jsonb_typeof(sp.data->'owned') = 'array' then sp.data->'owned' else '[]'::jsonb end) o
  where sp.user_id = p_uid $$;
-- 한 번 뽑기: 종류 추첨 → 그 안에서 1종. 전용은 보유 인재가 있으면 그 중에서만. p_forced = UR 이상 확정 (천장)
create or replace function public._sgacha_pick(p_owned text[], p_forced boolean) returns jsonb language plpgsql volatile set search_path = public as $$
declare c record; tot numeric; r numeric; acc numeric := 0; pick text; it record; has_own boolean;
begin
  select sum(case when p_forced then forced_w else pct end) into tot from sigil_gacha_cat where (not p_forced) or forced_w > 0;
  r := random() * tot;
  for c in select cat, case when p_forced then forced_w else pct end w from sigil_gacha_cat where (not p_forced) or forced_w > 0 order by ord loop
    pick := c.cat; acc := acc + c.w; if r < acc then exit; end if;
  end loop;
  select exists (select 1 from sigil_gacha_pool p where p.cat = pick and p.kind = 'ex' and p.item = any(p_owned) and (not p_forced or p.rarity in ('UR', 'MR'))) into has_own;
  select p.item, p.kind, p.rarity into it from sigil_gacha_pool p
    where p.cat = pick and (not p_forced or p.rarity in ('UR', 'MR')) and (not has_own or (p.kind = 'ex' and p.item = any(p_owned)))
    order by random() limit 1;
  return jsonb_build_object('id', it.item, 'kind', it.kind, 'rarity', it.rarity, 'cat', pick);
end $$;
create or replace function public._sgacha_state(p_uid uuid) returns public.sigil_gacha_state language plpgsql security definer set search_path = public as $$
declare s sigil_gacha_state;
begin
  insert into sigil_gacha_state (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into s from sigil_gacha_state where user_id = p_uid for update;
  return s;
end $$;
create or replace function public._sgacha_give(p_uid uuid, p_kind text, p_id text, p_n int) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'gen' then
    insert into player_gsigils (user_id, gid, plus, frags) values (p_uid, p_id, null, p_n) on conflict (user_id, gid) do update set frags = player_gsigils.frags + p_n;
  else
    insert into player_sigils (user_id, card_id, plus, frags) values (p_uid, p_id, null, p_n) on conflict (user_id, card_id) do update set frags = player_sigils.frags + p_n;
  end if;
end $$;
-- p_n 번 뽑아 조각 지급. 천장·누적 횟수는 상태 표에 반영
create or replace function public._sgacha_roll(p_uid uuid, p_n int, p_each int) returns jsonb language plpgsql security definer set search_path = public as $$
declare s sigil_gacha_state := _sgacha_state(p_uid); owned text[] := _sgacha_owned(p_uid); pity int := _sgacha_cfg('pity_ur')::int;
  res jsonb := '[]'::jsonb; r jsonb; since int := s.since_ur;
begin
  for i in 1..p_n loop
    r := _sgacha_pick(owned, since >= pity - 1);
    since := case when r->>'rarity' in ('UR', 'MR') then 0 else since + 1 end;
    perform _sgacha_give(p_uid, r->>'kind', r->>'id', p_each);
    res := res || jsonb_build_array(jsonb_build_object('id', r->>'id', 'kind', r->>'kind', 'rarity', r->>'rarity', 'n', p_each));
  end loop;
  update sigil_gacha_state set pulls = pulls + p_n, since_ur = since where user_id = p_uid;
  return res;
end $$;
create or replace function public._sgacha_json(p_uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tickets', coalesce(s.tickets, 0), 'pulls', coalesce(s.pulls, 0), 'since_ur', coalesce(s.since_ur, 0),
    'pity_ready', greatest(0, coalesce(s.pulls, 0) / _sgacha_cfg('pity_pick')::int - coalesce(s.pity_claimed, 0)),
    'free_ready', s.free_day is distinct from _gem_day() and exists (select 1 from daily_progress dp where dp.user_id = p_uid and dp.day = _gem_day() and dp.claimed ? 'all'))
  from (select 1) x left join sigil_gacha_state s on s.user_id = p_uid $$;
revoke all on function public._sgacha_cfg(text), public._sgacha_owned(uuid), public._sgacha_pick(text[], boolean), public._sgacha_state(uuid),
  public._sgacha_give(uuid, text, text, int), public._sgacha_roll(uuid, int, int), public._sgacha_json(uuid) from public, anon, authenticated;

-- 3) 공개 RPC -----------------------------------------------------------------
create or replace function public.sgacha_status() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  return jsonb_build_object('ok', true,
    'cfg', (select jsonb_object_agg(key, v) from sigil_gacha_config),
    'rates', (select jsonb_agg(jsonb_build_object('cat', c.cat, 'pct', c.pct, 'forced_w', c.forced_w, 'label', c.label,
        'items', (select jsonb_agg(jsonb_build_object('id', p.item, 'kind', p.kind, 'rarity', p.rarity) order by p.item) from sigil_gacha_pool p where p.cat = c.cat)) order by c.ord) from sigil_gacha_cat c)
  ) || _sgacha_json(uid);
end $$;

-- 뽑기: p_n 은 1 또는 10 · p_mode = 'gem' (심연석) | 'ticket' (증표 뽑기권)
create or replace function public.sgacha_pull(p_n int, p_mode text default 'gem') returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); price int; s sigil_gacha_state; res jsonb; w jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_n not in (1, 10) or p_mode not in ('gem', 'ticket') then raise exception 'invalid request'; end if;
  perform pg_advisory_xact_lock(hashtext('gem:' || uid::text)); perform pg_advisory_xact_lock(hashtext('sgacha:' || uid::text));
  s := _sgacha_state(uid);
  if p_mode = 'ticket' then
    if s.tickets < p_n then raise exception 'not enough ticket'; end if;
    update sigil_gacha_state set tickets = tickets - p_n where user_id = uid;
    price := 0;
  else
    price := _sgacha_cfg(case when p_n = 10 then 'price_10' else 'price_1' end)::int;
    w := _gem_spend(uid, price, 'sgacha', jsonb_build_object('n', p_n));   -- 부족하면 'not enough gem'
  end if;
  res := _sgacha_roll(uid, p_n, _sgacha_cfg('frags')::int);
  insert into sigil_gacha_log (user_id, mode, pulls, spent, results) values (uid, p_mode, p_n, price, res);
  return jsonb_build_object('ok', true, 'results', res, 'gem', w) || _sgacha_json(uid);
end $$;

-- 무료 1회: 오늘 일일 미션 '모두 완료'를 받았을 때 하루 1번 (조각 5개)
create or replace function public.sgacha_free() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s sigil_gacha_state; res jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  perform pg_advisory_xact_lock(hashtext('sgacha:' || uid::text));
  s := _sgacha_state(uid);
  if s.free_day = _gem_day() then raise exception 'already claimed'; end if;
  if not exists (select 1 from daily_progress dp where dp.user_id = uid and dp.day = _gem_day() and dp.claimed ? 'all') then raise exception 'not done'; end if;
  update sigil_gacha_state set free_day = _gem_day() where user_id = uid;
  res := _sgacha_roll(uid, 1, _sgacha_cfg('free_frags')::int);
  insert into sigil_gacha_log (user_id, mode, pulls, spent, results) values (uid, 'free', 1, 0, res);
  return jsonb_build_object('ok', true, 'results', res) || _sgacha_json(uid);
end $$;

-- 누적 50회마다: 전용 증표 1종을 골라 조각 50개
create or replace function public.sgacha_pity_claim(p_card text) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s sigil_gacha_state; n int := _sgacha_cfg('pick_frags')::int;
begin
  if uid is null then raise exception 'login required'; end if;
  perform pg_advisory_xact_lock(hashtext('sgacha:' || uid::text));
  if not exists (select 1 from sigil_gacha_pool where kind = 'ex' and item = p_card) then raise exception 'invalid item'; end if;
  s := _sgacha_state(uid);
  if s.pulls / _sgacha_cfg('pity_pick')::int - s.pity_claimed < 1 then raise exception 'not ready'; end if;
  update sigil_gacha_state set pity_claimed = pity_claimed + 1 where user_id = uid;
  perform _sgacha_give(uid, 'ex', p_card, n);
  insert into sigil_gacha_log (user_id, mode, pulls, spent, results) values (uid, 'pity', 0, 0, jsonb_build_array(jsonb_build_object('id', p_card, 'kind', 'ex', 'n', n)));
  return jsonb_build_object('ok', true, 'card', p_card, 'n', n) || _sgacha_json(uid);
end $$;
revoke all on function public.sgacha_status(), public.sgacha_pull(int, text), public.sgacha_free(), public.sgacha_pity_claim(text) from public, anon;
grant execute on function public.sgacha_status(), public.sgacha_pull(int, text), public.sgacha_free(), public.sgacha_pity_claim(text) to authenticated;

-- 4) 조각 교환 (범용 조각도: 3:1) — gear_sigil.sql 의 sigil_exchange 그대로 + 범용 --------------
create or replace function public.sigil_exchange(p_from text, p_to text, p_n int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rate int := (select v from sigil_drop_config where key = 'exchange_rate'); f int;
  from_gen boolean := exists (select 1 from sigil_gen_defs where gid = p_from); to_gen boolean := exists (select 1 from sigil_gen_defs where gid = p_to);
begin
  if uid is null then raise exception 'login required'; end if;
  if p_n is null or p_n < 1 or p_n > 200 or p_from = p_to then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if not to_gen and not exists (select 1 from sigil_sources where card_id = p_to and source = 'exchange') then return jsonb_build_object('ok', false, 'reason', 'no exchange'); end if;
  if from_gen then
    update player_gsigils set frags = frags - rate * p_n where user_id = uid and gid = p_from and frags >= rate * p_n returning frags into f;
  else
    update player_sigils set frags = frags - rate * p_n where user_id = uid and card_id = p_from and frags >= rate * p_n returning frags into f;
  end if;
  if f is null then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', rate * p_n); end if;
  perform _sgacha_give(uid, case when to_gen then 'gen' else 'ex' end, p_to, p_n);
  return jsonb_build_object('ok', true, 'from', p_from, 'to', p_to, 'n', p_n, 'spent', rate * p_n);
end $$;

-- 선택 조각 우편: 범용 선택(pick = 'gen') 지원 — gear_sigil.sql 의 sigil_mail_claim 그대로 + 범용
create or replace function public.sigil_mail_claim(p_id bigint, p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ml player_mail; n int;
begin
  if uid is null then raise exception 'login required'; end if;
  select * into ml from player_mail where id = p_id and user_id = uid and claimed_at is null and expires_at > now() and kind = 'sigil_frag' for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not found'); end if;
  n := (ml.payload->>'n')::int;
  if coalesce(ml.payload->>'pick', 'raid_select') = 'gen' then
    if not exists (select 1 from sigil_gen_defs where gid = p_card) then return jsonb_build_object('ok', false, 'reason', 'not selectable'); end if;
    perform _sgacha_give(uid, 'gen', p_card, n);
  else
    if not exists (select 1 from sigil_sources where card_id = p_card and source = coalesce(ml.payload->>'pick', 'raid_select')) then return jsonb_build_object('ok', false, 'reason', 'not selectable'); end if;
    perform _sgacha_give(uid, 'ex', p_card, n);
  end if;
  update player_mail set claimed_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'card', p_card, 'n', n);
end $$;
revoke all on function public.sigil_exchange(text, text, int), public.sigil_mail_claim(bigint, text) from public, anon;
grant execute on function public.sigil_exchange(text, text, int), public.sigil_mail_claim(bigint, text) to authenticated;

-- 5) 스토리 보스 소탕 드롭: 전용 40종 전체 (gear_sigil_story_off.sql 의 _sigil_story_roll 대체) ------------
-- 보스 페이즈 소탕 1회마다 15% 로 조각 1개 (보유 인재가 있으면 그 중에서), 하루 3개까지 (계정 전체). 다시 켬.
insert into public.sigil_drop_config (key, v) values ('story_boss_on', 1) on conflict (key) do update set v = 1;
create or replace function public._sigil_story_roll(p_uid uuid, p_chapter int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pct numeric := (select v from sigil_drop_config where key = 'story_boss_pct'); cap int := (select v from sigil_drop_config where key = 'story_boss_daily');
  dday date := (now() at time zone 'Asia/Seoul')::date; n int; owned text[]; card text;
begin
  if coalesce((select v from sigil_drop_config where key = 'story_boss_on'), 0) = 0 then return '[]'::jsonb; end if;
  select coalesce((select d.n from sigil_daily d where d.user_id = p_uid and d.card_id = '*' and d.day = dday), 0) into n;
  if n >= cap or random() * 100 >= pct then return '[]'::jsonb; end if;
  owned := _sgacha_owned(p_uid);
  select d.card_id into card from sigil_defs d where d.card_id = any(owned) order by random() limit 1;
  if card is null then select d.card_id into card from sigil_defs d order by random() limit 1; end if;
  insert into sigil_daily (user_id, card_id, day, n) values (p_uid, '*', dday, 1) on conflict (user_id, card_id, day) do update set n = sigil_daily.n + 1;
  perform _sigil_add(p_uid, card, 1, 'story_boss');
  return to_jsonb(array[card]);
end $$;
revoke all on function public._sigil_story_roll(uuid, int) from public, anon, authenticated;

-- 6) 상점 주간 범용 조각 선택 (임시 가격): 조직 상점(충성) · PvP 상점(혼). 우편함에서 범용 증표를 골라 받음 ------
insert into public.guild_shop (item, ord, price, gives, limit_kind, limit_n, min_level) values
  ('gsig_pick', 14, 450, '{"sigil":{"pick":"gen","n":3}}', 'week', 1, 1)
on conflict (item) do nothing;
insert into public.pvp_shop (item, ord, price, gives, limit_grp, limit_kind, limit_n) values
  ('gsig_pick', 6, 40, '{"sigil":{"pick":"gen","n":5}}', 'gsig_week', 'week', 1)
on conflict (item) do nothing;
commit;
