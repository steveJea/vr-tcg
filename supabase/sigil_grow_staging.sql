-- =====================================================================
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
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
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
  ('N', 50, 30),
  ('R', 60, 40),
  ('HR', 80, 50),
  ('SR', 100, 60),
  ('UR', 150, 80),
  ('MR', 200, 100)
on conflict (rarity) do update set craft = excluded.craft, lv_max = excluded.lv_max;
insert into public.sigil_level_cost (lv, gold, blood, seal) values
  (1, 1000, 3, 0),
  (2, 1100, 3, 0),
  (3, 1100, 3, 0),
  (4, 1200, 4, 0),
  (5, 1300, 4, 0),
  (6, 1300, 4, 0),
  (7, 1400, 4, 0),
  (8, 1500, 4, 0),
  (9, 1600, 5, 0),
  (10, 1700, 5, 0),
  (11, 1800, 5, 0),
  (12, 1900, 5, 0),
  (13, 2000, 6, 0),
  (14, 2100, 6, 0),
  (15, 2300, 6, 0),
  (16, 2400, 7, 0),
  (17, 2500, 7, 0),
  (18, 2700, 7, 0),
  (19, 2900, 8, 0),
  (20, 3000, 8, 1),
  (21, 3200, 9, 0),
  (22, 3400, 9, 0),
  (23, 3600, 10, 0),
  (24, 3800, 10, 0),
  (25, 4000, 11, 0),
  (26, 4300, 11, 0),
  (27, 4500, 12, 0),
  (28, 4800, 13, 0),
  (29, 5100, 13, 0),
  (30, 5400, 14, 0),
  (31, 5700, 15, 0),
  (32, 6100, 16, 0),
  (33, 6500, 17, 0),
  (34, 6800, 18, 0),
  (35, 7300, 19, 0),
  (36, 7700, 20, 0),
  (37, 8100, 21, 0),
  (38, 8600, 22, 0),
  (39, 9200, 23, 0),
  (40, 9700, 24, 3),
  (41, 10300, 26, 0),
  (42, 10900, 27, 0),
  (43, 11600, 28, 0),
  (44, 12300, 30, 0),
  (45, 13000, 32, 0),
  (46, 13800, 33, 0),
  (47, 14600, 35, 0),
  (48, 15500, 37, 0),
  (49, 16400, 39, 0),
  (50, 17400, 41, 0),
  (51, 18400, 44, 0),
  (52, 19500, 46, 0),
  (53, 20700, 49, 0),
  (54, 21900, 51, 0),
  (55, 23300, 54, 0),
  (56, 24700, 57, 0),
  (57, 26100, 60, 0),
  (58, 27700, 63, 0),
  (59, 29400, 67, 0),
  (60, 31100, 71, 6),
  (61, 33000, 75, 0),
  (62, 35000, 79, 0),
  (63, 37100, 83, 0),
  (64, 39300, 88, 0),
  (65, 41600, 92, 0),
  (66, 44100, 97, 0),
  (67, 46800, 103, 0),
  (68, 49600, 108, 0),
  (69, 52600, 114, 0),
  (70, 55700, 121, 0),
  (71, 59100, 127, 0),
  (72, 62600, 134, 0),
  (73, 66400, 142, 0),
  (74, 70400, 149, 0),
  (75, 74600, 158, 0),
  (76, 79100, 166, 0),
  (77, 83800, 176, 0),
  (78, 88800, 185, 0),
  (79, 94200, 195, 0),
  (80, 99800, 206, 10),
  (81, 105800, 217, 0),
  (82, 112100, 229, 0),
  (83, 118900, 242, 0),
  (84, 126000, 255, 0),
  (85, 133600, 269, 0),
  (86, 141600, 284, 0),
  (87, 150100, 300, 0),
  (88, 159100, 316, 0),
  (89, 168600, 334, 0),
  (90, 178700, 352, 0),
  (91, 189500, 371, 0),
  (92, 200800, 392, 0),
  (93, 212900, 413, 0),
  (94, 225700, 436, 0),
  (95, 239200, 460, 0),
  (96, 253500, 485, 0),
  (97, 268800, 512, 0),
  (98, 284900, 540, 0),
  (99, 302000, 570, 0)
on conflict (lv) do update set gold = excluded.gold, blood = excluded.blood, seal = excluded.seal;
insert into public.sigil_mat_drop (source, min_at, base, step, every, boss_mult, seal_pct, seal_boss_pct) values
  ('story', 10, 2, 1, 3, 2, 2, 8),
  ('tower', 100, 3, 1, 20, 1, 5, 5)
