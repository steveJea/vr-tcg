// supabase/trade_direct_fix1214_staging.sql 검증 (지정 거래: 원하는 물건 확인 · 드링크만 보낼 때 최소 드링크) — 기반: trade_board · trade_buynow_search · trade_wanted · trade_direct (PGlite)
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP: @electric-sql/pglite 없음'); process.exit(0); }
const db = new PGlite();
const id = n => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`;
const ADMIN = id(1), A = id(2), B = id(3), C = id(4), D = id(5);
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now(), last_sign_in_at timestamptz, raw_user_meta_data jsonb default '{}');
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
create table public.profiles (id uuid primary key, nickname text);
create table public.matches (id bigint generated always as identity primary key, user_id uuid, result text, reason text, turns int, damage int, mvp_name text, created_at timestamptz default now());
create table public.gallery (user_id uuid, card_id text, count int, mvp_count int);
insert into auth.users (id, email, email_confirmed_at) values ('${ADMIN}','stevejean77@gmail.com',now()),('${A}','a@x',now()),('${B}','b@x',now()),('${C}','c@x',now()),('${D}','d@x',now());
insert into profiles (id, nickname) values ('${A}','에이'),('${B}','비'),('${C}','씨'),('${D}','디');`);
const src = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const run = f => db.exec(src(f));
for (const f of ['story.sql', 'gacha.sql', 'story_server.sql', 'story_gacha.sql', 'story_levels.sql', 'story_merge.sql', 'story_ch2.sql', 'story_cards_1022.sql', 'story_leader_lock.sql', 'story_level_stats.sql', 'story_min_battle.sql', 'admin.sql', 'phaseE_1.sql', 'phaseE_2.sql', 'quest.sql', 'quest_sweep.sql', 'phaseE_3.sql', 'phaseE_4.sql', 'phaseE_5.sql', 'story_ch3.sql', 'pvp.sql', 'pvp_tier.sql', 'gem.sql', 'guild.sql', 'guild2.sql', 'guild3.sql', 'tower_v2.sql', 'gear_v1.sql', 'gear_drops.sql', 'gear_sigil.sql', 'story_ch1_reward.sql', 'trade_origin.sql', 'trade_origin_v2.sql', 'trade_drink.sql']) await run(f);
await db.exec(`create table if not exists public.war_decks (user_id uuid primary key, def1 jsonb, def2 jsonb, atk1 jsonb, atk2 jsonb, updated_at timestamptz default now())`);
await run('trade_board.sql'); await run('trade_admin.sql'); await run('trade_buynow_search.sql'); await run('trade_buynow_search.sql');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sv = async s => Object.values((await db.query(s)).rows[0] || { x: null })[0];
const as = async (sub, sql, role = 'authenticated') => { await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(sub ? { sub } : {})}', false); set role ${role};`); try { return (await db.query(sql)).rows[0]?.r; } catch (e) { return { err: e.message }; } finally { await db.exec('reset role'); } };
const E = (r, m) => r && r.err && r.err.includes(m);
// 등급별 카드·장비 id
const cg = async g => sv(`select id from story_card_pool where grade = '${g}' order by id limit 1`);
const HR = await cg('HIGH RARE'), SR = await cg('SUPER RARE'), NR = await cg('RARE'), YURI = '10325';
const gt = async t => sv(`select id from gear_defs where tier = ${t} and not event_only order by id limit 1`);
const G2 = await gt(2), G4 = await gt(4), G5 = await gt(5);
const users = [A, B, C, D];
await db.exec(`update auth.users set created_at = now() - interval '30 days'; update trade_config set val = 100 where key = 'daily_trades';`);
for (const u of users) await db.exec(`insert into player_state (user_id, level, stamina) values ('${u}', 30, 40) on conflict (user_id) do update set level = 30;
  insert into player_wallet (user_id, gold) values ('${u}', 1000000) on conflict (user_id) do update set gold = 1000000;
  insert into player_items (user_id, item, tradable, bound) values ('${u}', 'drink', 10000, 50) on conflict (user_id, item) do update set tradable = 10000, bound = 50;`);
const card = (uid, id, extra = {}) => ({ uid, id, level: 7, exp: 3, totalExp: 99, boost: { ATK: 2 }, src: 'recruit', bound: false, ...extra });
const own = { [A]: [card('a1', SR), card('a2', HR), card('a3', YURI), card('a4', NR, { bound: true, src: 'story' }), card('a5', NR, { locked: true }), card('a6', HR, { locked: true, dlk: true }), card('a7', NR)],
  [B]: [card('b1', HR), card('b2', NR), card('b3', SR), card('b4', YURI)], [C]: [card('c1', NR)], [D]: [card('d1', NR)] };
