// 영혼석 (supabase/soulstone_shop_staging.sql): 최대 EX 중복 → 영혼석, 상점 구매 한도, 혼 결합. 실제 뽑기 함수(프리미엄·무료)로 확인.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const rd = f => readFile(new URL(`../${f}`, import.meta.url), 'utf8');
const sql = await rd('supabase/soulstone_shop_staging.sql');
const check = await rd('supabase/soulstone_shop_check_staging.sql');
const pity = await rd('supabase/premium_pity_plus_pass_staging.sql');
const prem = await rd('supabase/gacha_premium_ur.sql');

// 파일 형식
assert.match(sql, /is distinct from '7703759698107299042'/);
assert.doesNotMatch(sql, /htarwisgkkphutxxnuak|7692130048193495360/);
assert.doesNotMatch(sql, /\b(?:truncate|delete from|drop table|drop function|create temp|create temporary)\b/i);
assert.match(sql, /\bbegin;/); assert.match(sql, /\bcommit;/); assert.match(sql, /notify pgrst, 'reload schema';\s*$/);
assert.doesNotMatch(sql, /create or replace function public\.(story_ticket_draw|story_daily_draw|special_summon_draw|story_ur_ticket_draw|_story_new_card|_story_save)\b/, 'draw functions untouched');
assert.equal((check.match(/^\s*select\b/gim) || []).length, 1, 'single SELECT check');
assert.doesNotMatch(check, /\b(?:insert|update|delete|drop|alter|begin|commit|create)\b/i);

