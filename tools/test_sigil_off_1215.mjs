// 전용 증표 해제 SQL 검사 (빈 PostgreSQL WASM): supabase/sigil_off_1215_staging.sql
// gear_status 의 off · 해제한 전용 증표는 전투 스냅샷에서 빠짐 · 해제한 인재에는 범용 증표 장착 가능 · 다시 장착 · 재실행 안전
// 실행: node tools/test_sigil_off_1215.mjs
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

const sel = async () => (await r1(`select gear_status() r`)).sigils.find(s => s.card === '10440');
// 조각 → 완제 (전용 UR 10440). 기본은 off = false (만들면 바로 장착)
await db.exec(`insert into player_sigils (user_id, card_id, plus, frags) values ('${U}', '10440', null, 200)`);
{ const r = await r1(`select sigil_craft('10440') r`); assert.equal(r.ok, true); }
await db.exec(unguard(await rd('sigil_off_1215_staging.sql')));
for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_off_1215_staging.sql')));   // 여러 번 실행해도 안전
assert.equal(await ok('sigil_off_check_1215_staging.sql'), true, 'off check ok');
const snap = async () => (await r1(`select _gear_snap('${U}', '10440') r`));
assert.equal((await sel()).off, false); assert.equal((await snap()).sigil, 0);
// 해제
{ let r = await r1(`select sigil_off('10440', true) r`); assert.deepEqual(r, { ok: true, card: '10440', off: true });
  assert.equal((await sel()).off, true); assert.equal((await sel()).plus, 0, '조각·단계는 그대로');
  const s = await snap(); assert.equal(s.sigil, null); assert.equal(s.sigLv, null); }
// 해제한 인재에는 범용 증표 장착 가능 (전용을 낀 채로는 못 낌)
await db.exec(`insert into player_gsigils (user_id, gid, plus, frags) values ('${U}', 'gs01', 0, 0)`);
await db.exec(`update public.story_progress set data = '{"owned":[{"uid":"a","id":"10440"}]}' where user_id = '${U}'`);
{ let r = await r1(`select gsigil_equip('gs01', '10440') r`); assert.equal(r.ok, true); assert.equal((await snap()).gsig.id, 'gs01'); }
{ await r1(`select sigil_off('10440', false) r`); const r = await r1(`select gsigil_equip('gs01', '10440') r`); assert.equal(r.ok, false); assert.equal(r.reason, 'exclusive'); assert.equal((await snap()).sigil, 0, '다시 장착'); }
// 만들지 않은 증표 · 남의 증표
{ const r = await r1(`select sigil_off('10051', true) r`); assert.equal(r.ok, false); assert.equal(r.reason, 'not crafted'); }
await fails(`select sigil_off('10440', true) r`, /login required/, '');
console.log('OK sigil_off_1215');
