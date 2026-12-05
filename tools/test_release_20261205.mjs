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
// 운영 해시 순서: 11/28 → sheet_skills1127_production(#747) → 05_min_age18_hash_production(#796) → 06_raid_hitcap30k_weak_production(#799, guildbattle만)
const skills = await rd('supabase/sheet_skills1127_production.sql'), age18 = await rd(`${OUT}/05_min_age18_hash_production.sql`);
const mid = ['a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad', '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2', 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3', 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da', 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11'];
const age18Hashes = ['0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea', '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb', '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb', '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762'];
const guildAfter06 = '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e';
for (const h of mid) { assert(skills.includes(h), 'sheet_skills1127 targets ' + h); assert(age18.includes(h), 'min_age18 starts from ' + h); }
for (const h of age18Hashes) assert(age18.includes(h), 'min_age18 production targets ' + h);
assert(!age18.includes(guildAfter06), '06 guild hash must not be in 05');
assert((await rd(`${OUT}/06_raid_hitcap30k_weak_production.sql`)).includes(guildAfter06), '06 targets post-30k guild hash');
assert((await rd(`${OUT}/functions/guildbattle-verify-v4/dashboard_single_file.ts`)).includes(guildAfter06), 'guild bundle is 9d4498b0');
assert((await rd(`${OUT}/functions/guildbattle-verify-v4/dashboard_single_file.min_age18_dcfa5aa1.ts`)).includes(age18Hashes[1]), 'rollback bundle is dcfa5aa1');
assert.equal(age18Hashes[0], hashes[0], 'pvp hash unchanged');
assert.equal(age18Hashes[2], hashes[2], 'arcade hash unchanged');
assert.equal(age18Hashes[3], hashes[3], 'tower hash unchanged');
assert.equal(age18Hashes[4], hashes[4], 'phase7 hash unchanged 5ccec27d');
assert.equal(hashes[1], guildAfter06, 'current guild policy hash is 9d4498b0');
assert.equal(new Set([...(await rd(`${OUT}/05_min_age18_hash_check_production.sql`)).matchAll(/[a-f0-9]{64}/g)].map(m => m[0])).size >= 5, true);
// 3) SQL: 모든 운영 파일은 운영 가드, 테섭 고유번호 없음
const sqlNames = ['05_min_age18_hash_production.sql', '05_min_age18_hash_check_production.sql', '06_raid_hitcap30k_weak_production.sql', '06_raid_hitcap30k_weak_check_production.sql', '06_raid_hitcap30k_weak_rollback_production.sql', '10_identity_verify_production.sql', '10_identity_verify_check_production.sql', '11_review_accounts_age_verified_production.sql', '11_review_accounts_check_production.sql', '11_review_accounts_revoke_production.sql', '20_ach_player_lv_production.sql', '20_ach_player_lv_check_production.sql', '21_dispatch_uid_fix_production.sql', '21_dispatch_uid_fix_check_production.sql', '22_guild_quest_claim_production.sql', '22_guild_quest_claim_check_production.sql', '22_guild_quest_claim_rollback_production.sql', '23_guild_quest_stamina_phase_log_production.sql', '23_guild_quest_stamina_phase_log_check_production.sql', '23_guild_quest_stamina_phase_log_rollback_production.sql', '30_age_gate_on_production.sql', '30_age_gate_off_production.sql', '31_age_gate_after_check_production.sql'];
const sql = Object.fromEntries(await Promise.all(sqlNames.map(async n => [n, await rd(`${OUT}/${n}`)])));
for (const [n, s] of Object.entries(sql)) { assert(!s.includes(STAGING_ID) && !s.includes('cuyqchmdcnsgzkwyclji'), n); if (!n.startsWith('31_')) assert(s.includes(PROD_ID), n); }
for (const n of sqlNames.filter(n => n.includes('check'))) assert.doesNotMatch(sql[n].replace(/^--.*$/gm, '').replace(/'[^']*'/g, ''), /\b(insert|update|delete|drop|alter|create|begin|commit)\b/i, n + ' read-only');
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
for (const n of ['05_min_age18_hash_production.sql', '06_raid_hitcap30k_weak_production.sql', '06_raid_hitcap30k_weak_rollback_production.sql', '10_identity_verify_production.sql', '11_review_accounts_age_verified_production.sql', '11_review_accounts_revoke_production.sql', '20_ach_player_lv_production.sql', '21_dispatch_uid_fix_production.sql', '22_guild_quest_claim_production.sql', '22_guild_quest_claim_rollback_production.sql', '23_guild_quest_stamina_phase_log_production.sql', '23_guild_quest_stamina_phase_log_rollback_production.sql', '30_age_gate_on_production.sql', '30_age_gate_off_production.sql']) {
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
{ // 05 min age 18: 11/27 해시 상태에서만 최종 해시로, 11/28 해시(=sheet_skills1127 전)면 STOP
  const tables = ['pvp_policy_v3', 'guildbattle_policy_v4', 'arcade_policy_v5', 'battle_replay_policy_v6', 'battle_replay_policy_v7'];
  for (const [start, ok] of [[mid, true], [['3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62', '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7', '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3', 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336', '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557'], false]]) {
    const d = await boot(PROD_ID);
    for (const [i, t] of tables.entries()) await d.exec(`create table public.${t}(singleton boolean primary key, enabled boolean default true, engine_hash text); insert into public.${t} values (true, true, '${start[i]}');`);
    if (!ok) { await fails(d, swap(age18), /STOP: 엔진 해시/); assert.equal((await one(d, 'select engine_hash h from pvp_policy_v3')).h, start[0]); }
    else { await d.exec(swap(age18)); await d.exec(swap(age18)); for (const [i, t] of tables.entries()) assert.equal((await one(d, `select engine_hash h from ${t}`)).h, age18Hashes[i], t);
      assert.equal((await one(d, swap(await rd(`${OUT}/05_min_age18_hash_check_production.sql`)))).ok, true); }
    await d.close();
  }
}
{ // 21 dispatch_start uid 모호함 수정: 테섭 STOP, 운영에서는 v_uid 로 교체, 확인 SQL ok=true
  const dsp = sql['21_dispatch_uid_fix_production.sql'], chk = sql['21_dispatch_uid_fix_check_production.sql'];
  assert(dsp.includes('declare v_uid uuid') && dsp.includes('-- unlock-policy-v1') && dsp.includes("perform public._unlock_require('dispatch')"), 'dispatch fix keeps gate + v_uid');
  assert(!/where r\.user_id = uid and r\.claimed_at is null/.test(dsp), 'no bare uid in busy-check');
  const d = await boot(PROD_ID);
  await d.exec(`
    create table public.dispatch_card_meta (id text primary key, grade int not null, el text not null, cls text not null);
    create table public.dispatch_zones (id text primary key, grp text not null, name text not null, ord int not null, min_grade int not null, size int not null, rw jsonb not null);
    create table public.dispatch_offers (user_id uuid not null, slot int not null, day date not null, zone text not null, el text not null, cls text not null, taken boolean not null default false, primary key (user_id, slot));
    create table public.dispatch_runs (id bigint primary key generated always as identity, user_id uuid not null, zone text not null, el text not null, cls text not null, hours int not null, uids text[] not null, bonus int not null default 0, great boolean not null default false, reward jsonb not null, started_at timestamptz not null default now(), ends_at timestamptz not null, claimed_at timestamptz, recalled boolean not null default false);
    create table public.dispatch_daily (user_id uuid not null, day date not null, refreshes int not null default 0, starts int not null default 0, primary key (user_id, day));
    create function public._unlock_require(p_key text) returns void language plpgsql as $fn$ begin end $fn$;
    create function public._dsp_day() returns date language sql as $fn$ select current_date $fn$;
    create function public._dsp_slots(int) returns int language sql as $fn$ select 1 $fn$;
    create function public._dsp_level(uuid) returns int language sql as $fn$ select 5 $fn$;
    create function public._dsp_cap() returns int language sql as $fn$ select 99 $fn$;
    create function public._dsp_owned(uuid) returns jsonb language sql as $fn$ select '[]'::jsonb $fn$;
    create function public._dsp_mult(int) returns numeric language sql as $fn$ select 1::numeric $fn$;
    create function public._dsp_json(uuid) returns jsonb language sql as $fn$ select jsonb_build_object('ok', true) $fn$;
  `);
  await fails(d, swap(dsp), /STOP: dispatch_start/); // 함수가 아직 없으면 선행 가드
  await d.exec(`create function public.dispatch_start(p_slot int, p_uids text[], p_hours int) returns jsonb language plpgsql as $fn$ begin return '{}'::jsonb; end $fn$;`);
  await d.exec(swap(dsp)); await d.exec(swap(dsp));
  assert.equal((await one(d, swap(chk))).ok, true);
  await d.close();
}
{ // 06 raid 30k: 05 해시(dcfa5aa1)에서만 9d4498b0 으로, 확인 ok, 되돌리면 6000/dcfa5aa1
  const apply = sql['06_raid_hitcap30k_weak_production.sql'], chk = sql['06_raid_hitcap30k_weak_check_production.sql'], rb = sql['06_raid_hitcap30k_weak_rollback_production.sql'];
  const capFn = `create function public._raid_attempt_cap_v4(p_stage int) returns bigint language sql immutable as $fn$
    select round((_raid_numbers_v4()->>'hit_cap')::numeric * power((_raid_numbers_v4()->>'hit_cap_growth')::numeric, greatest(p_stage, 1) - 1)) * (_raid_numbers_v4()->>'attempt_hits')::int $fn$;`;
  {
    const d = await boot(PROD_ID);
    await d.exec(`create table public.guildbattle_policy_v4(singleton boolean primary key, enabled boolean default true, engine_hash text);
      insert into public.guildbattle_policy_v4 values (true, true, '${age18Hashes[1]}');
      create function public._raid_numbers_v4() returns jsonb language sql immutable as $fn$ select '{"hit_cap":6000,"hit_cap_growth":1.1,"attempt_hits":200}'::jsonb $fn$;`);
    await d.exec(capFn);
    await d.exec(swap(apply)); await d.exec(swap(apply));
    assert.equal((await one(d, 'select engine_hash h from guildbattle_policy_v4')).h, guildAfter06);
    assert.equal((await one(d, swap(chk))).ok, true);
    await d.exec(swap(rb)); await d.exec(swap(rb));
    assert.equal((await one(d, 'select engine_hash h from guildbattle_policy_v4')).h, age18Hashes[1]);
    assert.equal((await one(d, "select (public._raid_numbers_v4()->>'hit_cap')::int c")).c, 6000);
    assert.equal((await one(d, "select public._raid_numbers_v4()->>'tick_cap' t")).t, null);
    assert.equal((await one(d, 'select public._raid_attempt_cap_v4(1) n')).n, 1200000);
    await d.close();
  }
  {
    const d = await boot(PROD_ID);
    await d.exec(`create table public.guildbattle_policy_v4(singleton boolean primary key, enabled boolean default true, engine_hash text);
      insert into public.guildbattle_policy_v4 values (true, true, '${mid[1]}');
      create function public._raid_numbers_v4() returns jsonb language sql immutable as $fn$ select '{"hit_cap":6000,"hit_cap_growth":1.1,"attempt_hits":200}'::jsonb $fn$;`);
    await d.exec(capFn);
    await fails(d, swap(apply), /STOP: guildbattle 엔진 해시/);
    await d.close();
  }
}
{ // 22·23 조직 의뢰: 본문은 운영 가드·선행 문구, 확인 SQL은 읽기 전용(이미 위에서 검사). 전체 함수 적용은 소속 표가 많아 PGlite에서 생략.
  const a22 = sql['22_guild_quest_claim_production.sql'], r22 = sql['22_guild_quest_claim_rollback_production.sql'];
  const a23 = sql['23_guild_quest_stamina_phase_log_production.sql'], r23 = sql['23_guild_quest_stamina_phase_log_rollback_production.sql'];
  assert(a22.includes('_guild_quest_user_count_v5') && a22.includes("claimable"), '22 apply body');
  assert(a22.includes('STOP: run') === false && a22.includes('22_guild_quest_claim_check_production.sql'), '22 points to prod check');
  assert(r22.includes('create or replace function public.guild_quest_claim') && !r22.includes('_guild_quest_daily_n_v5'), '22 rollback restores pre-#807 claim');
  assert(r22.includes('week_claimable'), '22 rollback keeps pre-#807 guild_dots rally flags');

  assert(a23.includes('guild_quest_ledger_v5') && a23.includes('STOP: run 22_guild_quest_claim_production.sql first'), '23 requires 22');
  assert(r23.includes('drop trigger if exists guild_quest_story_v5') && r23.includes('guild_quest_ledger_v5 데이터·표는 삭제하지 않음'), '23 rollback keeps ledger');
  assert(r23.includes("p_event in ('raid','checkin','draw','pvp_win','tower','levelup')"), '23 rollback restores #807 verified set');
}
// 4) 클라이언트: 운영 ag 에서만 ready, 운영 빌드에 복귀 페이지
const idc = await import('../js/identity-config.js'), cfg = await import('../js/config.js');
assert.equal(idc.publicConfig(cfg.resolveConfig({ hostname: 'ag.violenceroyale.com' }), { hostname: 'ag.violenceroyale.com' }).redirectUrl, 'https://ag.violenceroyale.com/age-verify-return.html');
assert.match(await rd('tools/build_production_assets.mjs'), /'age-verify-return\.html'/);
// 5) 곧 오픈 잠금 유지(main 코드) + 해제 SQL 존재
assert.match(await rd('js/maintenance.js'), /곧 오픈 \/ COMING SOON/);
assert.match(await rd('supabase/maintenance_off_production.sql'), /set is_on = false/);
console.log('release 20261205: bundles fresh (engine hashes = 11/28 → sheet_skills1127 → min_age18 → raid 30k guild), production SQL guarded/idempotent, review grants + gate on/off/revoke, 06/22/23 rollback, client ag ready OK');
