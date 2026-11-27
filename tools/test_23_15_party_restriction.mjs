// 23-15 'party restriction' : 클라 출전 필터 · 카탈로그 · 멱등 SQL
// 실행: node tools/test_23_15_party_restriction.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
const GO = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'];

globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch23.js']) eval(rd(f));
const c23 = window.STORY_DATA.chapters.find(c => c.id === 23);
const P = n => c23.phases.find(p => p.no === n);
const pt = P(15).party;

ok(pt.noMale && pt.maxGrade === 'HIGH RARE' && !pt.noFemale && !pt.solo && pt.forced.join() === '10362' && pt.mustLive.join() === '10362' && P(15).mana === 180 && P(15).bossId === '10091', '클라 23-15: 남성 금지 · SR 이상 금지 · 정연아 필수 · 마나 180');

const yeona = C('10362');
ok(yeona && yeona.gender === 'FEMALE' && yeona.grade === 'HIGH RARE', '정연아 10362 는 HR 여성 (금지와 안 겹침 · 예외 없이도 통과)');

// 클라 allow() 와 같은 실패-닫힘 규칙 (js/story.js partyOf)
const allow = c => {
  if (!c) return false;
  if (!(!!c.gender && c.gender !== 'MALE')) return false;
  const i = GO.indexOf(c.grade);
  return i >= 0 && i <= GO.indexOf('HIGH RARE');
};
ok(allow(yeona), '정연아 추가 출전 검사도 통과 (예외 없이도)');
ok(!allow(C('10070')), '김준기(SR 남성) 거절');
ok(!allow({ ...yeona, gender: 'MALE', grade: 'HIGH RARE' }), 'HR 남성 거절');
ok(!allow(C('10317')), '이혜경(SR 여성) 거절 — maxGrade HIGH RARE');
ok(allow(C('10207')) && allow(C('10091')), '송지아(HR 여성) · 남다윤(R 여성) 허용');
ok(!allow({ name: '빈값', gender: '', grade: 'HIGH RARE' }) && !allow({ name: '등급없음', gender: 'FEMALE', grade: 'HR' }), '성별·등급 없으면 거절 (실패 닫힘)');

const story = rd('js/story.js');
ok(/!!c\.gender && c\.gender !== 'MALE'/.test(story) && /!!c\.gender && c\.gender !== 'FEMALE'/.test(story), 'story.js 성별 필터 실패 닫힘');
ok(/const i = GO\.indexOf\(c\.grade\); return i >= 0 && i <= gi/.test(story), 'story.js 등급 필터 실패 닫힘');
ok(/partyList\.filter/.test(story) && /이번 페이즈 출전 조건에 맞지 않아요/.test(story), '출전 직전 클라가 한 번 더 검사');
ok(/party restriction/i.test(story) && /필수 출전은 예외/.test(story), '서버 party restriction 토스트를 한글로');
ok(/not forced @> to_jsonb\(cid\)[\s\S]{0,1200}maxGrade/.test(rd('supabase/security_phase2_clears.sql')), '서버는 필수(forced) 출전을 금지 예외로 둠');

const row = (sql, ch, ph) => {
  const m = sql.match(new RegExp(`\\(${ch},${ph},'','(\\{.*\\})'::jsonb\\)`));
  return m ? JSON.parse(m[1]) : null;
};
for (const f of ['supabase/security_phase2_clears.sql', 'supabase/story_ch23_staging.sql']) {
  const d = row(rd(f), 23, 15);
  ok(d && d.party?.noMale === true && d.party?.maxGrade === 'HIGH RARE' && !d.party?.noFemale && !d.party?.solo && d.party?.forced?.[0] === '10362' && d.mana === 180 && d.bossId === '10091', `${f} 23-15 카탈로그가 클라와 같음`);
}

// 오늘 고친 다른 페이즈: 클라 vs phase2 카탈로그 파티 필드
const catSql = rd('supabase/security_phase2_clears.sql');
const today = { 20: [13], 21: [12, 13, 14], 22: [12, 14], 23: [3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] };
// load ch20-22 too
for (const f of ['js/story-data-ch20.js', 'js/story-data-ch21.js', 'js/story-data-ch22.js']) eval(rd(f));
const keys = ['forced', 'mustLive', 'noMale', 'noFemale', 'maxGrade', 'solo', 'exclude'];
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
let drift = [];
for (const [ch, phases] of Object.entries(today)) {
  const chap = window.STORY_DATA.chapters.find(c => c.id === +ch);
  for (const n of phases) {
    const jp = chap.phases.find(p => p.no === n)?.party || {};
    const d = row(catSql, +ch, n);
    if (!d) { drift.push(`${ch}-${n} catalog missing`); continue; }
    const cp = d.party || {};
    for (const k of keys) {
      if (!same(jp[k] ?? null, cp[k] ?? null)) drift.push(`${ch}-${n} ${k}: js=${JSON.stringify(jp[k]??null)} cat=${JSON.stringify(cp[k]??null)}`);
    }
  }
}
ok(drift.length === 0, '오늘 손댄 페이즈 클라·카탈로그 파티 필드 일치' + (drift.length ? ' :: ' + drift.join('; ') : ''));

const stg = rd('supabase/fix_23_15_party_restriction_staging.sql');
const prd = rd('supabase/fix_23_15_party_restriction_production.sql');
ok(/7703759698107299042/.test(stg) && /production forbidden/.test(stg) && !/7692130048193495360/.test(stg), '스테이징 SQL 가드');
ok(/7692130048193495360/.test(prd) && /staging forbidden/.test(prd) && !/7703759698107299042/.test(prd), '운영 SQL 가드');
ok(/"noMale": true, "maxGrade": "HIGH RARE"/.test(stg) && /\{mana\}/.test(stg) && /180/.test(stg), '스테이징 SQL이 23-15 규칙을 다시 씀');
ok(!/^\s*(update|insert|delete) /im.test(rd('supabase/fix_23_15_party_restriction_check_staging.sql')), '확인 SQL 은 읽기만');

const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL (no PGlite)'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/fix_23_15_party_restriction_staging.sql');
const chk = rd('supabase/fix_23_15_party_restriction_check_staging.sql');
await db.exec(`create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
// 예전 23-15 규칙(여성 금지 + UR 이상)이 남아 있는 상태를 재현
await db.exec(`insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values (23,15,'', '{"no":15,"type":"boss","party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noFemale":true,"maxGrade":"SUPER RARE"},"bossId":"10091","mana":150,"enemies":{"ids":["10091","10207","10208","10133","10090","10141"]}}'::jsonb)`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: 23-15 party restriction/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '예전 카탈로그에 실행 2번 (멱등) 후 확인 SQL ok=true');
const after = (await db.query(`select definition->'party' as party, definition->>'mana' as mana from battle_story_defs_v2 where chapter=23 and phase=15`)).rows[0];
ok(after.party.noMale === true && after.party.maxGrade === 'HIGH RARE' && after.party.noFemale == null && after.party.forced[0] === '10362' && after.party.levels['10362'] === 50 && after.mana === '180', 'forced·levels 유지, 옛 noFemale/maxGrade SUPER RARE 제거, 마나 180');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
