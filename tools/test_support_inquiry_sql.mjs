// supabase/support_inquiry_admin2fa_staging.sql 검증 (PGlite). 실행: NODE_PATH=<pglite 설치 경로> node tools/test_support_inquiry_sql.mjs
// 관리자 2중 보안(명단 + 구글 세션) · 비상 OFF · 문의 보내기/검증/횟수 제한/본인만 보기 · 관리자 문의 RPC
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let PGlite;
try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP: @electric-sql/pglite 없음'); process.exit(0); }
const db = new PGlite();
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', U = '00000000-0000-0000-0000-00000000000c', M = '00000000-0000-0000-0000-00000000000d', K = '00000000-0000-0000-0000-00000000000e';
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
grant usage on schema public to anon, authenticated;
insert into auth.users (id, email, email_confirmed_at) values
 ('${A}', 'stevejean77@gmail.com', now()), ('${B}', 'notcold78@gmail.com', now()), ('${U}', 'user@x.com', now()), ('${M}', 'mbbs.art@gmail.com', now()), ('${K}', 'kakao-only@kakao.com', now());
insert into auth.identities (user_id, provider, identity_data, last_sign_in_at) values
 ('${A}', 'google', '{"email":"SteveJean77@gmail.com","email_verified":true}', to_timestamp(${now})),
 ('${B}', 'google', '{"email":"notcold78@gmail.com","email_verified":true}', to_timestamp(${now - 86400})),
 ('${B}', 'kakao', '{"email":"x@kakao.com"}', to_timestamp(${now})),
 ('${M}', 'google', '{"email":"mbbs.art@gmail.com","email_verified":true}', to_timestamp(${now})),
 ('${M}', 'kakao', '{"email":"y@kakao.com"}', to_timestamp(${now - 86400})),
 ('${U}', 'google', '{"email":"user@x.com","email_verified":true}', to_timestamp(${now})),
 ('${K}', 'kakao', '{"email":"kakao-only@kakao.com"}', to_timestamp(${now}));