const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222';
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
  create function public.test_control() returns table(system_identifier text) language sql as $$ select '7703759698107299042'::text $$;
  create table story_card_pool(id text primary key, name text, grade text, gacha boolean not null default true);
  create table story_premium_ur(id text primary key, name text);
  create table story_gacha(user_id uuid primary key, tickets int not null default 0, last_draw date, ur_tickets int not null default 0, updated_at timestamptz default now());
  create table story_gacha_log(id bigint generated always as identity primary key, user_id uuid not null, card_id text, grade text, kind text not null default 'daily');
  create table story_progress(user_id uuid primary key references auth.users(id), data jsonb not null default '{}'::jsonb, updated_at timestamptz default now());
  create function public._story_max_ex(g text) returns int language sql immutable as $$
    select case g when 'NORMAL' then 1 when 'RARE' then 2 when 'HIGH RARE' then 3 when 'SUPER RARE' then 4 when 'ULTRA RARE' then 5 when 'MYTHIC RARE' then 6 when 'LEGENDARY RARE' then 7 else 1 end $$;
  create function public._story_card_src() returns text language plpgsql stable as $$
    declare ctx text; begin get diagnostics ctx = pg_context; return case when ctx ~ 'story_ticket_draw|story_daily_draw' then 'recruit' else 'other' end; end $$;
  create function public._story_new_uid() returns text language sql volatile as $$ select 'c' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 15) $$;
  create function public._story_new_card(cid text) returns jsonb language plpgsql volatile as $$
    declare s text := _story_card_src();
    begin return jsonb_build_object('uid', public._story_new_uid(), 'id', cid, 'boost', '{}'::jsonb, 'level', 1, 'exp', 0, 'ex', 0, 'src', s, 'bound', s = 'story'); end $$;
  create function public._story_lock(uid uuid) returns jsonb language plpgsql set search_path = public as $$
    declare d jsonb; begin
      insert into story_progress (user_id, data) values (uid, '{"owned":[],"ch0Jieun":true}') on conflict (user_id) do nothing;
      select data into d from story_progress where user_id = uid for update; return d; end $$;
  create function public._story_save(uid uuid, d jsonb) returns jsonb language plpgsql set search_path = public as $$
    begin update story_progress set data = d, updated_at = now() where user_id = uid; return d; end $$;
  create function public._story_owned(d jsonb) returns jsonb language sql immutable as $$
    select case when jsonb_typeof(d->'owned') = 'array' then d->'owned' else '[]'::jsonb end $$;
  create function public._story_ticket_sync(uid uuid) returns jsonb language plpgsql as $$
    begin insert into story_gacha(user_id, last_draw) values(uid, current_date - 1) on conflict do nothing;
      perform 1 from story_gacha where user_id = uid for update;
      return jsonb_build_object('tickets', (select tickets from story_gacha where user_id = uid), 'added', 0); end $$;
  create function public.story_tickets() returns jsonb language sql as $$ select '{}'::jsonb $$;
  create function public.story_ticket_draw(p_count int) returns jsonb language sql as $$ select '{}'::jsonb $$;
  -- 장부·장비 (필요한 부분만)
  create table player_wallet(user_id uuid primary key, gold bigint not null default 0, blood bigint not null default 0, shard bigint not null default 0, soul bigint not null default 0);
  create function public._wallet_add(p_uid uuid, p_delta jsonb, p_reason text) returns jsonb language plpgsql as $$
    declare k text; v jsonb; begin
      insert into player_wallet(user_id) values (p_uid) on conflict do nothing;
      for k, v in select * from jsonb_each(p_delta) loop
        if k not in ('gold','blood','shard','soul') then raise exception 'invalid currency: %', k; end if;
        execute format('update player_wallet set %I = %I + $1 where user_id = $2', k, k) using (v::text)::bigint, p_uid;
      end loop; return '{}'::jsonb; end $$;
  create table player_gear_meta(user_id uuid primary key, slots int not null default 2, dust bigint not null default 0 check (dust >= 0), updated_at timestamptz default now());
  create function public._gear_dust_add(p_uid uuid, p_n bigint) returns bigint language plpgsql as $$
    declare d bigint; begin insert into player_gear_meta(user_id) values (p_uid) on conflict do nothing;
      update player_gear_meta set dust = dust + p_n where user_id = p_uid and dust + p_n >= 0 returning dust into d;
      if d is null then raise exception 'not enough dust'; end if; return d; end $$;
  create table gear_defs(id text primary key, slot text, tier int, name text, event_only boolean default false, raid_only boolean default false);
  insert into gear_defs values ('weapon_5_1','weapon',5,'스턴건',false,false),('weapon_6_1','weapon',6,'전기톱',true,false),('armor_6_1','armor',6,'방탄조끼',true,false),('acc_7_1','acc',7,'심연의 금목걸이',true,false);
  create table gear_event_grants(id serial primary key, event_key text not null, def_id text not null references gear_defs(id), starts_at timestamptz not null, ends_at timestamptz not null, note text, unique(event_key, def_id));
  create table player_gear(id bigserial primary key, user_id uuid, def_id text, source text);
  create table player_mail(id bigserial primary key, user_id uuid, kind text, payload jsonb, reason text);
  create function public._gear_grant(p_uid uuid, p_def text, p_source text, p_to_mail boolean default false, p_event text default null) returns jsonb language plpgsql as $$
    declare d gear_defs; n int; gid bigint; mid bigint; begin
      select * into d from gear_defs where id = p_def; if not found then raise exception 'unknown gear'; end if;
      if d.tier > 5 or d.event_only then
        if p_source <> 'event' or p_event is null or not exists (select 1 from gear_event_grants e where e.event_key = p_event and e.def_id = p_def and now() between e.starts_at and e.ends_at)
        then raise exception 'tier above hero is event only'; end if; end if;
      insert into player_gear_meta(user_id) values (p_uid) on conflict do nothing;
      select count(*) into n from player_gear where user_id = p_uid;
      if n >= (select slots from player_gear_meta where user_id = p_uid) then
        if not p_to_mail then raise exception 'bag full'; end if;
        insert into player_mail(user_id, kind, payload, reason) values (p_uid, 'gear', jsonb_build_object('def_id', p_def), p_source) returning id into mid;
        return jsonb_build_object('ok', true, 'mail', true, 'mail_id', mid, 'def_id', p_def); end if;
      insert into player_gear(user_id, def_id, source) values (p_uid, p_def, p_source) returning id into gid;
      return jsonb_build_object('ok', true, 'gear_id', gid, 'def_id', p_def); end $$;
