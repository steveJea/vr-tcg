// 증표 성장 SQL 검사 (빈 PostgreSQL WASM): 조각 → 완제 (등급별) · 완제 중복 → 성급 · 증표 레벨업 (골드·선혈·각인, 최대 레벨)
// · 선혈·각인 드롭 (스토리 10장+ 승리·소탕, 탑 100층+) · 전투 스냅샷 레벨 · 재실행 안전
// 실행: node tools/test_sigil_grow_sql.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const rd = f => readFile(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const unguard = s => s.replace(/\(select system_identifier::text from pg_catalog\.pg_control_system\(\)\)/g, "'7703759698107299042'");
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.story_progress (user_id uuid primary key, data jsonb not null default '{}');`);
await db.exec(await rd('gear_v1.sql'));
await db.exec(`
create table public.player_wallet (user_id uuid primary key, gem_free bigint not null default 0, gem_paid bigint not null default 0);
create function public._gem_day() returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;
create function public._gem_spend(p_uid uuid, p_amount int, p_reason text, p_meta jsonb) returns jsonb language plpgsql as $$
declare w player_wallet; begin select * into w from player_wallet where user_id = p_uid for update;
  if w is null or w.gem_free + w.gem_paid < p_amount then raise exception 'not enough gem'; end if;
  update player_wallet set gem_free = gem_free - least(gem_free, p_amount), gem_paid = gem_paid - (p_amount - least(gem_free, p_amount)) where user_id = p_uid;
  return jsonb_build_object('gem', w.gem_free + w.gem_paid - p_amount); end $$;
create table public.daily_progress (user_id uuid not null, day date not null, prog jsonb not null default '{}', claimed jsonb not null default '[]', primary key (user_id, day));
create table public.sigil_drop_config (key text primary key, v numeric not null);
insert into public.sigil_drop_config values ('story_boss_pct', 15), ('story_boss_daily', 3), ('exchange_rate', 3), ('story_boss_on', 0);
create table public.sigil_daily (user_id uuid not null, card_id text not null, day date not null, n int not null default 0, primary key (user_id, card_id, day));
create function public._sigil_add(p_uid uuid, p_card text, p_n int, p_source text) returns int language sql as $$
  insert into player_sigils (user_id, card_id, plus, frags) values (p_uid, p_card, null, p_n) on conflict (user_id, card_id) do update set frags = player_sigils.frags + p_n returning frags $$;
create table public.guild_shop (item text primary key, ord int not null default 0, price int not null check (price > 0), gives jsonb not null, limit_kind text, limit_n int, min_level int not null default 1, active boolean not null default true);
create table public.pvp_shop (item text primary key, ord int not null default 0, price int not null check (price > 0), gives jsonb not null, limit_grp text, limit_kind text, limit_n int, active boolean not null default true);
-- 스페셜 소환 · 인재 소환권 · 상점 · 우편 (필요한 만큼만)
create table public.special_banners (id text primary key, pickup_id text not null, starts_at timestamptz not null, ends_at timestamptz, active boolean not null default true);
create table public.special_wallet (user_id uuid primary key, tickets int not null default 0 check (tickets >= 0));
create table public.story_gacha (user_id uuid primary key, last_draw date not null, tickets int not null default 0, updated_at timestamptz);
create table public.shop_products (sku text primary key, tab text, name text, blurb text, price_krw int, month_max int, acct_max int, sort int, active boolean default true, reward jsonb, payment_sku text);
create table public.shop_gem_items (sku text primary key, name text, price_gem int, reward jsonb, max_qty int, sort int, active boolean default true);
alter table public.player_mail drop constraint player_mail_kind_check; alter table public.player_mail alter column kind set default 'msg'; alter table public.player_mail alter column reason set default 'shop'; alter table public.player_mail alter column expires_at set default 'infinity';
create function public._shop_mail_payload(d jsonb) returns jsonb language sql as $$ select d $$;
create function public._mail_sync(p_uid uuid) returns void language sql as $$ select $$;
create function public.mail_msg_claim(p_id bigint) returns jsonb language plpgsql as $$
declare ml player_mail; begin
  select * into ml from player_mail where id = p_id and user_id = auth.uid() and claimed_at is null for update;
  if not found then return jsonb_build_object('ok', false); end if;
  update player_mail set claimed_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'got', jsonb_build_object('gem', coalesce((ml.payload->>'gem')::int, 0))); end $$;
