// 2026-11-26 스킬 탭 299·300행: 민유연 10115 '이젠 안녕' · 정연아 10362 '내가 그렇게 만만하니?' · 기존 카드 그림/fx 교체 · staging SQL (PGlite)
// 실행: node tools/test_sheet_skills1126.mjs
import { readFileSync, existsSync } from 'fs';
import { createRequire } from 'module';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, refreshAll, useSkill, ACTIVE, damageUnit, checkDeath } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const has = f => existsSync(new URL('../' + f, import.meta.url));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cards = parseCSV(rd('data/cards.csv')), npcs = parseCSV(rd('data/npc_cards.csv')), pool = [...cards, ...npcs];
const SK = JSON.parse(rd('data/skills.json'));
setCardPool(pool); setSkillData(SK, JSON.parse(rd('data/combos.json'))); setEmitter(() => {});
const C = id => pool.find(c => String(c.id) === String(id));
ok(SK['10115'].length === 1 && SK['10115'][0].name === '이젠 안녕' && SK['10115'][0].mode === 'passive' && SK['10115'][0].fx === '10115_1.webp' && has('data/fx/10115_1.webp'), '민유연: 패시브 이젠 안녕 · fx');
const s2 = SK['10362'][0];
ok(SK['10362'].length === 1 && s2.name === '내가 그렇게 만만하니?' && s2.mode === 'active' && s2.mp === 40 && s2.cooldown === 3 && s2.unlock === 2 && s2.duration === 1 && ACTIVE[s2.name] && has('data/fx/10362_1.webp'), '정연아: 액티브 MP40 · 쿨3 · Lv2 · fx');
ok(C(10115).power === 4562 && C(10362).power === 16789 && C(10115).HP === 120 && C(10362).ATK === 40, '전투력 시트 POWER (스킬 배율) · 스탯 그대로');
for (const f of ['10324_1', '10324_2', '10324_3', '10325_1', '10325_2', '10325_3']) ok(has(`data/fx/${f}.webp`), `fx ${f}`);
for (const id of ['10002', '10090', '10091', '10133', '10141']) ok(has(`img/bt_img/${id}.webp`) && has(`img/thumb/${id}.webp`), `그림 ${id}`);
let R = 0.5; setRng(() => R);
const foes = pool.filter(c => c.class !== 'LIGHT' && c.HP > 0 && !['10115', '10362'].includes(String(c.id))).slice(0, 4);
function fresh(id, allies = []) {
  const A = { name: 'A', hp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A);
  const u = placeUnit(A, C(id), makeUnit); u.level = 10; u.mp = 999;
  const al = allies.map(c => placeUnit(A, C(c), makeUnit));
  const fs = foes.map(c => placeUnit(B, { ...c, HP: 99999 }, makeUnit)); refreshAll(A);
  return { A, B, u, al, fs };
}
{ const { u, al, A } = fresh('10115', ['10362', '10002']); damageUnit(u, 99999, null); checkDeath(u, null);
  ok(!A.field.includes(u) && al.every(a => a.st.immune && a.st.immune.t >= 2), '이젠 안녕: 민유연 사망 → 아군 전체 2턴 피해 면역'); }
{ const { u, al } = fresh('10362', ['10002']); ok(!al[0].st.immune, '민유연 없으면 면역 없음'); }
{ R = 0.05; const { u, fs } = fresh('10362'); u.canAttack = true; const r = useSkill(u, s2); ok(r.ok && fs.every(t => t.hp < t.maxHp && t.st.confuse), '정연아: 적 전체 피해 + 10% 성공 시 혼란');
  R = 0.5; const o = fresh('10362'); o.u.canAttack = true; useSkill(o.u, s2); ok(o.fs.every(t => t.hp < t.maxHp && !t.st.confuse), '10% 실패 시 혼란 없음'); }
// ---- staging SQL (PGlite) ----
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
const db = new PGlite();
const pol = ['pvp_policy_v3', 'guildbattle_policy_v4', 'arcade_policy_v5', 'battle_replay_policy_v6', 'battle_replay_policy_v7'];
const pstep = rd('supabase/skill_lv_pstep_hash_check_staging.sql').match(/[0-9a-f]{64}/g);
await db.exec(`create table public.story_card_pool (id text primary key, grade text, name text, gacha boolean);
create table public.reward_card_catalog (card_id text primary key references public.story_card_pool(id));
create table public.story_skill_meta (card_id text, idx int, unlock int, primary key (card_id, idx));
create table public.pvp_card_meta (id text primary key, grade text, cost int);
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));
create table public.battle_card_meta_v2 (id text primary key, definition jsonb);
${pol.map((t, i) => `create table public.${t} (singleton boolean primary key default true, engine_hash text not null); insert into public.${t} values (true, '${pstep[i]}');`).join('\n')}`);
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
const sql = rd('supabase/sheet_skills1126_staging.sql'), chk = rd('supabase/sheet_skills1126_check_staging.sql');
try { await db.exec(sql); ok(false, '가드'); } catch (e) { ok(/STOP: sheet skills 1126/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
try { await db.exec(local(sql)); ok(false, '순서'); } catch (e) { ok(/new_cards_1126_staging\.sql 을 먼저/.test(String(e.message || e)), 'new_cards_1126 안 돌렸으면 STOP'); await db.exec('rollback'); }
ok((await db.query('select count(*)::int n from public.story_skill_meta')).rows[0].n === 0 && (await db.query('select engine_hash from public.pvp_policy_v3')).rows[0].engine_hash === pstep[0], 'STOP 시 아무것도 안 바뀜');
await db.exec(local(rd('supabase/new_cards_1126_staging.sql')));
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, 'new_cards_1126 → 이 파일 (2번, 멱등) 후 확인 SQL ok=true');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk), '확인 SQL은 단일 SELECT');
ok(rd('supabase/staging_install.sql').includes("('10362',1,2)"), '설치본에 정연아 스킬 해금');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
