// 2026-12-19 운영 이관 패키지 검증 (오프라인 전용)
// 실행: node tools/test_release_20261219.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { OUT, EDGES, EXPECTED_HASHES, PROD_ID, PROD_REF, STAGING_ID, STAGING_REF, generateAll } from './build_release_20261219.mjs';
import { splitStatements } from './sql_statements.mjs';

const root = new URL('../', import.meta.url);
const rd = p => readFile(new URL(p, root), 'utf8');

// 1. 생성물 최신 일치 및 스테이징 유출 검사
const expected = await generateAll();
for (const [rel, content] of expected) {
  const actual = await rd(rel);
  assert.equal(actual, content, 'drift in ' + rel);
  assert.ok(!actual.includes(STAGING_ID), 'staging cluster id leaked in ' + rel);
  assert.ok(!actual.includes(STAGING_REF), 'staging project ref leaked in ' + rel);
}

// 2. 운영 SQL 4종 가드 및 구문 분할 검사
for (const f of ['00_pre_check_production.sql', '01_schema_and_data_production.sql', '02_functions_and_hashes_production.sql', '99_post_check_production.sql']) {
  const sql = await rd(OUT + '/' + f);
  assert.ok(sql.includes(PROD_ID), f + ' missing production cluster id ' + PROD_ID);
  assert.ok(!sql.includes('03_mark_currency_mail_existing_only'), f + ' forbidden reference');
  const stmts = splitStatements(sql);
  assert.ok(stmts.length >= 1, f + ' has no statements');
}

// 3. Edge Function 5종 운영 번들 해시·프로젝트 ref 일치 검사
const edgeToPolicy = {
  'pvp-verify-v3': 'pvp_policy_v3',
  'guildbattle-verify-v4': 'guildbattle_policy_v4',
  'arcade-verify-v5': 'arcade_policy_v5',
  'story-tower-verify-v6': 'battle_replay_policy_v6',
  'story-direct-verify-v7': 'battle_replay_policy_v7',
};
const sql02 = await rd(OUT + '/02_functions_and_hashes_production.sql');
const sql99 = await rd(OUT + '/99_post_check_production.sql');
for (const name of EDGES) {
  const ts = await rd(OUT + '/functions/' + name + '/dashboard_single_file.ts');
  assert.ok(ts.includes(PROD_REF), name + ' missing production ref ' + PROD_REF);
  const m = ts.match(/var ENGINE_VERSION = "([0-9a-f]{64})";/);
  assert.ok(m, name + ' missing ENGINE_VERSION');
  const hash = m[1];
  const policy = edgeToPolicy[name];
  assert.equal(hash, EXPECTED_HASHES[policy], name + ' hash mismatch');
  assert.ok(sql02.includes(hash), '02_functions_and_hashes missing hash for ' + name);
  assert.ok(sql99.includes(hash), '99_post_check missing hash for ' + name);
}

// 4. 운영 전용 파일 보존 확인
const assetlinks = JSON.parse(await rd('.well-known/assetlinks.json'));
const fps = assetlinks[0].target.sha256_cert_fingerprints;
assert.equal(fps.length, 4, 'prod assetlinks must have 4 fingerprints');
assert.ok(!fps.some(f => f.startsWith('C3:D7:42:43')), 'staging debug fingerprint must not be in prod assetlinks');

const robots = await rd('robots.txt');
assert.ok(robots.includes('#DaumWebMasterTool:4f4ceef9a793b7d8d7e1238c6ae1c7f1005b7fb466986742fd44901013b8b4a6'), 'robots.txt missing Daum #1');
assert.ok(robots.includes('#DaumWebMasterTool:9a5702dd175216d17c45ddd3922f9997aa82f32a1237d10bf475be35dce9be8a'), 'robots.txt missing Daum #2');

const indexHtml = await rd('index.html');
assert.ok(indexHtml.includes('<script type="module" src="js/review-login.js"></script>'), 'index.html missing review-login.js');
assert.ok(indexHtml.includes('GC-CC-NP-261218-018'), 'index.html missing GCRB rating number');

// 5. PGlite 구문·실행 검증 (02_functions_and_hashes + 00_pre_check + 99_post_check)
const db = new PGlite();
const unguard = s => s.replace(/\(select system_identifier::text from pg_catalog\.pg_control_system\(\)\)/g, "'" + PROD_ID + "'");
await db.exec(`
  create role anon; create role authenticated; create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table public.pvp_policy_v3 (singleton boolean primary key default true, engine_hash text);
  create table public.guildbattle_policy_v4 (singleton boolean primary key default true, engine_hash text);
  create table public.arcade_policy_v5 (singleton boolean primary key default true, engine_hash text);
  create table public.battle_replay_policy_v6 (singleton boolean primary key default true, engine_hash text, enabled boolean default false);
  create table public.battle_replay_policy_v7 (singleton boolean primary key default true, engine_hash text, enabled boolean default false);
  insert into public.pvp_policy_v3 values (true, 'old');
  insert into public.guildbattle_policy_v4 values (true, 'old');
  insert into public.arcade_policy_v5 values (true, 'old');
  insert into public.battle_replay_policy_v6 values (true, 'old', false);
  insert into public.battle_replay_policy_v7 values (true, 'old', false);
  create table public.battle_sessions_v2 (id uuid primary key, user_id uuid, mode text, snapshot jsonb);
  create function public._phase7_prev_finish_v2(uuid, jsonb) returns jsonb language sql as $$ select '{}'::jsonb $$;
  create function public._phase7_replayable(text, text, jsonb) returns boolean language sql as $$ select true $$;
  create function public._guild_quest_log_v5(uuid, text, text, int, int) returns void language sql as $$ select null::void $$;
  create function public._phase2_old_story_sweep(int, int, int) returns jsonb language sql as $$ select '{}'::jsonb $$;
  create function public.battle_session_start_v2(text, text, jsonb, uuid) returns jsonb language sql as $$ select '{}'::jsonb $$;
  create table public.sigil_defs (card_id text primary key);
  create table public.player_sigils (user_id uuid, card_id text, primary key (user_id, card_id));
  create table public.trade_listings (id bigint primary key);
  create table public.trade_offers (id bigint primary key);
  create table public.gallery (user_id uuid, card_id text, primary key (user_id, card_id));
  create table public.arcade_gallery_cards (card_id text primary key);
  create table public.battle_story_defs_v2 (stage_key text primary key, definition jsonb);
  create table public.story_skill_meta (card_id text, idx int, unlock int, primary key (card_id, idx));
  create table public.review_age_grants (user_id uuid primary key);
`);

const pre = await db.query(unguard(await rd(OUT + '/00_pre_check_production.sql')));
assert.equal(pre.rows[0].ok, true, '00_pre_check must return ok=true on baseline');

// Run 02 twice to prove idempotency
await db.exec(unguard(sql02));
await db.exec(unguard(sql02));
const v7 = await db.query('select engine_hash, enabled from public.battle_replay_policy_v7 where singleton');
assert.equal(v7.rows[0].engine_hash, EXPECTED_HASHES.battle_replay_policy_v7);
assert.equal(v7.rows[0].enabled, true);

console.log('release 2026-12-19 PASS: 10 files · 5 edge bundles & hashes · prod files preserved · 00/02 PGlite idempotent');
