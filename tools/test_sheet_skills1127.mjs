// 2026-11-27 스킬 시트: 카드 30장 새 스킬 (형님 11/28 답변 반영) · 전투력 · staging/운영 SQL (PGlite)
// 실행: node tools/test_sheet_skills1127.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, refreshAll, useSkill, skillState, ACTIVE, damageUnit, checkDeath, turnStart, turnEnd, addStatus, isTauntSkill } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool, resolveAttack, RULES } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cards = parseCSV(rd('data/cards.csv')), npcs = parseCSV(rd('data/npc_cards.csv')), pool = [...cards, ...npcs];
const SK = JSON.parse(rd('data/skills.json'));
setCardPool(pool); setSkillData(SK, JSON.parse(rd('data/combos.json'))); setEmitter(() => {});
const C = id => pool.find(c => String(c.id) === String(id));
const POWER = { 10002: 828, 10084: 844, 10085: 996, 10015: 15737, 10017: 13286, 10077: 15501, 10136: 11613, 10205: 16829, 10338: 17796, 10336: 17561, 10268: 12235, 10035: 12465, 10036: 12490, 10041: 15889, 10043: 12714,
  10047: 11187, 10065: 10033, 10078: 13094, 10087: 12532, 10102: 11135, 10123: 12530, 10371: 12340, 10288: 13068, 10374: 15778, 10203: 15936, 10239: 14204, 10138: 10065, 10137: 12883, 10400: 10471, 10282: 1038 };   // 시트 기초stat POWER