for (const u of users) await db.query(`insert into story_progress (user_id, data) values ($1, $2) on conflict (user_id) do update set data = excluded.data`, [u, JSON.stringify({ owned: own[u], leader: u === A ? 'a7' : null, decks: u === A ? [{ uids: ['a6', 'a2'] }] : [] })]);
const gear = async (u, def, extra = '') => sv(`insert into player_gear (user_id, def_id, plus, opts, source${extra ? ', ' + extra.split('=')[0] : ''}) values ('${u}', '${def}', 3, '[{"k":"atk","v":5}]', 'drop'${extra ? ', ' + extra.split('=')[1] : ''}) returning id`);
const gA2 = await gear(A, G2), gA4 = await gear(A, G4), gA5 = await gear(A, G5), gB2 = await gear(B, G2), gA2eq = await gear(A, G2, `equipped_card='${SR}'`), gB4 = await gear(B, G4);
await db.exec(`insert into player_sigils (user_id, card_id, plus, frags) values ('${A}', '${YURI}', 2, 7), ('${B}', '${YURI}', 1, 0) on conflict do nothing`);
// 보존량: 지갑+보관-소각, 드링크, 인재 수, 장비 수
async function totals() {
  const gold = +await sv(`select sum(gold) from player_wallet`) + +await sv(`select coalesce(sum(gold + fee_gold), 0) from trade_offers where status = 'pending'`);
  const drinks = +await sv(`select coalesce(sum((to_jsonb(l)->>'give_drinks')::int), 0) from trade_listings l where status = 'open'`) + +await sv(`select coalesce(sum((fees->>'direct_drinks')::int), 0) from trade_log`) + +await sv(`select sum(tradable + bound) from player_items`) + +await sv(`select coalesce(sum(drinks), 0) from trade_offers where status = 'pending'`);
  const cards = +await sv(`select sum(jsonb_array_length(data->'owned')) from story_progress`) + +await sv(`select coalesce(sum(jsonb_array_length(cards)), 0) from trade_listings where status = 'open'`) + +await sv(`select coalesce(sum(jsonb_array_length(cards)), 0) from trade_offers where status = 'pending'`);
  const gears = +await sv(`select count(*) from player_gear`) + +await sv(`select count(*) from player_mail where kind = 'gear' and reason = 'trade' and claimed_at is null`) + +await sv(`select coalesce(sum(jsonb_array_length(gear)), 0) from trade_listings where status = 'open'`) + +await sv(`select coalesce(sum(jsonb_array_length(gear)), 0) from trade_offers where status = 'pending'`);
  const burned = { gold: +await sv(`select coalesce(sum((fees->>'gold')::bigint + (fees->>'fix_buyer')::bigint + (fees->>'fix_seller')::bigint), 0) from trade_log`), drinks: +await sv(`select coalesce(sum((fees->>'drinks')::int), 0) from trade_log`) };
  return { gold: gold + burned.gold, drinks: drinks + burned.drinks, cards, gears };
}
let T0 = await totals();
const same = async m => { const t = await totals(); ok(JSON.stringify(t) === JSON.stringify(T0), `보존: ${m} ${JSON.stringify(t)}`); };

