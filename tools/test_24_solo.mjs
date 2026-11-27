// CH24 전부 추가편성 금지 + 필수 출전 타일 이름 표시
// 실행: node tools/test_24_solo.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch24.js']) eval(rd(f));
const c24 = window.STORY_DATA.chapters.find(c => c.id === 24);
const P = n => c24.phases.find(p => p.no === n);
ok(c24.phases.length === 14 && c24.phases.every(p => p.party?.solo && (p.party.forced || []).length), '클라 CH24 전 페이즈 solo · 필수 출전 있음');
ok(P(2).party.noMale && P(2).mana === 150, '24-2 남성 금지 · 마나 150 유지');
ok(P(9).party.maxGrade === 'SUPER RARE' && P(10).party.maxGrade === 'SUPER RARE' && P(11).party.maxGrade === 'HIGH RARE', '24-9/10 UR 이상 · 24-11 SR 이상 유지');
ok([1, 3, 4, 5, 6, 7, 8, 12, 13, 14].every(n => P(n).party.solo), '기존 solo 페이즈 그대로');

const row = (sql, ph) => {
  const m = sql.match(new RegExp(`\\(24,${ph},'','(\\{.*\\})'::jsonb\\)`));
  return m ? JSON.parse(m[1]) : null;
};
for (const f of ['supabase/security_phase2_clears.sql', 'supabase/story_ch24_staging.sql']) {
  const bad = [];
  for (const p of c24.phases) {
    const d = row(rd(f), p.no);
    if (!d?.party?.solo) bad.push(p.no + ' !solo');
    if (JSON.stringify(d?.party?.forced) !== JSON.stringify(p.party.forced)) bad.push(p.no + ' forced');
    if (!!d?.party?.noMale !== !!p.party.noMale) bad.push(p.no + ' noMale');
    if ((d?.party?.maxGrade || null) !== (p.party.maxGrade || null)) bad.push(p.no + ' maxGrade');
    if (d?.mana !== p.mana) bad.push(p.no + ' mana');
  }
  ok(bad.length === 0, `${f} 클라와 카탈로그 일치` + (bad.length ? ' :: ' + bad.join(', ') : ''));
}

const story = rd('js/story.js');
ok(/story-pick-name/.test(story) && /const c = shown\(o\), nm = c\?\.name/.test(story) && /게스트/.test(story), '필수 출전 타일에 카드 이름(shown.name, [각성] 접두 포함) · 게스트 배지 유지');
ok(story.includes('title="${esc(nm)} · 이번 페이즈 필수 출전"'), '필수 타일 툴팁에 이름');
ok(/story-pick-name\{[^}]*text-overflow:ellipsis/.test(rd('css/story.css')), '긴 이름은 말줄임');

const stg = rd('supabase/fix_24_solo_staging.sql');
const prd = rd('supabase/fix_24_solo_production.sql');
ok(/7703759698107299042/.test(stg) && /production forbidden/.test(stg) && !/7692130048193495360/.test(stg), '스테이징 SQL 가드');
ok(/7692130048193495360/.test(prd) && /staging forbidden/.test(prd) && !/7703759698107299042/.test(prd), '운영 SQL 가드');
ok(stg.includes('"solo": true') && /chapter = 24/.test(stg), 'CH24 전 페이즈에 solo만 덧붙임');
ok(!/^\s*(update|insert|delete) /im.test(rd('supabase/fix_24_solo_check_staging.sql')), '확인 SQL 은 읽기만');

const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL (no PGlite)'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/fix_24_solo_staging.sql');
const chk = rd('supabase/fix_24_solo_check_staging.sql');
await db.exec(`create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
// 적용 전: 2·9는 solo 없음(옛 규칙), 1은 이미 solo
await db.exec(`insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
 (24,1,'', '{"party":{"forced":["10323","10338","10336","10418"],"mustLive":["10323"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,2,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"noMale":true},"mana":150,"rules":{"maxTurns":20}}'::jsonb),
 (24,9,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"maxGrade":"SUPER RARE"},"mana":150,"rules":{"maxTurns":20}}'::jsonb),
 (24,10,'', '{"party":{"forced":["10325"],"mustLive":["10325"],"maxGrade":"SUPER RARE"},"mana":150,"rules":{"maxTurns":20}}'::jsonb),
 (24,11,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"maxGrade":"HIGH RARE"},"mana":150,"rules":{"maxTurns":20}}'::jsonb),
 (24,12,'', '{"party":{"forced":["10060"],"mustLive":["10060"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,13,'', '{"party":{"forced":["10546"],"mustLive":["10546"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,14,'', '{"party":{"forced":["10546","10312"],"mustLive":[],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,3,'', '{"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,4,'', '{"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,5,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,6,'', '{"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,7,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb),
 (24,8,'', '{"party":{"forced":["10323"],"mustLive":["10323"],"solo":true},"mana":200,"rules":{"maxTurns":20}}'::jsonb)`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: 24 solo update/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
const p2 = (await db.query(`select definition->'party' as party, definition->>'mana' as mana from battle_story_defs_v2 where chapter=24 and phase=2`)).rows[0];
ok(p2.party.solo === true && p2.party.noMale === true && p2.party.forced[0] === '10323' && p2.mana === '150', '24-2: solo 추가, noMale·forced·마나 유지');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
