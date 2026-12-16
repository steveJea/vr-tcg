// 12/16 아케이드 전용 신규 캐릭터(10556~10598) MVP → 도감 등록 검사 (빈 PostgreSQL WASM)
// 실행: node tools/test_arcade_gallery_newchars_1216.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const R = new URL('../supabase/', import.meta.url);
const rd = async f => readFile(new URL(f, R), 'utf8');
const unguard = s => s.replace(/select system_identifier::text into actual_db_id from pg_catalog\.pg_control_system\(\);/g, "actual_db_id := '7703759698107299042';")
  .replace(/\(select system_identifier::text from pg_catalog\.pg_control_system\(\)\)/g, "'7703759698107299042'");
const db = new PGlite();
await db.exec(`create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth, public to anon, authenticated;`);
for (let i = 1; i <= 15; i++) await db.exec(unguard(await rd(`staging/${String(i).padStart(2, '0')}_install.sql`)));
await db.exec(unguard(await rd('arcade_mvp_gallery_staging.sql')));
const U = '11111111-1111-4111-8111-111111111111';
await db.exec(`insert into auth.users(id,email) values ('${U}','t@example.invalid')`);
const play = async (mvp, turns, result = 'win') => {
  const s = (await db.query(`insert into arcade_sessions_v5(user_id,request,seed,options,engine_hash) values ('${U}',gen_random_uuid(),1,'{"turns":${turns}}'::jsonb,'x') returning *`)).rows[0];
  const r = await db.query(`select public._arcade_close_v5(s, '{}'::jsonb, '{"result":"${result}","reason":"ko","skills":3,"turns":12,"damage":5000,"mvp_id":"${mvp}","mvp_name":"x"}'::jsonb) r from arcade_sessions_v5 s where id=${s.id}`);
  return r.rows[0].r.result.gallery ?? null;
};
const gal = async id => (await db.query(`select count, mvp_count from gallery where user_id='${U}' and card_id='${id}'`)).rows[0] ?? null;
const chk = async f => (await db.query(unguard((await rd(f)).replace(/^--.*$/mg, '')))).rows.at(-1);

// 고치기 전: 기존 카드는 등록, 신규 캐릭터는 어느 모드든 등록 안 됨 (버그 재현)
assert.equal((await play('10548', 40))?.card_id, '10548');
for (const t of [0, 10, 40]) assert.equal(await play('10580', t), null, 'before fix: new char not registered');
assert.equal(await gal('10580'), null);

await db.exec(unguard(await rd('arcade_gallery_newchars_1216_staging.sql')));
// 지난 MVP(경규리) 채워짐
assert.deepEqual(await gal('10580'), { count: 3, mvp_count: 3 });
let c = await chk('arcade_gallery_newchars_1216_check_staging.sql');
assert.equal(c.ok, true); assert.equal(c.missing, 0);
// 다시 실행해도 중복 없음
await db.exec(unguard(await rd('arcade_gallery_newchars_1216_staging.sql')));
assert.deepEqual(await gal('10580'), { count: 3, mvp_count: 3 });
// 고친 뒤: 모든 모드에서 신규 캐릭터 등록, 기존 카드 그대로, 패배·모르는 카드는 등록 안 함
for (const t of [0, 10, 40]) assert.equal((await play('10598', t))?.card_id, '10598');
assert.deepEqual(await gal('10598'), { count: 3, mvp_count: 3 });
assert.equal((await play('10556', 0))?.new, true);
assert.equal((await play('10548', 0))?.card_id, '10548');
assert.equal(await play('10597', 0, 'lose'), null);
assert.equal(await play('99999', 0), null);
await assert.rejects(db.exec(`insert into arcade_gallery_v5(session_id,user_id,card_id) values (999999,'${U}','99999')`), /unknown card/);
// 수집률 기준은 그대로
assert.equal((await db.query('select public._gallery_total() t')).rows[0].t, 457);
assert.equal((await db.query(`select public._gallery_have('${U}') h`)).rows[0].h, 1);
assert.equal((await db.query("select has_function_privilege('authenticated','public._arcade_gallery_v5(bigint,uuid,jsonb)','execute') x")).rows[0].x, false);
c = await chk('arcade_gallery_newchars_1216_check_staging.sql');
assert.equal(c.ok, true);
// 운영 파일은 테스트 DB 번호에서 거부
await assert.rejects(db.exec(unguard(await rd('arcade_gallery_newchars_1216_production.sql'))), /production only/);

// 화면: 갤러리가 아케이드 전용 카드 목록·스킬도 읽음
const g = await readFile(new URL('../js/gallery.js', import.meta.url), 'utf8');
assert.match(g, /data\/arcade_cards\.csv/); assert.match(g, /data\/arcade_skills\.json/);
const ids = (await readFile(new URL('../data/arcade_cards.csv', import.meta.url), 'utf8')).trim().split(/\r?\n/).slice(1).map(l => l.split(',')[0]);
const listed = (await db.query('select card_id from arcade_gallery_cards order by card_id')).rows.map(r => r.card_id);
assert.deepEqual(listed, ids.slice().sort());
console.log('arcade gallery newchars 1216: OK');
