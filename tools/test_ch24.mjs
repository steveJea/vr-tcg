// CH24 「체크메이트」 데이터 · 신규 카드 (11/26 대역 교체) · staging SQL (PGlite)
// 실행: node tools/test_ch24.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch23.js', 'js/story-data-ch24.js']) eval(rd(f));
const D = window.STORY_DATA, c24 = D.chapters.find(c => c.id === 24);
const P = n => c24.phases.find(p => p.no === n);
const html = rd('index.html');
ok(html.includes('js/story-data-ch24.js') && html.indexOf('js/story-data-ch24.js') > html.indexOf('js/story-data-ch23.js'), 'index.html 에 CH24 스크립트 (CH23 다음)');
ok(c24.phases.length === 14 && c24.subtitle === '체크메이트' && c24.hero === '10323' && c24.single && c24.endingVideo === 'Dp5M5CRSkkw' && c24.warning && c24.start.length, 'CH24 14페이즈 · 임나리 · 엔딩 영상 Dp5M5CRSkkw');
const B = c24.phases.filter(p => !p.scene);
ok(B.length === 14, '14개 모두 전투 (24-15 빈 행 무시)');
ok(B.every(p => p.enemies.ids.every(id => C(id))), '전투 적 카드 모두 존재');
ok(B.every(p => p.mana === ([2, 9, 10, 11].includes(p.no) ? 150 : 200)) && B.every(p => p.rules?.maxTurns === 20), '초기 마나 200 · 24-2/9~11 150 (재충전 없음) · 20턴');
ok(B.every(p => p.party.solo && (p.party.forced || []).length), 'CH24 14페이즈 전부 추가편성 불가 (필수 출전 있음)');
ok(P(2).party.noMale && P(2).party.maxGrade == null && [9, 10].every(n => P(n).party.maxGrade === 'SUPER RARE') && P(11).party.maxGrade === 'HIGH RARE', '24-2 남성 금지 · 24-9/10 UR 이상 · 24-11 SR 이상 금지 그대로');
ok(P(1).party.forced.join() === '10323,10338,10336,10418' && P(1).party.mustLive.join() === '10323' && P(1).party.levels['10323'] === 60, '24-1 임나리+장아유+장세유+최지연 (필수 Lv60)');
ok(P(7).enemies.ids.join() === '10002,10196,10197,10198,10199', '24-7 강나빛 + 소녀1~4 (소녀A~D 재사용)');
ok([9, 11].every(n => P(n).enemies.ids.join() === '10325') && P(10).enemies.ids.join() === '10323' && P(12).enemies.ids.join() === '10323' && !c24.phases.some(p => p.enemies.ids.includes('10326')), '24-9/11 적 임유리 · 24-10/12 적 임나리 ([각성] 임유리 안 씀)');
ok(P(12).party.forced.join() === '10060' && P(12).party.mustLive.join() === '10060', '24-12 김성진 단독 (김성진 사망 패배)');
ok(P(13).party.levels['10546'] === 100 && P(13).party.mustLive.join() === '10546', '24-13 [각성] 임나리 10546 Lv100');
const f = P(14);
ok(f.type === 'boss' && f.final && f.bossId === '10325' && f.enemies.ids.length === 6 && f.enemies.ids.every(id => id === '10325') && f.rules.revive[0].id === '10325' && f.rules.revive[0].delay === 2, '24-14 임유리 ×6 진영 보스 · 2턴 후 부활');
ok(f.party.forced.join() === '10546,10312' && f.party.mustLive.length === 0, '24-14 [각성] 임나리 10546+이진경 · 사망 패배 없음 (형님 수정)');
ok(f.awaken?.on === '10546' && f.awaken.id === '10060' && f.awaken.storyLevel === 100 && f.awaken.battleLevel === 1, '24-14 [각성] 임나리 쓰러지면 김성진(100,1) 난입');
ok(P(1).enemies.ids.includes('10544') && P(5).enemies.ids.includes('10545') && P(13).enemies.ids.every(i => i === '10545') && !c24.phases.some(p => p.placeholders), '신규 카드 (11/26): 폭도A 10544 · 폭도B 10545 · [각성] 임나리 10546 (대역 없음)');
ok(!/PLACEHOLDER/.test(rd('js/story-data-ch24.js')) && !/PLACEHOLDER/.test(rd('supabase/story_ch24_staging.sql')), '대역 주석 없음 (데이터 · SQL)');
ok(!/\d+\s*살|나이/.test(rd('js/story-data-ch24.js')), 'CH24 데이터에 나이 표기 없음');
try { execFileSync('python3', ['tools/build_ch24_sql.py', '--check'], { cwd: new URL('..', import.meta.url) }); ok(true, 'story_ch24 SQL 최신'); } catch (e) { ok(false, 'story_ch24 SQL 최신 ' + e.stdout + e.stderr); }
ok(/^\(24,14,'','\{[^\n]*"awaken":\{"on":"10546","id":"10060"/m.test(rd('supabase/security_phase2_clears.sql')), 'phase2 카탈로그에 CH24 (awaken 포함)');
const pslug = nm => D.chapterPortraits?.[24]?.[nm] || D.portraits?.[nm];
const miss = new Set();
for (const L of [...c24.start, ...c24.phases.flatMap(p => [...(p.lines?.default || []), ...(p.after || [])])]) if (!['내레이션', '???'].includes(L.speaker) && !pslug(L.speaker) && !L.slug) miss.add(L.speaker);
console.log('info 초상화 없음 → 카드 그림/이름 대체:', [...miss].join(', '));
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/story_ch24_staging.sql'), chk = rd('supabase/story_ch24_check_staging.sql');
await db.exec(`create table public.story_phase_config (chapter int, phase int, type text, points int, reward_grade text, enemy_count int, primary key (chapter, phase));
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story ch24/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk) && !/engine_hash/.test(sql), '확인 SQL 단일 SELECT · 엔진 해시 안 건드림');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