`);
const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${U}', 'stevejean77@gmail.com'), ('${V}', 'other@example.com');
insert into public.story_progress values ('${U}', '{"owned":[]}'), ('${V}', '{"owned":[]}');
insert into public.player_wallet values ('${U}', 1000, 100000), ('${V}', 0, 0);
insert into public.special_banners values ('old', '10051', '2026-10-01', '2026-10-30', true), ('hajihye-20261113', '10440', '2026-11-13', '2026-12-30', true);`);
await db.exec(unguard(await rd('sigil_v2_staging.sql')));
await db.exec(unguard(await rd('sigil_gacha_staging.sql')));
await db.exec(unguard(await rd('sigil_gen59_staging.sql')));
for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_summon_staging.sql')));   // 두 번 실행해도 안전
const q = async (sql, as = U) => { await db.exec(`set request.jwt.claim.sub = '${as}'`); return (await db.query(sql)).rows; };
const r1 = async (sql, as) => (await q(sql, as))[0].r;
const fails = async (sql, re, as) => { try { await q(sql, as); } catch (e) { assert.match(e.message, re, sql); return; } assert.fail('should fail: ' + sql); };
const ok = async f => (await db.query(unguard((await rd(f)).replace(/^--.*$/mg, '')))).rows.at(-1).ok;
const gem = async (as = U) => Number((await q(`select gem_free + gem_paid g from player_wallet where user_id = '${as}'`))[0].g);

// 성장 SQL 이 쓰는 것들 (필요한 만큼만)
await db.exec(`
alter table public.player_wallet add column gold bigint not null default 0;
create function public._wallet_add(p_uid uuid, p_delta jsonb, p_reason text) returns jsonb language plpgsql as $$
declare g bigint; begin update player_wallet set gold = gold + coalesce((p_delta->>'gold')::bigint, 0) where user_id = p_uid returning gold into g;
  if g < 0 then raise exception 'not enough gold'; end if; return jsonb_build_object('gold', g); end $$;
create table public.story_phase_config (chapter int, phase int, type text, primary key (chapter, phase));
insert into public.story_phase_config values (9, 1, 'normal'), (10, 1, 'normal'), (13, 5, 'boss'), (13, 1, 'normal');
create table public.battle_sessions_v2 (id uuid primary key, user_id uuid, mode text, target text);
create table public.battle_events_v2 (session_id uuid primary key, user_id uuid, mode text, win boolean);
create table public.battle_clear_receipts_v2 (user_id uuid, mode text, target text, primary key (user_id, mode, target));
create table public.tower_progress (user_id uuid, tower text, clears int not null default 0, best_floor int not null default 0, battle jsonb, primary key (user_id, tower));
create function public._clear_enabled_v2(m text) returns boolean language sql as $$ select true $$;
create function public._guild_quest_log_v5(a uuid, b text, c text, d int, e int) returns void language sql as $$ select $$;
create function public._phase2_old_story_sweep(c int, p int, n int) returns jsonb language sql as $$ select jsonb_build_object('ok', true, 'stamina', 6 * n) $$;
update public.player_wallet set gold = 100000000 where user_id = '${U}';
update public.story_progress set data = '{"owned":[{"uid":"a","id":"10440"},{"uid":"b","id":"10118"}]}' where user_id = '${U}';`);
for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_grow_staging.sql')));   // 두 번 실행해도 안전
assert.equal(await ok('sigil_grow_check_staging.sql'), true, 'grow check ok');
const S = async () => r1(`select sgrow_status() r`);

// 1) 등급표 · 비용
{ const s = await S();
  assert.deepEqual(Object.fromEntries(Object.entries(s.grade).map(([k, v]) => [k, [v.craft, v.lv_max]])), { N: [50, 30], R: [60, 40], HR: [80, 50], SR: [100, 60], UR: [150, 80], MR: [200, 100] });
  assert.equal(s.cost.length, 99); assert.deepEqual(s.cost.filter(c => c[3]).map(c => [c[0], c[3]]), [[20, 1], [40, 3], [60, 6], [80, 10]]);
  for (let i = 1; i < 99; i++) { assert(s.cost[i][1] >= s.cost[i - 1][1] && s.cost[i][2] >= s.cost[i - 1][2], '비용은 레벨마다 늘거나 같음'); }
  assert(s.cost[98][1] > s.cost[0][1] * 100, '높은 레벨은 아주 비쌈'); }
assert.equal((await q(`select rarity from sigil_rarity where kind = 'ex' and item = '10440'`))[0].rarity, 'UR');

