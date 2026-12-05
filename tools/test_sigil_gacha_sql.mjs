// 증표 뽑기 SQL 검사 (빈 PostgreSQL WASM): 확률 분포 · 천장(10회 안 UR 이상) · 누적 50회 선택 · 보유 인재 우선 · 심연석/뽑기권/무료 · 교환 · 상점 우편 · 스토리 보스 드롭
// 실행: node tools/test_sigil_gacha_sql.mjs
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
// 이 검사에 필요한 바깥 부품만 최소로 (심연석·일일 미션·상점·보스 드롭 표)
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
create table public.guild_shop (item text primary key, ord int not null default 0, price int not null check (price > 0), gives jsonb not null, limit_kind text check (limit_kind in ('day', 'week', 'once')), limit_n int, min_level int not null default 1, active boolean not null default true);
create table public.pvp_shop (item text primary key, ord int not null default 0, price int not null check (price > 0), gives jsonb not null, limit_grp text, limit_kind text check (limit_kind in ('day', 'week', 'month')), limit_n int, active boolean not null default true);
`);
const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${U}', 'stevejean77@gmail.com'), ('${V}', 'other@example.com');
insert into public.story_progress values ('${U}', '{"owned":[{"id":"10051"},{"id":"10118"}]}'), ('${V}', '{"owned":[]}');
insert into public.player_wallet values ('${U}', 1000, 5000), ('${V}', 0, 0);`);
await db.exec(unguard(await rd('sigil_v2_staging.sql')));
for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_gacha_staging.sql')));   // 두 번 실행해도 안전
const q = async (sql, as = U) => { await db.exec(`set request.jwt.claim.sub = '${as}'`); return (await db.query(sql)).rows; };
const r1 = async (sql, as) => (await q(sql, as))[0].r;
const fails = async (sql, re, as) => { try { await q(sql, as); } catch (e) { assert.match(e.message, re, sql); return; } assert.fail('should fail: ' + sql); };
const ok = async f => (await db.query((await rd(f)).replace(/^--.*$/mg, '').replace(/\(select system_identifier::text from pg_catalog\.pg_control_system\(\)\)/g, "'7703759698107299042'"))).rows.at(-1).ok;

// 1) 표·점검 SQL
assert.equal(await ok('sigil_gacha_check_staging.sql'), true, 'check ok');
{ const c = await q(`select cat, pct::float p, (select count(*)::int from sigil_gacha_pool p where p.cat = c.cat) n from sigil_gacha_cat c order by ord`);
  assert.deepEqual(c.map(x => [x.cat, x.p, x.n]), [['gen_n', 30, 11], ['gen_r', 22.5, 10], ['gen_hr', 15, 11], ['gen_sr', 10, 11], ['gen_ur', 5, 16], ['ex', 15, 35], ['mr_ex', 2.5, 5]]); }
assert.equal((await q(`select count(*)::int n from sigil_sources where source = 'gacha'`))[0].n, 40);

// 2) 확률 분포 (20,000회, 허용 ±1.2%p)
{ const rows = await q(`select r->>'cat' cat, count(*)::int n from (select _sgacha_pick('{}'::text[], false) r from generate_series(1, 20000)) t group by 1`);
  const exp = { gen_n: 30, gen_r: 22.5, gen_hr: 15, gen_sr: 10, gen_ur: 5, ex: 15, mr_ex: 2.5 };
  for (const [c, p] of Object.entries(exp)) { const got = (rows.find(x => x.cat === c)?.n || 0) / 200; assert(Math.abs(got - p) < 1.2, `${c} ${got} vs ${p}`); }
  const f = await q(`select r->>'cat' cat, r->>'rarity' ra, count(*)::int n from (select _sgacha_pick('{}'::text[], true) r from generate_series(1, 10000)) t group by 1, 2`);
  assert(f.every(x => x.ra === 'UR' || x.ra === 'MR'), '천장은 UR 이상만');
  const share = c => (f.filter(x => x.cat === c).reduce((a, x) => a + x.n, 0)) / 100;
  assert(Math.abs(share('gen_ur') - 63.16) < 2.5 && Math.abs(share('ex') - 31.58) < 2.5, `천장 분포 ${share('gen_ur')}/${share('ex')}`); }
// 보유 인재 우선: 10051 · 10118 만 가진 사람이 전용 구간에서 뽑으면 그 둘 안에서만
{ const rows = await q(`select r->>'id' id from (select _sgacha_pick(array['10051','10118'], false) r from generate_series(1, 3000)) t where r->>'cat' = 'ex' group by 1`);
  assert(rows.length >= 1 && rows.every(x => ['10051', '10118'].includes(x.id)), JSON.stringify(rows)); }