`);
const pool = [['20001','NORMAL'],['30001','RARE'],['40001','HIGH RARE'],['50001','SUPER RARE'],['50002','SUPER RARE'],['10439','SUPER RARE'],['60001','ULTRA RARE'],
  ['10311','MYTHIC RARE'],['10062','MYTHIC RARE'],['10060','MYTHIC RARE'],['10326','MYTHIC RARE'],['70001','LEGENDARY RARE']];
for (const [id, g] of pool) await db.query('insert into story_card_pool values($1,$1,$2,$3)', [id, g, !['10326'].includes(id)]);
await db.query("insert into story_premium_ur values('60001','UR')");
const guard = s => s.replace(/pg_catalog\.pg_control_system\(\)/g, 'public.test_control()').replace(/notify pgrst, 'reload schema';/g, '');
await db.exec(guard(pity));   // 실제 최신 프리미엄 소환(UR 천장 50)
const daily = prem.slice(prem.indexOf('create or replace function public.story_daily_draw()'));
await db.exec(daily.slice(0, daily.indexOf('end $$;') + 'end $$;'.length));   // 실제 무료 뽑기
// 스페셜/UR 확정권 대신 같은 이름의 최소 함수 (트리거는 함수 이름으로 판단)
await db.exec(`create function public.story_ur_ticket_draw() returns jsonb language plpgsql security definer set search_path = public as $$
  declare uid uuid := auth.uid(); d jsonb; e jsonb; begin d := _story_lock(uid); e := _story_new_card('60001');
  d := _story_save(uid, jsonb_set(d, '{owned}', _story_owned(d) || jsonb_build_array(e)));
  return jsonb_build_object('ok', true, 'cards', jsonb_build_array(jsonb_build_object('card_id', '60001', 'uid', e->>'uid', 'grade', 'ULTRA RARE'))); end $$;
  create function public.story_unrelated_grant(cid text) returns jsonb language plpgsql security definer set search_path = public as $$
  declare uid uuid := auth.uid(); d jsonb; e jsonb; begin d := _story_lock(uid); e := _story_new_card(cid);
  d := _story_save(uid, jsonb_set(d, '{owned}', _story_owned(d) || jsonb_build_array(e))); return e; end $$;`);

// 가드: 다른 DB 면 중단
await db.exec(`create or replace function public.test_control() returns table(system_identifier text) language sql as $$ select 'WRONG'::text $$;`);
await assert.rejects(db.exec(guard(sql)), /STOP: soulstone staging only/); await db.exec('rollback;');
await db.exec(`create or replace function public.test_control() returns table(system_identifier text) language sql as $$ select '7703759698107299042'::text $$;`);
await db.exec(guard(sql)); await db.exec(guard(sql));   // 재실행 안전
await db.exec("update soulstone_items set price = 30 where sku = 'blood'"); await db.exec(guard(sql));
assert.equal((await db.query("select price from soulstone_items where sku = 'blood'")).rows[0].price, 30, 'rerun keeps edited numbers');
assert.equal((await db.query(check)).rows[0].ok, true);

const one = async (q, p = []) => (await db.query(q, p)).rows[0];
const as = async u => db.exec(`select set_config('request.jwt.claim.sub', '${u}', false)`);
const owned = async u => (await one('select data->\'owned\' o from story_progress where user_id = $1', [u])).o;
const setInv = (item, q) => db.query('insert into soul_inventory(user_id, item, qty) values($1, $2, $3) on conflict (user_id, item) do update set qty = excluded.qty', [U, item, q]);
const stone = async u => Number((await one("select coalesce((select qty from soul_inventory where user_id = $1 and item = 'soulstone'), 0) q", [u])).q);
for (const u of [U, V]) await db.query('insert into auth.users values($1)', [u]);
await as(U);
// 기존 보유: SR 50001 EX4(최대), SR 50002 EX3, 같은 50002 중복 2장 (소급 없음)
await db.query(`insert into story_progress values($1, $2)`, [U, JSON.stringify({ ch0Jieun: true, owned: [
  { uid: 'a1', id: '50001', ex: 4, level: 50 }, { uid: 'a2', id: '50002', ex: 3 }, { uid: 'a3', id: '50002', ex: 0 }, { uid: 'a4', id: '60001', ex: '5' }] })]);
await db.query('insert into story_gacha(user_id, tickets, last_draw) values($1, 100, current_date - 1)', [U]);

// 등급마다 뽑기 대상 1~2장: 최대 보유(n50001·r50001·h50001·50001·60001) + 최대 아님(50002)
await db.exec("insert into story_card_pool values ('n50001','n','NORMAL',true),('r50001','r','RARE',true),('h50001','h','HIGH RARE',true),('n50002','n2','NORMAL',true)");
await db.exec("update story_card_pool set gacha = (id in ('n50001','n50002','r50001','h50001','50001','50002','60001'))");
await db.exec(`update story_progress set data = jsonb_set(data, '{owned}', data->'owned' || '[{"uid":"a5","id":"n50001","ex":1},{"uid":"a6","id":"r50001","ex":2},{"uid":"a7","id":"h50001","ex":3}]'::jsonb) where user_id = '${U}'`);
const rate = { NORMAL: 10, RARE: 30, 'HIGH RARE': 40, 'SUPER RARE': 60, 'ULTRA RARE': 100 };
const maxedIds = new Set(['50001', 'n50001', 'r50001', 'h50001', '60001']);

// 1) 무료 뽑기 (실제 story_daily_draw)
let stone0 = await stone(U);
const got = (await one('select public.story_daily_draw() r')).r;
assert.equal(got.ok, true);
if (maxedIds.has(got.card_id)) {
  assert.ok(!(await owned(U)).some(o => o.uid === got.uid), 'converted card not added');
  assert.equal(await stone(U) - stone0, rate[got.grade]);
  assert.deepEqual((await one('select public.soulstone_pulls($1) r', [[got.uid, 'nope']])).r, { [got.uid]: rate[got.grade] });
  assert.equal((await one("select source from soulstone_pull_log where card_uid = $1", [got.uid])).source, 'story_daily_draw');
} else {
  assert.ok((await owned(U)).some(o => o.uid === got.uid), 'non-maxed card added');
  assert.equal(await stone(U), stone0);
}
assert.equal((await owned(U)).filter(o => o.id === '50001').length, 1, 'only the maxed copy remains');

// 2) 프리미엄 10회 (실제 story_ticket_draw): 최대 보유 인재는 영혼석, 50002 는 카드로
stone0 = await stone(U);
const before = (await owned(U)).length;
const d10 = (await one('select public.story_ticket_draw(10) r')).r;
assert.equal(d10.ok, true); assert.equal(d10.cards.length, 10);
const conv = d10.cards.filter(c => maxedIds.has(c.card_id));
const expect = conv.reduce((a, c) => a + rate[c.grade], 0);
assert.equal(await stone(U) - stone0, expect, 'premium 10 conversions');
assert.equal((await owned(U)).length, before + 10 - conv.length, 'non-maxed pulls added');
const pr = (await one('select public.soulstone_pulls($1) r', [d10.cards.map(c => c.uid)])).r;
assert.equal(Object.keys(pr).length, conv.length);
for (const c of conv) assert.equal(pr[c.uid], rate[c.grade]);
assert.ok(!(await owned(U)).some(o => pr[o.uid]), 'converted uids absent');
assert.equal((await one('select tickets from story_gacha where user_id = $1', [U])).tickets, 90, 'tickets still spent');
assert.equal((await one("select count(*)::int c from story_gacha_log where user_id = $1 and kind = 'ticket'", [U])).c, 10, 'pulls still logged');

// 3) UR 확정권(문자열 ex '5' 도 최대로 봄)
stone0 = await stone(U);
const ur = (await one('select public.story_ur_ticket_draw() r')).r;
assert.equal(await stone(U) - stone0, 100);
assert.ok(!(await owned(U)).some(o => o.uid === ur.cards[0].uid));

// 4) 뽑기 아닌 경로는 그대로 (중복 최대여도 카드 추가)
const ug = (await one("select public.story_unrelated_grant('50001') r")).r;
assert.ok((await owned(U)).some(o => o.uid === ug.uid), 'non-pull path untouched');
// 다른 유저 영향 없음, 다른 유저는 기록 조회 불가
await as(V);
assert.deepEqual((await one('select public.soulstone_pulls($1) r', [[ur.cards[0].uid]])).r, {});
await as(U);

// 5) 상점: 영혼석 부족 → 거부, 주간 한도 10, 즉시 지급
await setInv('soulstone', 10000);
let st = (await one('select public.soulstone_status() r')).r;
assert.equal(st.items.length, 12); assert.equal(st.soulstone, 10000);
assert.deepEqual(st.items.map(i => i.sku), ['soul_sr','soul_ur','blood','shard','soul','dust','soul_weapon_legend','soul_weapon_abyss','soul_10311','soul_10062','soul_10060','soul_10326']);
assert.deepEqual(st.items.find(i => i.sku === 'dust').limit, { period: 'week', max: 10, used: 0 });
assert.deepEqual(st.items.find(i => i.sku === 'soul_10326').limit, { period: 'month', max: 10, used: 0 });
assert.equal(st.items.find(i => i.sku === 'soul_sr').limit, null);
for (let k = 0; k < 10; k++) await db.query("select public.soulstone_buy('blood', $1)", ['req' + k]);
await assert.rejects(db.query("select public.soulstone_buy('blood', 'req-x')"), /weekly limit/);
const again = (await one("select public.soulstone_buy('blood', 'req3') r")).r;   // 같은 요청 id → 다시 사지 않음
assert.equal(again.repeat, true);
assert.equal((await one('select blood from player_wallet where user_id = $1', [U])).blood, 100);
assert.equal(await stone(U), 10000 - 300);
await db.query("select public.soulstone_buy('dust')");
assert.equal((await one('select dust from player_gear_meta where user_id = $1', [U])).dust, 10);
for (let k = 0; k < 10; k++) await db.query("select public.soulstone_buy('soul_10311')");
await assert.rejects(db.query("select public.soulstone_buy('soul_10311')"), /monthly limit/);
// 지난 주 구매는 이번 주 한도에 안 셈
await db.query("update soulstone_buy_log set period = period - 7 where user_id = $1 and sku = 'blood'", [U]);
await db.query("select public.soulstone_buy('blood')");
await assert.rejects(db.query("select public.soulstone_buy('nope')"), /invalid item/);
await setInv('soulstone', 10);
await assert.rejects(db.query("select public.soulstone_buy('soul_ur')"), /not enough soulstone/);
assert.equal(await stone(U), 10, 'failed buy spends nothing');
await setInv('soulstone', 100000);

// 6) 결합: 확정 인재 (10311 은 처음이라 카드로) · 부족하면 거부
await assert.rejects(db.query("select public.soul_combine('soul_10311')"), /not enough souls/);
await setInv('soul_10311', 300);
let cb = (await one("select public.soul_combine('soul_10311', 'cmb1') r")).r;
assert.equal(cb.got.type, 'card'); assert.equal(cb.got.card_id, '10311'); assert.equal(cb.got.soulstone, 0);
assert.ok((await owned(U)).some(o => o.uid === cb.got.uid));
assert.equal(cb.inv.soul_10311, 0);
assert.equal((await one("select public.soul_combine('soul_10311', 'cmb1') r")).r.repeat, true, 'same request not combined twice');
// 최대 EX 10326 보유 중 결합 → 영혼석 200 (gacha=false 인재도 확정 결합 가능)
await db.exec(`update story_progress set data = jsonb_set(data, '{owned}', data->'owned' || '[{"uid":"m1","id":"10326","ex":6}]'::jsonb) where user_id = '${U}'`);
await setInv('soul_10326', 300);
stone0 = await stone(U);
cb = (await one("select public.soul_combine('soul_10326') r")).r;
assert.equal(cb.got.soulstone, 200); assert.equal(await stone(U) - stone0, 200);
// 랜덤 SR: 최대 보유 인재도 후보 (50001 만 남겨 확인)
await db.exec("update story_card_pool set gacha = (id = '50001') where grade = 'SUPER RARE'");
await setInv('soul_sr', 60);
cb = (await one("select public.soul_combine('soul_sr') r")).r;
assert.equal(cb.got.card_id, '50001'); assert.equal(cb.got.soulstone, 60);
// 장비: 전설(6) → 이벤트 등록분만 지급, 가방이 차면 우편
await setInv('soul_weapon_legend', 200);
cb = (await one("select public.soul_combine('soul_weapon_legend') r")).r;
assert.equal(cb.got.type, 'gear'); assert.equal(cb.got.tier, 6); assert.equal(cb.got.mail, false);
assert.ok(['weapon_6_1', 'armor_6_1'].includes(cb.got.def_id));
await db.query('insert into player_gear(user_id, def_id) values($1, $2)', [U, 'weapon_5_1']);
cb = (await one("select public.soul_combine('soul_weapon_legend') r")).r;
assert.equal(cb.got.mail, true, 'bag full → mail');
await setInv('soul_weapon_abyss', 300);
cb = (await one("select public.soul_combine('soul_weapon_abyss') r")).r;
assert.equal(cb.got.def_id, 'acc_7_1');

// 7) 권한: anon 은 실행 불가, 내부 함수·표는 authenticated 도 불가
await db.exec('set role anon');
await assert.rejects(db.query('select public.soulstone_status()'), /permission denied/);
await db.exec('reset role; set role authenticated');
await assert.rejects(db.query("select public._soul_inv_add(auth.uid(), 'soulstone', 1000)"), /permission denied/);
await assert.rejects(db.query('select * from soul_inventory'), /permission denied/);
await db.exec('reset role');
assert.equal((await db.query(check)).rows[0].ok, true);
console.log('soulstone sql ok');