// 2) 조각 → 완제 (UR 전용 150 · N 범용 50), 이미 있으면 중복 +1
await db.exec(`insert into player_sigils (user_id, card_id, plus, frags) values ('${U}', '10440', null, 449);
  insert into player_gsigils (user_id, gid, plus, frags) values ('${U}', 'gs01', null, 120);`);
{ let r = await r1(`select sigil_craft('10440') r`); assert.equal(r.ok, true); assert.equal(r.plus, 0); assert.equal(r.dup, false); assert.equal(r.frags, 299);
  r = await r1(`select sigil_craft('10440') r`); assert.equal(r.dup, true); assert.equal(r.dups, 1); assert.equal(r.frags, 149);
  r = await r1(`select sigil_craft('10440') r`); assert.equal(r.ok, false); assert.equal(r.need, 150);
  r = await r1(`select gsigil_craft('gs01') r`); assert.equal(r.ok, true); assert.equal(r.frags, 70);
  r = await r1(`select gsigil_craft('gs01') r`); assert.equal(r.dup, true); assert.equal(r.frags, 20);
  r = await r1(`select sigil_craft('10051') r`); assert.equal(r.ok, false); }
await db.exec(`insert into player_sigils (user_id, card_id, plus, frags) values ('${U}', '10051', null, 500) on conflict do nothing`);

// 3) 성급: 완제 중복 1개 → +1 (100%), 중복 없으면 안 됨, 6성(plus 5)까지
{ let r = await r1(`select sigil_enhance('10440') r`); assert.equal(r.ok, true); assert.equal(r.plus, 1); assert.equal(r.dups, 0);
  r = await r1(`select sigil_enhance('10440') r`); assert.equal(r.ok, false); assert.equal(r.reason, 'no dup');
  await db.exec(`update sigil_dups set n = 10 where user_id = '${U}' and item = '10440'`);
  for (let i = 0; i < 4; i++) assert.equal((await r1(`select sigil_enhance('10440') r`)).ok, true);
  r = await r1(`select sigil_enhance('10440') r`); assert.equal(r.reason, 'max plus');
  assert.equal((await q(`select plus from player_sigils where user_id = '${U}' and card_id = '10440'`))[0].plus, 5);
  r = await r1(`select gsigil_enhance('gs01') r`); assert.equal(r.plus, 1); }

// 4) 레벨업: 재료 모자라면 아무것도 안 씀 · 21 로 넘어갈 때 각인 · 최대 레벨
{ let r = await r1(`select sigil_levelup('gen', 'gs01', 5) r`); assert.equal(r.ok, false); assert.equal(r.reason, 'not enough');
  const c = (await S()).cost, sum = (a, b, i) => c.filter(x => x[0] >= a && x[0] < b).reduce((s, x) => s + x[i], 0);
  assert.equal(r.need.blood, sum(1, 6, 2)); assert.equal(r.need.gold, sum(1, 6, 1));
  await db.exec(`insert into sigil_mats (user_id, blood, seal) values ('${U}', 100000, 0) on conflict (user_id) do update set blood = 100000, seal = 0`);
  r = await r1(`select sigil_levelup('gen', 'gs01', 19) r`); assert.equal(r.ok, true); assert.equal(r.lv, 20);
  r = await r1(`select sigil_levelup('gen', 'gs01', 1) r`); assert.equal(r.ok, false); assert.equal(r.need.seal, 1, '20→21 각인');
  await db.exec(`update sigil_mats set seal = 1 where user_id = '${U}'`);
  r = await r1(`select sigil_levelup('gen', 'gs01', 99) r`); assert.equal(r.ok, true); assert.equal(r.lv, 30, 'N 최대 30'); assert.equal(r.max, 30);
  r = await r1(`select sigil_levelup('gen', 'gs01', 1) r`); assert.equal(r.reason, 'max level');
  const m = (await S()).mats; assert.equal(m.seal, 0); assert.equal(m.blood, 100000 - sum(1, 30, 2));
  const g = Number((await q(`select gold from player_wallet where user_id = '${U}'`))[0].gold); assert.equal(g, 100000000 - sum(1, 30, 1));
  r = await r1(`select sigil_levelup('ex', '10051', 1) r`); assert.equal(r.reason, 'not crafted');
  await fails(`select sigil_levelup('ex', '10440', 0)`, /invalid/);
  assert.equal((await S()).lv['gen:gs01'], 30); assert.equal((await S()).lv['ex:10440'], 1); }

