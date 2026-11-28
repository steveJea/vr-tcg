// 11/28 전투정리2 시트 반영: 초기 마나 · 출전 금지 · 필수 · 클리어 보상 카드 (클라 ↔ 시트 ↔ 카탈로그 SQL)
// 실행: node tools/test_story_sheet1128.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// ---- CSV ----
function csv(t) { const R = []; let r = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; } else if (c === '\n') { r.push(f); R.push(r); r = []; f = ''; } else if (c !== '\r') f += c; } if (f || r.length) { r.push(f); R.push(r); } const H = R[0]; return R.slice(1).map(x => Object.fromEntries(H.map((h, i) => [h, (x[i] || '').trim()]))); }
const sheet = csv(rd('docs/story_sheet/battle2_20261128.csv'));
const cards = new Map(); for (const f of ['data/cards.csv', 'data/npc_cards.csv']) for (const r of csv(rd(f))) if (!cards.has(r.id)) cards.set(r.id, r);
const nameOf = id => cards.get(String(id))?.name;
const ID = n => [...cards.values()].find(c => c.name === n)?.id;
const GO = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE'];
const GT = { 'R이상': 0, 'HR이상': 1, 'R초과': 1, 'SR이상': 2, 'HR초과': 2, 'UR이상': 3, 'SR초과': 3 };
function ban(r) { const c = {}, ex = []; for (const k of ['출전금지-1', '출전금지-2', '출전금지-3']) for (let t of (r[k] || '').split(',')) { t = t.trim(); const x = t.replace(/ /g, ''); if (!t) continue; if (['추가편성불가', '추가편성금지', '단독출전'].includes(x)) c.solo = true; else if (x === '남성') c.noMale = true; else if (x === '여성') c.noFemale = true; else if (x in GT) c.maxGrade = Math.min(c.maxGrade ?? 9, GT[x]); else if (/^코스트\d+이상$/.test(x)) c.costBelow = +x.match(/\d+/)[0]; else if (/^품성\d+이상$/.test(x)) c.maxMor = +x.match(/\d+/)[0] - 1; else ex.push(t); } if (ex.length) c.exclude = [...new Set(ex)].sort(); return c; }
function cban(pt) { const c = {}; if (pt.solo) c.solo = true; for (const k of ['noMale', 'noFemale', 'costBelow', 'maxMor']) if (pt[k] != null && pt[k] !== false) c[k] = pt[k]; if (pt.maxGrade) c.maxGrade = GO.indexOf(pt.maxGrade); const f = (pt.forced || []).map(String); const ex = [...new Set((pt.exclude || []).map(String).filter(i => !f.includes(i)).map(nameOf))].sort(); if (ex.length) c.exclude = ex; return c; }
const sortK = o => Array.isArray(o) ? o.map(sortK) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sortK(o[k])])) : o;
const same = (a, b) => JSON.stringify(sortK(a)) === JSON.stringify(sortK(b));

// ---- 클라 ----
globalThis.window = { STORY_DATA: { chapters: [] } };
const html = rd('index.html');
for (const [, p] of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) (0, eval)(rd(p));
const CH = window.STORY_DATA.chapters; delete globalThis.window;
const phase = (c, v, n) => { const ch = CH.find(x => x.id === c); const base = ch.phases.find(p => p.no === n); const o = v ? (ch.byStarter || ch.byRoute)[v]?.phases?.[n] : null; return { ...base, ...(o || {}) }; };
const VAR = { '1-1': [1, '10265'], '1-2': [1, '10111'], '1-3': [1, '10224'], '2-1': [2, '10298'], '2-2': [2, '10081'] };
const HOLD = new Set(['21-12', '21-13']);   // 시트는 '적 전멸' 이지만 깰 수 없을 가능성 → 승리조건은 생존 유지 (마나·금지는 시트대로)