on conflict (source) do update set min_at = excluded.min_at, base = excluded.base, step = excluded.step, every = excluded.every,
  boss_mult = excluded.boss_mult, seal_pct = excluded.seal_pct, seal_boss_pct = excluded.seal_boss_pct;
insert into public.sigil_rarity (kind, item, rarity) values
  ('ex', '10118', 'SR'),
  ('ex', '10415', 'SR'),
  ('ex', '10325', 'UR'),
  ('ex', '10051', 'UR'),
  ('ex', '10053', 'UR'),
  ('ex', '10054', 'UR'),
  ('ex', '10058', 'UR'),
  ('ex', '10176', 'UR'),
  ('ex', '10291', 'UR'),
  ('ex', '10304', 'UR'),
  ('ex', '10312', 'UR'),
  ('ex', '10322', 'UR'),
  ('ex', '10323', 'UR'),
  ('ex', '10324', 'UR'),
  ('ex', '10331', 'UR'),
  ('ex', '10358', 'UR'),
  ('ex', '10359', 'UR'),
  ('ex', '10435', 'UR'),
  ('ex', '10440', 'UR'),
  ('ex', '10513', 'UR'),
  ('ex', '10522', 'UR'),
  ('ex', '10524', 'UR'),
  ('ex', '10525', 'UR'),
  ('ex', '10527', 'UR'),
  ('ex', '10528', 'UR'),
  ('ex', '10062', 'MR'),
  ('ex', '10311', 'MR'),
  ('ex', '10060', 'MR'),
  ('ex', '10326', 'MR'),
  ('ex', '10546', 'MR'),
  ('ex', '10383', 'SR'),
  ('ex', '10013', 'SR'),
  ('ex', '10317', 'SR'),
  ('ex', '10045', 'SR'),
  ('ex', '10108', 'SR'),
  ('ex', '10189', 'SR'),
  ('ex', '10465', 'SR'),
  ('ex', '10200', 'SR'),
  ('ex', '10186', 'SR'),
  ('ex', '10321', 'SR'),
  ('gen', 'gs01', 'N'),
  ('gen', 'gs02', 'N'),
  ('gen', 'gs03', 'N'),
  ('gen', 'gs04', 'N'),
  ('gen', 'gs05', 'N'),
  ('gen', 'gs06', 'N'),
  ('gen', 'gs07', 'N'),
  ('gen', 'gs08', 'N'),
  ('gen', 'gs09', 'N'),
  ('gen', 'gs10', 'N'),
  ('gen', 'gs11', 'N'),
  ('gen', 'gs12', 'R'),
  ('gen', 'gs13', 'R'),
  ('gen', 'gs14', 'R'),
  ('gen', 'gs15', 'R'),
  ('gen', 'gs16', 'R'),
  ('gen', 'gs17', 'R'),
  ('gen', 'gs18', 'R'),
  ('gen', 'gs19', 'R'),
  ('gen', 'gs20', 'R'),
  ('gen', 'gs21', 'R'),
  ('gen', 'gs22', 'HR'),
  ('gen', 'gs23', 'HR'),
  ('gen', 'gs24', 'HR'),
  ('gen', 'gs25', 'HR'),
  ('gen', 'gs26', 'HR'),
  ('gen', 'gs27', 'HR'),
  ('gen', 'gs28', 'HR'),
  ('gen', 'gs29', 'HR'),
  ('gen', 'gs30', 'HR'),
  ('gen', 'gs31', 'HR'),
  ('gen', 'gs32', 'HR'),
  ('gen', 'gs33', 'SR'),
  ('gen', 'gs34', 'SR'),
  ('gen', 'gs35', 'SR'),
  ('gen', 'gs36', 'SR'),
  ('gen', 'gs37', 'SR'),
  ('gen', 'gs38', 'SR'),
  ('gen', 'gs39', 'SR'),
  ('gen', 'gs40', 'SR'),
  ('gen', 'gs41', 'SR'),
  ('gen', 'gs42', 'SR'),
  ('gen', 'gs43', 'SR'),
  ('gen', 'gs44', 'UR'),
  ('gen', 'gs45', 'UR'),
  ('gen', 'gs46', 'UR'),
  ('gen', 'gs47', 'UR'),
  ('gen', 'gs48', 'UR'),
  ('gen', 'gs49', 'UR'),
  ('gen', 'gs50', 'UR'),
  ('gen', 'gs51', 'UR'),
  ('gen', 'gs52', 'UR'),
  ('gen', 'gs53', 'UR'),
  ('gen', 'gs54', 'UR'),
  ('gen', 'gs55', 'UR'),
  ('gen', 'gs56', 'UR'),
  ('gen', 'gs57', 'UR'),
  ('gen', 'gs58', 'UR'),
  ('gen', 'gs59', 'UR')