await run('mail_v2.sql'); await run('trade_wanted.sql'); await run('trade_direct.sql'); await run('trade_direct_fix1214_staging.sql'); await run('trade_direct_fix1214_staging.sql');
T0 = await totals();
const lid = r => r && r.listing_id;
const f = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[+i]);
const G6 = await sv("select id from gear_defs where tier = 6 order by id limit 1");
const J = o => JSON.stringify(o).replace(/'/g, "''");
const mn = async w => +await sv("select _trade_direct_min_drinks('" + J(w) + "'::jsonb)");
const wc = id => ({ k: 'card', id: String(id) }), wg = id => ({ k: 'gear', id: String(id) });
const arr = (a, t) => a ? "array[" + a.map(x => (t === 'text' ? "'" + x + "'" : x)).join(',') + "]::" + t + "[]" : "null::" + t + "[]";
const dl = (u, to, cards, gear, d, wants) => as(u, "select trade_direct_list('" + to + "', " + arr(cards, 'text') + ", " + arr(gear, 'bigint') + ", " + d + ", '', '" + J(wants) + "'::jsonb, '') r");
const da = (u, l, cards, gear, d, g) => as(u, "select trade_direct_accept(" + l + ", " + arr(cards, 'text') + ", " + arr(gear, 'bigint') + ", " + d + ", " + g + ") r");
ok(await mn([wc(HR)]) === 5 && await mn([wc(SR)]) === 20 && await mn([wc(NR)]) === 1 && await mn([wc(HR), wg(G4)]) === 10, '최소 드링크 = 원하는 물건 등급별 d_min 합 (HR 5 · SR 20 · N·R 1 · 희귀 장비 5)');
if (G6) ok(E(await dl(A, B, null, null, 500, [wg(G6)]), 'invalid want'), '거래 못 하는 장비(전설)를 원하면 불가');

// ---- 드링크만: 최소 드링크
ok(E(await dl(A, B, null, null, 4, [wc(HR)]), 'drink too low'), 'HR 원함 · 드링크 4 → 부족 (최소 5)');
ok(E(await dl(A, B, null, null, 19, [wc(SR)]), 'drink too low'), 'SR 원함 · 드링크 19 → 부족 (최소 20)');
ok(E(await dl(A, B, null, null, 24, [wg(G4), wc(SR)]), 'drink too low'), '장비 + SR 원함 · 드링크 24 → 부족 (최소 25)');
ok(E(await dl(A, B, null, null, 5, []), 'want required'), '드링크만 · 원하는 물건 없음 → 불가');
await same('실패한 지정 거래는 보관 없음');
const D1 = lid(await dl(A, B, null, null, 5, [wc(HR)])); ok(D1, 'HR 원함 · 드링크 5 → 보냄');
ok((await as(B, "select trade_direct_inbox() r")).listings.some(x => x.id === D1 && x.give_drinks === 5), '받는 사람 목록에 보임');
const my = (await as(A, "select trade_my() r")).listings.find(x => x.id === D1);
ok(my && my.direct === true && my.give_drinks === 5 && my.want_ids[0].id === String(HR) && my.target_name === '비', '내 거래에 받는 사람 · 드링크 · 원하는 물건');

// ---- 수락: 원하는 물건 확인
ok(E(await da(B, D1, ['b2'], null, 0, 0), 'want not met'), '다른 물건(N·R)을 내면 거절');
ok(E(await da(B, D1, null, null, 0, 0), 'nothing to offer'), '아무것도 안 내면 불가');
ok(E(await da(B, D1, null, null, 5, 0), 'price too high'), '드링크만 내면 불가');
await same('거절된 수락은 전부 되돌림');
const acc = await da(B, D1, ['b1'], null, 0, 0); ok(acc && acc.ok && acc.got_drinks === 4, '원하는 HR 을 내면 바로 완료 (드링크 5 - 소각 1 = 4)');
ok(+await sv("select count(*) from jsonb_array_elements((select data->'owned' from story_progress where user_id = '" + A + "')) x where x->>'id' = '" + HR + "'") >= 2, 'A 가 HR 을 받음');
await same('완료');

// ---- 여러 개 원함 = 전부 / 장비 원함 / 물건 함께 보냄 (최소 드링크 없음)
const D2 = lid(await dl(A, C, null, null, 25, [wg(G4), wc(SR)])); ok(D2, '장비 + SR 원함 · 드링크 25 → 보냄');
ok(E(await da(C, D2, ['c1'], null, 0, 0), 'want not met'), '둘 중 하나도 없으면 거절');
const D3 = lid(await dl(A, B, ['a2'], null, 0, [wc(SR), wc(YURI)])); ok(D3, '물건 함께 보냄 · 드링크 0 → 최소 드링크 없음');
ok(E(await da(B, D3, ['b3'], null, 0, 0), 'want not met'), '원하는 2개 중 1개만 내면 거절');
const acc3 = await da(B, D3, ['b3', 'b4'], null, 0, 0); ok(acc3 && acc3.ok, '원하는 2개를 모두 내면 완료');
await same('물건 지정 거래 완료');
// 원하는 물건 없는 지정 거래는 예전과 같음 (재화로 제안)
const D4 = lid(await dl(A, B, ['a1'], null, 0, [])); ok(D4, '원하는 물건 없이 물건만 보냄');
ok(!E(await da(B, D4, null, null, 5, 0), 'want'), '원하는 물건이 없으면 재화로도 수락 가능 (예전과 같음)');
// 두 번 실행해도 같은 함수 · 이미 끝난 글
ok(E(await da(B, D1, ['b1'], null, 0, 0), 'listing'), '끝난 글은 수락 불가');
console.log(fails ? fails + ' FAIL' : 'ALL OK'); process.exit(fails ? 1 : 0);