const PASSIVE = ['10002', '10084', '10085', '10077', '10268', '10043', '10087'];
for (const [id, pw] of Object.entries(POWER)) {
  const s = SK[id]?.[0];
  ok(SK[id]?.length === 1 && C(id).power === pw && (PASSIVE.includes(id) ? s.mode === 'passive' : s.mode === 'active' && ACTIVE[s.name]), `${C(id).name}: 스킬 1개 · 전투력 ${pw} (시트) · ${s?.mode}`);
}
ok(SK['10138'][0].target === '적 단일' && SK['10137'][0].target === '적 단일', '복광훈·복광준 대상 단일 (형님 11/28)');
let R = 0.5; setRng(() => R);
const F = id => ({ ...C(id), HP: 99999 });
// 상대 카드: 남·여·HR 섞어서 (LIGHT 제외)
const pick = pred => pool.find(c => c.class !== 'LIGHT' && c.HP > 0 && !POWER[c.id] && pred(c));
const FEM = pick(c => c.gender === 'FEMALE' && c.grade === 'RARE'), MAL = pick(c => c.gender === 'MALE' && c.grade === 'RARE'), HRM = pick(c => c.gender === 'MALE' && c.grade === 'HIGH RARE'), HRF = pick(c => c.gender === 'FEMALE' && c.grade === 'HIGH RARE');
function fresh(id, { allies = [], foes = [FEM, MAL, HRM, HRF], level = 10, hp = 99999, heroOk = true } = {}) {
  const A = { name: 'A', hp: 1000, maxHp: 1000, field: [], hand: [], deck: [], grave: [], mana: 0, turnsTaken: 99 }, B = { name: 'B', hp: 1000, maxHp: 1000, field: [], hand: [], deck: [], grave: [], mana: 0, turnsTaken: 99 };
  initPlayers(A, B, A);
  const u = placeUnit(A, C(id), makeUnit); u.level = level; u.mp = 999; u.canAttack = true;
  const al = allies.map(c => placeUnit(A, C(c), makeUnit));
  const fs = foes.map(c => placeUnit(B, { ...c, HP: hp }, makeUnit)); refreshAll(A);
  if (!heroOk) B.noBase = true;
  return { A, B, u, al, fs, s: u.sk[0] };
}
const hurt = t => t.hp < t.maxHp;
// ---- 액티브 ----
{ const o = fresh('10015', { foes: [FEM, MAL] }); ok(!skillState(o.u, o.s).ok, '강철진: 하이레어 없으면 비활성');
  R = 0.1; const p = fresh('10015'); const r = useSkill(p.u, p.s); const hr = p.fs.filter(t => t.card.grade === 'HIGH RARE'); const t = hr.sort((a, b) => b.card.cost - a.card.cost)[0];
  ok(r.ok && hurt(t) && t.st.bleed && p.fs.filter(x => x !== t).every(x => !hurt(x)), '강철진: 코스트 최고 HR 4회 + 20% 출혈'); R = 0.5; }
{ const o = fresh('10017'); useSkill(o.u, o.s); ok(o.u.st.taunt && o.u.st['최선을 다해 방어한다!']?.endHeal === 0.3 && isTauntSkill(o.s), '강철훈: 1턴 도발 + 종료 시 HP 30% 회복 (자동 AI 도발 판정)');
  o.u.hp = 100; turnEnd(o.A); turnStart(o.B); turnEnd(o.B); turnStart(o.A); turnEnd(o.A); ok(!o.u.st.taunt && o.u.hp > 100, '강철훈: 도발 끝나면 회복'); }
{ const o = fresh('10136', { foes: [MAL, MAL] }); ok(!skillState(o.u, o.s).ok, '백천주: 여성 없으면 비활성');
  const p = fresh('10136', { foes: [MAL, FEM, MAL] }); useSkill(p.u, p.s); ok(p.fs.every(hurt), '백천주: 여성 3회 + 양 옆 15%'); }
{ const p = fresh('10205', { foes: [FEM, MAL] }); const h0 = p.B.hp; useSkill(p.u, p.s); ok(hurt(p.fs[1]) && !hurt(p.fs[0]) && p.B.hp < h0 && h0 - p.B.hp === p.fs[1].maxHp - p.fs[1].hp, '송동혁: 남성 3회, 준 피해만큼 상대 본진도');
  const q = fresh('10205', { foes: [MAL], heroOk: false }); useSkill(q.u, q.s); ok(hurt(q.fs[0]), '송동혁: 본진 없는 전투는 카드만'); }
{ const p = fresh('10338', { foes: [FEM, MAL] }); const h0 = p.B.hp; useSkill(p.u, p.s); ok(p.fs.every(hurt) && p.B.hp < h0, '장아유: 적 전체 2회 + 상대 본진도');
  const q = fresh('10338', { foes: [] }); const h1 = q.B.hp; useSkill(q.u, q.s); ok(h1 - q.B.hp > (h0 - p.B.hp), '장아유: 본진만 남으면 본진 30%×4 (더 큼)'); }
{ R = 0.2; const p = fresh('10336'); useSkill(p.u, p.s); ok(p.fs.every(t => hurt(t) && t.st.bleed), '장세유: 적 전체 2회 + 30% 출혈'); R = 0.5; }
{ const p = fresh('10035'); useSkill(p.u, p.s); ok(p.fs.every(t => t.st.bleed && t.st.bleed.t >= 2), '곽진영: 적 전체 + 2턴 출혈'); }
{ const p = fresh('10036'); useSkill(p.u, p.s); const t = p.fs.slice().sort((a, b) => a.card.DEF - b.card.DEF)[0]; ok(hurt(t) && p.fs.filter(hurt).length === 1, '곽태우: DEF 최저 5회'); }
{ const p = fresh('10041'); useSkill(p.u, p.s); const t = p.fs.slice().sort((a, b) => (a.base.MOR || 0) - (b.base.MOR || 0))[0]; ok(hurt(t) && p.fs.filter(hurt).length === 1, '권예리: 품성 최저 6회');
  const q = fresh('10041', { foes: [] }), h0 = q.B.hp; useSkill(q.u, q.s); const per = Math.round(Math.max(1, Math.floor(q.u.card.ATK * 0.25 * RULES.DAMAGE_MULT)) * 1.1);
  ok(h0 - q.B.hp >= per * 6 - 6, `권예리: 필드가 비면 본진 6회 +10% (${h0 - q.B.hp})`); }
{ const p = fresh('10047'); useSkill(p.u, p.s); const t = p.fs.slice().sort((a, b) => (a.base.MOR || 0) - (b.base.MOR || 0))[0]; ok(t.hp < t.maxHp && t.st.bleed && p.fs.filter(x => x !== t).every(x => x.hp === x.maxHp), '길선재: 품성 최저 40%×4 + 출혈 (시트 12/14)'); }
{ const p = fresh('10065', { allies: ['10002'] }); p.al[0].st.bleed = { kind: 'bleed', t: 2, atk: -0.05, def: -0.05 }; useSkill(p.u, p.s); ok(!p.al[0].st.bleed && p.al[0].st['하아...귀족은 피곤하네요.']?.atk === 0.15 && p.u.st['하아...귀족은 피곤하네요.'], '김재량: 아군 디버프 해제 + ATK +15%'); }
{ const p = fresh('10078'); useSkill(p.u, p.s); ok(p.u.st.immune && p.u.st.debuffImmune && !addStatus(p.u, 'para', 1, {}, 'para'), '김한별: 2턴 피해 면역 + 디버프 무효'); }
{ R = 0.1; const p = fresh('10102'); useSkill(p.u, p.s); ok(p.fs.every(t => hurt(t) && t.st.para), '류하늬: 적 전체 3회 + 20% 마비'); R = 0.5; }
for (const [id, nm, foes, sel] of [['10123', '박성관', [FEM, HRF], a => a.card.cost], ['10138', '복광훈', [FEM, HRF], a => a.card.cost], ['10137', '복광준', [FEM, HRF], a => a.hp], ['10371', '정태진', [MAL, HRM], a => a.hp]]) {
  const male = id === '10371';
  const o = fresh(id, { foes: male ? [FEM] : [MAL] }); ok(!skillState(o.u, o.s).ok, `${nm}: 대상 성별 없으면 비활성`);
  const p = fresh(id, { foes, hp: 10 }); const t = p.fs.slice().sort((a, b) => sel(a) - sel(b))[0]; useSkill(p.u, p.s);
  ok(!p.B.field.includes(t) && p.B.field.length === 1 && p.u.cd[p.s.name] === 0, `${nm}: 한 명만 타격, 처치 시 쿨타임 리셋`);
  const q = fresh(id, { foes }); useSkill(q.u, q.s); ok(q.u.cd[q.s.name] > 0 && q.fs.filter(hurt).length === 1, `${nm}: 처치 못 하면 쿨타임 그대로 · 단일`);
}
{ const p = fresh('10288', { allies: ['10015'] }); p.al[0].cd['최선을 다해 공격한다!'] = 3; useSkill(p.u, p.s); ok(p.al[0].cd['최선을 다해 공격한다!'] === 2 && p.u.cd[p.s.name] > 0, '윤은별: 아군 쿨타임 -1 (자기 스킬 제외)'); }
{ const p = fresh('10374', { allies: ['10017'] }); useSkill(p.u, p.s); ok(p.A.st.counterKill?.t === 3, '정한서: 진영 반격 사망 상태 (상대 턴 2번)');
  turnEnd(p.A); turnStart(p.B);
  const atk = p.fs[0]; atk.hp = 1; atk.canAttack = true; resolveAttack(p.B, p.A, atk, p.al[0]); ok(!p.B.field.includes(atk), '정한서: 반격으로 공격자가 쓰러짐');
  const q = fresh('10017'); const a2 = q.fs[0]; a2.hp = 1; a2.canAttack = true; turnEnd(q.A); turnStart(q.B); resolveAttack(q.B, q.A, a2, q.u); ok(q.B.field.includes(a2) && a2.hp === 1, '평소에는 반격으로 안 쓰러짐 (HP 1)');
  turnEnd(p.B); turnStart(p.A); turnEnd(p.A); ok(p.A.st.counterKill?.t === 1, '정한서: 두 번째 상대 턴까지 유지'); turnStart(p.B); turnEnd(p.B); turnStart(p.A); turnEnd(p.A); ok(!p.A.st.counterKill, '정한서: 그 뒤 해제'); }
{ const p = fresh('10203', { allies: ['10017'] }); p.al[0].hp = 10; p.A.hp = 500; useSkill(p.u, p.s); ok(p.al[0].hp === 10 + Math.round(p.al[0].maxHp * 0.1) && p.A.hp === 650, '손혜연: 아군 10% + 본진 150');
  const q = fresh('10239', { allies: ['10017'] }); q.al[0].hp = 10; q.A.hp = 500; useSkill(q.u, q.s); ok(q.al[0].hp === 10 + Math.round(q.al[0].maxHp * 0.15) && q.A.hp === 600, '양유영: 아군 15% + 본진 100'); }
{ const p = fresh('10400'); const t = p.fs[0]; addStatus(t, 'immune', 2, {}, 'immune'); addStatus(t, 'x', 2, { atk: 0.3 }, 'mod'); t.st.regen = { kind: 'regen', pct: 0.1, t: 2 }; addStatus(t, 'taunt', 2, {}, 'taunt'); addStatus(t, 'y', 2, { def: -0.2 }, 'mod');
  useSkill(p.u, p.s); ok(!t.st.immune && !t.st.x && !t.st.regen && t.st.taunt && t.st.y, '채예린: 버프·회복(면역·ATK 상승·재생) 제거, 도발·디버프는 그대로'); }
{ const p = fresh('10282'); const t = p.fs[0]; addStatus(t, 'para', 1, {}, 'para'); addStatus(t, 'burn', 1, {}, 'burn'); addStatus(t, 'z', 1, { def: -0.2 }, 'mod'); addStatus(t, 'immune', 1, {}, 'immune');
  const b = { para: t.st.para.t, burn: t.st.burn.t, z: t.st.z.t, im: t.st.immune.t }; useSkill(p.u, p.s);
  ok(t.st.para.t === b.para + 1 && t.st.burn.t === b.burn + 1 && t.st.z.t === b.z + 1 && t.st.immune.t === b.im, '윤샛별: 디버프마다 +1턴 (버프는 그대로)'); }