// 3) 심연석·뽑기권·천장
{ const gem0 = (await q(`select gem_free + gem_paid g from player_wallet where user_id = '${U}'`))[0].g;
  const a = await r1(`select sgacha_pull(1) r`); assert.equal(a.results.length, 1); assert.equal(a.results[0].n, 10);
  const b = await r1(`select sgacha_pull(10) r`); assert.equal(b.results.length, 10);
  const gem1 = (await q(`select gem_free + gem_paid g from player_wallet where user_id = '${U}'`))[0].g;
  assert.equal(Number(gem0) - Number(gem1), 300 + 2700, '심연석 300 + 2700');
  assert.equal(b.pulls, 11);
  await fails(`select sgacha_pull(5) r`, /invalid request/); await fails(`select sgacha_pull(1, 'x') r`, /invalid request/);
  await fails(`select sgacha_pull(1) r`, /not enough gem/, V);
  await fails(`select sgacha_pull(1, 'ticket') r`, /not enough ticket/); }
await db.exec(unguard(await rd('sigil_gacha_admin_grant_staging.sql')));
{ const s = await r1(`select sgacha_status() r`); assert.equal(s.tickets, 100); assert.equal(s.cfg.price_10, 2700); assert.equal(s.rates.length, 7);
  assert.equal(s.rates.find(x => x.cat === 'ex').items.length, 35);
  // 천장: 뽑기 순서 전체에서 UR 이상 사이 간격이 9회를 넘지 않음 (뽑기권 10회 × 9 = 90회 → 누적 100회)
  for (let i = 0; i < 9; i++) await r1(`select sgacha_pull(10, 'ticket') r`);
  const seq = (await q(`select e.r->>'rarity' ra from sigil_gacha_log l, jsonb_array_elements(l.results) with ordinality as e(r, n) where l.user_id = '${U}' and l.mode in ('gem', 'ticket') order by l.id, e.n`)).map(x => x.ra);
  let gap = 0, maxgap = 0; for (const ra of seq) { if (ra === 'UR' || ra === 'MR') gap = 0; else { gap++; maxgap = Math.max(maxgap, gap); } }
  assert(maxgap <= 9, `천장 간격 ${maxgap}`); assert.equal(seq.length, 101);
  const t = await r1(`select sgacha_status() r`); assert.equal(t.tickets, 10); assert.equal(t.pulls, 101); assert.equal(t.pity_ready, 2); }

// 4) 누적 50회: 전용 증표 선택 조각 50
{ const before = (await q(`select coalesce((select frags from player_sigils where user_id = '${U}' and card_id = '10304'), 0)::int f`))[0].f;
  const p = await r1(`select sgacha_pity_claim('10304') r`); assert.equal(p.pity_ready, 1);
  const after = (await q(`select frags::int f from player_sigils where user_id = '${U}' and card_id = '10304'`))[0].f; assert.equal(after - before, 50);
  await r1(`select sgacha_pity_claim('10304') r`); await fails(`select sgacha_pity_claim('10304') r`, /not ready/);
  await fails(`select sgacha_pity_claim('gs01') r`, /invalid item/); }

// 5) 무료 1회: 일일 미션 모두 완료를 받은 날
{ await fails(`select sgacha_free() r`, /not done/);
  await db.exec(`insert into daily_progress (user_id, day, claimed) values ('${U}', _gem_day(), '["all"]')`);
  assert.equal((await r1(`select sgacha_status() r`)).free_ready, true);
  const f = await r1(`select sgacha_free() r`); assert.equal(f.results.length, 1); assert.equal(f.results[0].n, 5); assert.equal(f.free_ready, false); assert.equal(f.pulls, 102);
  await fails(`select sgacha_free() r`, /already claimed/); }

// 6) 조각 교환 (3:1): 범용→범용 · 범용→전용 · 전용→범용
{ await db.exec(`insert into player_gsigils (user_id, gid, plus, frags) values ('${U}', 'gs01', null, 30) on conflict (user_id, gid) do update set frags = 30;
  insert into player_sigils (user_id, card_id, plus, frags) values ('${U}', '10051', null, 30) on conflict (user_id, card_id) do update set frags = 30;
  update player_gsigils set frags = 0 where user_id = '${U}' and gid = 'gs02'`);
  const a = await r1(`select sigil_exchange('gs01', 'gs02', 4) r`); assert.equal(a.ok, true); assert.equal(a.spent, 12);
  assert.equal((await q(`select frags::int f from player_gsigils where user_id = '${U}' and gid = 'gs02'`))[0].f, 4);
  assert.equal((await r1(`select sigil_exchange('gs01', '10051', 1) r`)).ok, true);
  assert.equal((await r1(`select sigil_exchange('10051', 'gs03', 2) r`)).ok, true);
  assert.equal((await r1(`select sigil_exchange('gs01', 'gs01', 1) r`)).reason, 'invalid');
  assert.equal((await r1(`select sigil_exchange('gs01', 'gs02', 99) r`)).reason, 'not enough frags');
  assert.equal((await r1(`select sigil_exchange('gs02', 'zzz', 1) r`)).reason, 'no exchange'); }

