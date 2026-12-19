#!/usr/bin/env python3
"""증표 성장 (12/5 형님 시트 「증표_전반적인사항」 4~5 · 초안 탭 「증표_레벨재료_초안」).
- 조각 → 완제: N 50 · R 60 · HR 80 · SR 100 · UR 150 · MR 200 (이미 있으면 완제 중복 +1).
- 성급 1~6 = 스킬 LV1~6 (plus 0~5 그대로 = 예전 LV 그대로 같은 성급). 성급 올리기 = 완제 중복 1개 합성, 100%, 만렙 조건 없음.
- 증표 레벨 (스킬 LV 와 별개): 최대 N30 · R40 · HR50 · SR60 · UR80 · MR100. 레벨 보너스는 js/gear-core.js sigilLvBonus.
- 레벨업 재료: 골드 + 증표의 선혈, 20→21 · 40→41 · 60→61 · 80→81 은 증표의 각인도 (아래 COST 초안).
- 선혈·각인 드롭: 스토리 10장부터 (승리·소탕) · 탑 100층부터 (층 클리어). 전용 던전은 미정이라 없음.
출력: supabase/sigil_grow_staging.sql (+check) · data/sigil_level_cost_draft.csv (시트 초안 탭과 같은 값)
사용: python3 tools/build_sigil_grow.py [--check]"""
import json, re, sys
G = '7703759698107299042'
src = open('js/sigil-v2.js', encoding='utf8').read()
V2 = json.loads(re.search(r'export const SIGIL_V2 = (\{.*\});', src).group(1))
GEN = json.loads(re.search(r'export const SIGIL_GEN = (\{.*\});', src).group(1))
GRADES = ['N', 'R', 'HR', 'SR', 'UR', 'MR']
CRAFT = {'N': 50, 'R': 60, 'HR': 80, 'SR': 100, 'UR': 150, 'MR': 200}
LVMAX = {'N': 30, 'R': 40, 'HR': 50, 'SR': 60, 'UR': 80, 'MR': 100}
core = open('js/gear-core.js', encoding='utf8').read()
m = re.search(r'SIGIL_LV_MAX = \{([^}]*)\}', core).group(1)
assert {k: int(v) for k, v in re.findall(r'(\w+): (\d+)', m)} == LVMAX, 'gear-core.js SIGIL_LV_MAX 와 다름'
# 레벨업 비용 초안 (lv → lv+1): 높은 레벨일수록 가파르게
SEAL = {20: 1, 40: 3, 60: 6, 80: 10}
def gold(L): return int(round(1000 * 1.06 ** (L - 1), -2))
def blood(L): return int(round(3 * 1.055 ** (L - 1)))
COST = [(L, gold(L), blood(L), SEAL.get(L, 0)) for L in range(1, 100)]
# 드롭 초안: (source, 시작 장/층, 기본 선혈, +step, every 장/층마다, 보스 배수, 각인 %, 보스 각인 %)
DROP = [('story', 10, 2, 1, 3, 2, 2, 8), ('tower', 100, 3, 1, 20, 1, 5, 5)]
RAR = [('ex', c, d['rarity']) for c, d in V2.items()] + [('gen', g, d['rarity']) for g, d in GEN.items()]
assert all(r in GRADES for *_, r in RAR)

def tot(mx): return tuple(sum(x[i] for x in COST if x[0] < mx) for i in (1, 2, 3))
csv = ['레벨,골드,증표의 선혈,증표의 각인,누적 골드,누적 선혈,누적 각인']
cg = cb = cs = 0
for L, g, b, s in COST:
    cg += g; cb += b; cs += s
    csv.append(f'{L}→{L + 1},{g},{b},{s},{cg},{cb},{cs}')
csv.append('')
csv.append('등급,최대 레벨,완제 조각,골드 합계,선혈 합계,각인 합계')
for r in GRADES:
    g, b, s = tot(LVMAX[r]); csv.append(f'{r},{LVMAX[r]},{CRAFT[r]},{g},{b},{s}')
CSV = '\n'.join(csv) + '\n'