let nMana = 0, nBan = 0, badMana = [], badBan = [];
for (const r of sheet) {
  const [c, v] = VAR[r.C] || [+r.C, '']; if (c === 0) continue;
  const n = +r.P, ph = phase(c, v, n); if (!ph || ph.scene) continue;
  if (/^\d+$/.test(r['초기 지급마나']) && c <= 12) { nMana++; if (ph.mana !== +r['초기 지급마나']) badMana.push(`${r.C}-${r.P}`); }
  if (c >= 3 && c <= 12) { nBan++; const w = ban(r), h = cban(ph.party || {});
    // 11/28b 형님 후속: 11-16 은 시트(SR이상·남성) 대신 추가편성 금지, 8-11 은 안지윤 금지를 다시 넣음
    if (`${r.C}-${r.P}` === '11-16') { if (!h.solo) badBan.push('11-16'); }
    else if (`${r.C}-${r.P}` === '8-11') { if (!(h.exclude||[]).includes('안지윤') || !same({...w}, {...h, exclude: undefined})) badBan.push('8-11 '+JSON.stringify(h)); }
    else if (!(w.solo ? h.solo : same(w, h))) badBan.push(`${r.C}-${r.P} ${JSON.stringify(h)} != ${JSON.stringify(w)}`); }
}
ok(nMana >= 150 && badMana.length === 0, `CH1~12 초기 마나 = 시트 고정값 (${nMana}개)` + (badMana.length ? ' :: ' + badMana.join(',') : ''));
ok(nBan >= 100 && badBan.length === 0, `CH3~12 출전 금지 = 시트 (${nBan}개)` + (badBan.length ? ' :: ' + badBan.slice(0, 5).join(' / ') : ''));
ok([1, 2, 3, 4, 5].every(n => [ '10111', '10224', '10265'].every(v => phase(1, v, n).mana === 110)), 'CH1 세 시작 카드 전 페이즈 마나 110');
ok([1, 2, 3, 4, 5, 6, 7, 8, 9].every(n => phase(2, '10298', n).mana === 110 && phase(2, '10081', n).mana === 110) && phase(2, '10298', 10).mana === 110 && phase(2, '10081', 10).mana === 120, 'CH2 마나 110 (2-2 의 10번만 120)');
ok(phase(3, '', 7).party.solo && phase(3, '', 7).party.forced.length === 2 && phase(3, '', 3).party.solo, '3-3 · 3-7 추가편성 불가 (3-7 은 필수 2명)');
ok(phase(11, '', 15).party.solo && phase(11, '', 16).party.solo && !phase(11, '', 16).party.maxGrade && !phase(11, '', 16).party.noMale, '11-15·16 둘 다 추가편성 불가 (11/28b)');
ok(!phase(20, '', 11).party.solo && phase(20, '', 11).party.noMale && phase(20, '', 11).party.maxGrade === 'HIGH RARE', '20-11 남성·SR 이상 금지');
const p8 = phase(21, '', 8), p9 = phase(21, '', 9);
ok(p8.party.forced.join() === '10297' && p8.party.mustLive.join() === '10297' && !p8.party.levels['10045'] && p8.party.maxGrade === 'RARE', '21-8 필수 이로하만 · 이로하 사망 패배');
ok(p9.party.forced.join() === '10297,10045' && p9.party.mustLive.join() === '10297', '21-9 필수 이로하·금어진 · 이로하 사망 패배');
ok([12, 13].every(n => phase(21, '', n).rules.survive && phase(21, '', n).mana === 68 && phase(21, '', n).party.maxGrade === 'NORMAL'), '21-12·13: 승리조건은 생존 유지 (보류) · 마나 68 · 노멀만');
const RW = { 2: '10247', 3: '10100', 4: '10442', 5: '10110', 6: '10267' };
ok(Object.entries(RW).every(([c, id]) => CH.find(x => x.id === +c).rewardCards?.['10'] === id && cards.get(id)), '챕터 2~6 마지막 페이즈 클리어 보상 카드 (예유나·류태연·한겨울·문지아·유가을)');
ok(['예유나', '류태연', '한겨울', '문지아', '유가을'].every((n, i) => nameOf(Object.values(RW)[i]) === n), '보상 카드 이름이 시트와 같음');
// 전체 점검: 마나가 필수 카드 코스트 합보다 작은 페이즈 없음 (이번에 바뀐 챕터)
const lowMana = []; for (const ch of CH) if (ch.id >= 1 && ch.id <= 12) for (const p of ch.phases) { const f = (p.party?.forced || []).map(String); const sum = f.reduce((a, i) => a + (+cards.get(i)?.cost || 0), 0); if (p.mana != null && f.length && p.mana < sum) lowMana.push(`${ch.id}-${p.no}`); }
ok(lowMana.length === 0, '마나 ≥ 필수 카드 코스트 합 (CH1~12)' + (lowMana.length ? ' :: ' + lowMana.join() : ''));

// ---- SQL ----
const stg = rd('supabase/story_sheet1128_staging.sql'), prd = rd('supabase/story_sheet1128_production.sql');
const cs = rd('supabase/story_sheet1128_check_staging.sql'), cp = rd('supabase/story_sheet1128_check_production.sql');
ok(/7703759698107299042/.test(stg) && !/7692130048193495360/.test(stg) && /staging only/.test(stg), '스테이징 SQL 가드');
ok(/7692130048193495360/.test(prd) && !/7703759698107299042/.test(prd) && /production only/.test(prd), '운영 SQL 가드');
ok(!/^\s*(update|insert|delete|create|alter|drop) /im.test(cs) && !/^\s*(update|insert|delete|create|alter|drop) /im.test(cp), '확인 SQL 은 읽기만');
ok(!/\bdelete\b|\bdrop\b|\btruncate\b/i.test(stg + prd), '삭제 없음');
ok(stg.replace(/7703759698107299042/g, 'X').replace('staging only', 'env only').replace(/is staging/, 'is env') === prd.replace(/7692130048193495360/g, 'X').replace('production only', 'env only').replace(/is production/, 'is env').replace(/^-- 실섭은.*\n/m, '').replace(/^-- Production only/m, '-- Staging only'), '스테이징·운영 SQL 본문 동일 (가드·머리말만 다름)') || 0;

