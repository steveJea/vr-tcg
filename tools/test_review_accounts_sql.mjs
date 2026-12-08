// 심의용 로그인 계정 SQL: 운영 가드·빈칸 STOP·3개 생성·반복 실행·성인인증 부여·허용 이메일·가입 막기 트리거·정리 — 2026-12-08
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const PROD = '7692130048193495360';
const rd = p => readFile(new URL('../supabase/' + p, import.meta.url), 'utf8');
const [tpl, revoke, guard] = await Promise.all([rd('review_accounts_production.sql'), rd('review_accounts_revoke_production.sql'), rd('review_signup_guard_production.sql')]);
for (const s of [tpl, revoke, guard]) { assert.match(s, /7692130048193495360/); assert.doesNotMatch(s, /7703759698107299042/); }
assert.match(tpl, /REPLACE_EMAIL_1/); assert.match(tpl, /REPLACE_HASH_3/);
assert.doesNotMatch(tpl, /crypt\(|gen_salt|password\s*:=\s*'/i, '평문 비밀번호·해시 생성 없음');

const HASH = n => '$2b$12$' + String(n).repeat(53).slice(0, 53);
const fill = (s, emails = ['gcrb01@violenceroyale.com', 'gcrb02@violenceroyale.com', 'gcrb03@violenceroyale.com']) =>
  s.replace('REPLACE_EMAIL_1', emails[0]).replace('REPLACE_EMAIL_2', emails[1]).replace('REPLACE_EMAIL_3', emails[2])
   .replace('REPLACE_HASH_1', HASH(1)).replace('REPLACE_HASH_2', HASH(2)).replace('REPLACE_HASH_3', HASH(3));
const guarded = (s, ident = PROD) => s.replaceAll('pg_catalog.pg_control_system()', 'public.test_control()');

async function boot(ident = PROD) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text, email_confirmed_at timestamptz,
      raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, banned_until timestamptz, deleted_at timestamptz,
      confirmation_token varchar, recovery_token varchar, email_change_token_new varchar, email_change varchar, email_change_token_current varchar,
      phone_change text, phone_change_token varchar, reauthentication_token varchar);
    create table auth.identities(id uuid primary key default gen_random_uuid(), provider_id text not null, user_id uuid not null references auth.users(id) on delete cascade,
      identity_data jsonb not null, provider text not null, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
    create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, nickname text, avatar_url text, nick_set boolean not null default false,
      age_verified boolean not null default false, age_verified_at timestamptz);
    create function public.handle_new_user() returns trigger language plpgsql as $$ begin insert into public.profiles(id, nickname) values (new.id, split_part(new.email,'@',1)) on conflict do nothing; return new; end $$;
    create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
    create table public.maintenance(id int primary key, allow_emails text[], updated_at timestamptz);
    insert into public.maintenance values (1, array['owner@example.com'], now());
    create function public.test_control() returns table(system_identifier text) language sql as $f$select '${ident}'::text$f$;`);
  return db;
}
const q = (db, s) => db.query(s).then(r => r.rows);

{ // 테섭/다른 DB 에서는 STOP
  const db = await boot('WRONG');
  await assert.rejects(db.exec(guarded(fill(tpl))), /STOP: production/);
  await db.exec('rollback').catch(() => {});
  await assert.rejects(db.exec(guarded(guard)), /STOP: production/);
  await db.exec('rollback').catch(() => {});
  await assert.rejects(db.exec(guarded(revoke)), /STOP: production/);
  await db.exec('rollback').catch(() => {});
}
{ // 빈칸 / 잘못된 값 / 중복 은 STOP
  const db = await boot();
  await assert.rejects(db.exec(guarded(tpl)), /STOP: 이메일 칸/);
  await db.exec('rollback').catch(() => {});
  await assert.rejects(db.exec(guarded(fill(tpl).replace(HASH(2), 'plain-password'))), /STOP: 해시 칸/);
  await db.exec('rollback').catch(() => {});
  await assert.rejects(db.exec(guarded(fill(tpl, ['a@x.com', 'A@x.com', 'c@x.com']))), /STOP: 같은 이메일/);
  await db.exec('rollback').catch(() => {});
  assert.equal((await q(db, 'select count(*)::int n from auth.users'))[0].n, 0, '실패하면 아무것도 만들지 않음');
}
{ // 정상 실행 + 반복 실행
  const db = await boot();
  await db.exec(guard.replace(/select tgname.*$/s, '').replaceAll('pg_catalog.pg_control_system()', 'public.test_control()'));
  // 가입 막기: 이메일 방식 직접 가입은 막고, 구글 가입은 통과
  await assert.rejects(db.exec(`insert into auth.users(id, email, raw_app_meta_data) values (gen_random_uuid(), 'x@x.com', '{"provider":"email"}')`), /email signup is closed/);
  await db.exec(`insert into auth.users(id, email, raw_app_meta_data) values (gen_random_uuid(), 'g@x.com', '{"provider":"google"}')`);
  const run = fill(tpl);
  for (let i = 0; i < 2; i++) await db.exec(guarded(run));
  const users = await q(db, "select email, aud, role, encrypted_password, email_confirmed_at is not null as confirmed, confirmation_token, recovery_token, email_change, phone_change_token, reauthentication_token from auth.users where email like 'gcrb0%' order by email");
  assert.equal(users.length, 3);
  users.forEach((u, i) => { assert.equal(u.aud, 'authenticated'); assert.equal(u.role, 'authenticated'); assert.equal(u.encrypted_password, HASH(i + 1)); assert.equal(u.confirmed, true);
    for (const k of ['confirmation_token', 'recovery_token', 'email_change', 'phone_change_token', 'reauthentication_token']) assert.equal(u[k], '', k + ' 은 빈 문자열'); });
  const ids = await q(db, "select provider, identity_data->>'email' as email, provider_id = user_id::text as same from auth.identities");
  assert.equal(ids.length, 3); assert(ids.every(r => r.provider === 'email' && r.same));
  const prof = await q(db, "select count(*)::int n from public.profiles p join auth.users u on u.id = p.id where u.email like 'gcrb0%' and p.age_verified and p.age_verified_at is not null");
  assert.equal(prof[0].n, 3);
  const allow = (await q(db, 'select allow_emails from public.maintenance'))[0].allow_emails;
  assert.deepEqual(allow, ['gcrb01@violenceroyale.com', 'gcrb02@violenceroyale.com', 'gcrb03@violenceroyale.com', 'owner@example.com']);
  assert.equal((await q(db, 'select count(*)::int n from public.review_age_grants'))[0].n, 3);
  // 계정 생성 후에도 이메일 방식 직접 가입은 계속 막힘(표시는 그 실행 안에서만)
  await assert.rejects(db.exec(`insert into auth.users(id, email, raw_app_meta_data) values (gen_random_uuid(), 'y@x.com', '{"provider":"email"}')`), /email signup is closed/);
  // 정리: 심의용 계정만 지우고 허용 이메일 원래대로
  await db.exec(guarded(revoke));
  assert.equal((await q(db, "select count(*)::int n from auth.users where email like 'gcrb0%'"))[0].n, 0);
  assert.equal((await q(db, "select count(*)::int n from auth.users where email = 'g@x.com'"))[0].n, 1, '일반 계정은 그대로');
  assert.deepEqual((await q(db, 'select allow_emails from public.maintenance'))[0].allow_emails, ['owner@example.com']);
}
console.log('review accounts sql ok');
process.exit(0);
