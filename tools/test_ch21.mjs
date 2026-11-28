// CH21 「TESS」 데이터 · 신규 카드 (11/26 대역 교체) · staging SQL (PGlite)
// 실행: node tools/test_ch21.mjs
import { readFileSync, existsSync } from 'fs';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch20.js', 'js/story-data-ch21.js']) eval(rd(f));
const D = window.STORY_DATA, c21 = D.chapters.find(c => c.id === 21);
const P = n => c21.phases.find(p => p.no === n);
const html = rd('index.html');
ok(html.includes('js/story-data-ch21.js') && html.indexOf('js/story-data-ch21.js') > html.indexOf('js/story-data-ch20.js'), 'index.html 에 CH21 스크립트 (CH20 다음)');
ok(c21.phases.length === 14 && c21.subtitle === 'TESS' && c21.hero === '10045' && c21.single && c21.endingVideo === 'DhuYTAFobvU' && c21.warning && c21.start.length, 'CH21 14페이즈 · TESS · 금어진 · 엔딩 영상 DhuYTAFobvU');
ok(c21.phases.every(p => !p.scene), '대사 전용 페이즈 없음 (시트 14개 모두 전투)');
ok(c21.phases.every(p => p.enemies.ids.every(id => C(id))), '전투 적 카드 모두 존재');
ok(c21.phases.every(p => p.mana === (p.no === 10 ? 80 : [12, 13].includes(p.no) ? 68 : 120)) && [12, 13].every(n => P(n).rules.survive && !('recharge' in (P(n).rules || {})) && !('manaPerTurn' in P(n))), '초기 마나 120 · 21-10 80 · 21-12·13 68 (재충전 없음)');
ok(c21.phases.every(p => p.rules?.maxTurns === 20 || [12, 13].includes(p.no)) && P(12).rules.survive === 10 && P(13).rules.survive === 8 && !P(12).rules.maxTurns, '20턴 · 21-12 10턴 · 21-13 8턴 생존');
ok([1, 2, 3, 4, 5, 10, 11].every(n => P(n).party.solo && !P(n).party.noFemale && !P(n).party.noMale), '21-1~5·10·11 추가편성 불가');
ok(P(6).party.maxGrade === 'HIGH RARE' && !P(6).party.noMale && !P(6).party.solo, '21-6 SR 이상 금지');
ok(P(7).party.maxGrade === 'RARE' && !P(7).party.exclude && P(7).party.forced.join() === '10297', '21-7 이로하 · HR 이상 금지');
ok([8, 9].every(n => P(n).party.maxGrade === 'RARE' && !P(n).party.noFemale), '21-8·9 HR 이상 금지');
ok(P(9).enemies.ids[0] === '10520' && C('10520').name === '황경민', '21-9 적 황경민 (기존 카드 10520)');
ok(P(10).party.solo && P(10).party.forced.join() === '10053,10520' && P(10).party.mustLive.join() === '10053' && P(10).enemies.ids.join() === '10297', '21-10 김대욱+황경민 단독 vs 이로하');
ok([12, 13].every(n => P(n).party.maxGrade === 'NORMAL' && !P(n).party.exclude), '21-12·13 R 이상 금지');
ok(P(14).party.maxGrade === 'RARE' && P(14).party.noMale && P(14).party.exclude.join() === '10297', '21-14 HR 이상 · 남성 · 이로하 금지');
const f = P(14);
ok(f.type === 'boss' && f.final && f.bossId === '10151' && f.enemies.ids.join() === '10151,10147,10147,10147,10147,10147' && f.party.forced.join() === '10045,10317' && f.party.mustLive.join() === '10045', '21-14 불량배-I 진영 보스 · 금어진+이혜경');
ok(f.rules.revive.length === 1 && f.rules.revive[0].id === '10147' && f.rules.revive[0].delay === 2, '21-14 불량배-E 2턴 후 부활');
// 대역
ok([1, 2, 3].every(n => P(n).party.forced[0] === '10550') && [4, 6, 8].every(n => P(n).enemies.ids.includes('10551')) && [12, 13].every(n => P(n).enemies.ids.every(i => i === '10549')) && !c21.phases.some(p => p.placeholders), '신규 카드 (11/26): 젊은 금어진 10550 · 영혼A 10551 · [염원] 이로하 10549 (대역 없음)');
ok(!/PLACEHOLDER/.test(rd('js/story-data-ch21.js')) && !/PLACEHOLDER/.test(rd('supabase/story_ch21_staging.sql')), '대역 주석 없음 (데이터 · SQL)');
ok(!/\d+\s*살|나이/.test(rd('js/story-data-ch21.js').replace("10살 이후에 강하게 깨어나는 '후속 각성자'", '')), 'CH21 데이터에 인물 나이 표기 없음 (21-7 후속 각성자 설명 한 줄만 시트 그대로)');
ok(!rd('js/story-data-ch21.js').includes('권민우'), '권민우 → 황경민 (시트 수정)');
try { execFileSync('python3', ['tools/build_ch21_sql.py', '--check'], { cwd: new URL('..', import.meta.url) }); ok(true, 'story_ch21 SQL 최신'); } catch (e) { ok(false, 'story_ch21 SQL 최신 ' + e.stdout + e.stderr); }
ok(/^\(21,14,'','\{[^\n]*"bossId":"10151"/m.test(rd('supabase/security_phase2_clears.sql')) && !/placeholders/.test(rd('supabase/security_phase2_clears.sql')), 'phase2 카탈로그에 CH21 (대역 표시는 서버 정의에 없음)');
const pslug = nm => D.chapterPortraits?.[21]?.[nm] || D.portraits?.[nm];
const miss = new Set();
for (const L of [...c21.start, ...c21.phases.flatMap(p => [...(p.lines?.default || []), ...(p.after || [])])]) if (!['내레이션', '???'].includes(L.speaker) && !pslug(L.speaker) && !L.slug) miss.add(L.speaker);
console.log('info 초상화 없음 → 카드 그림/이름 대체:', [...miss].join(', '));
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/story_ch21_staging.sql'), chk = rd('supabase/story_ch21_check_staging.sql');
await db.exec(`create table public.story_phase_config (chapter int, phase int, type text, points int, reward_grade text, enemy_count int, primary key (chapter, phase));
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story ch21/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk) && !/engine_hash/.test(sql), '확인 SQL 단일 SELECT · 엔진 해시 안 건드림');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