on conflict (kind, item) do update set rarity = excluded.rarity;
delete from public.sigil_rarity where (kind, item) not in (('ex', '10118'), ('ex', '10415'), ('ex', '10325'), ('ex', '10051'), ('ex', '10053'), ('ex', '10054'), ('ex', '10058'), ('ex', '10176'), ('ex', '10291'), ('ex', '10304'), ('ex', '10312'), ('ex', '10322'), ('ex', '10323'), ('ex', '10324'), ('ex', '10331'), ('ex', '10358'), ('ex', '10359'), ('ex', '10435'), ('ex', '10440'), ('ex', '10513'), ('ex', '10522'), ('ex', '10524'), ('ex', '10525'), ('ex', '10527'), ('ex', '10528'), ('ex', '10062'), ('ex', '10311'), ('ex', '10060'), ('ex', '10326'), ('ex', '10546'), ('ex', '10383'), ('ex', '10013'), ('ex', '10317'), ('ex', '10045'), ('ex', '10108'), ('ex', '10189'), ('ex', '10465'), ('ex', '10200'), ('ex', '10186'), ('ex', '10321'), ('gen', 'gs01'), ('gen', 'gs02'), ('gen', 'gs03'), ('gen', 'gs04'), ('gen', 'gs05'), ('gen', 'gs06'), ('gen', 'gs07'), ('gen', 'gs08'), ('gen', 'gs09'), ('gen', 'gs10'), ('gen', 'gs11'), ('gen', 'gs12'), ('gen', 'gs13'), ('gen', 'gs14'), ('gen', 'gs15'), ('gen', 'gs16'), ('gen', 'gs17'), ('gen', 'gs18'), ('gen', 'gs19'), ('gen', 'gs20'), ('gen', 'gs21'), ('gen', 'gs22'), ('gen', 'gs23'), ('gen', 'gs24'), ('gen', 'gs25'), ('gen', 'gs26'), ('gen', 'gs27'), ('gen', 'gs28'), ('gen', 'gs29'), ('gen', 'gs30'), ('gen', 'gs31'), ('gen', 'gs32'), ('gen', 'gs33'), ('gen', 'gs34'), ('gen', 'gs35'), ('gen', 'gs36'), ('gen', 'gs37'), ('gen', 'gs38'), ('gen', 'gs39'), ('gen', 'gs40'), ('gen', 'gs41'), ('gen', 'gs42'), ('gen', 'gs43'), ('gen', 'gs44'), ('gen', 'gs45'), ('gen', 'gs46'), ('gen', 'gs47'), ('gen', 'gs48'), ('gen', 'gs49'), ('gen', 'gs50'), ('gen', 'gs51'), ('gen', 'gs52'), ('gen', 'gs53'), ('gen', 'gs54'), ('gen', 'gs55'), ('gen', 'gs56'), ('gen', 'gs57'), ('gen', 'gs58'), ('gen', 'gs59'));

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
    'mats', coalesce((select jsonb_build_object('blood', blood, 'seal', seal) from sigil_mats where user_id = uid), '{"blood":0,"seal":0}'::jsonb),
    'grade', (select jsonb_object_agg(rarity, jsonb_build_object('craft', craft, 'lv_max', lv_max)) from sigil_grade),
    'cost', (select jsonb_agg(jsonb_build_array(lv, gold, blood, seal) order by lv) from sigil_level_cost),
    'lv', coalesce((select jsonb_object_agg(k, v) from (
        select 'ex:' || card_id k, lv v from player_sigils where user_id = uid and plus is not null
        union all select 'gen:' || gid, lv from player_gsigils where user_id = uid and plus is not null) t), '{}'::jsonb),
    'dups', coalesce((select jsonb_object_agg(kind || ':' || item, n) from sigil_dups where user_id = uid and n > 0), '{}'::jsonb));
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
      if t ~ '^[0-9]{1,3}:[0-9]{1,3}$' then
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
