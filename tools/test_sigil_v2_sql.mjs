// 증표 v2 SQL (전용 40종 · 범용 증표 · _gear_snap gsig) 빈 PostgreSQL(WASM) 검사: node tools/test_sigil_v2_sql.mjs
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
await db.exec((await rd('gear_v1.sql')));
const U = '11111111-1111-1111-1111-111111111111';
await db.exec(`insert into auth.users values ('${U}', 'stevejean77@gmail.com');
insert into public.story_progress values ('${U}', '{"owned":[{"id":"10051"},{"id":"10118"}]}');`);
for (let i = 0; i < 2; i++) await db.exec(unguard(await rd('sigil_v2_staging.sql')));   // 두 번 실행해도 안전
const ok = async f => (await db.query(unguard(await rd(f)).replace(/^--.*$/mg, ''))).rows.at(-1).ok;
assert.equal(await ok('sigil_v2_check_staging.sql'), true, 'check ok');
await db.exec(unguard(await rd('sigil_v2_admin_grant_staging.sql')));
const as = async (q, p = []) => { await db.exec(`set request.jwt.claim.sub = '${U}'`); return (await db.query(q, p)).rows; };
assert.equal((await as(`select count(*)::int n from player_gsigils where user_id = $1 and frags = 530`, [U]))[0].n, 59);
assert.equal((await as(`select count(*)::int n from player_sigils where user_id = $1 and frags >= 530`, [U]))[0].n, 40);
const r = async (q) => (await as(q))[0].r;
assert.equal((await r(`select gsigil_craft('gs36') r`)).ok, true);
for (let i = 0; i < 5; i++) assert.equal((await r(`select gsigil_enhance('gs36') r`)).ok, true);
assert.equal((await r(`select gsigil_enhance('gs36') r`)).reason, 'max plus');
assert.equal((await r(`select gsigil_equip('gs36', '99999') r`)).reason, 'card not owned');
assert.equal((await r(`select gsigil_equip('gs36', '10051') r`)).ok, true);
assert.deepEqual((await r(`select _gear_snap('${U}', '10051') r`)).gsig, { id: 'gs36', plus: 5 });
assert.equal((await r(`select gsigil_craft('gs01') r`)).ok, true);
assert.equal((await r(`select gsigil_equip('gs01', '10051') r`)).ok, true);   // 같은 카드에 다른 범용 → 앞의 것 해제
assert.equal((await as(`select equipped_card from player_gsigils where gid = 'gs36'`))[0].equipped_card, null);
await as(`update player_sigils set plus = 0 where user_id = '${U}' and card_id = '10118'`);   // 전용 증표 제작 상태
assert.equal((await r(`select gsigil_equip('gs36', '10118') r`)).reason, 'exclusive');   // 전용 증표를 만든 카드
const snap = await r(`select _gear_snap('${U}', '10118') r`); assert.equal(snap.sigil, 0); assert.equal(snap.gsig, null);
assert.equal((await r(`select gsigil_equip('gs01', null) r`)).ok, true);
console.log('sigil v2 SQL PASS: 40 defs · 59 general · craft/enhance/equip · exclusive lock · _gear_snap gsig · admin grant · rerun safe');
