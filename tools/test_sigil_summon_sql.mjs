// 증표 소환 개편 SQL 검사 (빈 PostgreSQL WASM): 프리미엄/스페셜 확률 · 천장 50/150 · 대상 UR = 스페셜 픽업 · 전용 MR 제외 · 완제 중복 보관
// · 소환권/심연석 교환 · 인재 소환권 교환 · 무료 1회 · 상점 상품 · 우편 증표 소환권 · 재실행 안전
// 실행: node tools/test_sigil_summon_sql.mjs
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

// 1) 표 · 점검
assert.equal(await ok('sigil_summon_check_staging.sql'), true, 'check ok');
{ const c = await q(`select rarity, count(*)::int n, count(*) filter (where kind = 'ex')::int ex from sigil_summon_pool group by 1 order by 1`);
  assert.deepEqual(Object.fromEntries(c.map(x => [x.rarity, [x.n, x.ex]])), { HR: [11, 0], N: [11, 0], R: [10, 0], SR: [23, 12], UR: [39, 23] });
  assert.equal((await q(`select count(*)::int n from sigil_summon_pool p join (values ('10051'),('10118')) v(i) on false`))[0].n, 0); }
{ const S = await r1(`select ssum_status() r`);
  assert.equal(S.target.id, '10440', '대상 UR = 최신 픽업 하지혜'); assert.equal(S.target.name, '저주받은 브로치');
  assert.equal(S.cfg.ss_gem, 150); assert.equal(S.cfg.ss_ceil, 50); assert.equal(S.pool.length, 94); assert.equal(S.rates.length, 22); }

// 2) 확률 (천장을 잠시 끄고 10,000회 · 허용 ±1.3%p)
const dist = async banner => {
  const rows = await q(`select x->>'rarity' ra, (x->>'full')::boolean f, (x->>'tgt')::boolean t, count(*)::int n from jsonb_array_elements(_ssum_roll('${U}', '${banner}', 10000)) x group by 1, 2, 3`);
  return k => rows.filter(k).reduce((a, x) => a + x.n, 0) / 100; };
await q(`select _sgacha_state('${U}')`);
await db.exec(`update sigil_gacha_config set v = 1000000 where key in ('ss_ceil', 'ss_pick_after')`);
{ const P = await dist('prem');
  const exp = [['N', false, 0], ['N', true, 25], ['R', true, 15], ['HR', false, 20], ['HR', true, 10], ['SR', false, 17], ['SR', true, 2], ['UR', false, 10], ['UR', true, 1]];
  for (const [g, f, p] of exp) { const got = P(x => x.ra === g && x.f === f); assert(Math.abs(got - p) < 1.3, `prem ${g} ${f} ${got} vs ${p}`); }
  assert.equal(P(x => x.t), 0); }
{ const S = await dist('spec');
  const exp = [['N', true, false, 23], ['R', true, false, 14], ['HR', false, false, 17], ['HR', true, false, 9], ['SR', false, false, 15], ['SR', true, false, 2], ['UR', false, false, 8], ['UR', true, false, 1], ['UR', false, true, 10], ['UR', true, true, 1]];
  for (const [g, f, t, p] of exp) { const got = S(x => x.ra === g && x.f === f && x.t === t); assert(Math.abs(got - p) < 1.3, `spec ${g} ${f} ${t} ${got} vs ${p}`); } }
{ const t = await q(`select count(*)::int n from (select jsonb_array_elements(_ssum_roll('${U}', 'spec', 1500)) x) z where x->>'id' = '10440' and not (x->>'tgt')::boolean`);
  assert.equal(t[0].n, 0, '스페셜 일반 UR 구간에는 대상 없음'); }
{ const mr = await q(`select count(*)::int n from jsonb_array_elements(_ssum_roll('${U}', 'prem', 1500)) x where x->>'id' in ('10052','10061','10173','10177','10178')`);
  assert.equal(mr[0].n, 0, '전용 MR 안 나옴'); }
await db.exec(`update sigil_gacha_config set v = 50 where key = 'ss_ceil'; update sigil_gacha_config set v = 2 where key = 'ss_pick_after'`);

