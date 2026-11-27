// CH23 「MY WILL」 데이터 · 신규 카드 (11/26 대역 교체) · staging SQL (PGlite)
// 실행: node tools/test_ch23.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch22.js', 'js/story-data-ch23.js']) eval(rd(f));
const D = window.STORY_DATA, c23 = D.chapters.find(c => c.id === 23);
const P = n => c23.phases.find(p => p.no === n);
const html = rd('index.html');
ok(html.includes('js/story-data-ch23.js') && html.indexOf('js/story-data-ch23.js') > html.indexOf('js/story-data-ch22.js'), 'index.html 에 CH23 스크립트 (CH22 다음)');
ok(c23.phases.length === 16 && c23.subtitle === 'MY WILL' && c23.hero === '10362' && c23.single && c23.endingVideo === 'JMr6R2dOizA' && c23.warning && c23.start.length, 'CH23 16페이즈 · 정연아 · 엔딩 영상 JMr6R2dOizA');
ok(P(1).scene && c23.phases.filter(p => p.scene).length === 1, '대사 전용 페이즈 23-1');
const B = c23.phases.filter(p => !p.scene);
ok(B.every(p => p.enemies.ids.every(id => C(id))), '전투 적 카드 모두 존재');
ok(B.every(p => p.mana === (p.no === 7 ? 60 : p.no === 15 ? 180 : [2, 3, 4, 5].includes(p.no) ? 200 : 150)) && B.every(p => p.rules?.maxTurns === 20) && B.every(p => !('recharge' in (p.rules || {})) && !('manaPerTurn' in p)), '초기 마나 23-2~5 200 · 23-7 60 · 23-15 180 · 나머지 150 (재충전 없음) · 20턴');
ok([2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 16].every(n => P(n).party.solo && !P(n).party.noFemale && !P(n).party.noMale && !P(n).party.maxGrade), '23-2~6·9~14·16 추가편성 불가');
ok(P(7).party.noFemale && P(7).party.maxGrade === 'NORMAL' && !P(7).party.solo, '23-7 여성 금지 · R 이상 금지');
ok(P(8).party.noFemale && P(8).party.maxGrade === 'RARE' && !P(8).party.solo, '23-8 여성 금지 · HR 이상 금지');
ok(P(15).party.noMale && P(15).party.maxGrade === 'HIGH RARE' && !P(15).party.noFemale && !P(15).party.solo, '23-15 남성 금지 · SR 이상 금지');
ok([10, 11, 12, 13].every(n => P(n).party.forced.join() === '10362,10207,10208' && P(n).party.mustLive.join() === '10362'), '23-10~13 정연아+송지아+송지은 (정연아 사망 패배)');
ok(P(14).party.solo && !P(14).party.noMale && !P(14).party.noFemale && !P(14).party.maxGrade && P(14).enemies.ids.join() === '10091' && !P(14).rules?.enemyFirst && P(14).mana === 150 && P(14).rules?.maxTurns === 20, '23-14 추가편성 불가 · 남다윤 · 아군 선공 그대로');
const f = P(15);
ok(f.type === 'boss' && f.bossId === '10091' && f.enemies.ids.join() === '10091,10207,10208,10133,10090,10141' && !f.rules.revive, '23-15 남다윤 진영 보스');
ok(P(16).final && P(16).party.forced.join() === '10070' && P(16).type === 'normal', '23-16 김준기 · 마지막 페이즈');
ok(P(2).party.forced[0] === '10555' && P(3).enemies.ids.join() === '10551,10552' && P(3).enemies.boost['10552'].storyLv === 50 && P(2).enemies.ids.join() === '10551,10551' && [5, 6, 8, 13].every(n => P(n).enemies.ids.includes('10548')) && !c23.phases.some(p => p.placeholders), '23-3 영혼A+영혼B · 23-2 영혼A 2마리는 그대로 · 어린 정연아 10555 · 윤정호 10548');
ok(P(3).lines.default.filter(l => l.speaker === '정연아').length === 0 && P(3).lines.default.filter(l => l.speaker === '어린 정연아').length === 2 && P(3).after.filter(l => l.speaker === '어린 정연아').length === 1 && P(3).after.every(l => l.speaker !== '정연아'), '23-3 화자 정연아 → 어린 정연아 3줄 (전투 전 2 · 후 1)');
ok(P(4).lines.default[0].text.includes('7년') && P(4).lines.default[1].text.includes('고등학생') && P(4).lines.default[2].text.startsWith('어느 날, 학교에서') && P(4).lines.default.find(l => l.text.includes('나보다는 네가 훨씬 잘 어울릴')).speaker === '정연아', '23-4 시트 빨간 글씨: 시간 경과 2줄 추가 · 「나보다는…」 화자 정연아');
ok(!/PLACEHOLDER/.test(rd('js/story-data-ch23.js')) && !/PLACEHOLDER/.test(rd('supabase/story_ch23_staging.sql')), '대역 주석 없음 (데이터 · SQL)');
ok(!/\d+\s*살|나이/.test(rd('js/story-data-ch23.js')), 'CH23 데이터에 나이 표기 없음');
try { execFileSync('python3', ['tools/build_ch23_sql.py', '--check'], { cwd: new URL('..', import.meta.url) }); ok(true, 'story_ch23 SQL 최신'); } catch (e) { ok(false, 'story_ch23 SQL 최신 ' + e.stdout + e.stderr); }
ok(/^\(23,15,'','\{[^\n]*"bossId":"10091"/m.test(rd('supabase/security_phase2_clears.sql')), 'phase2 카탈로그에 CH23');
const pslug = nm => D.chapterPortraits?.[23]?.[nm] || D.portraits?.[nm];
const miss = new Set();
for (const L of [...c23.start, ...c23.phases.flatMap(p => [...(p.lines?.default || []), ...(p.after || [])])]) if (!['내레이션', '???'].includes(L.speaker) && !pslug(L.speaker) && !L.slug) miss.add(L.speaker);
console.log('info 초상화 없음 → 카드 그림/이름 대체:', [...miss].join(', '));
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/story_ch23_staging.sql'), chk = rd('supabase/story_ch23_check_staging.sql');
await db.exec(`create table public.story_phase_config (chapter int, phase int, type text, points int, reward_grade text, enemy_count int, primary key (chapter, phase));
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story ch23/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk) && !/engine_hash/.test(sql), '확인 SQL 단일 SELECT · 엔진 해시 안 건드림');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