def vals(rows): return ',\n'.join('  ' + r for r in rows)
sql = f"""-- =====================================================================
-- 증표 성장 (staging, 12/5 형님 시트 「증표_전반적인사항」 4~5 · 재료 초안 탭 「증표_레벨재료_초안」)
-- 1) 조각 → 완제: N 50 · R 60 · HR 80 · SR 100 · UR 150 · MR 200. 이미 있는 증표면 완제 중복 +1 (sigil_dups).
-- 2) 성급 1~6 = 스킬 LV1~6. 지금 LV(plus) 그대로 같은 성급 (자료 변경 없음). 성급 올리기 = 완제 중복 1개, 100%.
-- 3) 증표 레벨 (스킬 LV 와 별개, 모두 LV1 에서 시작): 최대 N30 · R40 · HR50 · SR60 · UR80 · MR100.
--    재료 = 골드 + 증표의 선혈, 21·41·61·81 로 넘어갈 때 증표의 각인. 비용·드롭 = 초안 (표만 고치면 바뀜).
-- 4) 선혈·각인 드롭: 스토리 10장부터 (서버 검증 승리 · 소탕) · 탑 100층부터 (층 클리어). 전용 던전은 미정.
-- 5) 전투 스냅샷에 증표 레벨 추가 (sigLv · gsig.lv). 레벨 보너스는 전투 엔진(js/gear-core.js)이 계산.
-- 선행: sigil_summon_staging.sql · guild_quest_stamina_phase_log_staging.sql. 지우는 것 없음. 여러 번 실행해도 안전.
-- STAGING ONLY. 생성: python3 tools/build_sigil_grow.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: sigil grow staging only; production forbidden';
  end if;
  if to_regclass('public.sigil_dups') is null or to_regprocedure('public._ssum_full(uuid,text,text)') is null then raise exception 'STOP: run sigil_summon_staging.sql first'; end if;
  if to_regclass('public.player_gsigils') is null or to_regclass('public.player_sigils') is null then raise exception 'STOP: run sigil_v2_staging.sql first'; end if;
  if to_regclass('public.battle_events_v2') is null or to_regclass('public.battle_sessions_v2') is null or to_regclass('public.tower_progress') is null then raise exception 'STOP: battle v2 tables missing'; end if;
  if to_regprocedure('public._guild_quest_log_v5(uuid,text,text,integer,integer)') is null or to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is null then
    raise exception 'STOP: run guild_quest_stamina_phase_log_staging.sql first'; end if;
end $guard$;

-- 1) 표 -----------------------------------------------------------------------
create table if not exists public.sigil_grade (rarity text primary key check (rarity in ('N', 'R', 'HR', 'SR', 'UR', 'MR')),
  craft int not null check (craft > 0), lv_max int not null check (lv_max between 1 and 100));
create table if not exists public.sigil_level_cost (lv int primary key check (lv between 1 and 99),   -- lv → lv+1
  gold int not null check (gold >= 0), blood int not null check (blood >= 0), seal int not null default 0 check (seal >= 0));
create table if not exists public.sigil_mat_drop (source text primary key check (source in ('story', 'tower')),
  min_at int not null, base int not null, step int not null, every int not null check (every > 0), boss_mult int not null default 1,
  seal_pct numeric not null, seal_boss_pct numeric not null);
create table if not exists public.sigil_rarity (kind text not null check (kind in ('ex', 'gen')), item text not null,
  rarity text not null check (rarity in ('N', 'R', 'HR', 'SR', 'UR', 'MR')), primary key (kind, item));
create table if not exists public.sigil_mats (user_id uuid primary key references auth.users(id) on delete cascade,
  blood int not null default 0 check (blood >= 0), seal int not null default 0 check (seal >= 0), updated_at timestamptz not null default now());
create table if not exists public.sigil_mat_log (id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade, d_blood int not null, d_seal int not null,
  reason text not null, ref text unique, at timestamptz not null default now());
create index if not exists sigil_mat_log_user on public.sigil_mat_log (user_id, at desc);
alter table public.player_sigils add column if not exists lv int not null default 1;
alter table public.player_gsigils add column if not exists lv int not null default 1;
do $ck$ begin
  alter table public.player_sigils drop constraint if exists player_sigils_lv_check;
  alter table public.player_sigils add constraint player_sigils_lv_check check (lv between 1 and 100);
  alter table public.player_gsigils drop constraint if exists player_gsigils_lv_check;
  alter table public.player_gsigils add constraint player_gsigils_lv_check check (lv between 1 and 100);
end $ck$;

insert into public.sigil_grade (rarity, craft, lv_max) values
{vals(f"('{r}', {CRAFT[r]}, {LVMAX[r]})" for r in GRADES)}
on conflict (rarity) do update set craft = excluded.craft, lv_max = excluded.lv_max;
insert into public.sigil_level_cost (lv, gold, blood, seal) values
{vals(f"({L}, {g}, {b}, {s})" for L, g, b, s in COST)}
on conflict (lv) do update set gold = excluded.gold, blood = excluded.blood, seal = excluded.seal;
insert into public.sigil_mat_drop (source, min_at, base, step, every, boss_mult, seal_pct, seal_boss_pct) values
{vals(f"('{a}', {b}, {c}, {d}, {e}, {f}, {g}, {h})" for a, b, c, d, e, f, g, h in DROP)}
on conflict (source) do update set min_at = excluded.min_at, base = excluded.base, step = excluded.step, every = excluded.every,
  boss_mult = excluded.boss_mult, seal_pct = excluded.seal_pct, seal_boss_pct = excluded.seal_boss_pct;
insert into public.sigil_rarity (kind, item, rarity) values
{vals(f"('{k}', '{i}', '{r}')" for k, i, r in RAR)}
on conflict (kind, item) do update set rarity = excluded.rarity;
delete from public.sigil_rarity where (kind, item) not in ({', '.join(f"('{k}', '{i}')" for k, i, _ in RAR)});

do $rls$
declare t text;
begin
  foreach t in array array['sigil_grade', 'sigil_level_cost', 'sigil_mat_drop', 'sigil_rarity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
  end loop;
  alter table public.sigil_mats enable row level security;
  revoke all on public.sigil_mats from public, anon, authenticated;
  grant select on public.sigil_mats to authenticated;
  drop policy if exists sigil_mats_own on public.sigil_mats;
  create policy sigil_mats_own on public.sigil_mats for select to authenticated using (user_id = auth.uid());
  alter table public.sigil_mat_log enable row level security;
  revoke all on public.sigil_mat_log from public, anon, authenticated;
end $rls$;

-- 2) 내부 ---------------------------------------------------------------------
create or replace function public._sgrow_rar(p_kind text, p_id text) returns text language sql stable security definer set search_path = public as $$
  select rarity from sigil_rarity where kind = p_kind and item = p_id $$;
-- 선혈·각인 더하기/빼기 (모자라면 'not enough mats'). p_ref 가 같으면 한 번만
create or replace function public._sgrow_mats(p_uid uuid, p_blood int, p_seal int, p_reason text, p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r sigil_mats;
begin
  if p_uid is null then raise exception 'login required'; end if;
  if p_ref is not null and exists (select 1 from sigil_mat_log where ref = p_ref) then return null; end if;
  insert into sigil_mats (user_id) values (p_uid) on conflict do nothing;
  select * into r from sigil_mats where user_id = p_uid for update;
  if r.blood + coalesce(p_blood, 0) < 0 or r.seal + coalesce(p_seal, 0) < 0 then raise exception 'not enough mats'; end if;
  update sigil_mats set blood = blood + coalesce(p_blood, 0), seal = seal + coalesce(p_seal, 0), updated_at = now() where user_id = p_uid returning * into r;
  if coalesce(p_blood, 0) <> 0 or coalesce(p_seal, 0) <> 0 then
    insert into sigil_mat_log (user_id, d_blood, d_seal, reason, ref) values (p_uid, coalesce(p_blood, 0), coalesce(p_seal, 0), left(p_reason, 40), p_ref);
  end if;
  return jsonb_build_object('blood', r.blood, 'seal', r.seal);
end $$;
-- 드롭: p_at = 장(스토리) 또는 층(탑). 선혈 = (기본 + step × ((p_at - 시작) / every)) × 보스 배수 × 횟수, 각인 = 회차마다 확률
create or replace function public._sgrow_drop(p_uid uuid, p_src text, p_at int, p_boss boolean, p_runs int, p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d sigil_mat_drop; b int; s int := 0;
begin
  select * into d from sigil_mat_drop where source = p_src;
  if not found or p_at is null or p_at < d.min_at or coalesce(p_runs, 0) < 1 then return null; end if;
  b := (d.base + d.step * ((p_at - d.min_at) / d.every)) * (case when p_boss then d.boss_mult else 1 end) * p_runs;
  for i in 1 .. least(p_runs, 100) loop
    if random() * 100 < (case when p_boss then d.seal_boss_pct else d.seal_pct end) then s := s + 1; end if;
  end loop;
  perform _sgrow_mats(p_uid, b, s, p_src, p_ref);
  return jsonb_build_object('blood', b, 'seal', s);
end $$;
revoke all on function public._sgrow_rar(text, text), public._sgrow_mats(uuid, int, int, text, text), public._sgrow_drop(uuid, text, int, boolean, int, text) from public, anon, authenticated;

-- 3) 제작 (조각 → 완제) · 성급 ---------------------------------------------------
create or replace function public.sigil_craft(p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_sigils; rar text := _sgrow_rar('ex', p_card); need int; dup boolean;
begin
  if uid is null then raise exception 'login required'; end if;
  if rar is null or not exists (select 1 from sigil_defs where card_id = p_card) then return jsonb_build_object('ok', false, 'reason', 'no sigil'); end if;
  need := (select craft from sigil_grade where rarity = rar);
  select * into s from player_sigils where user_id = uid and card_id = p_card for update;
  if s.plus is null and not exists (select 1 from story_progress sp, jsonb_array_elements(case when jsonb_typeof(sp.data->'owned') = 'array' then sp.data->'owned' else '[]'::jsonb end) o
                 where sp.user_id = uid and o->>'id' = p_card) then return jsonb_build_object('ok', false, 'reason', 'card not owned'); end if;
  if coalesce(s.frags, 0) < need then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', need, 'have', coalesce(s.frags, 0)); end if;
  update player_sigils set frags = frags - need where user_id = uid and card_id = p_card;
  dup := _ssum_full(uid, 'ex', p_card);
  return jsonb_build_object('ok', true, 'card', p_card, 'dup', dup, 'plus', (select plus from player_sigils where user_id = uid and card_id = p_card), 'frags', s.frags - need,
    'dups', coalesce((select n from sigil_dups where user_id = uid and kind = 'ex' and item = p_card), 0));
end $$;
create or replace function public.gsigil_craft(p_gid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s player_gsigils; rar text := _sgrow_rar('gen', p_gid); need int; dup boolean;
begin
  if uid is null then raise exception 'login required'; end if;
  if rar is null then return jsonb_build_object('ok', false, 'reason', 'no sigil'); end if;
  need := (select craft from sigil_grade where rarity = rar);
  select * into s from player_gsigils where user_id = uid and gid = p_gid for update;
  if coalesce(s.frags, 0) < need then return jsonb_build_object('ok', false, 'reason', 'not enough frags', 'need', need, 'have', coalesce(s.frags, 0)); end if;
  update player_gsigils set frags = frags - need where user_id = uid and gid = p_gid;
  dup := _ssum_full(uid, 'gen', p_gid);
  return jsonb_build_object('ok', true, 'gid', p_gid, 'dup', dup, 'plus', (select plus from player_gsigils where user_id = uid and gid = p_gid), 'frags', s.frags - need,
    'dups', coalesce((select n from sigil_dups where user_id = uid and kind = 'gen' and item = p_gid), 0));
end $$;
-- 성급 올리기: 완제 중복 1개 합성 → 성급(스킬 LV) +1, 100%
create or replace function public.sigil_enhance(p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur int; d int;
begin
  if uid is null then raise exception 'login required'; end if;
  select plus into cur from player_sigils where user_id = uid and card_id = p_card for update;
  if cur is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  if cur >= 5 then return jsonb_build_object('ok', false, 'reason', 'max plus'); end if;
  select n into d from sigil_dups where user_id = uid and kind = 'ex' and item = p_card for update;
  if coalesce(d, 0) < 1 then return jsonb_build_object('ok', false, 'reason', 'no dup', 'need', 1, 'have', 0); end if;
  update sigil_dups set n = n - 1 where user_id = uid and kind = 'ex' and item = p_card;
  update player_sigils set plus = plus + 1 where user_id = uid and card_id = p_card;
  return jsonb_build_object('ok', true, 'card', p_card, 'plus', cur + 1, 'dups', d - 1);
end $$;
create or replace function public.gsigil_enhance(p_gid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur int; d int;
begin
  if uid is null then raise exception 'login required'; end if;
  select plus into cur from player_gsigils where user_id = uid and gid = p_gid for update;
  if cur is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  if cur >= 5 then return jsonb_build_object('ok', false, 'reason', 'max plus'); end if;
  select n into d from sigil_dups where user_id = uid and kind = 'gen' and item = p_gid for update;
  if coalesce(d, 0) < 1 then return jsonb_build_object('ok', false, 'reason', 'no dup', 'need', 1, 'have', 0); end if;
  update sigil_dups set n = n - 1 where user_id = uid and kind = 'gen' and item = p_gid;
  update player_gsigils set plus = plus + 1 where user_id = uid and gid = p_gid;
  return jsonb_build_object('ok', true, 'gid', p_gid, 'plus', cur + 1, 'dups', d - 1);
end $$;

-- 4) 증표 레벨업: p_n 레벨 (최대 레벨까지). 모자라면 아무것도 안 쓰고 필요량 돌려줌
create or replace function public.sigil_levelup(p_kind text, p_id text, p_n int default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rar text; mx int; cur int; pl int; tgt int; g bigint; b bigint; se bigint; mt sigil_mats; wg bigint; w jsonb; mats jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  if p_kind not in ('ex', 'gen') or p_n is null or p_n not between 1 and 99 then raise exception 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtext('sgrow:' || uid::text));
  rar := _sgrow_rar(p_kind, p_id);
  if rar is null then return jsonb_build_object('ok', false, 'reason', 'no sigil'); end if;
  mx := (select lv_max from sigil_grade where rarity = rar);
  if p_kind = 'ex' then select plus, lv into pl, cur from player_sigils where user_id = uid and card_id = p_id for update;
  else select plus, lv into pl, cur from player_gsigils where user_id = uid and gid = p_id for update; end if;
  if pl is null then return jsonb_build_object('ok', false, 'reason', 'not crafted'); end if;
  tgt := least(cur + p_n, mx);
  if tgt <= cur then return jsonb_build_object('ok', false, 'reason', 'max level', 'lv', cur, 'max', mx); end if;
  select coalesce(sum(gold), 0), coalesce(sum(blood), 0), coalesce(sum(seal), 0) into g, b, se from sigil_level_cost where lv >= cur and lv < tgt;
  select * into mt from sigil_mats where user_id = uid;
  wg := coalesce((select gold from player_wallet where user_id = uid), 0);
  if wg < g or coalesce(mt.blood, 0) < b or coalesce(mt.seal, 0) < se then
    return jsonb_build_object('ok', false, 'reason', 'not enough', 'need', jsonb_build_object('gold', g, 'blood', b, 'seal', se),
      'have', jsonb_build_object('gold', wg, 'blood', coalesce(mt.blood, 0), 'seal', coalesce(mt.seal, 0)));
  end if;
  if g > 0 then w := _wallet_add(uid, jsonb_build_object('gold', -g), 'sigil_levelup'); end if;
  mats := _sgrow_mats(uid, -b::int, -se::int, 'levelup:' || p_kind || ':' || p_id, null);
  if p_kind = 'ex' then update player_sigils set lv = tgt where user_id = uid and card_id = p_id;
  else update player_gsigils set lv = tgt where user_id = uid and gid = p_id; end if;
  return jsonb_build_object('ok', true, 'kind', p_kind, 'id', p_id, 'lv', tgt, 'max', mx, 'spent', jsonb_build_object('gold', g, 'blood', b, 'seal', se), 'mats', mats, 'wallet', w);
end $$;
-- 화면용: 재료 · 등급표 · 레벨 · 중복
create or replace function public.sgrow_status() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  return jsonb_build_object('ok', true,
    'mats', coalesce((select jsonb_build_object('blood', blood, 'seal', seal) from sigil_mats where user_id = uid), '{{"blood":0,"seal":0}}'::jsonb),
    'grade', (select jsonb_object_agg(rarity, jsonb_build_object('craft', craft, 'lv_max', lv_max)) from sigil_grade),
    'cost', (select jsonb_agg(jsonb_build_array(lv, gold, blood, seal) order by lv) from sigil_level_cost),
    'lv', coalesce((select jsonb_object_agg(k, v) from (
        select 'ex:' || card_id k, lv v from player_sigils where user_id = uid and plus is not null
        union all select 'gen:' || gid, lv from player_gsigils where user_id = uid and plus is not null) t), '{{}}'::jsonb),
    'dups', coalesce((select jsonb_object_agg(kind || ':' || item, n) from sigil_dups where user_id = uid and n > 0), '{{}}'::jsonb));
end $$;
revoke all on function public.sigil_craft(text), public.gsigil_craft(text), public.sigil_enhance(text), public.gsigil_enhance(text),
  public.sigil_levelup(text, text, int), public.sgrow_status() from public, anon;
grant execute on function public.sigil_craft(text), public.gsigil_craft(text), public.sigil_enhance(text), public.gsigil_enhance(text),
  public.sigil_levelup(text, text, int), public.sgrow_status() to authenticated;

-- 5) 전투 스냅샷: sigil_v2 와 같고 증표 레벨 추가 (sigLv = 전용, gsig.lv = 범용)
create or replace function public._gear_snap(p_user uuid, p_card text) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'gear', coalesce((select jsonb_agg(jsonb_build_object('def', g.def_id, 'stat', d.main_stat, 'pct', d.main_pct, 'plus', g.plus, 'opts', g.opts) order by d.slot)
                      from player_gear g join gear_defs d on d.id = g.def_id where g.user_id = p_user and g.equipped_card = p_card), '[]'::jsonb),
    'sigil', (select to_jsonb(s.plus) from player_sigils s where s.user_id = p_user and s.card_id = p_card and s.plus is not null),
    'sigLv', (select to_jsonb(s.lv) from player_sigils s where s.user_id = p_user and s.card_id = p_card and s.plus is not null),
    'gsig', (select jsonb_build_object('id', x.gid, 'plus', x.plus, 'lv', x.lv) from player_gsigils x where x.user_id = p_user and x.equipped_card = p_card and x.plus is not null limit 1))
$$;
revoke all on function public._gear_snap(uuid, text) from public, anon, authenticated;

-- 6) 드롭: 스토리 서버 검증 승리 (battle_events_v2) · 탑 층 클리어 (tower_progress) · 스토리 소탕. 실패해도 전투 정산은 막지 않음
create or replace function public._sgrow_story_trg() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare t text; ch int; ph int; boss boolean;
begin
  if new.mode = 'story' and new.win and (tg_op = 'INSERT' or not coalesce(old.win, false)) then
    begin
      select s.target into t from battle_sessions_v2 s where s.id = new.session_id and s.user_id = new.user_id;
      if t ~ '^[0-9]{{1,3}}:[0-9]{{1,3}}$' then
        ch := split_part(t, ':', 1)::int; ph := split_part(t, ':', 2)::int;
        boss := coalesce((select c.type = 'boss' from story_phase_config c where c.chapter = ch and c.phase = ph), false);
        perform _sgrow_drop(new.user_id, 'story', ch, boss, 1, 'bev:' || new.session_id::text);
      end if;
    exception when others then raise warning '[sgrow_story] %', sqlerrm;
    end;
  end if;
  return null;
end $$;
drop trigger if exists sgrow_story on public.battle_events_v2;
create trigger sgrow_story after insert or update of win on public.battle_events_v2 for each row execute function public._sgrow_story_trg();
create or replace function public._sgrow_tower_trg() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare n int; fl int;
begin
  n := new.clears - old.clears;
  if n > 0 and n <= 50 then
    begin
      fl := greatest(new.best_floor, coalesce((old.battle->>'floor')::int, 0), 1);
      perform _sgrow_drop(new.user_id, 'tower', fl, false, n, null);
    exception when others then raise warning '[sgrow_tower] %', sqlerrm;
    end;
  end if;
  return new;
end $$;
drop trigger if exists sgrow_tower on public.tower_progress;
create trigger sgrow_tower after update of clears on public.tower_progress for each row execute function public._sgrow_tower_trg();
revoke all on function public._sgrow_story_trg(), public._sgrow_tower_trg() from public, anon, authenticated;

-- 스토리 소탕: guild_quest_stamina_phase_log_staging.sql 의 story_sweep 그대로 + 선혈·각인 (결과 smat)
create or replace function public.story_sweep(p_chapter int,p_phase int,p_runs int default 1) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); r jsonb; sm jsonb; boss boolean; begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if not public._clear_enabled_v2('story') then raise exception 'reward verification pending'; end if;
 if not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='story' and target=p_chapter::text||':'||p_phase::text) then raise exception 'verified clear required for sweep'; end if;
 r:=public._phase2_old_story_sweep(p_chapter,p_phase,p_runs);
 perform public._guild_quest_log_v5(u,'story_sweep',gen_random_uuid()::text,(r->>'stamina')::int,p_runs);
 begin
  boss := coalesce((select c.type = 'boss' from public.story_phase_config c where c.chapter = p_chapter and c.phase = p_phase), false);
  sm := public._sgrow_drop(u, 'story', p_chapter, boss, p_runs, null);
  if sm is not null then r := r || jsonb_build_object('smat', sm); end if;
 exception when others then raise warning '[sgrow_sweep] %', sqlerrm;
 end;
 return r;
end $$;
revoke all on function public.story_sweep(int,int,int) from public, anon;
grant execute on function public.story_sweep(int,int,int) to authenticated;
commit;
-- 확인: supabase/sigil_grow_check_staging.sql (ok = true 면 정상)
"""
chk = f"""-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select count(*) from public.sigil_grade) = 6
  and (select count(*) from public.sigil_level_cost) = 99
  and (select sum(seal) from public.sigil_level_cost) = {sum(SEAL.values())}
  and (select count(*) from public.sigil_rarity) = {len(RAR)}
  and (select count(*) from public.sigil_mat_drop) = 2
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_sigils' and column_name = 'lv')
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_gsigils' and column_name = 'lv')
  and to_regprocedure('public.sigil_levelup(text,text,integer)') is not null
  and to_regprocedure('public.sgrow_status()') is not null
  and exists (select 1 from pg_trigger where tgname = 'sgrow_story' and not tgisinternal)
  and exists (select 1 from pg_trigger where tgname = 'sgrow_tower' and not tgisinternal)
  and position('sigLv' in pg_get_functiondef('public._gear_snap(uuid,text)'::regprocedure)) > 0
  and position('_sgrow_drop' in pg_get_functiondef('public.story_sweep(integer,integer,integer)'::regprocedure)) > 0
) as ok;
"""
out = {'supabase/sigil_grow_staging.sql': sql, 'supabase/sigil_grow_check_staging.sql': chk, 'data/sigil_level_cost_draft.csv': CSV}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_sigil_grow.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('sigil grow SQL:', len(COST), 'levels ·', ', '.join(f'{r} {tot(LVMAX[r])}' for r in GRADES))
