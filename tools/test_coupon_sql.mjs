// supabase/coupon_staging.sql 검증 (PGlite). 실행: node tools/test_coupon_sql.mjs
// 관리자 발급(2중 보안) · 자동 코드 · 보상 검사 · 유저 입력(대소문자/공백 무시) · 계정당 1번 · 한도 · 만료 · 중지 · 틀린 코드 연속 입력 제한 · 우편 지급 · RLS
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let PGlite;
try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP: @electric-sql/pglite 없음'); process.exit(0); }
const db = new PGlite();
const A = '00000000-0000-0000-0000-00000000000a', U = '00000000-0000-0000-0000-00000000000c', V = '00000000-0000-0000-0000-00000000000d', W = '00000000-0000-0000-0000-00000000000e';
const now = Math.floor(Date.now() / 1000);
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now(), last_sign_in_at timestamptz, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, identity_data jsonb, last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
create table public.profiles (id uuid primary key, nickname text);
create table public.story_progress (user_id uuid primary key, data jsonb not null default '{}');
create table public.story_gacha (user_id uuid primary key, last_draw date not null, tickets int not null default 0, updated_at timestamptz default now());
create table public.story_gacha_log (id bigint generated always as identity primary key, user_id uuid, card_id text, grade text, kind text, created_at timestamptz default now());
create table public.matches (id bigint generated always as identity primary key, user_id uuid, result text, reason text, turns int, damage int, mvp_name text, created_at timestamptz default now());
create table public.gallery (user_id uuid, card_id text, count int, mvp_count int);
create table public.story_card_pool (id text primary key, grade text);
insert into public.story_card_pool values ('10118', 'SUPER RARE');
create table public.player_mail (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, kind text not null, payload jsonb not null, reason text not null,
  title text, body text, broadcast_id bigint, read_at timestamptz, pass_key text, created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '7 days', claimed_at timestamptz);
create unique index player_mail_pass_uniq on public.player_mail (user_id, pass_key) where pass_key is not null;
alter table public.player_mail enable row level security;
-- 기존 우편 첨부 검사 흉내 (실제: mail_v2 + ur_ticket + 시즌패스 래퍼)
create function public._mail_clean_payload(p jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}'; v int; begin
  v := coalesce((p->>'gem')::int, 0); if v < 0 or v > 1000000 then raise exception 'gem must be 0..1000000'; end if; if v > 0 then r := r || jsonb_build_object('gem', v); end if;
  v := coalesce((p->>'tickets')::int, 0); if v < 0 or v > 1000 then raise exception 'tickets must be 0..1000'; end if; if v > 0 then r := r || jsonb_build_object('tickets', v); end if;
  if p ? 'cur' and p->'cur' <> '{}' then r := r || jsonb_build_object('cur', p->'cur'); end if;
  return r; end $$;
revoke all on function public._mail_clean_payload(jsonb) from public, anon, authenticated;
create function public.mail_msg_claim(p_id bigint) returns jsonb language sql as $$ select '{}'::jsonb $$;
grant usage on schema public to anon, authenticated;
insert into auth.users (id, email, email_confirmed_at) values ('${A}', 'stevejean77@gmail.com', now()), ('${U}', 'user@x.com', now()), ('${V}', 'v@x.com', now()), ('${W}', 'w@x.com', now());
insert into auth.identities (user_id, provider, identity_data, last_sign_in_at) values
 ('${A}', 'google', '{"email":"stevejean77@gmail.com","email_verified":true}', to_timestamp(${now})),
 ('${U}', 'google', '{"email":"user@x.com","email_verified":true}', to_timestamp(${now}));
