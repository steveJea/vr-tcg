// 11/28b 후속: 11-16 추가편성 금지 · 8-11 안지윤 금지 · 18-5 12턴 생존
// 실행: node tools/test_story_sheet1128b.mjs
import { readFileSync } from 'fs';
import { execSync } from 'child_process';
import { createRequire } from 'module';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

globalThis.window = { STORY_DATA: { chapters: [] } };
const html = rd('index.html');
for (const [, p] of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) (0, eval)(rd(p));
const CH = window.STORY_DATA.chapters; delete globalThis.window;
const phase = (c, n) => CH.find(x => x.id === c).phases.find(p => p.no === n);

ok(phase(11, 15).party.solo && phase(11, 16).party.solo && !phase(11, 16).party.noMale && !phase(11, 16).party.maxGrade, '11-15·16 둘 다 추가편성 금지 (다른 금지는 없음)');
ok(phase(8, 11).party.exclude?.join() === '10231' && phase(8, 11).party.noMale && phase(8, 11).party.maxGrade === 'HIGH RARE', '8-11 안지윤 출전 금지 유지 + SR 이상·남성');
ok(phase(18, 5).rules.survive === 12 && phase(18, 5).party.solo, '18-5 버티기 12턴');
ok([12, 13].every(n => phase(21, n).rules.survive && phase(21, n).mana === 68 && phase(21, n).party.maxGrade === 'NORMAL'), '21-12·13 승리조건은 생존 유지');

const stg = rd('supabase/story_sheet1128b_staging.sql'), prd = rd('supabase/story_sheet1128b_production.sql');
const cs = rd('supabase/story_sheet1128b_check_staging.sql'), cp = rd('supabase/story_sheet1128b_check_production.sql');
ok(/7703759698107299042/.test(stg) && !/7692130048193495360/.test(stg) && /staging only/.test(stg), '스테이징 SQL 가드');
ok(/7692130048193495360/.test(prd) && !/7703759698107299042/.test(prd) && /production only/.test(prd), '운영 SQL 가드');
ok(!/^\s*(update|insert|delete|create|alter|drop) /im.test(cs) && !/^\s*(update|insert|delete|create|alter|drop) /im.test(cp), '확인 SQL 은 읽기만');
ok(!/\bdelete\b|\bdrop\b|\btruncate\b/i.test(stg + prd), '삭제 없음');
ok(stg.includes("chapter = 8 and phase = 11") && stg.includes("chapter = 11 and phase = 16") && stg.includes("chapter = 18 and phase = 5") && !/chapter = (?!8 and phase = 11|11 and phase = 16|18 and phase = 5)\d+/.test(stg), '패치 대상은 8-11 · 11-16 · 18-5 만');
ok(stg.replace(/7703759698107299042/g, 'X').replace('staging only', 'env only').replace(/is staging/, 'is env') === prd.replace(/7692130048193495360/g, 'X').replace('production only', 'env only').replace(/is production/, 'is env').replace(/^-- 실섭은.*\n/m, '').replace(/^-- Production only/m, '-- Staging only'), '스테이징·운영 SQL 본문 동일 (가드·머리말만 다름)');

