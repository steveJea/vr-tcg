// supabase/trade_fix1214c_staging.sql 검증 (등급 1단계 규칙: 인재 + 장비) — PGlite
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
const G2 = await gt(2), G4 = await gt(4), G5 = await gt(5);const users = [A, B, C, D];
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

const gd = async (tt, k) => sv("select id from gear_defs where tier = " + tt + " and not event_only order by id offset " + k + " limit 1");
const D1a = await gd(1,0), D3a = await gd(3,0), D4a = await gd(4,0), D4b = await gd(4,1), D5a = await gd(5,0), D5b = await gd(5,1), D6 = await sv("select id from gear_defs where tier = 6 order by id limit 1");
const gearIds = {};
for (const [u, p] of [[A,'a'],[B,'b'],[C,'c'],[D,'d']]) { gearIds[p] = {}; let k = 0; for (const d of [D1a, D3a, D4a, D4b, D5a, D5b]) { gearIds[p][k++] = +(await gear(u, d)); } }
// gearIds[p][0]=낡은 [1]=고급 [2]=희귀 [3]=희귀 [4]=영웅 [5]=영웅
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


await run('mail_v2.sql'); await run('trade_wanted.sql'); await run('trade_direct.sql');
await run('trade_fix1214b_staging.sql'); await run('trade_fix1214c_staging.sql'); await run('trade_fix1214c_staging.sql');
const cg2 = async (g, off = 0) => sv("select id from story_card_pool where grade = '" + g + "' order by id offset " + off + " limit 1");
const N = await cg2('NORMAL'), R = await cg2('RARE'), HR2 = await cg2('HIGH RARE'), SR2 = await cg2('SUPER RARE'), UR = await cg2('ULTRA RARE');
const MR = await cg2('MYTHIC RARE'), LR = await cg2('LEGENDARY RARE');
console.log('grades', { N, R, HR2, SR2, UR, MR, LR });
const rk = async id => +await sv("select _trade_card_rank('" + id + "')");
ok(await rk(N) === 0 && await rk(R) === 1 && await rk(HR2) === 2 && await rk(SR2) === 3 && await rk(UR) === 4, '등급 순서 N<R<HR2<SR2<UR');
if (MR) ok(await rk(MR) === 5, 'MR = 5'); if (LR) ok(await rk(LR) === 6, 'LR = 6'); else console.log('skip LR (데이터 없음)');

// 모두 레벨 30 · 30일 전 가입 · 넉넉한 재화
await db.exec("update auth.users set created_at = now() - interval '30 days'; update trade_config set val = 1000 where key in ('daily_trades','same_partner_7d','max_open_listings','max_open_offers');");
const users2 = [A, B, C, D];
for (const u of users2) await db.exec("insert into player_state (user_id, level, stamina) values ('" + u + "', 30, 40) on conflict (user_id) do update set level = 30; insert into player_wallet (user_id, gold) values ('" + u + "', 1000000) on conflict (user_id) do update set gold = 1000000; insert into player_items (user_id, item, tradable, bound) values ('" + u + "', 'drink', 100000, 50) on conflict (user_id, item) do update set tradable = 100000, bound = 50;");
const card2 = (uid, id) => ({ uid, id, level: 7, exp: 3, totalExp: 99, boost: { ATK: 2 }, src: 'recruit', bound: false });
const mk = (p, ids) => ids.map((id, i) => card2(p + i, id));
// A: n,r,hr 여러 장 + sr, ur / B: 같은 구성 / C, D 도
const ids = [N, R, HR2, HR2, HR2, HR2, HR2, SR2, UR, SR2, UR, SR2, UR, SR2, UR, UR];
for (const [u, p] of [[A, 'a'], [B, 'b'], [C, 'c'], [D, 'd']]) await db.query("insert into story_progress (user_id, data) values ($1, $2) on conflict (user_id) do update set data = excluded.data", [u, JSON.stringify({ owned: mk(p, ids), leader: null, decks: [] })]);
const gt2 = async t => sv("select id from gear_defs where tier = " + t + " and not event_only order by id limit 1");
const G2x = await gt2(2), G4x = await gt2(4);
const gear2 = async (u, def) => sv("insert into player_gear (user_id, def_id, plus, opts, source) values ('" + u + "', '" + def + "', 0, '[]', 'drop') returning id");
const gB2x = await gear2(B, G2x), gA4x = await gear2(A, G4x);