// 3) 천장 (인재 소환과 같은 방식): UR 완제 없이 50회째 = UR 완제 · 스페셜: 대상 아닌 UR 완제 2번 뒤 다음 UR 완제 = 대상
await db.exec(`update sigil_gacha_state set p_cnt = 0 where user_id = '${U}'; delete from sigil_spec_pity where user_id = '${U}'`);
const urFull = x => x.full && x.rarity === 'UR';
for (const banner of ['prem', 'spec']) {
  const list = (await q(`select x from jsonb_array_elements(_ssum_roll('${U}', '${banner}', 3000)) x`)).map(r => r.x);
  let miss = 0, off = 0, forced = 0, picked = 0;
  for (const x of list) {
    if (miss >= 49) { assert(urFull(x), `${banner} 50회째 UR 완제`); }
    if (x.why === 'ur_pity') { assert.equal(miss, 49, `${banner} 천장은 49회 뒤에만`); forced++; }
    if (banner === 'spec' && urFull(x)) { if (off >= 2) { assert(x.tgt, '세 번째 UR 완제 = 대상'); } if (x.why === 'pickup') { assert.equal(off, 2); picked++; } }
    if (banner === 'prem') assert(!x.tgt);
    if (urFull(x)) { miss = 0; off = x.tgt ? 0 : off + 1; } else miss++;
    assert(miss <= 49);
  }
  assert(forced > 0, `${banner} 천장 발생`); if (banner === 'spec') assert(picked > 0, '대상 확정 발생');
  const S = await r1(`select ssum_status() r`);
  assert.equal(banner === 'prem' ? S.p_cnt : S.s_cnt, miss); if (banner === 'spec') assert.equal(S.s_off, off);
}
{ const k = (await q(`select banner_id from sigil_spec_pity where user_id = '${U}'`)).map(r => r.banner_id); assert.deepEqual(k, ['hajihye-20261113'], '배너별 기록'); }

// 4) 완제: 처음엔 LV1(plus 0) · 조각 유지 · 다음부터 중복 개수
await db.exec(`insert into player_gsigils (user_id, gid, plus, frags) values ('${V}', 'gs01', null, 7)`);
{ const f1 = await r1(`select _ssum_full('${V}', 'gen', 'gs01') r`); const f2 = await r1(`select _ssum_full('${V}', 'gen', 'gs01') r`); const f3 = await r1(`select _ssum_full('${V}', 'ex', '10440') r`);
  assert.deepEqual([f1, f2, f3], [false, true, false]);
  assert.deepEqual((await q(`select plus, frags from player_gsigils where user_id = '${V}' and gid = 'gs01'`))[0], { plus: 0, frags: 7 });
  assert.deepEqual((await q(`select plus from player_sigils where user_id = '${V}' and card_id = '10440'`))[0], { plus: 0 });
  assert.equal((await q(`select n from sigil_dups where user_id = '${V}' and item = 'gs01'`))[0].n, 1);
  assert.deepEqual((await r1(`select ssum_status() r`, V)).dups, { gs01: 1 }); }

// 5) 소환권 · 심연석 교환 소환
{ const g0 = await gem();
  await fails(`select ssum_pull('prem', 1, 'ticket') r`, /not enough ticket/);
  const a = await r1(`select ssum_pull('prem', 10, 'gem') r`); assert.equal(a.results.length, 10); assert.equal(g0 - await gem(), 1500);
  const b = await r1(`select ssum_pull('spec', 1, 'gem') r`); assert.equal(b.results.length, 1); assert.equal(g0 - await gem(), 1650);
  await q(`update sigil_gacha_state set tickets = 10, sp_tickets = 1 where user_id = '${U}'`);
  const c = await r1(`select ssum_pull('prem', 10, 'ticket') r`); assert.equal(c.tickets, 0); assert.equal(g0 - await gem(), 1650);
  const d = await r1(`select ssum_pull('spec', 1) r`); assert.equal(d.sp_tickets, 0);
  await fails(`select ssum_pull('spec', 10) r`, /not enough ticket/);
  await fails(`select ssum_pull('x', 1) r`, /invalid request/); await fails(`select ssum_pull('prem', 5) r`, /invalid request/);
  await fails(`select ssum_pull('prem', 1, 'gem') r`, /not enough gem/, V);
  const e = await r1(`select sgacha_pull(1) r`); assert.equal(e.results.length, 1); assert.equal(g0 - await gem(), 1800, '예전 호출 = 프리미엄 심연석 150');
  await q(`update sigil_gacha_state set tickets = 3 where user_id = '${U}'`);
  const f = await r1(`select ssum_pull('prem', 10, 'gem') r`); assert.equal(f.tickets, 0); assert.equal(g0 - await gem(), 1800 + 1050, '모자란 7장만 심연석');
  await fails(`select sgacha_pity_claim('10051') r`, /removed/);
  assert.equal((await q(`select count(*)::int n from sigil_gacha_log where user_id = '${U}' and mode in ('prem:gem', 'spec:gem', 'prem:ticket', 'spec:ticket')`))[0].n, 6); }