`);
await db.exec(readFileSync(new URL('../supabase/admin.sql', import.meta.url), 'utf8'));
const sysid = (await db.query(`select system_identifier::text s from pg_control_system()`)).rows[0].s;
await db.exec(readFileSync(new URL('../supabase/support_inquiry_admin2fa_staging.sql', import.meta.url), 'utf8').replaceAll('7703759698107299042', sysid).replace(/notify pgrst[^;]*;/, ''));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
async function as(role, claims, sql) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims || {}).replace(/'/g, "''")}', false); set role ${role};`);
  try { return { rows: (await db.query(sql)).rows }; } catch (e) { return { err: e.message }; } finally { await db.exec('reset role'); }
}
const oauth = [{ method: 'oauth', timestamp: now }];
const cA = { sub: A, email: 'stevejean77@gmail.com', amr: oauth };
const chk = async c => (await as('authenticated', c, `select public.admin_check() c`)).rows?.[0]?.c;
ok((await chk(cA))?.admin === true, '형님 구글 로그인 → 관리자');
ok((await chk({ ...cA, amr: [{ method: 'password', timestamp: now }] }))?.need_google === true, '비밀번호/OTP 세션 → 거부 + 구글 안내');
ok((await chk({ ...cA, amr: undefined }))?.admin === false, 'amr 없음 → 거부');
ok((await chk({ sub: B, email: 'notcold78@gmail.com', amr: oauth }))?.need_google === true, '카카오도 연결 + 이번에 카카오로 로그인 → 거부 + 구글 안내');
ok((await chk({ sub: M, email: 'mbbs.art@gmail.com', amr: oauth }))?.admin === true, '카카오도 연결 + 이번에 구글 로그인 → 관리자');
ok((await chk({ sub: U, email: 'user@x.com', amr: oauth }))?.admin === false && !(await chk({ sub: U, email: 'user@x.com', amr: oauth }))?.need_google, '명단 밖 구글 계정 → 거부');
ok((await chk({ sub: K, email: 'stevejean77@gmail.com', amr: oauth }))?.admin === false, '카카오 전용 계정이 JWT 이메일 위조 → 거부');
ok((await chk({ ...cA, is_anonymous: true }))?.admin === false, '익명 세션 → 거부');
const g = await as('authenticated', cA, `select public.admin_list_users() x`); ok(!g.err, '기존 관리자 RPC (유저 목록) 그대로 작동');
const g2 = await as('authenticated', { ...cA, amr: [{ method: 'otp', timestamp: now }] }, `select public.admin_list_users() x`); ok(/forbidden/.test(g2.err || ''), '구글 아닌 세션 → 기존 관리자 RPC 도 forbidden');
for (const fn of ['_is_admin()', '_admin_guard()', '_admin_google_session()', '_admin_allowlisted()', '_admin_require_google()']) { const r = await as('authenticated', cA, `select public.${fn}`); ok(/permission denied/.test(r.err || ''), `내부 함수 직접 호출 불가: ${fn}`); }
ok(/permission denied/.test((await as('authenticated', cA, `select * from public.admin_allowlist`)).err || ''), '명단 표 직접 읽기 불가');
// 비상 OFF
await db.exec(`update public.admin_settings set enabled = false where key = 'admin_require_google'`);
ok((await chk({ ...cA, amr: [{ method: 'password', timestamp: now }] }))?.admin === true, '비상 OFF → 구글 아니어도 명단 이메일이면 관리자');
ok((await chk({ sub: U, email: 'user@x.com', amr: oauth }))?.admin === false, '비상 OFF 에도 명단 밖은 거부');
await db.exec(`update public.admin_settings set enabled = true where key = 'admin_require_google'`);
ok((await chk({ ...cA, amr: [{ method: 'password', timestamp: now }] }))?.admin === false, '다시 ON');
// 문의
const cU = { sub: U, email: 'user@x.com', amr: oauth };
const sub = (c, cat = '게임관련', n = '홍길동', ph = '010-1234-5678', em = 'User@X.com', b = '카드가 안 보여요. 확인 부탁드려요.') => as('authenticated', c, `select public.support_inquiry_submit('${cat}','${n}','${ph}','${em}','${b}') r`);
ok((await sub(cU)).rows?.[0].r.ok === true, '문의 보내기');
ok(/permission denied/.test((await as('anon', {}, `select public.support_inquiry_submit('기타','a','01012345678','a@b.co','열글자이상의내용입니다')`)).err || ''), '비로그인 문의 거부');
ok(/login required/.test((await sub({ ...cU, is_anonymous: true })).err || ''), '익명 문의 거부');
ok(/bad category/.test((await sub(cU, '환불')).err || ''), '없는 분류 거부');
ok(/bad phone/.test((await sub(cU, '기타', '홍', 'abc')).err || ''), '연락처 형식 거부');
ok(/bad email/.test((await sub(cU, '기타', '홍', '01012345678', 'nope')).err || ''), '메일 형식 거부');
ok(/bad body/.test((await sub(cU, '기타', '홍', '01012345678', 'a@b.co', '짧음')).err || ''), '내용 너무 짧음 거부');
ok(/bad name/.test((await sub(cU, '기타', '')).err || ''), '이름 비어 있음 거부');
for (let i = 0; i < 4; i++) await sub(cU, '결제관련');
ok(/rate limit hour/.test((await sub(cU)).err || ''), '1시간 5건 넘으면 거부');
ok(/permission denied/.test((await as('authenticated', cU, `select * from public.support_inquiries`)).err || ''), '문의 표 직접 읽기 불가');
const mine = await as('authenticated', cU, `select * from public.support_inquiry_mine()`);
ok(mine.rows?.length === 5 && !('admin_memo' in mine.rows[0]), '내 문의 5건 (관리자 메모 없음)');
ok((await as('authenticated', { sub: A, email: 'x', amr: oauth }, `select * from public.support_inquiry_mine()`)).rows?.length === 0, '다른 사람 문의는 안 보임');
ok(/forbidden/.test((await as('authenticated', cU, `select * from public.admin_inquiry_list()`)).err || ''), '일반 유저 관리자 문의 목록 거부');
const al = await as('authenticated', cA, `select * from public.admin_inquiry_list('결제관련', null)`);
ok(al.rows?.length === 4 && al.rows[0].account_email === 'user@x.com' && al.rows[0].email === 'user@x.com', '관리자 문의 목록 + 분류 필터');
const id = al.rows[0].id;
const up = await as('authenticated', cA, `select public.admin_inquiry_update(${id}, '완료', '환불 처리함') r`);
ok(up.rows?.[0].r.status === '완료', '관리자 상태·메모 변경');
ok((await as('authenticated', cA, `select * from public.admin_inquiry_list(null, '완료')`)).rows?.[0].admin_memo === '환불 처리함', '상태 필터 + 메모 저장');
ok((await db.query(`select count(*)::int n from public.admin_log where action = 'inquiry_update'`)).rows[0].n === 1, 'admin_log 기록');
ok(/forbidden/.test((await as('authenticated', { ...cA, amr: [{ method: 'otp', timestamp: now }] }, `select public.admin_inquiry_update(${id}, '접수', '')`)).err || ''), '구글 아닌 세션 → 문의 변경 거부');
ok(/bad status/.test((await as('authenticated', cA, `select public.admin_inquiry_update(${id}, '보류', '')`)).err || ''), '없는 상태 거부');
// 재실행 안전
await db.exec(readFileSync(new URL('../supabase/support_inquiry_admin2fa_staging.sql', import.meta.url), 'utf8').replaceAll('7703759698107299042', sysid).replace(/notify pgrst[^;]*;/, ''));
ok((await db.query(`select count(*)::int n from public.admin_allowlist`)).rows[0].n === 3, '두 번 실행해도 명단 3명 그대로');
const ck = readFileSync(new URL('../supabase/support_inquiry_admin2fa_check_staging.sql', import.meta.url), 'utf8').replace('7703759698107299042', sysid);
const cr = (await db.query(ck)).rows[0];
ok(cr.ok === true && cr.google_required === true && cr.admins.length === 3, '확인 SQL ok');
console.log(JSON.stringify(cr.admins));
const prod = readFileSync(new URL('../supabase/support_inquiry_admin2fa_production.sql', import.meta.url), 'utf8');
ok(prod.includes("'7692130048193495360'") && !prod.includes('7703759698107299042'), '운영 파일 가드 = 운영 번호');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