// 5) 전투 스냅샷: sigLv · gsig.lv
await db.exec(`update player_gsigils set equipped_card = '10118' where user_id = '${U}' and gid = 'gs01'; update player_sigils set lv = 7 where user_id = '${U}' and card_id = '10440'`);
{ const a = (await q(`select _gear_snap('${U}', '10440') s`))[0].s, b = (await q(`select _gear_snap('${U}', '10118') s`))[0].s;
  assert.equal(a.sigil, 5); assert.equal(a.sigLv, 7); assert.equal(a.gsig, null);
  assert.deepEqual(b.gsig, { id: 'gs01', plus: 1, lv: 30 }); assert.equal(b.sigLv, null); }

// 6) 드롭: 스토리 10장부터 (보스 ×2), 같은 전투는 한 번만 · 9장 없음 · 소탕 · 탑 100층부터
const mats = async (as = U) => (await q(`select blood, seal from sigil_mats where user_id = '${as}'`))[0] || { blood: 0, seal: 0 };
await db.exec(`delete from sigil_mats where user_id = '${V}'; update sigil_mat_drop set seal_pct = 100, seal_boss_pct = 100`);
const win = async (sid, target, mode = 'story', as = V) => db.exec(`insert into battle_sessions_v2 values ('${sid}', '${as}', '${mode}', '${target}');
  insert into battle_events_v2 values ('${sid}', '${as}', '${mode}', true) on conflict (session_id) do update set win = true`);
await win('00000000-0000-0000-0000-000000000001', '9:1');
assert.deepEqual(await mats(V), { blood: 0, seal: 0 }, '9장 없음');
await win('00000000-0000-0000-0000-000000000002', '10:1');
assert.deepEqual(await mats(V), { blood: 2, seal: 1 }, '10장 = 선혈 2');
await db.exec(`update battle_events_v2 set win = false where session_id = '00000000-0000-0000-0000-000000000002'; update battle_events_v2 set win = true where session_id = '00000000-0000-0000-0000-000000000002'`);
assert.deepEqual(await mats(V), { blood: 2, seal: 1 }, '같은 전투 한 번만');
await win('00000000-0000-0000-0000-000000000003', '13:5');
assert.deepEqual(await mats(V), { blood: 2 + 6, seal: 2 }, '13장 보스 = (2+1)×2');
await win('00000000-0000-0000-0000-000000000004', '5', 'tower');
assert.deepEqual(await mats(V), { blood: 8, seal: 2 }, '탑 이벤트는 층 진행(tower_progress)으로만');
await db.exec(`insert into battle_clear_receipts_v2 values ('${V}', 'story', '13:1')`);
{ const r = await r1(`select story_sweep(13, 1, 5) r`, V); assert.deepEqual(r.smat, { blood: 15, seal: 5 }); assert.equal(r.stamina, 30); }
assert.deepEqual(await mats(V), { blood: 23, seal: 7 });
await db.exec(`insert into tower_progress values ('${V}', 'normal', 0, 98, null)`);
await db.exec(`update tower_progress set clears = clears + 1, best_floor = 99 where user_id = '${V}'`);
assert.deepEqual(await mats(V), { blood: 23, seal: 7 }, '99층 없음');
await db.exec(`update tower_progress set clears = clears + 1, best_floor = 120 where user_id = '${V}'`);
assert.deepEqual(await mats(V), { blood: 23 + 4, seal: 8 }, '120층 = 3+1');
await db.exec(`update tower_progress set clears = clears + 3 where user_id = '${V}'`);
assert.deepEqual(await mats(V), { blood: 27 + 12, seal: 11 }, '여러 층 = 층마다');
// 드롭이 실패해도 전투 정산은 그대로 (표가 없어도 경고만)
await db.exec(`alter table sigil_mat_drop rename to sigil_mat_drop_x`);
await win('00000000-0000-0000-0000-000000000005', '12:1');
await db.exec(`alter table sigil_mat_drop_x rename to sigil_mat_drop`);
assert.equal((await q(`select count(*)::int n from battle_events_v2 where session_id = '00000000-0000-0000-0000-000000000005'`))[0].n, 1);
// 남이 못 바꿈 (RPC 는 자기 것만) · 재료 표는 직접 못 씀
await db.exec(`grant usage on schema public to authenticated`);
assert.equal((await r1(`select sigil_levelup('gen', 'gs01', 1) r`, V)).reason, 'not crafted');
console.log('sigil grow SQL PASS: 완제(등급별) · 성급(중복 합성) · 레벨업(골드·선혈·각인·최대 레벨) · 스냅샷 레벨 · 드롭(스토리 10장+·소탕·탑 100층+) · 재실행');