// ---- 패시브 ----
{ const p = fresh('10002', { allies: ['10017', '10015'] }); p.al[1].level = RULES.LEVEL_MAX; const l0 = p.al[0].level; damageUnit(p.u, 99999, null); checkDeath(p.u, null);
  ok(p.al[0].level === l0 + 1 && p.al[1].level === RULES.LEVEL_MAX, '강나빛: 사망 시 아군 배틀레벨 +1 (MAX 제외)'); }
{ const p = fresh('10084', { allies: ['10017'] }); p.al[0].st.bleed = { kind: 'bleed', t: 2, atk: -0.05, def: -0.05 }; damageUnit(p.u, 99999, null); checkDeath(p.u, null);
  ok(!p.al[0].st.bleed && p.al[0].st['제가 사라져도 꼭 이기세요.']?.def === 0.1, '나윤아: 사망 시 디버프 해제 + DEF +10%'); }
{ const p = fresh('10085', { allies: ['10017'] }); p.al[0].st.para = { kind: 'para', t: 1 }; p.al[0].hp = 10; damageUnit(p.u, 99999, null); checkDeath(p.u, null);
  ok(!p.al[0].st.para && p.al[0].hp === 10 + Math.round(p.al[0].maxHp * 0.2), '나윤영: 사망 시 디버프 해제 + HP 20%'); }
{ const p = fresh('10077'); p.fs.forEach(t => { t.mp = 50; t.mpRegen = 0; }); turnEnd(p.A); turnStart(p.B); ok(p.fs.every(t => t.mp === 45), '김한결: 상대 턴 시작 시 MP -10%');
  const q = fresh('10077', { level: 1 }); q.fs.forEach(t => { t.mp = 50; t.mpRegen = 0; }); turnEnd(q.A); turnStart(q.B); ok(q.fs.every(t => t.mp === 50), '김한결: Lv4 전에는 없음'); }
{ R = 0.05; const p = fresh('10268'); turnEnd(p.A); turnStart(p.B); turnEnd(p.B); turnStart(p.A); ok(p.fs.every(t => hurt(t) && t.st.bleed), '유나리: 턴 시작 시 적 전체 5% + 10% 출혈'); R = 0.5; }
{ const p = fresh('10043', { allies: ['10017'] }); p.u.mp = 0; p.al[0].mp = 0; p.u.mpRegen = 0; p.al[0].mpRegen = 0; turnStart(p.A); ok(p.u.mp === Math.round(p.u.maxMp * 0.1) && p.al[0].mp === Math.round(p.al[0].maxMp * 0.1), '권지아: 턴 시작 시 아군 MP 10%'); }
{ const p = fresh('10087', { hp: 1000 }); const hp0 = p.fs.map(t => t.hp); turnEnd(p.A); turnStart(p.B); ok(p.fs.every((t, i) => t.hp === hp0[i] - Math.round(hp0[i] * 0.1)), '남고은: 상대 턴 시작 시 현재 HP 10%');
  const q = fresh('10087', { foes: [] }); q.B.hp = 1000; turnEnd(q.A); turnStart(q.B); ok(q.B.hp === 900, '남고은: 필드가 비면 본진 현재 HP 10%'); }