// 7) 상점 범용 조각 선택 → 우편 → 받기
{ assert.equal((await q(`select count(*)::int n from guild_shop where item = 'gsig_pick' and gives = '{"sigil":{"pick":"gen","n":3}}'`))[0].n, 1);
  assert.equal((await q(`select count(*)::int n from pvp_shop where item = 'gsig_pick'`))[0].n, 1);
  const mid = (await db.query(`insert into player_mail (user_id, kind, payload, reason, expires_at) values ('${U}', 'sigil_frag', '{"n":5,"pick":"gen"}', 'pvp_shop', now() + interval '1 day') returning id`)).rows[0].id;
  assert.equal((await r1(`select sigil_mail_claim(${mid}, '10051') r`)).reason, 'not selectable');
  const f0 = (await q(`select coalesce((select frags from player_gsigils where user_id = '${U}' and gid = 'gs05'), 0)::int f`))[0].f;
  const c = await r1(`select sigil_mail_claim(${mid}, 'gs05') r`); assert.equal(c.ok, true);
  assert.equal((await q(`select frags::int f from player_gsigils where user_id = '${U}' and gid = 'gs05'`))[0].f - f0, 5);
  assert.equal((await r1(`select sigil_mail_claim(${mid}, 'gs05') r`)).reason, 'not found'); }

// 8) 스토리 보스 소탕 드롭: 전용 40종 전체 · 15% · 하루 3개
{ await db.exec(`update sigil_drop_config set v = 100 where key = 'story_boss_pct'`);
  let got = 0; for (let i = 0; i < 6; i++) got += (await r1(`select _sigil_story_roll('${U}', 3) r`)).length;
  assert.equal(got, 3, '하루 3개');
  await db.exec(`update sigil_drop_config set v = 0 where key = 'story_boss_on'`);
  assert.equal((await r1(`select _sigil_story_roll('${U}', 3) r`)).length, 0);
  await db.exec(`update sigil_drop_config set v = 1 where key = 'story_boss_on'; delete from sigil_daily; update sigil_drop_config set v = 100 where key = 'story_boss_daily'`);
  const seen = new Set(); for (let i = 0; i < 400 && seen.size < 30; i++) seen.add((await r1(`select _sigil_story_roll('${V}', 5) r`))[0]);
  assert(seen.size > 15, '보유 인재 없으면 40종 전체에서'); }
// 6) 12/5 범용 59종 교체: 예전 9종(g01~g09) 보유 → 새 증표로 (단계·조각·장착 그대로) · 예전 확률 구간 정리 · 두 번 실행해도 안전
{ await db.exec(`insert into sigil_gen_defs (gid, name, rarity, icon, steps) values ('g01', '피의 서약', 'SR', 'x', '[]'), ('g04', '광기의 눈', 'UR', 'x', '[]'), ('g09', '심연의 파편', 'MR', 'x', '[]');
    insert into sigil_gacha_cat (cat, ord, pct, forced_w, label) values ('mr_gen', 9, 2.5, 2.5, '범용 MR');
    alter table sigil_gacha_pool drop constraint sigil_gacha_pool_rarity_check;
    insert into sigil_gacha_pool (cat, item, kind, rarity) values ('mr_gen', 'g09', 'gen', 'MR'), ('gen_sr', 'g01', 'gen', 'SR');
    delete from player_gsigils where user_id = '${V}';
    insert into player_gsigils (user_id, gid, plus, frags, equipped_card) values ('${V}', 'g04', 5, 7, '10051'), ('${V}', 'g01', null, 30, null), ('${V}', 'gs33', 1, 5, null), ('${V}', 'g09', 2, 0, '10118');`);
  for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_gen59_staging.sql')));
  assert.equal(await ok('sigil_gen59_check_staging.sql'), true, 'gen59 check ok');
  const rows = await q(`select gid, plus, frags, equipped_card from player_gsigils where user_id = '${V}' order by gid`);
  assert.deepEqual(rows.map(x => [x.gid, x.plus, x.frags, x.equipped_card]), [['gs33', 1, 35, null], ['gs48', 5, 7, '10051'], ['gs50', 2, 0, '10118']], JSON.stringify(rows));
  assert.equal((await q(`select count(*)::int n from sigil_gen_defs`))[0].n, 59);
  assert.equal((await q(`select count(*)::int n from sigil_gacha_pool where item in ('g01', 'g09')`))[0].n, 0);
  await fails(`insert into sigil_gacha_pool (cat, item, kind, rarity) values ('gen_n', 'zz', 'gen', 'XX')`, /check/); }

console.log('sigil gacha SQL PASS: pool 99 · rates (임시) 30/22.5/15/10/5/15/2.5 · gen59 migration · pity ≤9 gap · pity50 pick · owned-first · gem/ticket/free · exchange gen · shop mail · story boss all 40 · rerun safe');
