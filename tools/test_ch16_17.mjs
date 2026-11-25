// supabase/story_ch16_17.sql 검증 + 챕터 16·17 데이터 검사 (PGlite). 실행: NODE_PATH=<pglite 설치 경로> node tools/test_ch16_17.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP: @electric-sql/pglite 없음'); process.exit(0); }
const db = new PGlite();
const U = '00000000-0000-0000-0000-000000000002', M = '00000000-0000-0000-0000-000000000004';
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now(), last_sign_in_at timestamptz, raw_user_meta_data jsonb default '{}');
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
create table public.profiles (id uuid primary key, nickname text);
create table public.matches (id bigint generated always as identity primary key, user_id uuid, result text, reason text, turns int, damage int, mvp_name text, created_at timestamptz default now());
create table public.gallery (user_id uuid, card_id text, count int, mvp_count int);
insert into auth.users (id, email, email_confirmed_at) values ('${U}','u@x.com',now()),('${M}','m@x.com',now());`);
const run = f => db.exec(readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8'));
for (const f of ['story.sql', 'gacha.sql', 'story_server.sql', 'story_gacha.sql', 'story_levels.sql', 'story_level_stats.sql', 'story_merge.sql', 'story_ch2.sql', 'story_cards_1022.sql', 'story_leader_lock.sql', 'story_min_battle.sql', 'quest.sql', 'admin.sql', 'phaseE_1.sql', 'phaseE_2.sql', 'phaseE_3.sql']) await run(f);
await run('phaseE_4.sql'); await run('phaseE_5.sql'); await run('story_ch3.sql'); await run('story_ch4.sql'); await run('story_ch6.sql'); await run('story_ch7.sql'); await run('story_ch8.sql'); await run('story_ch9_11.sql'); await run('story_ch9_11.sql'); await run('story_ch10_rev.sql'); await run('story_ch11_wings.sql'); await run('story_ch11_p1_5.sql'); await run('story_level_gate.sql'); await run('story_ch12.sql'); await run('story_ch13.sql'); await run('story_ch14.sql'); await run('story_ch15.sql'); await run('story_ch15.sql');
// story_ch16_17.sql 가드: PGlite system_identifier 가 스테이징이 아니므로 가드만 우회한 복사본을 실행
const sql16 = readFileSync(new URL('../supabase/story_ch16_17.sql', import.meta.url), 'utf8')
  .replaceAll("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(sql16);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
globalThis.window = { STORY_DATA: { chapters: [] } };
eval(readFileSync(new URL('../js/story-data.js', import.meta.url), 'utf8'));
eval(readFileSync(new URL('../js/story-data-ch16.js', import.meta.url), 'utf8'));
eval(readFileSync(new URL('../js/story-data-ch17.js', import.meta.url), 'utf8'));
const D = window.STORY_DATA, ch16 = D.chapters.find(c => c.id === 16), ch17 = D.chapters.find(c => c.id === 17);
const P = (ch, n) => ch.phases[n - 1];
const csv = f => Object.fromEntries(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).map(v => [v[0], v]));
const cards = { ...csv('npc_cards.csv'), ...csv('cards.csv') };
ok(ch16 && ch16.phases.length === 12 && ch16.subtitle === '젊은 베르테르의 슬픔' && ch16.hero === '10406' && ch16.endingVideo === 'Hr8_z9yFB_g', 'CH16 12페이즈 · 제목 · 주인공 최국선 · 엔딩 영상');
ok(ch17 && ch17.phases.length === 15 && ch17.subtitle === '폭풍의 언덕' && ch17.hero === '10307' && ch17.endingVideo === 'jhBi0xojOOM', 'CH17 15페이즈 · 제목 · 주인공 이영하 · 엔딩 영상');
ok([...ch16.phases, ...ch17.phases].filter(p => !p.scene).every(p => p.enemies.ids.every(id => cards[id])), '전투 페이즈 적 카드 모두 존재');
ok(P(ch16, 1).enemies.ids[0] === '10514' && P(ch16, 11).enemies.ids.includes('10306') && P(ch16, 11).party.forced[0] === '10200', '16-1 강두식 · 16-11 이영아(10306) · 필수 소민섭');
ok(P(ch16, 11).type === 'boss' && !P(ch16, 11).rules.mustKill && P(ch16, 11).bossId === '10406' && P(ch16, 11).enemies.ids.length === 6 && P(ch16, 11).rules.revive[0].become === '10291', '16-11 최국선 진영 보스 · mustKill 없음 · 적 6명 · 윤진아 사망 시 [각성] 윤진아');
ok(P(ch16, 6).party.solo && P(ch16, 6).party.forced.join() === '10123,10025,10183' && !(P(ch16, 6).lines?.default||[]).length && (P(ch16, 6).after||[]).length === 11 && P(ch16, 6).after[0].text.startsWith('그러던 중, 갑자기 조윤이가') && P(ch16, 12).scene, '16-6 빈소 필수 3인 단독 · 전투 전 대사 없음 · 후 11줄 · 16-12 스토리 페이즈');
const js16 = readFileSync(new URL('../js/story-data-ch16.js', import.meta.url), 'utf8');
ok(!js16.includes('B-43의 노란머리') && js16.includes('그 지역의 노란머리') && !js16.includes('43지역 접수래') && js16.includes('이 지역 접수래') && !js16.includes('민섭 형님 사무실') && js16.includes('민섭 오빠 사무실'), 'CH16 빨간 대사 반영 (그 지역·이 지역·오빠)');

ok(P(ch16, 1).party.noFemale && P(ch16, 1).party.maxGrade === 'SUPER RARE' && P(ch16, 1).mana === 100, '16-1 여성 금지 · SR 이하 · 마나 100');
ok(ch16.phases.some(p => (p.lines.default || []).some(L => L.slug === 'jo_yuni_school')), '조윤이 ch16 교복 slug');
ok(P(ch17, 1).party.noMale && P(ch17, 1).party.maxGrade === 'SUPER RARE' && P(ch17, 14).enemyFirst && P(ch17, 14).awaken?.id === '10311' && P(ch17, 14).party.mustLive[0] === '10311', '17-1 남성 금지 · 17-14 적 선공 · 이지영 난입/생존');
ok(P(ch17, 14).type === 'boss' && P(ch17, 14).bossId === '10200' && P(ch17, 14).enemies.ids[0] === '10200' && P(ch17, 14).awaken?.on === '10290' && P(ch17, 14).awaken?.label === '난입' && !P(ch17, 14).awaken?.pauseOnEntrance && !P(ch17, 14).awaken?.lines && P(ch17, 14).party.forced.join() === '10290' && P(ch17, 14).party.levels['10290'] === 45 && !P(ch17, 14).party.levels['10307'] && P(ch17, 14).lines.default.some(l => l.text === '진아는 기절해 쓰러졌다.') && P(ch17, 14).lines.default.some(l => l.speaker === '이지영') && P(ch17, 14).lines.default.at(-1).text === '이 꼬맹이가 죽고싶니?' && P(ch17, 14).after.length === 1 && P(ch17, 14).after[0].text === '제...제발...살려주세요.', '17-14 소민섭 진영 보스전 · 필수 윤진아 · 윤진아 쓰러지면 이지영 난입 · 대사 전부 전투 전 (후 = D 한 줄)');
{ const g = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), a = g.slice(g.indexOf('function awakenCheck'), g.indexOf('function joinAllyCheck'));
  ok(/S\.seenAwaken = true/.test(a) && /if \(!S\.seenAwaken\) return/.test(a) && /S\.story\?\.awaken && String\(card\.id\) === String\(S\.story\.awaken\.on\)\) S\.seenAwaken = true/.test(g), '각성/난입: 대상 카드가 필드에 나온 뒤 쓰러져야 발동 (서버 direct-battle-core 와 같음)'); }
ok(!P(ch17, 10).party.maxGrade && P(ch17, 9).party.maxGrade === 'HIGH RARE', '17-10 출전금지 없음 · 17-9 HR 제한 유지');
ok(!P(ch17, 11).party.maxGrade && !P(ch17, 11).party.noMale && P(ch17, 13).party.noMale && !P(ch17, 13).party.maxGrade, '17-11 출전금지 없음 · 17-13 남성만');
ok(P(ch17, 7).scene && P(ch17, 12).scene && P(ch17, 15).scene && P(ch17, 15).final, '17-7·12·15 스토리 페이즈 · 15가 마지막');
ok(ch17.phases.some(p => (p.lines.default || []).some(L => L.slug === 'choi_yunhee_school')), '최윤희 ch17 교복 slug');
ok([1, 6, 11].every(n => P(ch16, n).mana === (n === 6 || n === 11 ? 200 : 100)), 'CH16 마나 100/200');
const r16 = (await db.query("select count(*)::int n, sum(points)::int pts, sum(enemy_count)::int enc from public.story_phase_config where chapter = 16")).rows[0];
const r17 = (await db.query("select count(*)::int n, sum(points)::int pts, sum(enemy_count)::int enc from public.story_phase_config where chapter = 17")).rows[0];
ok(r16.n === 12 && r16.pts === 36, `story_phase_config 16: ${JSON.stringify(r16)}`);
ok(r17.n === 15 && r17.pts === 45, `story_phase_config 17: ${JSON.stringify(r17)}`);
ok((await db.query("select enemy_count from public.story_phase_config where chapter=16 and phase=12")).rows[0].enemy_count === 0, '16-12 enemy_count=0');
// 2026-11-08 해금 정책 보호: CH16/17 SQL은 _player_unlock_level 을 다시 만들지 않는다 (챕터 레벨 벽 없음).
const chSrc = readFileSync(new URL('../supabase/story_ch16_17.sql', import.meta.url), 'utf8');
ok(!/create\s+or\s+replace\s+function\s+public\._player_unlock_level\s*\(/i.test(chSrc), 'story_ch16_17.sql 이 _player_unlock_level 을 재정의하지 않음');
const lu = readFileSync(new URL('../supabase/level_unlocks_staging.sql', import.meta.url), 'utf8').match(/create or replace function public\._player_unlock_level\(p_key text\)[\s\S]*?\n\$\$;/)[0];
await db.exec(lu); await db.exec(sql16);
const g = await db.query("select public._player_unlock_level('chapter_16') a, public._player_unlock_level('chapter_17') b, public._player_unlock_level('skill') s, public._player_unlock_level('equip') e");
ok(g.rows[0].a === 1 && g.rows[0].b === 1 && g.rows[0].s === 13 && g.rows[0].e === 3, '재실행 후에도 11-08 정책 유지 (챕터 1 · 스킬 13 · 장비 3)');
ok(!/mustKill":\["10406"\]/.test(chSrc) && /"type":"boss"/.test(chSrc) && (await db.query('select type, points from public.story_phase_config where chapter=16 and phase=11')).rows[0].type === 'boss' && (await db.query('select points from public.story_phase_config where chapter=16 and phase=11')).rows[0].points === 3, '16-11 catalog type boss · mustKill 없음 · points 3');
const fix = readFileSync(new URL('../supabase/fix_16_11_mustkill.sql', import.meta.url), 'utf8');
ok(fix.includes("7703759698107299042") && fix.includes("c128e31ac46bd40d34f934af334021693f998f48a6d5b47ad8c414a62588688e") && fix.includes("fe63c33c17f3019f771b7b393cd7c53325cb743aefe9ebc476ce082c3a0a68f7") && fix.includes("c7957db40094278cd3593d56a0cb993634cbabdbdc565d2eb6827a2472b3c05e"), 'fix_16_11_mustkill.sql 가드 + 양쪽 이전 해시 → 새 해시');
ok(fix.includes("{rules,mustKill}") && fix.includes('["10406"]') && fix.includes('fix_direct_v7_become.sql'), '16-11 mustKill jsonb_set · become SQL 대체 명시');
await db.exec(`create table if not exists public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));
create table if not exists public.battle_replay_policy_v7 (singleton boolean primary key default true, engine_hash text not null);
truncate public.battle_story_defs_v2, public.battle_replay_policy_v7;
insert into public.battle_story_defs_v2 values (16,11,'','{"type":"normal","rules":{"maxTurns":20,"revive":[{"id":"10290","become":"10291"}]}}'::jsonb);
insert into public.battle_replay_policy_v7 values (true, 'fe63c33c17f3019f771b7b393cd7c53325cb743aefe9ebc476ce082c3a0a68f7');`);
try { await db.exec(fix); ok(false, 'fix SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 16-11 mustKill/.test(String(e.message||e)), 'fix SQL 가드는 스테이징이 아니면 거부'); }
const local = fix.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(local); await db.exec(local);
ok((await db.query('select engine_hash v from public.battle_replay_policy_v7')).rows[0].v === 'c128e31ac46bd40d34f934af334021693f998f48a6d5b47ad8c414a62588688e' && (await db.query("select definition->'rules'->'mustKill'->>0 v from public.battle_story_defs_v2 where chapter=16 and phase=11 and variant=''")).rows[0].v === '10406', 'fix SQL: fe63c33c → 새 해시, mustKill 복구, 멱등');
await db.exec("update public.battle_replay_policy_v7 set engine_hash='c7957db40094278cd3593d56a0cb993634cbabdbdc565d2eb6827a2472b3c05e'");
await db.exec(local);
ok((await db.query('select engine_hash v from public.battle_replay_policy_v7')).rows[0].v === 'c128e31ac46bd40d34f934af334021693f998f48a6d5b47ad8c414a62588688e', 'fix SQL: c7957db4(become)도 새 해시로 승계');
const bossFix = readFileSync(new URL('../supabase/fix_16_11_boss_staging.sql', import.meta.url), 'utf8');
ok(bossFix.includes("7703759698107299042") && bossFix.includes("type") && bossFix.includes("{rules,mustKill}") && !/engine_hash/.test(bossFix), 'boss SQL 가드 · mustKill 제거 · 해시 회전 없음');
await db.exec(`truncate public.battle_story_defs_v2;
insert into public.battle_story_defs_v2 values (16,11,'','{"type":"normal","bossId":"10406","rules":{"maxTurns":20,"mustKill":["10406"],"revive":[{"id":"10290","become":"10291"}]}}'::jsonb);`);
try { await db.exec(bossFix); ok(false, 'boss SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 16-11 boss conversion/.test(String(e.message||e)), 'boss SQL 가드는 스테이징이 아니면 거부'); }
const bossLocal = bossFix.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(bossLocal); await db.exec(bossLocal);
const bossRow = (await db.query("select definition->>'type' typ, definition->>'bossId' bid, definition#>'{rules,mustKill}' mk, definition#>>'{rules,revive,0,become}' bec from public.battle_story_defs_v2 where chapter=16 and phase=11 and variant=''")).rows[0];
ok(bossRow.typ === 'boss' && bossRow.bid === '10406' && bossRow.mk == null && bossRow.bec === '10291' && (await db.query('select type from public.story_phase_config where chapter=16 and phase=11')).rows[0].type === 'boss', 'boss SQL: type=boss · mustKill 제거 · revive 유지 · 멱등');
const bossCheck = readFileSync(new URL('../supabase/fix_16_11_boss_check_staging.sql', import.meta.url), 'utf8');
ok(/^select \($/m.test(bossCheck) && bossCheck.includes('ok') && !/^\s*update /im.test(bossCheck), 'boss 확인 SQL은 단일 SELECT');
const banFix = readFileSync(new URL('../supabase/fix_17_10_ban_staging.sql', import.meta.url), 'utf8');
ok(banFix.includes('7703759698107299042') && banFix.includes('{party,maxGrade}') && !/engine_hash/.test(banFix), '17-10 ban SQL 가드 · maxGrade 제거 · 해시 회전 없음');
ok(!/create\s+or\s+replace\s+function/i.test(banFix), '17-10 ban SQL은 함수 재정의 없음');
await db.exec(`insert into public.battle_story_defs_v2 values (17,10,'','{"type":"normal","bossId":"10025","party":{"forced":["10307"],"mustLive":["10307"],"levels":{"10307":45},"battleLevels":{"10307":1},"maxGrade":"HIGH RARE"}}'::jsonb),
(17,11,'','{"type":"normal","bossId":"10025","party":{"forced":["10307"],"maxGrade":"HIGH RARE"}}'::jsonb);`);
try { await db.exec(banFix); ok(false, '17-10 ban SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 17-10 ban clear/.test(String(e.message||e)), '17-10 ban SQL 가드는 스테이징이 아니면 거부'); }
const banLocal = banFix.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(banLocal); await db.exec(banLocal);
const banRow = (await db.query("select definition#>'{party,maxGrade}' mg, definition#>>'{party,forced,0}' forced, definition->>'bossId' bid from public.battle_story_defs_v2 where chapter=17 and phase=10 and variant=''")).rows[0];
const ban11 = (await db.query("select definition#>>'{party,maxGrade}' v from public.battle_story_defs_v2 where chapter=17 and phase=11 and variant=''")).rows[0].v;
ok(banRow.mg == null && banRow.forced === '10307' && banRow.bid === '10025' && ban11 === 'HIGH RARE', '17-10 ban SQL: maxGrade 제거 · 필수/보스 유지 · 17-11 유지 · 멱등');
const banCheck = readFileSync(new URL('../supabase/fix_17_10_ban_check_staging.sql', import.meta.url), 'utf8');
ok(/^select \($/m.test(banCheck) && banCheck.includes('ok') && !/^\s*update /im.test(banCheck) && !banCheck.includes('phase = 11'), '17-10 확인 SQL은 단일 SELECT · 17-11 단정 없음');
const ban1113 = readFileSync(new URL('../supabase/fix_17_11_13_ban_staging.sql', import.meta.url), 'utf8');
ok(ban1113.includes('7703759698107299042') && ban1113.includes('{party,maxGrade}') && ban1113.includes('{party,noMale}') && !/engine_hash/.test(ban1113), '17-11/13 ban SQL 가드 · maxGrade/noMale · 해시 회전 없음');
ok(!/create\s+or\s+replace\s+function/i.test(ban1113), '17-11/13 ban SQL은 함수 재정의 없음');
await db.exec(`insert into public.battle_story_defs_v2 values (17,13,'','{"type":"normal","bossId":"10200","party":{"forced":["10307"],"mustLive":["10307"],"levels":{"10307":45},"battleLevels":{"10307":1},"maxGrade":"SUPER RARE"}}'::jsonb),
(17,9,'','{"type":"normal","bossId":"10166","party":{"forced":["10307"],"maxGrade":"HIGH RARE"}}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;`);
try { await db.exec(ban1113); ok(false, '17-11/13 ban SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 17-11\/13 ban update/.test(String(e.message||e)), '17-11/13 ban SQL 가드는 스테이징이 아니면 거부'); }
const ban1113Local = ban1113.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(ban1113Local); await db.exec(ban1113Local);
const r11 = (await db.query("select definition#>'{party,maxGrade}' mg, definition#>'{party,noMale}' nm, definition#>>'{party,forced,0}' forced, definition->>'bossId' bid from public.battle_story_defs_v2 where chapter=17 and phase=11 and variant=''")).rows[0];
const r13 = (await db.query("select definition#>'{party,maxGrade}' mg, definition#>'{party,noMale}' nm, definition#>>'{party,forced,0}' forced, definition->>'bossId' bid from public.battle_story_defs_v2 where chapter=17 and phase=13 and variant=''")).rows[0];
const r9 = (await db.query("select definition#>>'{party,maxGrade}' v from public.battle_story_defs_v2 where chapter=17 and phase=9 and variant=''")).rows[0].v;
ok(r11.mg == null && r11.nm == null && r11.forced === '10307' && r11.bid === '10025' && r13.mg == null && String(r13.nm) === 'true' && r13.forced === '10307' && r13.bid === '10200' && r9 === 'HIGH RARE', '17-11/13 ban SQL: 11 해제 · 13 남성만 · 9 유지 · 멱등');
const ban1113Check = readFileSync(new URL('../supabase/fix_17_11_13_ban_check_staging.sql', import.meta.url), 'utf8');
ok(/^select \($/m.test(ban1113Check) && ban1113Check.includes('ok') && !/^\s*update /im.test(ban1113Check), '17-11/13 확인 SQL은 단일 SELECT');
const b1714 = readFileSync(new URL('../supabase/fix_17_14_boss_staging.sql', import.meta.url), 'utf8');
ok(b1714.includes('7703759698107299042') && b1714.includes("'boss'") && !/engine_hash/.test(b1714) && !/create\s+or\s+replace\s+function/i.test(b1714), '17-14 boss SQL 가드 · type=boss · 해시 회전/함수 재정의 없음');
await db.exec(`insert into public.battle_story_defs_v2 values (17,14,'','{"no":14,"type":"normal","enemies":{"ids":["10200","10025","10151"]},"party":{"forced":["10307"],"mustLive":["10311"],"solo":true},"bossId":"10200","enemyFirst":true,"mana":200,"awaken":{"on":"10307","id":"10311","storyLevel":50,"battleLevel":1}}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;
update public.story_phase_config set type='normal' where chapter=17 and phase=14;`);
try { await db.exec(b1714); ok(false, '17-14 boss SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 17-14 boss conversion/.test(String(e.message||e)), '17-14 boss SQL 가드는 스테이징이 아니면 거부'); }
const b1714Local = b1714.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(b1714Local); await db.exec(b1714Local);
const r14 = (await db.query("select d.definition->>'type' t, d.definition#>>'{awaken,label}' lb, d.definition#>>'{awaken,on}' aon, d.definition->>'bossId' bid, d.definition#>>'{party,mustLive,0}' ml, (select type from public.story_phase_config where chapter=17 and phase=14) ct, (select type from public.story_phase_config where chapter=17 and phase=13) c13 from public.battle_story_defs_v2 d where chapter=17 and phase=14 and variant=''")).rows[0];
ok(r14.t === 'boss' && r14.lb === '난입' && r14.aon === '10307' && r14.bid === '10200' && r14.ml === '10311' && r14.ct === 'boss' && r14.c13 === 'normal', '17-14 boss SQL: type=boss · 난입 label · 보스/생존 유지 · 17-13 그대로 · 멱등');
const b1714Check = readFileSync(new URL('../supabase/fix_17_14_boss_check_staging.sql', import.meta.url), 'utf8');
ok(/^select \($/m.test(b1714Check) && b1714Check.includes('ok') && !/^\s*(update|insert|delete) /im.test(b1714Check), '17-14 확인 SQL은 단일 SELECT');
const j1714 = readFileSync(new URL('../supabase/fix_17_14_jina_required_staging.sql', import.meta.url), 'utf8');
ok(j1714.includes('7703759698107299042') && !/engine_hash/.test(j1714) && !/create\s+or\s+replace\s+function/i.test(j1714), '17-14 윤진아 SQL 가드 · 해시 회전/함수 재정의 없음');
try { await db.exec(j1714); ok(false, '17-14 윤진아 SQL 가드는 스테이징이 아니면 거부'); } catch (e) { ok(/STOP: 17-14 jina required/.test(String(e.message||e)), '17-14 윤진아 SQL 가드는 스테이징이 아니면 거부'); }
const j1714Local = j1714.replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
const j1714Check = readFileSync(new URL('../supabase/fix_17_14_jina_required_check_staging.sql', import.meta.url), 'utf8').replace("= '7703759698107299042'", "= (select system_identifier::text from pg_catalog.pg_control_system())");
const seed1714 = pause => db.exec(`insert into public.battle_story_defs_v2 values (17,14,'','{"no":14,"type":"normal","enemies":{"ids":["10200","10025","10151"]},"party":{"forced":["10307"],"mustLive":["10311"],"levels":{"10307":45},"battleLevels":{"10307":1},"solo":true},"bossId":"10200","enemyFirst":true,"mana":200,"awaken":{"on":"10307","id":"10311","storyLevel":50,"battleLevel":1${pause ? ',"label":"난입","pauseOnEntrance":true' : ''}}}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;
update public.story_phase_config set type='${pause ? 'boss' : 'normal'}' where chapter=17 and phase=14;`);
const toStaging = ['', (await db.query("select definition from public.battle_story_defs_v2 where chapter=17 and phase=13 and variant=''")).rows[0]?.definition];
for (const pause of [false, true]) {   // 이전 fix_17_14_boss 를 안 돌린 상태 / 돌린 상태 (pauseOnEntrance 포함)
  await seed1714(pause); await db.exec(j1714Local); await db.exec(j1714Local);
  const d = (await db.query("select definition d from public.battle_story_defs_v2 where chapter=17 and phase=14 and variant=''")).rows[0].d;
  ok(d.type === 'boss' && d.party.forced.join() === '10290' && d.party.levels['10290'] === 45 && !d.party.levels['10307'] && d.party.battleLevels['10290'] === 1 && d.party.solo === true && d.party.mustLive.join() === '10311' && d.awaken.on === '10290' && d.awaken.id === '10311' && d.awaken.pauseOnEntrance == null && d.bossId === '10200' && d.enemyFirst === true && d.mana === 200 && d.enemies.ids[0] === '10200', `17-14 윤진아 SQL: 필수 윤진아 · 윤진아 사망 시 이지영 · pause 없음 · 멱등 (이전 SQL ${pause ? '돌림' : '안 돌림'})`);
  ok((await db.query(j1714Check)).rows[0].ok === true, `17-14 윤진아 확인 SQL ok (이전 SQL ${pause ? '돌림' : '안 돌림'})`);
}
const b1714Again = readFileSync(new URL('../supabase/fix_17_14_boss_staging.sql', import.meta.url), 'utf8').replace("is distinct from '7703759698107299042'", "is distinct from (select system_identifier::text from pg_catalog.pg_control_system())");
await db.exec(b1714Again);
ok((await db.query(j1714Check)).rows[0].ok === true, '이전 fix_17_14_boss 를 나중에 다시 돌려도 윤진아 설정 유지');
ok(/^select \($/m.test(j1714Check) && !/^\s*(update|insert|delete) /im.test(j1714Check), '17-14 윤진아 확인 SQL은 단일 SELECT');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);

