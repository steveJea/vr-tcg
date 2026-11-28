// CH20 「조금만 기다려줘」 데이터 · 18-14 J 대사 삭제 · 19-7/19-8~12 초기 마나 · staging SQL (PGlite)
// 실행: node tools/test_ch20.mjs
import { readFileSync, existsSync } from 'fs';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch18.js', 'js/story-data-ch19.js', 'js/story-data-ch20.js']) eval(rd(f));
const D = window.STORY_DATA, c18 = D.chapters.find(c => c.id === 18), c19 = D.chapters.find(c => c.id === 19), c20 = D.chapters.find(c => c.id === 20);
const P = (ch, n) => ch.phases.find(p => p.no === n);
const html = rd('index.html');
ok(html.includes('js/story-data-ch20.js') && html.indexOf('js/story-data-ch20.js') > html.indexOf('js/story-data-ch19.js'), 'index.html 에 CH20 스크립트 (CH19 다음)');
ok(c20.phases.length === 13 && c20.subtitle === '조금만 기다려줘' && c20.hero === '10317' && c20.single && c20.endingVideo === '7T3YnbC3K7A', 'CH20 13페이즈 · 이혜경 · 엔딩 영상 7T3YnbC3K7A');
ok(c20.warning && c20.start.length > 0, 'CH20 콘텐츠 주의 · 시작 대사');
ok([2, 7].every(n => P(c20, n).scene) && c20.phases.filter(p => p.scene).length === 2, '대사 전용 페이즈 20-2·20-7');
const B = c20.phases.filter(p => !p.scene);
ok(B.every(p => p.enemies.ids.every(id => C(id))), '전투 적 카드 모두 존재 (신규 카드 없음)');
ok(B.every(p => p.rules?.maxTurns === 20 && p.party.mustLive.includes('10317') === p.party.forced.includes('10317')), '모든 전투 20턴 · 필수캐 사망 패배');
ok(B.filter(p => p.no !== 6).every(p => p.mana === (p.no === 13 ? 200 : 120)) && P(c20, 6).mana === 60, '초기 마나 120 · 20-6 60 · 20-13 200 (재충전 없음)');
ok(B.every(p => !('recharge' in (p.rules || {})) && !('manaPerTurn' in p)), '마나 재충전 안 만듦 (형님 결정)');
ok(P(c20, 6).party.solo && P(c20, 6).party.forced.join() === '10053' && P(c20, 6).enemies.ids.join() === '10108', '20-6 김대욱 단독 vs 문유선');
ok([1, 3, 4, 5, 6, 8, 9, 10].every(n => P(c20, n).party.solo && !P(c20, n).party.noMale && !P(c20, n).party.exclude), '20-1·3~6·8~10 추가편성 불가');
ok(!P(c20, 11).party.solo && P(c20, 11).party.noMale && P(c20, 11).party.maxGrade === 'HIGH RARE' && !P(c20, 11).party.exclude, '20-11 (11/28 시트): 남성·SR 이상 금지, 추가편성은 가능');
ok(P(c20, 12).party.noMale && P(c20, 12).party.exclude.join() === '10312,10108' && !P(c20, 12).party.solo, '20-12 남성 · 이진경 · 문유선 금지');
ok(P(c20, 13).party.maxGrade === 'SUPER RARE' && P(c20, 13).party.exclude.join() === '10108' && !P(c20, 13).party.solo, '20-13 UR 이상 · 문유선 금지');
ok(P(c20, 9).title === '첫째' && P(c20, 11).title === '진짜', '20-9 · 20-11 제목 (11/26 시트 수정)');
ok(P(c20, 9).enemies.ids[0] === '10370' && P(c20, 10).enemies.ids[0] === '10368' && P(c20, 11).enemies.ids.slice(0, 3).join() === '10369,10368,10370', '정치환·정치성·정치욱');
const f = P(c20, 13);
ok(f.type === 'boss' && f.final && f.bossId === '10147' && f.enemies.ids.join() === '10147,10146,10146,10146,10146,10146' && f.party.forced.join() === '10317,10045' && f.party.mustLive.join() === '10317' && f.party.maxGrade === 'SUPER RARE', '20-13 불량배-E 진영 보스 · 이혜경+금어진 · UR 이상 금지');
ok(f.rules.revive.length === 1 && f.rules.revive[0].id === '10146' && f.rules.revive[0].delay === 2, '20-13 불량배-D 2턴 후 부활');
ok(!/\d+\s*살|나이/.test(rd('js/story-data-ch20.js')), 'CH20 데이터에 나이 표기 없음');
// 18-14 · 19 마나 (11/26 시트)
ok(!(P(c18, 14).lines.default.some(l => l.speaker === '불량배-J')), '18-14 불량배-J 대사 삭제');
ok(P(c19, 7).mana === 200 && [8, 9, 10, 11, 12].every(n => P(c19, n).mana === 150) && P(c19, 1).mana === 100 && P(c19, 13).mana === 60, '19-7 200 · 19-8~12 150 · 그 외 그대로');
// 생성물 최신
try { execFileSync('python3', ['tools/build_ch20_sql.py', '--check'], { cwd: new URL('..', import.meta.url) }); ok(true, 'story_ch20 SQL 최신'); } catch (e) { ok(false, 'story_ch20 SQL 최신 ' + e.stdout + e.stderr); }
const cat = rd('supabase/security_phase2_clears.sql');
ok(/^\(20,13,'','\{[^\n]*"bossId":"10147"/m.test(cat) && /^\(19,7,'','\{[^\n]*"mana":200/m.test(cat), 'phase2 카탈로그에 CH20 · 19-7 마나 200');
// 초상화 대체 (없는 화자 목록만 출력)
const pslug = (ch, nm) => D.chapterPortraits?.[ch]?.[nm] || D.portraits?.[nm];
const miss = new Set();
for (const L of [...c20.start, ...c20.phases.flatMap(p => [...(p.lines?.default || []), ...(p.after || [])])]) {
  const s = L.slug || pslug(20, L.speaker); if (!s) { if (!['내레이션', '???'].includes(L.speaker)) miss.add(`${L.speaker}(슬러그 없음)`); continue; }
  const ex = D.exprSlug[String(L.expr || '').trim()] || 'base';
  if (![`${s}_${ex}`, `${s}_${D.exprAlt?.[ex]}`].some(x => existsSync(new URL(`../img/story/portraits/${x}.webp`, import.meta.url)))) miss.add(`${L.speaker}:${ex}`);
  ok(existsSync(new URL(`../img/story/portraits/${s}_base.webp`, import.meta.url)) || existsSync(new URL(`../img/story/portraits/${s}_${ex}.webp`, import.meta.url)), `${L.speaker} 초상화 대체 파일`);
}
console.log('info 초상화 없음 → 카드 그림 대체:', [...miss].join(', ') || '없음');
// ---- staging SQL (PGlite) ----
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL: @electric-sql/pglite 없음'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/story_ch20_staging.sql'), chk = rd('supabase/story_ch20_check_staging.sql');
await db.exec(`create table public.story_phase_config (chapter int, phase int, type text, points int, reward_grade text, enemy_count int, primary key (chapter, phase));
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: story ch20/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true');
ok((await db.query(chk)).rows[0].ok === false, '확인 SQL: 스테이징 아니면 false');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk), '확인 SQL은 단일 SELECT');
ok(!/engine_hash/.test(sql), '엔진 해시 안 건드림 (재배포 불필요)');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