// 스페셜 닫힘: 픽업 인재에 전용 증표가 없으면
await db.exec(`insert into special_banners values ('nosig', '10001', '2026-12-01', null, true)`);
await fails(`select ssum_pull('spec', 1, 'gem') r`, /special closed/);
assert.equal((await r1(`select ssum_status() r`)).target, null);
await db.exec(`update special_banners set active = false where id = 'nosig'`);

// 6) 무료 1회 (프리미엄 확률, 하루 1번)
await fails(`select sgacha_free() r`, /not done/);
await db.exec(`insert into daily_progress values ('${U}', (now() at time zone 'Asia/Seoul')::date, '{}', '["all"]')`);
{ const S = await r1(`select ssum_status() r`); assert.equal(S.free_ready, true);
  const f = await r1(`select sgacha_free() r`); assert.equal(f.results.length, 1); assert.equal(f.free_ready, false);
  await fails(`select sgacha_free() r`, /already claimed/); }

// 7) 인재 소환권 교환
{ const g0 = await gem();
  const a = await r1(`select summon_ticket_exchange('premium', 10) r`); assert.equal(a.tickets, 10); assert.equal(g0 - await gem(), 1500);
  const b = await r1(`select summon_ticket_exchange('special', 1) r`); assert.equal(b.tickets, 1); assert.equal(g0 - await gem(), 1650);
  await fails(`select summon_ticket_exchange('special', 11) r`, /invalid request/); await fails(`select summon_ticket_exchange('x', 1) r`, /invalid request/);
  await fails(`select summon_ticket_exchange('premium', 1) r`, /not enough gem/, V); }

// 8) 상점 상품 · 우편 증표 소환권
{ const p = await q(`select sku, price_krw, month_max, reward from shop_products where sku like 'sp%' or sku like 'ss%' order by sort`);
  assert.deepEqual(p.map(x => [x.sku, x.price_krw, x.month_max]), [['sprem_10', 11000, 3], ['sprem_25', 33000, 3], ['sprem_45', 66000, 2], ['sspec_10', 11000, 3], ['sspec_25', 33000, 3], ['sspec_45', 66000, 2]]);
  assert.deepEqual(p[5].reward, { sigil_sp_tickets: 45 });
  assert.equal((await q(`select price_gem from shop_gem_items where sku = 'gem_sprem_ticket'`))[0].price_gem, 150);
  const pl = await r1(`select _shop_mail_payload('{"sigil_tickets":10,"sigil_sp_tickets":3,"gem_free":5}') r`);
  assert.deepEqual(pl, { gem: 5, sigil_tickets: 10, sigil_sp_tickets: 3 });
  await db.exec(`update sigil_gacha_state set tickets = 0, sp_tickets = 0 where user_id = '${U}';
    insert into player_mail (user_id, payload) values ('${U}', '{"sigil_tickets":10}'), ('${U}', '{"sigil_sp_tickets":25,"gem":3}');`);
  const m1 = await r1(`select mail_msg_claim((select min(id) from player_mail)) r`); assert.equal(m1.got.sigil_tickets, 10);
  const again = await r1(`select mail_msg_claim((select min(id) from player_mail)) r`); assert.equal(again.ok, false, '두 번 못 받음');
  const all = await r1(`select mail_claim_all() r`); assert.equal(all.claimed, 1); assert.equal(all.got.sigil_sp_tickets, 25); assert.equal(all.got.gem, 3);
  const st = await r1(`select ssum_status() r`); assert.equal(st.tickets, 10); assert.equal(st.sp_tickets, 25); }
// 재실행해도 래퍼가 두 번 감기지 않음
await db.exec(unguard(await rd('sigil_summon_staging.sql')));
assert.equal((await q(`select count(*)::int n from pg_proc where proname like '_mail_msg_claim_base_sigil%'`))[0].n, 1);
await db.exec(`insert into player_mail (user_id, payload) values ('${U}', '{"sigil_tickets":1}')`);
assert.equal((await r1(`select mail_msg_claim((select max(id) from player_mail)) r`)).got.sigil_tickets, 1);
assert.equal((await r1(`select ssum_status() r`)).tickets, 11);
console.log('sigil summon SQL PASS: pool 94 (MR 제외) · prem/spec 확률 · 천장 50/150 대상 · 대상 = 픽업 · 완제 중복 · 소환권/심연석 · 무료 · 인재 소환권 교환 · 상점 6+2 · 우편 · 재실행 안전');
