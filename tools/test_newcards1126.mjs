// 2026-11-26 형님 신규 카드 10544~10555 (캐릭터 시트 545~556행 · 스킬 301~316행) · CH21~24 대역 교체 · staging SQL (PGlite)
// 실행: node tools/test_newcards1126.mjs
import { readFileSync, existsSync } from 'fs';
import { createRequire } from 'module';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, refreshAll, useSkill, ACTIVE, aiSkillScores } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const has = f => existsSync(new URL('../' + f, import.meta.url));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cards = parseCSV(rd('data/cards.csv')), npcs = parseCSV(rd('data/npc_cards.csv')), pool = [...cards, ...npcs];
const SK = JSON.parse(rd('data/skills.json'));
setCardPool(pool); setSkillData(SK, JSON.parse(rd('data/combos.json'))); setEmitter(() => {});
const C = id => pool.find(c => String(c.id) === String(id));
const NEW = Array.from({ length: 12 }, (_, i) => String(10544 + i)), PLAYER = ['10546', '10548'], NPC = NEW.filter(i => !PLAYER.includes(i));
// ---- 카드 ----
ok(PLAYER.every(id => cards.some(c => String(c.id) === id) && !npcs.some(c => String(c.id) === id)), '[각성] 임나리 10546 · 윤정호 10548 플레이어 카드 (시트 NPC 칸 빈칸)');
ok(NPC.every(id => npcs.some(c => String(c.id) === id && c.npc == 1)) && NPC.every(id => !cards.some(c => String(c.id) === id)), 'NPC 10장 npc_cards.csv');
const want = { 10544: ['폭도A', 'RARE', 120, 25, 25, 19], 10545: ['폭도B', 'RARE', 120, 30, 20, 19], 10546: ['[각성] 임나리', 'MYTHIC RARE', 755, 400, 25, 62], 10547: ['[염원] 고세린', 'SUPER RARE', 355, 45, 36, 39],
  10548: ['윤정호', 'RARE', 121, 16, 19, 16], 10549: ['[염원] 이로하', 'HIGH RARE', 222, 30, 45, 34], 10550: ['젊은 금어진', 'SUPER RARE', 350, 45, 45, 40], 10551: ['영혼A', 'RARE', 120, 25, 25, 20],
  10552: ['영혼B', 'RARE', 150, 30, 10, 21], 10553: ['어린 고세린', 'SUPER RARE', 300, 30, 30, 37], 10554: ['어린 고세연', 'HIGH RARE', 240, 35, 35, 35], 10555: ['어린 정연아', 'HIGH RARE', 200, 35, 30, 31] };
