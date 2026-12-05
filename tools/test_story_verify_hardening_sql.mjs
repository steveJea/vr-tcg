// Offline PGlite. Story/tower verify hardening: switches on, forged wins denied (fail closed), legit replay still pays.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildSql, INSTALL_ACK } from './build_staging_sql.mjs';
import { ENGINE_VERSION as SWEEP_HASH, verifySweep } from '../supabase/functions/_shared/sweep-engine-v6.mjs';
import { ENGINE_VERSION as ARCADE_HASH } from '../supabase/functions/_shared/arcade-engine-v5.mjs';
import { ENGINE_VERSION, verifyDirect, runDirect, towerEnemies } from '../supabase/functions/story-direct-verify-v7/engine.mjs';
import { runSweep } from '../js/sweep-core.js';
import { initPlayers, placeUnit, turnStart, turnEnd, useSkill, aiPickSkill, refreshAll, setRng, setEmitter, getEmitter } from '../js/skills.js';
import { clearBuff, refillMana, endTurnXp, makeUnit, resolveAttack, aiPickTarget } from '../js/rules.js';
import { createHandler } from '../supabase/functions/story-direct-verify-v7/handler.mjs';
import { dashboardHandler } from './load_phase7_dashboard.mjs';

const claimBody = (id, actions = [], cards = []) => ({ op: 'direct', id, version: ENGINE_VERSION, actions, cards });
function legalLog(session) {
  const log = [];
  for (let n = 0; n < 40; n++) {
    let res;
    try { res = verifyDirect(session, log); } catch { return null; }
    if (res.win) return { res, log };
    if (res.reason !== 'incomplete') return { res, log };
    const t = res.my_turns;
    const opts = [];
    for (let i = 0; i < 6; i++) opts.push({ t, k: 'atk', i, g: -1 });
    for (let i = 0; i < 6; i++) for (let g = 0; g < 8; g++) opts.push({ t, k: 'atk', i, g });
    opts.push({ t, k: 'end' });
    let picked = null;
    for (const opt of opts) { try { verifyDirect(session, log.concat(opt)); picked = opt; break; } catch { /* illegal action */ } }
    if (!picked) return { res, log };
    log.push(picked);
  }
  return null;
}

const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const db = new PGlite();
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const req = n => `bbbbbbbb-bbbb-4bbb-8bbb-${String(n).padStart(12, '0')}`;
const q = async (s, p = []) => (await db.query(s, p)).rows;
const val = async (s, p = []) => (await q(s, p))[0]?.v;
async function as(uid, fn, role = 'authenticated') {
  await q(`select set_config('request.jwt.claim.sub',$1,false)`, [uid || '']);
  await db.exec(`set role ${role}`);
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const rpc = (s, p = [], uid = me) => as(uid, () => val(s, p));
const reject = (s, p = [], pat = /permission denied/, uid = me) => as(uid, () => assert.rejects(q(s, p), pat));
const start = (m, t, p, r, uid = me) => rpc(`select battle_session_start_v2($1,$2,$3::jsonb,$4) v`, [m, t, JSON.stringify(p), r], uid);
const finish = (id, report, uid = me) => rpc(`select battle_session_finish_v2($1::uuid,$2::jsonb) v`, [id, JSON.stringify(report)], uid);
const age = async id => {
  await q(`update battle_sessions_v2 set issued_at=clock_timestamp()-interval '10 seconds' where id=$1`, [id]);
  await q(`update story_progress set data=jsonb_set(data,'{battle,at}',to_jsonb((extract(epoch from clock_timestamp())-10)::bigint)) where data->'battle'->>'session'=$1`, [id]);
};
const report = { win: true, reason: 'wipe', turns: 4, my_turns: 2, mana: null, skills: 0, cards: [] };
const env = {
  SUPABASE_URL: 'https://cuyqchmdcnsgzkwyclji.supabase.co',
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_fixture' }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_fixture' }),
};
const signatures = {
  battle_direct_session_v7: ['p_uid', 'p_id'],
  battle_direct_settle_v7: ['p_uid', 'p_id', 'p_engine_hash', 'p_result', 'p_client'],
};
const fetcher = async (url, opts) => {
  assert.ok(url.startsWith(env.SUPABASE_URL));
  if (url.endsWith('/auth/v1/user')) {
    const id = opts.headers.authorization === 'Bearer fixture-me' ? me : opts.headers.authorization === 'Bearer fixture-other' ? other : null;
    return Response.json(id ? { id } : { error: 'invalid JWT' }, { status: id ? 200 : 401 });
  }
  const name = url.split('/').at(-1);
  const args = JSON.parse(opts.body);
  assert.ok(signatures[name], name);
  assert.equal(opts.headers.apikey, 'sb_secret_fixture');
  assert.equal(opts.headers.authorization, undefined);
  const ps = signatures[name].map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]);
  try {
    return Response.json(await as(null, () => val(`select public.${name}(${ps.map((_, i) => '$' + (i + 1)).join(',')}) v`, ps), 'service_role'));
  } catch (e) {
    return Response.json({ message: e.message }, { status: 400 });
  }
};
const factory = process.argv.includes('--dashboard') ? dashboardHandler : createHandler;
const handler = factory(env, fetcher);
const http = async (body, token = 'fixture-me') => {
  const r = await handler(new Request('https://example.invalid/story-direct-verify-v7', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(body),
  }));
  const data = await r.json();
  assert.match(data.trace || '', /^[0-9a-f-]{36}$/);
  delete data.trace;
  return { status: r.status, data };
};
async function unlockBefore(chapter, phase) {
  await q(`with phases as (
     select chapter, phase from story_phase_config
     where chapter < $2 or (chapter = $2 and phase < $3)
   ), ins as (
     insert into battle_sessions_v2(user_id, request_id, mode, target, party, seed, snapshot, status)
     select $1, gen_random_uuid(), 'story', chapter::text || ':' || phase::text, '[]'::jsonb, 1, '{}'::jsonb, 'settled' from phases
     returning id, target
   )
   insert into battle_clear_receipts_v2(user_id, mode, target, session_id, stars)
   select $1, 'story', target, id, 1 from ins
   on conflict do nothing`, [me, chapter, phase]);
  await q(`update story_progress set data=jsonb_set(data,'{cleared}',(
     select coalesce(jsonb_object_agg(chapter::text, phases), '{}'::jsonb) from (
       select c.chapter, jsonb_agg(c.phase order by c.phase) phases from story_phase_config c
       where c.chapter < $2 or (c.chapter=$2 and c.phase < $3) group by c.chapter) s))
     where user_id=$1`, [me, chapter, phase]);
}
const gold = () => val(`select gold::int v from player_wallet where user_id=$1`, [me]);
const storyReceipts = target => val(`select count(*)::int v from battle_clear_receipts_v2 where user_id=$1 and mode='story' and target=$2`, [me, target]);
const towerReceipts = () => val(`select count(*)::int v from battle_clear_receipts_v2 where user_id=$1 and mode='tower'`, [me]);

