// ach_player_lv_20261202_staging.sql (PGlite): 모험가의 길 — 서버 레벨로 진행도·보상·1회 수령. 전투·별·MVP 업적은 그대로 보류.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildSql, INSTALL_ACK } from './build_staging_sql.mjs';
const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const db = new PGlite(), me = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222', low = '33333333-3333-4333-8333-333333333333';
const q = async (s, p = []) => (await db.query(s, p)).rows, val = async (s, p = []) => (await q(s, p))[0]?.v;
async function as(u, fn, role = 'authenticated') { await q(`select set_config('request.jwt.claim.sub',$1,false)`, [u || '']); await db.exec(`set role ${role}`); try { return await fn(); } finally { await db.exec('reset role'); } }
const rpc = (s, p = [], u = me) => as(u, () => val(s, p));
const reject = (s, p = [], pat = /permission denied/, u = me) => as(u, () => assert.rejects(q(s, p), pat));
try {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}',created_at timestamptz default now(),last_sign_in_at timestamptz,email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
  grant usage on schema auth,public to anon,authenticated,service_role;
  alter default privileges in schema public grant all on tables to anon,authenticated;
  alter default privileges in schema public grant all on sequences to anon,authenticated;
  alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;`);
  let base = await buildSql(); const at = base.indexOf('-- ===== SOURCE: security_phase5_arcade.sql ====='); assert(at > 0); base = base.slice(0, at) + base.slice(base.indexOf('-- 공개 게임 설정만 명시적으로 조회 허용', at));
  await db.exec(base.replace(`confirmed_ref text := '${INSTALL_ACK}'`, "confirmed_ref text := 'abcdefghijklmnopqrst'"));
  const system = await val('select system_identifier::text v from pg_control_system()');
  const local = t => t.replaceAll("'7703759698107299042'", `'${system}'`);
  await q(`insert into auth.users(id,email) values($1,'a@example.invalid'),($2,'b@example.invalid'),($3,'c@example.invalid')`, [me, other, low]);
  await db.exec(local(await rd('supabase/security_phase5_arcade.sql')));

  // 패치 전: Lv.50 계정도 0Lv 가 아니라 서버 값이 안 쓰이고 보류 상태
  await q(`insert into player_state(user_id, level, xp, stamina) values ($1, 50, 0, 100), ($2, 5, 0, 20) on conflict (user_id) do update set level = excluded.level`, [me, low]);
  let st = await rpc('select achievements_status() v');
  let items = st.cats.flatMap(c => c.items).filter(x => x.id === 'player_lv');
  assert.equal(items.length, 4); assert(items.every(x => x.held === true && x.ready === false), '패치 전: 보류');
  const heldSet = r => [...new Set(r.cats.flatMap(c => c.items).filter(x => x.held).map(x => x.id))].sort();
  const heldBefore = heldSet(st);
  await rpc('select achievements_claim($1) v', ['player_lv:10']).then(() => assert.fail('패치 전 수령 불가'), e => assert.match(String(e.message), /not done/));

  // 패치 적용 (두 번 실행해도 같음)
  const patch = local(await rd('supabase/ach_player_lv_20261202_staging.sql'));
  await assert.rejects(db.exec(await rd('supabase/ach_player_lv_20261202_staging.sql')), /STOP: this file is for staging only/); await db.exec('rollback');
  await db.exec(patch); await db.exec(patch);
  const chk = local(await rd('supabase/ach_player_lv_20261202_check_staging.sql'));
  assert.equal((await q(chk))[0].ok, true);
  assert.equal((await q(chk))[0].grant_log_missing === '0' || (await q(chk))[0].grant_log_missing === 0n || Number((await q(chk))[0].grant_log_missing) === 0, true);

  // 클라이언트는 내부 함수를 직접 부를 수 없다
  await reject(`select public._ach_prog($1,'player_lv') v`, [me]);
  await reject(`select public._ach_lv_old_prog($1,'player_lv') v`, [me]);
  // 레벨을 클라이언트가 바꿀 수 없다
  await reject(`update public.player_state set level = 99 where user_id = $1`, [low]);
  await reject(`insert into public.achievement_claims(user_id,key) values ($1,'player_lv:80')`, [low]);

  // Lv.50 계정: 10·30·50 받을 수 있고 80 은 아직
  st = await rpc('select achievements_status() v');
  items = st.cats.flatMap(c => c.items).filter(x => x.id === 'player_lv');
  assert.deepEqual(items.map(x => [x.goal, x.raw, x.ready, x.claimed, x.held]), [[10, 50, true, false, false], [30, 50, true, false, false], [50, 50, true, false, false], [80, 50, false, false, false]]);
  assert.deepEqual(items.map(x => x.reward), [{ gold: 5000, gem: 10 }, { gold: 15000, gem: 30, tickets: 1 }, { gold: 30000, gem: 50, tickets: 2 }, { gold: 50000, gem: 100, tickets: 3 }], '보상 수치는 기존 값 그대로');
  // 전투·별 업적은 그대로 보류
  const held = st.cats.flatMap(c => c.items).filter(x => ['story_ch', 'story_stars', 'tower_normal', 'skill_uses', 'pvp_wins', 'arcade_wins'].includes(x.id));
  assert.deepEqual(heldSet(st), heldBefore.filter(x => x !== 'player_lv'), '패치 후 보류 목록 = 이전에서 player_lv 만 빠짐');
  assert(heldSet(st).includes('mvp_n'), 'MVP 업적은 계속 보류');

  const w0 = await q(`select coalesce(gold,0)::int gold from player_wallet where user_id=$1`, [me]).then(r => r[0]?.gold ?? 0);
  const r1 = await rpc('select achievements_claim($1) v', ['player_lv:10']);
  assert.deepEqual(r1.got, { gold: 5000, gem: 10 });
  // 한 번만
  await rpc('select achievements_claim($1) v', ['player_lv:10']).then(() => assert.fail('중복 수령'), e => assert.match(String(e.message), /already claimed/));
  // 아직 못 받는 단계
  await rpc('select achievements_claim($1) v', ['player_lv:80']).then(() => assert.fail('Lv80 불가'), e => assert.match(String(e.message), /not done/));
  // 모두 받기: 30·50 만, 이미 받은 10 은 건너뜀
  const all = await rpc('select achievements_claim_all() v');
  assert.equal(all.claimed_n >= 2, true);
  assert.deepEqual(all.got.gold >= 45000, true);
  st = await rpc('select achievements_status() v');
  items = st.cats.flatMap(c => c.items).filter(x => x.id === 'player_lv');
  assert.deepEqual(items.map(x => x.claimed), [true, true, true, false]);
  const w1 = await q(`select gold::int gold from player_wallet where user_id=$1`, [me]).then(r => r[0].gold);
  assert.equal(w1 - w0, 5000 + 15000 + 30000, '골드 지급 합계');
  assert.equal(await val(`select count(*)::int v from reward_claims where user_id=$1 and reward_kind='ach' and source_or_period like 'ach:player_lv:%'`, [me]), 3, '지급 로그 3건');
  assert.equal(await val(`select count(*)::int v from achievement_claims where user_id=$1 and key like 'player_lv:%'`, [me]), 3);
  assert.equal(await val(`select tickets::int v from story_gacha where user_id=$1`, [me]) >= 3, true, '소환권 1+2');
  assert.equal((await q(chk))[0].ok, true);

  // 레벨이 오르면 80 도 받을 수 있다 (서버가 레벨을 올림)
  await q(`update player_state set level = 80 where user_id = $1`, [me]);
  const r80 = await rpc('select achievements_claim($1) v', ['player_lv:80']);
  assert.deepEqual(r80.got, { gold: 50000, gem: 100, tickets: 3 });

  // 낮은 레벨 계정은 못 받는다 · 남의 레벨로 받을 수 없다
  await rpc('select achievements_claim($1) v', ['player_lv:10'], low).then(() => assert.fail('Lv5 불가'), e => assert.match(String(e.message), /not done/));
  await rpc('select achievements_claim($1) v', ['player_lv:10'], other).then(() => assert.fail('player_state 없음 = Lv1'), e => assert.match(String(e.message), /not done/));
  console.log('ok   achievements player_lv: server level, rewards unchanged, one-time claim, battle/star held, idempotent patch');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await db.close(); }