const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL 실행 (no PGlite)'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
const rows = new Map(); for (const x of rd('supabase/security_phase2_clears.sql').matchAll(/^\((\d+),(\d+),'([^']*)','(\{.*\})'::jsonb\)/gm)) rows.set(`${x[1]}|${x[2]}|${x[3]}`, JSON.parse(x[4].replace(/''/g, "'")));
ok(rows.size > 300, `카탈로그 행 ${rows.size}`);
const db = new PGlite();
await db.exec(`create table public.battle_story_defs_v2(chapter int, phase int, variant text default '', definition jsonb not null, primary key(chapter,phase,variant));
create table public.story_phase_config(chapter int, phase int, type text, points int, reward_grade text, enemy_count int, reward_card text, primary key(chapter,phase));
create table public.story_card_pool(id text primary key);`);
// 적용 전 상태 흉내: 마나·금지·필수·보상 카드를 옛 값으로 되돌려 넣음
const OLD = JSON.parse(JSON.stringify([...rows]));
const TOUCH = new Set([...stg.matchAll(/chapter = (\d+) and phase = (\d+) and variant = '([^']*)'/g)].map(m => `${m[1]}|${m[2]}|${m[3]}`));
ok(TOUCH.size >= 150, `패치가 건드리는 페이즈 ${TOUCH.size}개`);
for (const [k, d] of OLD) { if (!TOUCH.has(k)) continue; if (+k.split('|')[0] <= 12) delete d.mana; if (k === '21|8|') d.party.forced = ['10045', '10297']; if (k === '3|2|') { d.party.maxMor = 49; delete d.party.maxGrade; } }
const load = async () => { await db.exec('truncate public.battle_story_defs_v2'); for (const [k, d] of OLD) { const [c, p, v] = k.split('|'); await db.query('insert into public.battle_story_defs_v2 values($1,$2,$3,$4)', [c, p, v, JSON.stringify(d)]); } };
await load();
for (const c of [2, 3, 4, 5, 6]) await db.query(`insert into public.story_phase_config(chapter,phase,type,points,enemy_count) values($1,10,'boss',5,5)`, [c]);
await db.exec(`insert into public.story_card_pool values('10247'),('10100'),('10442'),('10110'),('10267')`);
const local = (s, id) => s.replaceAll(`'${id}'`, '(select system_identifier::text from pg_catalog.pg_control_system())');
try { await db.exec(stg.replace('7703759698107299042', '1')); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story_sheet1128/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); }
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === false, '적용 전 확인 SQL = false');
await db.exec(local(stg, '7703759698107299042')); await db.exec(local(stg, '7703759698107299042'));
ok((await db.query(local(cs, '7703759698107299042'))).rows[0].ok === true, '적용 2번(멱등) 후 확인 SQL = true');
const stgB = rd('supabase/story_sheet1128b_staging.sql'), csB = rd('supabase/story_sheet1128b_check_staging.sql');
ok((await db.query(local(csB, '7703759698107299042'))).rows[0].ok === false, '1128만 적용한 뒤 1128b 확인 SQL = false');
await db.exec(local(stgB, '7703759698107299042')); await db.exec(local(stgB, '7703759698107299042'));
ok((await db.query(local(csB, '7703759698107299042'))).rows[0].ok === true, '1128b 적용 2번(멱등) 후 확인 SQL = true');
ok((await db.query(cs)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
const sort = o => Array.isArray(o) ? o.map(sort) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sort(o[k])])) : o;
const res = (await db.query('select chapter,phase,variant,definition from public.battle_story_defs_v2')).rows;
const bad = res.filter(r => JSON.stringify(sort(rows.get(`${r.chapter}|${r.phase}|${r.variant}`))) !== JSON.stringify(sort(r.definition)));
ok(bad.length === 0, `패치 후 카탈로그 전체 = 클라 생성값 (${res.length}행)` + (bad.length ? ' :: ' + bad.slice(0, 3).map(r => `${r.chapter}-${r.phase}`).join() : ''));
ok((await db.query(`select string_agg(chapter||'-'||phase||':'||reward_card, ' ' order by chapter) s from public.story_phase_config`)).rows[0].s === '2-10:10247 3-10:10100 4-10:10442 5-10:10110 6-10:10267', 'story_phase_config.reward_card 5개');
console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