try {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  await db.exec((await buildSql()).replace(`confirmed_ref text := '${INSTALL_ACK}'`, "confirmed_ref text := 'abcdefghijklmnopqrst'"));
  const system = await val('select system_identifier::text v from pg_control_system()');
  const migration = await rd('supabase/security_phase7_direct_replay.sql');
  await assert.rejects(db.exec(migration), /STOP: phase7 only/);
  await db.exec('rollback');
  await q(`insert into auth.users(id,email) values($1,'one@example.invalid'),($2,'two@example.invalid')`, [me, other]);
  await q(`insert into player_wallet(user_id,gold) values($1,100),($2,100)`, [me, other]);
  await q(`insert into story_gacha(user_id,last_draw,tickets) values($1,_gem_day()-1,0),($2,_gem_day()-1,0)`, [me, other]);
  const owned = await val(`select _story_new_card('10111') v`);
  const heroine = await val(`select _story_new_card('10229') v`);
  const ownedOther = await val(`select _story_new_card('10224') v`);
  await q(`insert into story_progress(user_id,data) values($1,$2::jsonb),($3,$4::jsonb)`, [
    me, JSON.stringify({ owned: [owned, heroine], starter: '10111', leader: owned.uid }),
    other, JSON.stringify({ owned: [ownedOther], starter: '10224', leader: ownedOther.uid }),
  ]);
  await q(`insert into player_state(user_id,level,stamina) values($1,50,200),($2,50,200)`, [me, other]);
  const sql = migration.replaceAll("'7703759698107299042'", `'${system}'`);
  await db.exec(sql);
  await db.exec(sql);
  const hard = await rd('supabase/story_verify_hardening_staging.sql');
  await assert.rejects(db.exec(hard), /STOP: this file is staging/);
  await db.exec('rollback');
  const hardSql = hard.replaceAll("'7703759698107299042'", `'${system}'`);
  assert.equal(await val('select enabled v from battle_replay_policy_v6'), false);
  assert.equal(await val('select enabled v from battle_replay_policy_v7'), false);
  await db.exec(hardSql);
  await db.exec(hardSql); // idempotent
  assert.equal(await val('select enabled v from battle_replay_policy_v6'), true);
  assert.equal(await val('select enabled v from battle_replay_policy_v7'), true);
  const check = await rd('supabase/story_verify_hardening_check_staging.sql');
  assert.equal((await q(check.replaceAll("'7703759698107299042'", `'${system}'`)))[0].ok, true);

  // Fail closed: even with both switches turned off again, a forged win is denied, never paid.
  await q(`update battle_replay_policy_v6 set enabled=false where singleton`);
  await q(`update battle_replay_policy_v7 set enabled=false where singleton`);
  await unlockBefore(1, 1);
  const goldBefore = await gold();
  const forgedTower = await start('tower', 'normal:1', [owned.uid], req(10));
  await age(forgedTower.session);
  await reject(`select battle_session_finish_v2($1,$2::jsonb)`, [forgedTower.session, JSON.stringify(report)], /direct replay required/);
  for (const bad of [{}, { reason: 'wipe' }, { win: 'false' }, { win: null }, { ...report, win: 1 }]) {
    await reject(`select battle_session_finish_v2($1,$2::jsonb)`, [forgedTower.session, JSON.stringify(bad)], /direct replay required/);
  }
  const forgedStory = await start('story', '1:1', [owned.uid, 'guest:10112'], req(11));
  await age(forgedStory.session);
  await reject(`select battle_session_finish_v2($1,$2::jsonb)`, [forgedStory.session, JSON.stringify({ ...report, mana: forgedStory.snapshot.mana, cards: [] })], /direct replay required/);
  assert.equal(await storyReceipts('1:1'), 0);
  assert.equal(await towerReceipts(), 0);
  assert.equal(await gold(), goldBefore);
  // With the switch off the server verifier also refuses, so nothing is paid on that route either.
  const offHttp = await http(claimBody(forgedStory.session, []));
  assert.equal(offHttp.status, 503, JSON.stringify(offHttp));
  assert.equal(await storyReceipts('1:1'), 0);

  // Sweep: the legacy finish never pays, switch or not.
  await q(`update battle_legacy_access_v2 set tower_best=jsonb_set(coalesce(tower_best,'{}'),'{normal}','38'::jsonb) where user_id=$1`, [me]);
  await q(`update tower_progress set best_floor=38 where user_id=$1 and tower='normal'`, [me]);
  const sweepOff = await start('tower_sweep', 'normal:39', [owned.uid], req(12));
  await reject(`select battle_session_finish_v2($1,$2::jsonb)`, [sweepOff.session, JSON.stringify(report)], /sweep replay required/);

  // An explicit loss may still close a fight through the plain finish; a lose-to-clear stage may not.
  const lossStory = await start('story', '1:1', [owned.uid, 'guest:10112'], req(13));
  await age(lossStory.session);
  const lost = await finish(lossStory.session, { ...report, win: false, reason: 'wipe' });
  assert.equal(lost.ok === false, false, JSON.stringify(lost));
  assert.equal(await storyReceipts('1:1'), 0);
  const scriptedStory = await start('story', '1:1', [owned.uid, 'guest:10112'], req(14));
  const scriptedSnap = scriptedStory.snapshot; scriptedSnap.stage = { ...(scriptedSnap.stage || {}), loseClears: true };
  await q(`update battle_sessions_v2 set snapshot=$2::jsonb where id=$1`, [scriptedStory.session, JSON.stringify(scriptedSnap)]);
  await reject(`select battle_session_finish_v2($1,$2::jsonb)`, [scriptedStory.session, JSON.stringify({ ...report, win: false, reason: 'wipe' })], /direct replay required/);

  // Legit play: switches on, the server's replay of a real fight still pays once.
  await q(`update battle_replay_policy_v6 set enabled=true where singleton`);
  await q(`update battle_replay_policy_v7 set enabled=true where singleton`);
  const real = await start('story', '1:1', [owned.uid, 'guest:10112'], req(20));
  const stage = { type: 'boss', baseHp: 250, bossId: '10051', enemies: { ids: ['10074', '10051'], boost: { '10051': { HP: 999999, ATK: 20, DEF: 50 } } } };
  const snap = real.snapshot; snap.stage = stage; snap.cards = [{ id: '10111', uid: owned.uid, level: 40 }]; snap.mana = null;
  await q(`update battle_sessions_v2 set seed=4, snapshot=$2::jsonb where id=$1`, [real.session, JSON.stringify(snap)]);
  const loaded = await as(null, () => val(`select battle_direct_session_v7($1,$2) v`, [me, real.session]), 'service_role');
  const manual = legalLog(loaded);
  assert.equal(manual?.res?.win, true, JSON.stringify(manual?.res));
  await age(real.session);
  const paid = await http(claimBody(real.session, manual.log));
  assert.equal(paid.status, 200, JSON.stringify(paid));
  assert.equal(paid.data.validation, 'replay-v7');
  assert.equal(paid.data.cleared, true);
  assert.equal(await storyReceipts('1:1'), 1);
  const tamperedHttp = await http(claimBody(real.session, manual.log.map(a => a.k === 'atk' ? { ...a, g: 9 } : a)));
  assert.equal(tamperedHttp.status, 422);

  const bs = await rd('js/battle-session.js');
  assert.match(bs.slice(bs.indexOf('async function finish')), /report\?\.win === true\) throw/);
  console.log('story/tower verify hardening: switches on, forged wins and sweeps denied even with switches off, losses still close, real replay still pays');
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await db.close();
}