`);
await db.exec(readFileSync(new URL('../supabase/admin.sql', import.meta.url), 'utf8'));
await db.exec(`alter table public.admin_log add column if not exists meta jsonb;`);
const sysid = (await db.query(`select system_identifier::text s from pg_control_system()`)).rows[0].s;
const fix = f => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8').replaceAll('7703759698107299042', sysid).replace(/notify pgrst[^;]*;/, '');
await db.exec(fix('support_inquiry_admin2fa_staging.sql'));
await db.exec(fix('coupon_staging.sql'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
async function as(role, claims, sql) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims || {}).replace(/'/g, "''")}', false); set role ${role};`);
  try { return { rows: (await db.query(sql)).rows }; } catch (e) { return { err: e.message }; } finally { await db.exec('reset role'); }
}
const oauth = [{ method: 'oauth', timestamp: now }];
const cA = { sub: A, email: 'stevejean77@gmail.com', amr: oauth }, cU = { sub: U, email: 'user@x.com', amr: oauth }, cV = { sub: V, email: 'v@x.com', amr: oauth }, cW = { sub: W, email: 'w@x.com', amr: oauth };
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const create = (c, code, payload, max = 'null', exp = 'null', title = '🎁 오픈 기념 쿠폰') => as('authenticated', c, `select public.admin_coupon_create(${code === null ? 'null' : q(code)}, ${q(title)}, '오픈을 축하해요!', ${q(JSON.stringify(payload))}::jsonb, ${max}, ${exp}, '메모') r`);
const redeem = (c, code) => as('authenticated', c, `select public.coupon_redeem(${q(code)}) r`);
// 관리자 발급
const c1 = await create(cA, 'Open-2026 ', { gem: 300, tickets: 5, special_tickets: 2, drink_bound: 3, card: '10118' }, 2);
ok(c1.rows?.[0].r.ok && c1.rows[0].r.code === 'OPEN2026', '발급: 대문자 + 공백/하이픈 제거 → OPEN2026');
const srt = o => JSON.stringify(Object.fromEntries(Object.entries(o || {}).sort()));
ok(srt(c1.rows?.[0].r.payload) === srt({ gem: 300, tickets: 5, special_tickets: 2, drink_bound: 3, card: '10118' }), '보상 정리 (기존 우편 + 스페셜 소환권·무료 드링크·인재)');
const auto = await create(cA, '', { gem: 100 });
ok(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{12}$/.test(auto.rows?.[0].r.code || ''), `자동 코드 12자: ${auto.rows?.[0].r.code}`);
ok(/duplicate code/.test((await create(cA, 'open2026', { gem: 1 })).err || ''), '같은 코드 중복 발급 거부');
ok(/empty reward/.test((await create(cA, 'EMPTY1', {})).err || ''), '보상 없으면 거부');
ok(/invalid card/.test((await create(cA, 'BADCARD', { card: '99999' })).err || ''), '없는 인재 거부');
ok(/gem must/.test((await create(cA, 'BIGGEM', { gem: -1 })).err || ''), '음수 보상 거부 (기존 우편 검사)');
ok(/invalid code/.test((await create(cA, 'AB', { gem: 1 })).err || ''), '너무 짧은 코드 거부');
ok(/invalid code/.test((await create(cA, 'BAD!CODE', { gem: 1 })).err || ''), '특수문자 코드 거부');
ok(/expires_at must be future/.test((await create(cA, 'PAST1', { gem: 1 }, 'null', `now() - interval '1 day'`)).err || ''), '과거 만료일 거부');
ok(/forbidden/.test((await create(cU, 'HACK1', { gem: 999 })).err || ''), '일반 유저 발급 거부');
ok(/forbidden/.test((await create({ ...cA, amr: [{ method: 'otp', timestamp: now }] }, 'HACK2', { gem: 999 })).err || ''), '관리자라도 구글 아닌 세션 → 발급 거부');
ok(/permission denied/.test((await as('anon', {}, `select public.admin_coupon_list()`)).err || ''), 'anon 관리자 목록 거부');
// 유저 입력
const r1 = await redeem(cU, '  open-2026 ');
ok(r1.rows?.[0].r.ok === true && r1.rows[0].r.mail_id > 0, '유저 입력: 소문자/공백/하이픈 OK → 우편 지급');
const mail = (await db.query(`select * from public.player_mail where id = ${r1.rows?.[0].r.mail_id || 0}`)).rows[0];
ok(mail && mail.user_id === U && mail.kind === 'msg' && mail.reason === 'coupon' && mail.pass_key?.startsWith('coupon:') && mail.payload.card === '10118' && mail.title === '🎁 오픈 기념 쿠폰', '우편함에 쿠폰 우편 1통 (msg · coupon)');
ok((await redeem(cU, 'OPEN2026')).rows?.[0].r.reason === 'used', '같은 계정 두 번째 → used');
ok((await redeem(cV, 'open2026')).rows?.[0].r.ok === true, '다른 계정 OK (2/2)');
ok((await redeem(cW, 'open2026')).rows?.[0].r.reason === 'exhausted', '한도 다 씀 → exhausted');
ok((await db.query(`select used_count from public.coupons where code = 'OPEN2026'`)).rows[0].used_count === 2, 'used_count = 2');
ok((await redeem({ ...cU, is_anonymous: true }, 'open2026')).rows?.[0].r.reason === 'login', '게스트(익명) → login');
ok(/permission denied/.test((await as('anon', {}, `select public.coupon_redeem('OPEN2026')`)).err || ''), 'anon 실행 불가');
// 만료 · 중지
await create(cA, 'SOON1', { gem: 1 }, 'null', `now() + interval '1 hour'`);
await db.exec(`update public.coupons set expires_at = now() - interval '1 minute' where code = 'SOON1'`);
ok((await redeem(cU, 'soon1')).rows?.[0].r.reason === 'expired', '만료 → expired');
const off = await create(cA, 'OFF123', { gem: 1 });
const offId = off.rows?.[0].r.id;
ok((await as('authenticated', cA, `select public.admin_coupon_set_active(${offId}, false) r`)).rows?.[0].r.active === false, '관리자 사용 중지');
ok((await redeem(cU, 'off123')).rows?.[0].r.reason === 'inactive', '중지 → inactive');
ok(/forbidden/.test((await as('authenticated', cU, `select public.admin_coupon_set_active(${offId}, true) r`)).err || ''), '일반 유저 중지/켜기 거부');
await as('authenticated', cA, `select public.admin_coupon_set_active(${offId}, true)`);
ok((await redeem(cU, 'off123')).rows?.[0].r.ok === true, '다시 켜면 사용 가능');
const list = (await as('authenticated', cA, `select public.admin_coupon_list() r`)).rows?.[0].r || [];
const o = list.find(x => x.code === 'OPEN2026');
ok(o && o.used === 2 && o.max_uses === 2 && o.status === 'exhausted' && list.find(x => x.code === 'SOON1')?.status === 'expired', '관리자 목록: 사용 수 · 상태');
ok((await db.query(`select count(*)::int n from public.admin_log where action in ('coupon_create', 'coupon_active')`)).rows[0].n >= 4, 'admin_log 기록');
// 틀린 코드 연속 입력 제한 (10분 5회)
for (let i = 0; i < 5; i++) ok((await redeem(cW, `WRONG${i}X`)).rows?.[0].r.reason === 'invalid', `틀린 코드 ${i + 1} → invalid`);
const auto2 = auto.rows?.[0].r.code;
const rr = (await redeem(cW, auto2)).rows?.[0].r;
ok(rr?.reason === 'rate' && rr.retry === '10min', '틀린 코드 5번 뒤에는 맞는 코드도 잠시 막힘 (rate)');
await db.exec(`update public.coupon_attempts set at = at - interval '11 minutes' where user_id = '${W}'`);
ok((await redeem(cW, auto2)).rows?.[0].r.ok === true, '10분 지나면 다시 가능');
// RLS / 권한
for (const t of ['coupons', 'coupon_redemptions', 'coupon_attempts']) {
  ok(/permission denied/.test((await as('authenticated', cU, `select * from public.${t}`)).err || ''), `${t} 표 직접 읽기 불가 (authenticated)`);
  ok(/permission denied/.test((await as('anon', {}, `select * from public.${t}`)).err || ''), `${t} 표 직접 읽기 불가 (anon)`);
}
for (const fn of ["_coupon_clean_payload('{}')", "_coupon_gen_code()", "_coupon_norm('a')"]) ok(/permission denied/.test((await as('authenticated', cU, `select public.${fn}`)).err || ''), `내부 함수 직접 호출 불가: ${fn}`);
// 재실행 안전 + 확인 SQL
await db.exec(fix('coupon_staging.sql'));
ok((await db.query(`select count(*)::int n from public.coupons`)).rows[0].n === list.length, '두 번 실행해도 쿠폰 그대로');
const cr = (await db.query(readFileSync(new URL('../supabase/coupon_check_staging.sql', import.meta.url), 'utf8').replace('7703759698107299042', sysid))).rows[0];
ok(cr.ok === true && cr.coupons === list.length && cr.redemptions >= 4, `확인 SQL ok (coupons ${cr.coupons}, redemptions ${cr.redemptions}, failed_24h ${cr.failed_24h})`);
ok((await db.query(`select public.coupon_install_ok() r`)).rows[0].r.ok === true, 'coupon_install_ok');
const prod = readFileSync(new URL('../supabase/coupon_production.sql', import.meta.url), 'utf8');
const prodCk = readFileSync(new URL('../supabase/coupon_check_production.sql', import.meta.url), 'utf8');
ok(prod.includes("'7692130048193495360'") && !prod.includes('7703759698107299042') && prodCk.includes("'7692130048193495360'") && !prodCk.includes('7703759698107299042'), '운영 파일 가드 = 운영 번호');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
