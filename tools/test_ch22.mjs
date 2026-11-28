// CH22 「어떻게 널 잊어」 데이터 · 신규 카드 (11/26 대역 교체) · staging SQL (PGlite)
// 실행: node tools/test_ch22.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch21.js', 'js/story-data-ch22.js']) eval(rd(f));
const D = window.STORY_DATA, c22 = D.chapters.find(c => c.id === 22);
const P = n => c22.phases.find(p => p.no === n);
const html = rd('index.html');
ok(html.includes('js/story-data-ch22.js') && html.indexOf('js/story-data-ch22.js') > html.indexOf('js/story-data-ch21.js'), 'index.html 에 CH22 스크립트 (CH21 다음)');
ok(c22.phases.length === 14 && c22.subtitle === '어떻게 널 잊어' && c22.hero === '10024' && c22.single && c22.endingVideo === '4uhVvcH59E4' && c22.warning && c22.start.length, 'CH22 14페이즈 · 고세린 · 엔딩 영상 4uhVvcH59E4');
ok([6, 9].every(n => P(n).scene) && c22.phases.filter(p => p.scene).length === 2, '대사 전용 페이즈 22-6·22-9');
const B = c22.phases.filter(p => !p.scene);
ok(B.every(p => p.enemies.ids.every(id => C(id))), '전투 적 카드 모두 존재');
ok(B.every(p => p.mana === ([5, 7, 8, 11, 12].includes(p.no) ? 150 : 200)), '초기 마나 200 · 22-5/7/8/11/12 150 (재충전 없음)');
ok(B.filter(p => p.no !== 14).every(p => p.rules?.maxTurns === 20) && P(14).rules.maxTurns === 40, '22-1~13 20턴 · 22-14 40턴 (김신현과 같은 엔진 상한)');
ok([1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 14].every(n => P(n).party.solo && !P(n).party.noMale && !P(n).party.maxGrade && !P(n).party.exclude), '22-1~5·7·8·10·11·13·14 추가편성 불가');
ok(P(7).party.forced.join() === '10383', '22-7 조윤이 필수');
ok(P(12).party.maxGrade === 'HIGH RARE' && P(12).party.noMale && P(12).party.exclude.join() === '10290,10097' && !P(12).party.solo, '22-12 SR 이상 · 남성 · 윤진아 · 동지선 금지');
ok(P(12).enemies.ids.slice(0, 3).join() === '10200,10025,10123' && P(10).enemies.ids.join() === '10097' && P(13).party.forced.join() === '10512', '22-12 소민섭·고정태·박성관 · 22-10/13 동지선 · 22-13 고세연');
const f = P(14);
ok(f.type === 'boss' && f.final && f.bossId === '10547' && f.enemies.ids.length === 6 && f.party.forced.join() === '10513' && f.party.solo && f.rules.revive[0].id === '10551' && f.rules.revive[0].delay === 2, '22-14 [염원] 고세린 10547 진영 보스 · [각성] 고세연 단독 · 영혼A 2턴 후 부활');
ok(P(1).party.forced[0] === '10553' && P(2).party.forced.join() === '10553,10554' && P(2).enemies.ids.join() === '10552,10551' && P(3).enemies.ids.includes('10551') && !c22.phases.some(p => p.placeholders), '신규 카드 (11/26): 어린 고세린 10553 · 어린 고세연 10554 · 영혼A 10551 · 영혼B 10552 (대역 없음)');
ok(!/PLACEHOLDER/.test(rd('js/story-data-ch22.js')) && !/PLACEHOLDER/.test(rd('supabase/story_ch22_staging.sql')), '대역 주석 없음 (데이터 · SQL)');
ok(!/\d+\s*살|나이/.test(rd('js/story-data-ch22.js')), 'CH22 데이터에 나이 표기 없음');
try { execFileSync('python3', ['tools/build_ch22_sql.py', '--check'], { cwd: new URL('..', import.meta.url) }); ok(true, 'story_ch22 SQL 최신'); } catch (e) { ok(false, 'story_ch22 SQL 최신 ' + e.stdout + e.stderr); }
ok(/^\(22,14,'','\{[^\n]*"bossId":"10547"/m.test(rd('supabase/security_phase2_clears.sql')), 'phase2 카탈로그에 CH22');
const pslug = nm => D.chapterPortraits?.[22]?.[nm] || D.portraits?.[nm];
const miss = new Set();
for (const L of [...c22.start, ...c22.phases.flatMap(p => [...(p.lines?.default || []), ...(p.after || [])])]) if (!['내레이션', '???'].includes(L.speaker) && !pslug(L.speaker) && !L.slug) miss.add(L.speaker);
console.log('info 초상화 없음 → 카드 그림/이름 대체:', [...miss].join(', '));
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/story_ch22_staging.sql'), chk = rd('supabase/story_ch22_check_staging.sql');
await db.exec(`create table public.story_phase_config (chapter int, phase int, type text, points int, reward_grade text, enemy_count int, primary key (chapter, phase));
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story ch22/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk) && !/engine_hash/.test(sql), '확인 SQL 단일 SELECT · 엔진 해시 안 건드림');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