for (const [id, [n, g, hp, atk, def, cost]] of Object.entries(want)) { const c = C(id); ok(c && c.name === n && c.grade === g && c.HP === hp && c.ATK === atk && c.DEF === def && c.cost === cost, `${id} ${n} 시트 스탯 (${g})`); }
ok(C(10546).base_id == 10323 && C(10547).base_id == 10024 && C(10553).base_id == 10024 && C(10549).base_id == 10297 && C(10550).base_id == 10045 && C(10554).base_id == 10512 && C(10555).base_id == 10362, 'base_id (같은 인물 기본 카드)');
const fallback = rd('js/img-fallback.js');
for (const id of NEW) ok(has(`img/npc/${id}.webp`) && has(`img/thumb/${id}.webp`) && fallback.includes(`'${id}'`) && new RegExp(`NPC_LOCAL = new Set\\('[^']*\\b${id}\\b`).test(fallback), `${id} 프로필 img/npc + thumb + NPC_LOCAL·OVERRIDE`);
ok(has('img/bt_img/10546.webp') && has('data/movie/10546.mp4') && [1, 2, 3, 4].every(n => has(`data/fx/mr/10546_${n}.mp4`)), '[각성] 임나리 MR: bt_img · 카드 영상 · 스킬 영상 4개');
// ---- 스킬 (시트 301~316행) ----
const NS = NEW.flatMap(id => (SK[id] || []).map(s => ({ id, s })));
ok(NS.length === 16 && NS.every(({ s }) => s.mode === 'active' && ACTIVE[s.name]) && NS.every(({ id, s }) => s.fx === `${id}_${SK[id].indexOf(s) + 1}.webp` && has('data/fx/' + s.fx)), '스킬 16개 · 액티브 구현 · fx 존재');
ok(!SK['10544'] && !SK['10545'] && !SK['10548'], '폭도A·B·윤정호 스킬 없음 (시트)');
ok(SK['10546'].map(s => s.unlock).join() === '2,5,7,10' && SK['10546'].map(s => s.mp).join() === '40,50,60,70' && SK['10546'].map(s => s.cooldown).join() === '4,5,6,7', '[각성] 임나리 해금 2/5/7/10 · MP · 쿨 (시트)');
let R = 0.5; setRng(() => R);
const foes = pool.filter(c => c.class !== 'LIGHT' && c.HP > 0 && !NEW.includes(String(c.id)) && c.cost >= 45).slice(0, 3).concat(pool.filter(c => c.HP > 0 && c.cost < 45 && !NEW.includes(String(c.id))).slice(0, 2));
function fresh(id, allies = [], fs0 = foes, hp = 99999) {
  const A = { name: 'A', hp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A);
  const u = placeUnit(A, C(id), makeUnit); u.level = 10; u.mp = 999;
  const al = allies.map(c => placeUnit(A, C(c), makeUnit));
  const fs = fs0.map(c => placeUnit(B, { ...c, HP: hp }, makeUnit)); refreshAll(A); fs.forEach(t => { t.mp = 100; });
  return { A, B, u, al, fs };
}
const use = (u, id, name) => { u.canAttack = true; u.mp = 999; u.cd = {}; return useSkill(u, SK[id].find(s => s.name === name)); };
for (const { id, s } of NS) { R = 0.5; const { u } = fresh(id); let r; try { r = use(u, id, s.name); } catch (e) { r = { ok: false, reason: e.message }; } ok(r.ok, `${id} ${s.name} 실행 ${r.ok ? '' : r.reason}`); }
{ const { u } = fresh('10547'); use(u, '10547', '내 친구들이...그리워...'); ok(u.st['내 친구들이...그리워...']?.def === 0.4 && u.st['내 친구들이...그리워...'].t >= 2, '[염원] 고세린: 자신 DEF +40% 2턴'); }
{ const { u, fs } = fresh('10547'); use(u, '10547', '우리 언니...어디있어...?'); ok(fs.every(t => t.hp < t.maxHp && t.st.bleed), '[염원] 고세린: 적 전체 피해 + 출혈'); }
{ R = 0.1; const { u, fs } = fresh('10549'); use(u, '10549', '세상은...거짓이었어...'); ok(fs.every(t => t.st.para), '[염원] 이로하: 20% 성공 시 마비');
  R = 0.5; const o = fresh('10549'); use(o.u, '10549', '세상은...거짓이었어...'); ok(o.fs.every(t => !t.st.para && t.hp < t.maxHp), '20% 실패 시 마비 없음 · 피해는 들어감'); }
{ R = 0.3; const { u, fs } = fresh('10549'); use(u, '10549', '신부님...살려주세요!!!'); ok(fs.some(t => t.st.freeze), '[염원] 이로하: 40% 동결'); }
{ const { u, fs } = fresh('10550'); const top = fs.reduce((a, t) => (t.card.ATK > a.card.ATK ? t : a)); use(u, '10550', '이거 맞으면 3일동안 못일어나!'); ok(top.hp < top.maxHp && top.st.bleed && fs.filter(t => t.hp < t.maxHp).length === 1, '젊은 금어진: 공격력 최고 적만 4회 + 출혈'); }
{ R = 0.1; const { u, fs } = fresh('10551'); use(u, '10551', '이게 바로 죽음의 고통이야'); ok(fs.every(t => t.st.poison?.pct === 0.15 && t.st.poison.t === 2), '영혼A: 30% 중독 2턴 (최대 HP 15%)'); }
{ R = 0.1; const { u, fs } = fresh('10552'); use(u, '10552', '너무 아프지 않나요?'); ok(fs.every(t => t.st.para), '영혼B: 30% 마비'); }
{ const { u } = fresh('10553'); use(u, '10553', '개구쟁이 친구들이야!'); ok(u.st.endure?.t >= 2, '어린 고세린: 자신 불사 2턴'); }
{ const { u, al } = fresh('10554', ['10553']); use(u, '10554', '어머, 그러면 다친단다~'); ok(u.st.regen?.pct === 0.1 && al[0].st.regen?.pct === 0.1, '어린 고세연: 아군 전체 재생 10% 2턴'); }
{ const { u, fs } = fresh('10546'); use(u, '10546', '쓸데없는 생각은 그만해'); ok(fs.every(t => t.hp < t.maxHp && t.st.poison), '[각성] 임나리 1: 40%×3 + 살아남은 적 중독'); }
{ const { u, fs } = fresh('10546'); use(u, '10546', '살고 싶은거야? 진짜?'); ok(fs.every(t => t.st.para), '[각성] 임나리 2: 살아남은 적 마비'); }
{ const { u, fs } = fresh('10546'); use(u, '10546', '지옥 구경...시켜줄까?'); ok(fs.every(t => t.mp === 5), '[각성] 임나리 3: 살아남은 적 MP 95% 제거'); }
{ const { u, fs, B } = fresh('10546'); fs.forEach(t => { t.st.immune = { t: 2, kind: 'immune' }; }); use(u, '10546', '아니야. 그냥 사라지자.');
  ok(fs.filter(t => t.card.cost < 45).every(t => !B.field.includes(t)) && fs.filter(t => t.card.cost >= 45).every(t => B.field.includes(t) && t.hp === t.maxHp), '[각성] 임나리 4: 코스트 45 미만 무조건 사망 (면역 무시) · 45 이상은 그대로'); }
{ R = 0.9; const { u } = fresh('10546'); u.canAttack = true; u.mp = 999; u.cd = {}; ok(JSON.stringify(aiSkillScores(u)).includes('사라지자'), 'AI: 코스트 45 미만 적이 있으면 4스킬 후보'); }
// ---- 스토리: 대역 교체 ----
const imp = rd('tools/story_import.py');
ok(/^STANDIN = \{\}/m.test(imp), 'tools/story_import.py STANDIN 비움');
globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch21.js', 'js/story-data-ch22.js', 'js/story-data-ch23.js', 'js/story-data-ch24.js']) eval(rd(f));
const chs = window.STORY_DATA.chapters.filter(c => c.id >= 21 && c.id <= 24);
ok(chs.length === 4 && chs.every(c => c.phases.every(p => !p.placeholders)), 'CH21~24 대역 표시 없음');
const used = new Set(chs.flatMap(c => c.phases.flatMap(p => [...(p.party?.forced || []), ...(p.enemies?.ids || []), ...(p.awaken ? [p.awaken.on] : [])])));
ok(NEW.every(id => used.has(id)), 'CH21~24 에 신규 카드 12장 모두 사용');
ok(!used.has('10082'), '김후 환영 대역 없음');
ok(chs.every(c => c.phases.filter(p => !p.scene).every(p => p.enemies.ids.every(id => C(id)))), '전투 적 카드 모두 존재');
// ---- staging SQL (PGlite) ----
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL: @electric-sql/pglite 없음'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
delete globalThis.window;
const db = new PGlite();
const sql = rd('supabase/new_cards_1126_staging.sql'), chk = rd('supabase/new_cards_1126_check_staging.sql');
const pol = ['pvp_policy_v3', 'guildbattle_policy_v4', 'arcade_policy_v5', 'battle_replay_policy_v6', 'battle_replay_policy_v7'];
const prevH = rd('supabase/skill_lv_pstep_hash_check_staging.sql').match(/[0-9a-f]{64}/g);
ok(prevH.length === 5, '직전 해시 (skill_lv_pstep) 5개');
await db.exec(`create table public.story_card_pool (id text primary key, grade text, name text, gacha boolean);
create table public.reward_card_catalog (card_id text primary key references public.story_card_pool(id));
create table public.story_skill_meta (card_id text, idx int, unlock int, primary key (card_id, idx));
create table public.pvp_card_meta (id text primary key, grade text, cost int);
create table public.battle_story_defs_v2 (chapter int, phase int, variant text default '', definition jsonb not null, primary key (chapter, phase, variant));
create table public.battle_card_meta_v2 (id text primary key, definition jsonb);
${pol.map((t, i) => `create table public.${t} (singleton boolean primary key default true, engine_hash text not null); insert into public.${t} values (true, '${prevH[i]}');`).join('\n')}`);
try { await db.exec(sql); ok(false, '가드: 스테이징 아니면 거부'); } catch (e) { ok(/STOP: new cards 1126/.test(String(e.message || e)), '가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
const local = s => s.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
await db.exec(local(sql)); await db.exec(local(sql));
ok((await db.query(local(chk))).rows[0].ok === true, '실행 2번 (멱등) 후 확인 SQL ok=true · 직전 해시 → 새 해시');
ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk), '확인 SQL은 단일 SELECT');
ok(['10546', '10548'].every(id => rd('supabase/security_phase1_rewards.sql').includes(`('${id}')`)) && rd('supabase/staging_install.sql').includes("('10546','MYTHIC RARE','[각성] 임나리',false)"), '도감 카탈로그 · 설치본에 플레이어 카드');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