const parse = sql => { const m = new Map(); for (const x of sql.matchAll(/^\((\d+),(\d+),'([^']*)','(\{.*\})'::jsonb\)/gm)) m.set(`${x[1]}|${x[2]}|${x[3]}`, JSON.parse(x[4].replace(/''/g, "'"))); return m; };
const NEW = parse(rd('supabase/security_phase2_clears.sql'));
const POST = parse(execSync('git show b0428d8a:supabase/security_phase2_clears.sql', { encoding: 'utf8', maxBuffer: 1e9 }));
const PRE = parse(execSync('git show 9b5d0a1f:supabase/security_phase2_clears.sql', { encoding: 'utf8', maxBuffer: 1e9 }));
ok(NEW.size === 368 && POST.size === 368 && PRE.size === 368, `카탈로그 행 ${NEW.size}/${POST.size}/${PRE.size}`);

const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL 실행 (no PGlite)'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }

const db = new PGlite();
await db.exec(`create table public.battle_story_defs_v2(chapter int, phase int, variant text default '', definition jsonb not null, primary key(chapter,phase,variant));`);
const load = async rows => {
  await db.exec('truncate public.battle_story_defs_v2');
  for (const [k, d] of rows) { const [c, p, v] = k.split('|'); await db.query('insert into public.battle_story_defs_v2 values($1,$2,$3,$4)', [c, p, v, JSON.stringify(d)]); }
};
const local = (s, id) => s.replaceAll(`'${id}'`, '(select system_identifier::text from pg_catalog.pg_control_system())');
const sort = o => Array.isArray(o) ? o.map(sort) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sort(o[k])])) : o;
const mismatches = async (exp) => {
  const res = (await db.query('select chapter,phase,variant,definition from public.battle_story_defs_v2')).rows;
  return res.filter(r => JSON.stringify(sort(exp.get(`${r.chapter}|${r.phase}|${r.variant}`))) !== JSON.stringify(sort(r.definition))).map(r => `${r.chapter}-${r.phase}`);
};
const party = async (c, p) => (await db.query('select definition from public.battle_story_defs_v2 where chapter=$1 and phase=$2 and variant=$3', [c, p, ''])).rows[0].definition;

try { await db.exec(stg.replace('7703759698107299042', '1')); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story_sheet1128b/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); }

// 1) 1128 이미 적용된 카탈로그 → 1128b
await load(POST);
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === false, '1128 적용분만 있는 상태: 1128b 확인 SQL = false');
await db.exec(local(stg, '7703759698107299042')); await db.exec(local(stg, '7703759698107299042'));
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === true, '1128 위에 1128b 2번(멱등) 후 확인 SQL = true');
ok((await mismatches(NEW)).length === 0, '1128 위 1128b 후 카탈로그 = 현재 클라 생성값');
ok((await party(11, 16)).party.solo === true && (await party(11, 16)).party.noMale == null && (await party(11, 16)).party.maxGrade == null, '11-16 solo, noMale/maxGrade 제거');
ok(JSON.stringify((await party(8, 11)).party.exclude) === '["10231"]', '8-11 안지윤 금지');
ok((await party(18, 5)).rules.survive === 12, '18-5 survive 12');
ok((await db.query(cs)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');

// 2) 1128 아직 안 돌린 카탈로그 → 1128b 만 (18-5만 바뀌고 8-11·11-16 은 원래 맞음)
await load(PRE);
await db.exec(local(stg, '7703759698107299042')); await db.exec(local(stg, '7703759698107299042'));
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === true, '1128 없이 1128b 만 돌려도 확인 SQL = true');
ok((await party(11, 16)).party.solo === true && JSON.stringify((await party(8, 11)).party.exclude) === '["10231"]' && (await party(18, 5)).rules.survive === 12, '1128 없이 1128b: 세 페이즈 최종값 OK (8-11 은 1128 금지(SR·남성)는 아직 없음)');

// 3) 1128b 다음 1128 을 다시 돌리면 8-11·11-16 이 되돌아가므로 1128b 를 한 번 더
const stgA = rd('supabase/story_sheet1128_staging.sql');
await db.exec(local(stgA, '7703759698107299042'));
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === false, '1128b 뒤에 1128 을 돌리면 1128b 확인 SQL = false (8-11 금지·11-16 solo 가 풀림)');
await db.exec(local(stg, '7703759698107299042'));
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === true, '그때 1128b 를 다시 돌리면 확인 SQL = true');
ok((await mismatches(NEW)).length === 0, '1128 → 1128b 순으로 다시 맞춘 뒤 카탈로그 = 현재 클라');

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
