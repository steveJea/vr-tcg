// 12/5 운영 릴리스 준비물 검사 (오프라인 PGlite, 실제 DB·배포 없음).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { files, OUT, EDGES, PROD_ID, STAGING_ID } from './build_release_20261205.mjs';
import { productionBundle, policyHashes } from './build_production_release.mjs';
const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
// 1) 생성물이 최신
for (const [name, content] of await files()) assert.equal(await rd(name), content, 'stale ' + name);
// 2) 함수 번들 5개: 운영 프로젝트만, 현재 테섭 엔진 해시 그대로
const hashes = Object.values(await policyHashes());
for (const name of EDGES) {
  const s = await rd(`${OUT}/functions/${name}/dashboard_single_file.ts`);
  assert.equal(s, await productionBundle(name)); assert(!s.includes('cuyqchmdcnsgzkwyclji') && !s.includes(STAGING_ID), name + ' staging leak');
  assert(s.includes('htarwisgkkphutxxnuak'), name); assert(s.includes('production verifier unavailable'), name);
  assert(hashes.some(h => s.includes(h)), name + ' engine hash');
}
// 운영 해시 SQL(#747)이 바꾸는 목표 해시 = 이 번들의 해시
const skills = await rd('supabase/sheet_skills1127_production.sql');
for (const h of hashes) assert(skills.includes(h), 'sheet_skills1127_production.sql targets ' + h);
// 3) SQL: 모든 운영 파일은 운영 가드, 테섭 고유번호 없음
const sqlNames = ['10_identity_verify_production.sql', '10_identity_verify_check_production.sql', '11_review_accounts_age_verified_production.sql', '11_review_accounts_check_production.sql', '11_review_accounts_revoke_production.sql', '20_ach_player_lv_production.sql', '20_ach_player_lv_check_production.sql', '30_age_gate_on_production.sql', '30_age_gate_off_production.sql', '31_age_gate_after_check_production.sql'];
const sql = Object.fromEntries(await Promise.all(sqlNames.map(async n => [n, await rd(`${OUT}/${n}`)])));
for (const [n, s] of Object.entries(sql)) { assert(!s.includes(STAGING_ID) && !s.includes('cuyqchmdcnsgzkwyclji'), n); if (!n.startsWith('31_')) assert(s.includes(PROD_ID), n); }
for (const n of sqlNames.filter(n => n.includes('check'))) assert.doesNotMatch(sql[n].replace(/^--.*$/gm, ''), /\b(insert|update|delete|drop|alter|create|begin|commit)\b/i, n + ' read-only');
const swap = (s, id) => s.replaceAll('pg_catalog.pg_control_system()', 'public.test_control()').replace(/notify pgrst, 'reload schema';/g, '');
async function boot(ident) {
  const d = new PGlite();
  await d.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
   create table auth.users(id uuid primary key, email text);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   create function public.test_control() returns table(system_identifier text) language sql as $$select '${ident}'::text$$;
   create table public.profiles(id uuid primary key references auth.users(id), age_verified boolean not null default false, age_verified_at timestamptz);
   create table public.app_flags(key text primary key, enabled boolean not null default false, updated_at timestamptz default now());
   insert into public.app_flags(key) values ('age_verification_required'), ('other');
   create table public.maintenance(id int primary key, is_on boolean, allow_emails text[] not null default '{}', updated_at timestamptz);
   insert into public.maintenance values (1, true, array['boss@x.kr'], now());`);
  return d;
}
const fails = async (d, q, re) => { await assert.rejects(d.exec(q), re); await d.exec('rollback'); };
const one = async (d, q) => (await d.query(q)).rows[0];
// 테섭 DB 에서는 전부 STOP
for (const n of ['10_identity_verify_production.sql', '11_review_accounts_age_verified_production.sql', '11_review_accounts_revoke_production.sql', '20_ach_player_lv_production.sql', '30_age_gate_on_production.sql', '30_age_gate_off_production.sql']) {
  const d = await boot(STAGING_ID); await assert.rejects(d.exec(swap(sql[n])), /STOP/, n); await d.close();
}
{
  const d = await boot(PROD_ID);
  await fails(d, swap(sql['20_ach_player_lv_production.sql']), /STOP: achievements/);
  // 켜기: 본인인증 SQL·심의 계정 전에는 STOP
  await fails(d, swap(sql['30_age_gate_on_production.sql']), /10_identity_verify/);
  await d.exec(swap(sql['10_identity_verify_production.sql'])); await d.exec(swap(sql['10_identity_verify_production.sql']));
  const c = await one(d, swap(sql['10_identity_verify_check_production.sql']));
  assert.deepEqual(Object.values(c).every(v => v === true), true, JSON.stringify(c));
  await fails(d, swap(sql['30_age_gate_on_production.sql']), /11_review_accounts/);
  // 심의용 계정: 자리표시자·없는 계정·중복은 STOP
  const g = sql['11_review_accounts_age_verified_production.sql'];
  await fails(d, swap(g), /이메일 3개를 먼저/);
  const fill = (a, b, c) => swap(g).replace('REPLACE_ME_1@example.com', a).replace('REPLACE_ME_2@example.com', b).replace('REPLACE_ME_3@example.com', c);
  await fails(d, fill('r1@x.kr', 'r1@x.kr', 'r3@x.kr'), /두 번/);
  const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
  await d.query(`insert into auth.users values ($1,'R1@x.kr'),($2,'r2@x.kr'),($3,'r3@x.kr')`, ids);
  await d.query(`insert into public.profiles(id) values ($1),($2)`, ids.slice(0, 2));
  await fails(d, fill('r1@x.kr', 'r2@x.kr', 'nobody@x.kr'), /찾을 수 없거나/);
  await fails(d, fill('r1@x.kr', 'r2@x.kr', 'r3@x.kr'), /프로필이 아직/);
  assert.equal((await one(d, 'select count(*)::int n from profiles where age_verified')).n, 0, 'failed run rolled back');
  await d.query(`insert into public.profiles(id) values ($1)`, [ids[2]]);
  await d.exec(fill(' R1@x.kr', 'r2@x.kr', 'r3@x.kr')); await d.exec(fill('r1@x.kr', 'r2@x.kr', 'r3@x.kr'));
  assert.equal((await one(d, 'select count(*)::int n from profiles where age_verified')).n, 3);
  assert.deepEqual((await one(d, 'select allow_emails a from maintenance')).a, ['boss@x.kr', 'r1@x.kr', 'r2@x.kr', 'r3@x.kr']);
  assert.deepEqual(await one(d, swap(sql['11_review_accounts_check_production.sql'])), { ok: true, grants: 3, verified: 3 });
  assert.equal((await one(d, 'select count(*)::int n from identity_verified_users')).n, 0, 'no identity rows invented');
  // 켜기 → 확인 → 끄기
  await d.exec(swap(sql['30_age_gate_on_production.sql']));
  assert.equal((await one(d, "select enabled from app_flags where key='age_verification_required'")).enabled, true);
  assert.equal((await one(d, "select enabled from app_flags where key='other'")).enabled, false);
  const after = await one(d, sql['31_age_gate_after_check_production.sql']);
  assert.equal(after.gate_on, true); assert.equal(Number(after.review_ok), 3); assert.equal(Number(after.real_verified), 0);
  await d.exec(swap(sql['30_age_gate_off_production.sql']));
  assert.equal((await one(d, "select enabled from app_flags where key='age_verification_required'")).enabled, false);
  assert.equal((await one(d, 'select count(*)::int n from profiles where age_verified')).n, 3, 'off keeps grants');
  // 되돌리기: 실제 본인인증한 계정은 유지
  await d.query(`insert into identity_verifications(id,user_id,status,nonce_hash) values ('identity-verification-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',$1,'verified',repeat('a',64))`, [ids[0]]);
  await d.query(`insert into identity_verified_users(user_id,di_hmac,verification_id) values ($1,repeat('b',64),'identity-verification-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')`, [ids[0]]);
  await d.exec(swap(sql['11_review_accounts_revoke_production.sql']));
  assert.deepEqual((await d.query('select id from profiles where age_verified order by id')).rows.map(r => r.id), [ids[0]]);
  assert.deepEqual((await one(d, 'select allow_emails a from maintenance')).a, ['boss@x.kr']);
  await d.close();
}
// 4) 클라이언트: 운영 ag 에서만 ready, 운영 빌드에 복귀 페이지
const idc = await import('../js/identity-config.js'), cfg = await import('../js/config.js');
assert.equal(idc.publicConfig(cfg.resolveConfig({ hostname: 'ag.violenceroyale.com' }), { hostname: 'ag.violenceroyale.com' }).redirectUrl, 'https://ag.violenceroyale.com/age-verify-return.html');
assert.match(await rd('tools/build_production_assets.mjs'), /'age-verify-return\.html'/);
// 5) 곧 오픈 잠금 유지(main 코드) + 해제 SQL 존재
assert.match(await rd('js/maintenance.js'), /곧 오픈 \/ COMING SOON/);
assert.match(await rd('supabase/maintenance_off_production.sql'), /set is_on = false/);
console.log('release 20261205: bundles fresh (engine hashes = sheet_skills1127 target), production SQL guarded/idempotent, review grants + gate on/off/revoke, client ag ready OK');