const arr = (a, t) => a && a.length ? "array[" + a.map(x => (t === 'text' ? "'" + x + "'" : x)).join(',') + "]::" + t + "[]" : "null::" + t + "[]";
const J = o => JSON.stringify(o).replace(/'/g, "''");
const wc = id => ({ k: 'card', id: String(id) }), wg = id => ({ k: 'gear', id: String(id) });
const lid = r => r && r.listing_id;
const list = (u, cards, gearIds) => as(u, "select trade_list(" + arr(cards, 'text') + ", " + arr(gearIds, 'bigint') + ", '') r");
const offer = (u, l, cards, gearIds, d = 0, g = 0) => as(u, "select trade_offer(" + l + ", " + arr(cards, 'text') + ", " + arr(gearIds, 'bigint') + ", " + d + ", " + g + ") r");
const accept = (u, l, o) => as(u, "select trade_accept(" + l + ", " + o + ") r");
const dl = (u, to, cards, d, wants) => as(u, "select trade_direct_list('" + to + "', " + arr(cards, 'text') + ", null::bigint[], " + d + ", '', '" + J(wants) + "'::jsonb, '') r");
const da = (u, l, cards, d = 0, g = 0) => as(u, "select trade_direct_accept(" + l + ", " + arr(cards, 'text') + ", null::bigint[], " + d + ", " + g + ") r");
const cancelAll = async () => { for (const u of users2) { const ls = (await db.query("select id from trade_listings where seller = '" + u + "' and status = 'open'")).rows; for (const x of ls) await as(u, "select trade_cancel(" + x.id + ") r"); } };

// ===== 일반 거래: 제안 =====
let L = lid(await list(A, ['a8'])); ok(L, 'A 가 UR(a8) 판매 글');   // a8 = UR
let r = await offer(B, L, ['b2', 'b3', 'b4', 'b5', 'b6']); ok(E(r, 'grade gap'), 'UR 글에 HR2 5장 제안 → 불가');
r = await offer(B, L, ['b1']); ok(E(r, 'grade gap'), 'UR 글에 R 1장 → 불가');
r = await offer(B, L, ['b2', 'b7']); ok(r && r.offer_id, 'UR 글에 HR2 + SR2 → 가능 (SR2 이 1단계 아래)');
r = await offer(C, L, ['c8']); ok(r && r.offer_id, 'UR 글에 UR → 가능');
r = await offer(D, L, null, null, 100); ok(r && r.offer_id, 'UR 글에 드링크만 → 등급 규칙 없음 (기존 최소 드링크만)');
await cancelAll();

L = lid(await list(A, ['a2'])); ok(L, 'A 가 HR2 판매 글');
r = await offer(B, L, ['b8']); ok(E(r, 'grade gap'), 'HR2 글에 UR 제안 → 판매자가 받는 UR 에 비해 HR2 이 2단계 아래라 불가 (양쪽 모두 검사)');
r = await offer(B, L, ['b7']); ok(r && r.offer_id, 'HR2 글에 SR2 → 가능');
r = await offer(C, L, ['c0']); ok(E(r, 'grade gap'), 'HR2 글에 N 제안 → 불가 (N 은 HR2 보다 2단계 아래)');
r = await offer(D, L, ['d1']); ok(r && r.offer_id, 'HR2 글에 R 제안 → 가능 (1단계 아래)');
await cancelAll();

L = lid(await list(A, ['a7'])); ok(L, 'A 가 SR2 판매 글');
r = await offer(B, L, ['b2']); ok(r && r.offer_id, 'SR2 글에 HR2 → 가능 (1단계 아래)');
r = await offer(C, L, ['c1']); ok(E(r, 'grade gap'), 'SR2 글에 R → 불가');
await cancelAll();

// 장비만 주는 제안: 규칙 없음
L = lid(await list(A, ['a8']));
r = await offer(B, L, null, [gB2x]); ok(E(r, 'grade gap'), 'UR 글에 일반 장비만 제안 → 불가');
await cancelAll();
// 장비가 섞여도 인재가 있으면 인재 기준
L = lid(await list(A, ['a8']));
r = await offer(B, L, ['b2'], [gB2x]); ok(E(r, 'grade gap'), 'UR 글에 HR2 + 장비 → 불가');
await cancelAll();
// 판매 글이 장비만이면 규칙 없음
L = lid(await list(A, null, [gA4x])); ok(L, 'A 가 장비만 판매 글');
r = await offer(B, L, ['b0']); ok(E(r, 'grade gap'), '희귀 장비 글에 N 인재 제안 → 불가');
await cancelAll();

// ===== 수락: 규칙 전에 들어온 제안 =====
L = lid(await list(A, ['a8']));
await db.exec("alter table trade_offers disable trigger all");
r = await offer(B, L, ['b7']); const goodOffer = r.offer_id;
// 규칙 위반 제안을 직접 넣기 (규칙 전 데이터 흉내)
await db.exec("alter table trade_offers enable trigger all");
ok(goodOffer, '준비: SR2 제안');
ok((await accept(A, L, goodOffer))?.ok, '정상 제안 수락');
await cancelAll();

// ===== 지정 거래 보내기 =====
await cancelAll();
r = await dl(A, B, ['a2', 'a3', 'a4', 'a5', 'a6'], 0, [wc(UR)]); ok(E(r, 'grade gap'), '지정: HR2 5장 주고 UR 받기 → 불가');
r = await dl(A, B, ['a2', 'a7'], 0, [wc(UR)]); const D1 = lid(r); ok(D1, '지정: HR2 + SR2 주고 UR 받기 → 가능');
r = await dl(A, B, ['a10'], 0, [wc(HR2)]); ok(E(r, 'grade gap'), '지정: UR 주고 HR2 받기 → 받는 쪽(상대)이 HR2 로 UR 을 주게 되므로 불가');
r = await dl(A, B, ['a10'], 0, [wc(SR2)]); ok(lid(r), '지정: UR 주고 SR2 받기 → 가능');
r = await dl(A, B, ['a3'], 0, [wg(G4x)]); ok(lid(r), '지정: HR2 주고 장비 받기 → 규칙 없음');
await cancelAll(); r = await dl(A, B, null, 5, [wc(HR2)]); ok(lid(r), '지정: 드링크만 보내고 HR2 받기 → 등급 규칙 없음');
await cancelAll(); r = await dl(A, B, ['a3'], 0, []); ok(lid(r), '지정: 받을 것 없이 HR2 보냄 → 가능');
await cancelAll();

// ===== 지정 거래 수락 =====
const D2 = lid(await dl(A, B, ['a10'], 0, [])); ok(D2, '지정: UR 보냄, 받을 것 없음');
r = await da(B, D2, ['b2', 'b3']); ok(E(r, 'grade gap'), '지정 수락: UR 받고 HR2 2장 → 불가');
r = await da(B, D2, ['b9']); ok(r && r.ok, '지정 수락: UR 받고 SR2 → 완료');
const D3 = lid(await dl(A, C, null, 100, [wc(UR)])); ok(D3, '지정: 드링크 100 보내고 UR 받기');
r = await da(C, D3, ['c8']); ok(r && r.ok, '지정 수락: 드링크만 받는 쪽은 등급 규칙 없음');
// 전부 내야 함 유지
await cancelAll(); const D4 = lid(await dl(A, B, ['a7'], 0, [wc(SR2), wc(UR)])); ok(D4, '지정: SR2 주고 SR2+UR 받기');
r = await da(B, D4, ['b11']); ok(E(r, 'want not met'), '지정 수락: 받을 것 일부만 → 여전히 want not met');
r = await da(B, D4, ['b11', 'b12']); ok(r && r.ok, '지정 수락: SR2 + UR 전부 → 완료');
// 드링크 최소 유지
r = await dl(A, B, null, 4, [wc(HR2)]); ok(E(r, 'drink too low'), '드링크만: 최소 드링크 규칙 유지');

// ===== 규칙 전에 들어온 제안: 수락 때 막힘 =====
await cancelAll();
{
  const lr = await list(A, ['a15']); const L9 = lid(lr);
  const oo = await offer(B, L9, ['b13']); const o1 = oo?.offer_id;
  ok(o1, '준비: 정상 제안');
  await db.exec("reset role");
  // 규칙 전 제안을 흉내: 제안 내용을 HR 로 바꿔 넣음
  await db.query("update trade_offers set cards = (select jsonb_build_array(jsonb_build_object('card', jsonb_build_object('uid','zz','id',$1::text), 'gkey', 'card_hr'))) where id = $2", [HR2, o1]);
  const ra = await accept(A, L9, o1); ok(E(ra, 'grade gap'), '규칙 전에 들어온 HR 제안은 UR 글에서 수락 불가');
  await cancelAll();
}

// ===== 장비 대응 =====
const gr = async q => await sv(q);
ok(await gr("select _trade_gear_rank(1)") === 0 && await gr("select _trade_gear_rank(3)") === 0 && await gr("select _trade_gear_rank(4)") === 2 && await gr("select _trade_gear_rank(5)") === 3, '장비 대응: 낡은~고급 = N·R(0) · 희귀 = HR(2) · 영웅 = SR(3)');
ok(await gr("select _trade_gear_rank(6)") === null && await gr("select _trade_gear_rank(7)") === null, '전설·심연은 대응 없음 (거래 불가)');
await cancelAll();
const GA = gearIds.a, GB = gearIds.b, GC = gearIds.c, GD = gearIds.d;

// UR 인재 글: 장비만 제안
let LG = lid(await list(A, ['a15'])); ok(LG, '준비: A 가 UR 판매 글');
r = await offer(B, LG, null, [GB[2], GB[3]]); ok(E(r, 'grade gap'), 'UR 글에 희귀 장비만 → 불가 (희귀 = HR)');
r = await offer(C, LG, null, [GC[0], GC[1]]); ok(E(r, 'grade gap'), 'UR 글에 낡은·고급 장비만 → 불가');
r = await offer(D, LG, null, [GD[4]]); ok(r && r.offer_id, 'UR 글에 영웅 장비 → 가능 (영웅 = SR)');
r = await offer(B, LG, ['b2'], [GB[4]]); ok(r && r.offer_id, 'UR 글에 HR 인재 + 영웅 장비 → 가능');
await cancelAll();

// 장비 글: 영웅 장비 글에 낮은 인재
LG = lid(await list(A, null, [GA[4]])); ok(LG, '준비: A 가 영웅 장비 판매 글');
r = await offer(B, LG, ['b0']); ok(E(r, 'grade gap'), '영웅 장비(=SR) 글에 N 인재 → 불가');
r = await offer(C, LG, ['c2']); ok(r && r.offer_id, '영웅 장비 글에 HR 인재 → 가능');
r = await offer(D, LG, null, [GD[0]]); ok(E(r, 'grade gap'), '영웅 장비 글에 낡은 장비 → 불가');
r = await offer(B, LG, null, [GB[2]]); ok(r && r.offer_id, '영웅 장비 글에 희귀 장비(=HR) → 가능');
await cancelAll();

// 희귀 장비 글(=HR): UR 인재 제안은 판매자 쪽이 2단계 아래 → 불가
LG = lid(await list(A, null, [GA[2]])); ok(LG, '준비: A 가 희귀 장비 판매 글');
r = await offer(B, LG, ['b8']); ok(E(r, 'grade gap'), '희귀 장비 글에 UR 인재 제안 → 불가 (판매자 쪽 희귀 = HR)');
r = await offer(C, LG, ['c7']); ok(r && r.offer_id, '희귀 장비 글에 SR 인재 → 가능');
await cancelAll();

// 판매자가 인재 UR, 제안은 장비만: 수락 때도 검사 (규칙 전 제안 흉내)
LG = lid(await list(A, ['a15']));
{
  const oo = await offer(B, LG, null, [GB[4]]); const oid = oo?.offer_id; ok(oid, '준비: 영웅 장비 제안');
  await db.exec("reset role");
  await db.query("update trade_offers set gear = (select jsonb_agg(jsonb_set(x, '{row,def_id}', to_jsonb($1::text))) from jsonb_array_elements(gear) x) where id = $2", [D4a, oid]);
  ok(E(await accept(A, LG, oid), 'grade gap'), '규칙 전 희귀 장비 제안은 UR 글에서 수락 불가');
}
await cancelAll();

// 드링크만 제안은 그대로
LG = lid(await list(A, ['a15']));
r = await offer(B, LG, null, null, 100); ok(r && r.offer_id, 'UR 글에 드링크만 → 등급 규칙 없음');
await cancelAll();

// ===== 지정 거래 =====
const dlg = (u, to, cards, gear, d, wants) => as(u, "select trade_direct_list('" + to + "', " + arr(cards, 'text') + ", " + arr(gear, 'bigint') + ", " + d + ", '', '" + J(wants) + "'::jsonb, '') r");
const dag = (u, l, cards, gear) => as(u, "select trade_direct_accept(" + l + ", " + arr(cards, 'text') + ", " + arr(gear, 'bigint') + ", 0, 0) r");
r = await dlg(A, B, null, [GA[2]], 0, [wc(UR)]); ok(E(r, 'grade gap'), '지정: 희귀 장비 주고 UR 받기 → 불가');
r = await dlg(A, B, null, [GA[4]], 0, [wc(UR)]); ok(lid(r), '지정: 영웅 장비 주고 UR 받기 → 가능');
r = await dlg(A, B, ['a15'], null, 0, [wg(D4a)]); ok(E(r, 'grade gap'), '지정: UR 주고 희귀 장비(=HR) 받기 → 불가 (상대가 희귀로 UR 을 주게 됨)');
r = await dlg(A, B, ['a15'], null, 0, [wg(D5a)]); ok(lid(r), '지정: UR 주고 영웅 장비 받기 → 가능');
await cancelAll();
const DX = lid(await dlg(A, C, ['a15'], null, 0, [])); ok(DX, '지정: UR 보냄, 받을 것 없음');
r = await dag(C, DX, null, [GC[2]]); ok(E(r, 'grade gap'), '지정 수락: UR 받고 희귀 장비만 → 불가');
r = await dag(C, DX, null, [GC[5]]); ok(r && r.ok, '지정 수락: UR 받고 영웅 장비 → 완료');
await cancelAll();
console.log(fails ? fails + ' FAIL' : 'ALL OK'); process.exit(fails ? 1 : 0);