// ---- SQL (PGlite) ----
const require = createRequire(import.meta.url);
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL'); console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0); }
const pol = ['pvp_policy_v3', 'guildbattle_policy_v4', 'arcade_policy_v5', 'battle_replay_policy_v6', 'battle_replay_policy_v7'];
const prev = rd('supabase/sheet_skills1126_check_staging.sql').match(/[0-9a-f]{64}/g);
for (const env of ['staging', 'production']) {
  const db = new PGlite();
  await db.exec(`create table public.story_skill_meta (card_id text, idx int, unlock int, primary key (card_id, idx));
${pol.map((t, i) => `create table public.${t} (singleton boolean primary key default true, engine_hash text not null); insert into public.${t} values (true, '${'0'.repeat(64)}');`).join('\n')}`);
  const id = env === 'staging' ? '7703759698107299042' : '7692130048193495360';
  const local = s => s.replaceAll(`'${id}'`, '(select system_identifier::text from pg_catalog.pg_control_system())');
  const sql = rd(`supabase/sheet_skills1127_${env}.sql`), chk = rd(`supabase/sheet_skills1127_check_${env}.sql`);
  try { await db.exec(sql); ok(false, env + ' 가드'); } catch (e) { ok(/STOP: sheet skills 1127/.test(String(e.message || e)), `${env}: 다른 DB면 거부`); await db.exec('rollback'); }
  try { await db.exec(local(sql)); ok(false, env + ' 순서'); } catch (e) { ok(/엔진 해시가 예상과 다릅니다/.test(String(e.message || e)), `${env}: 직전 해시가 아니면 STOP`); await db.exec('rollback'); }
  ok((await db.query('select count(*)::int n from public.story_skill_meta')).rows[0].n === 0, `${env}: STOP 시 아무것도 안 바뀜`);
  await db.exec(pol.map((t, i) => `update public.${t} set engine_hash = '${prev[i]}';`).join('\n'));
  await db.exec(local(sql)); await db.exec(local(sql));
  ok((await db.query(local(chk))).rows[0].ok === true, `${env}: 실행 (2번, 멱등) 후 확인 SQL ok=true`);
  ok((await db.query('select count(*)::int n from public.story_skill_meta')).rows[0].n === 23, `${env}: 액티브 23개 해금 메타`);
  ok(/^select \($/m.test(chk) && !/^\s*(update|insert|delete) /im.test(chk), `${env}: 확인 SQL은 단일 SELECT`);
}
ok(rd('supabase/staging_install.sql').includes("('10015',1,2)") && rd('supabase/staging_install.sql').includes("('10282',1,5)"), '설치본에 새 스킬 해금');
console.log(fails ? `${fails} FAIL` : 'ALL OK'); process.exit(fails ? 1 : 0);
