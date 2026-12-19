// 2026-12-14 스킬 시트 수정 + 신캐(350행~) 메커니즘 검사: node tools/test_skills_1214.mjs
import { readFileSync } from 'fs';
import { execSync } from 'node:child_process';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, refreshAll, useSkill, TURN, aiSkillScores, ACTIVE, skillState, redirectAttack, evadeChance, accDown, addStatus, onLevelChange } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
import { KILL_FX_SKILL, KILL_FX_MS, skillKillKind } from '../js/kill-fx.js';
const rd = f => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
const cards = parseCSV(rd('cards.csv')), pool = [...cards, ...parseCSV(rd('npc_cards.csv'))];
const SK = JSON.parse(rd('skills.json'));
const NEW = JSON.parse(readFileSync(new URL('./fixtures/skills_1214_newchars.json', import.meta.url), 'utf8')).cards;
const SKX = { ...SK }; for (const c of NEW) SKX[c.id] = c.skills;
setCardPool(pool); setSkillData(SKX, JSON.parse(rd('combos.json')));
let EV = []; setEmitter(e => EV.push(e));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const C = id => pool.find(c => String(c.id) === String(id));
let R = 0; setRng(() => R);
const M = pool.find(c => c.gender === 'MALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS'), F = pool.find(c => c.gender === 'FEMALE' && c.HP > 0 && c.class !== 'LIGHT' && c.class !== 'ABYSS');
const NC = name => { const c = NEW.find(x => x.name === name); return { ...M, id: c.id, name, gender: 'FEMALE' }; };
const skOf = (id, name) => SKX[id].find(s => s.name === name);
function fresh(card, foes = [M, F], hp = 99999, allies = []) {
  const A = { name: 'A', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A); TURN.p = A;
  const u = placeUnit(A, typeof card === 'string' ? C(card) : card, makeUnit); u.level = 10; u.mp = 999; u.canAttack = true;
  const as = allies.map(c => { const a = placeUnit(A, c, makeUnit); a.level = 10; return a; });
  const fs = foes.map(c => { const t = placeUnit(B, { ...c, HP: hp }, makeUnit); t.level = 10; return t; }); refreshAll(A); refreshAll(B);
  EV = []; return { A, B, u, fs, as };
}
const use = (u, name) => { u.canAttack = true; u.mp = 999; u.cd = {}; return useSkill(u, u.sk.find(s => s.name === name)); };
const dmgs = fs => fs.map(t => t.maxHp - t.hp);

// ---- 시트 데이터 ----
const S = (id, i) => SK[id][i];
ok(S('10062', 0).mode === 'active' && S('10062', 0).type === '도발' && S('10062', 0).mp === 40 && S('10062', 0).cooldown === 4, '김신현 우습네요: 액티브 도발 MP40 쿨4');
ok(S('10311', 3).mp === 80 && S('10311', 3).cooldown === 6, '이지영 S4 MP80 쿨6');
ok(S('10269', 1).type === '버프', '유아리 S2 종류 버프');
ok(S('10513', 2).target === '적 전체', '고세연 S3 대상 적 전체');
ok(S('10047', 0).type === '공격' && S('10047', 0).unlock === 3, '길선재 S1 공격·해금 3');

// ---- 바뀐 스킬 ----
{ R = 0.5; const g = fresh('10062'); use(g.u, '우습네요'); ok(g.u.st.taunt && g.u.st.lifesteal?.pct >= 0.3, '우습네요: 도발 + 흡혈 상태');
  g.u.hp = Math.round(g.u.maxHp * 0.3); const h0 = g.u.hp; use(g.u, '진멸의 여제'); ok(g.u.hp > h0, '흡혈: 공격하면 HP 회복 (+' + (g.u.hp - h0) + ')'); }
{ R = 0.5; const g = fresh('10062', [M, F], 10000); g.fs[1].hp = 7000; use(g.u, '존재의 증명');
  ok(g.fs.every(t => t.st['존재의 증명']) && g.fs[0].hp === 10000, '존재의 증명: 걸기만 하고 바로 피해 없음');
  turnEnd(g.A); turnStart(g.B);
  ok(g.fs[0].hp === 2000 && g.B.field.includes(g.fs[0]) && !g.fs[0].st['존재의 증명'], '다음 턴 시작: 최대 HP 80% 제거 (' + g.fs[0].hp + ')');
  ok(!g.B.field.includes(g.fs[1]), 'HP 80% 미만이면 즉사'); }
{ R = 0; const hi = pool.find(c => (c.cost || 0) >= 53 && c.HP > 0 && c.class !== 'LIGHT'), lo = pool.find(c => (c.cost || 0) < 53 && c.HP > 0);
  const g = fresh('10311', [hi, lo]); use(g.u, 'Maledictio vel benedictio'); ok(!g.B.field.includes(g.fs[0]) && g.B.field.includes(g.fs[1]) && g.fs[1].hp < g.fs[1].maxHp, 'Maledictio: 타격 후 코스트 53+ 즉사, 나머지는 피해만'); }
{ const g = fresh('10256', [M], 99999, [M, F]); use(g.u, '촉촉한가요?'); ok(g.A.field.every(a => a.st.endure?.endHeal === 0.05), '촉촉한가요?: 아군 전체 불사 (끝나면 5% 회복)'); }
{ const g = fresh('10384'); onLevelChange(g.u); ok(g.u.st.evade?.def === 0.2 && g.u.st.evade?.p === 0.2, '미쳐간다: 회피·DEF +20%'); }
{ R = 0; const g = fresh('10061'); use(g.u, '이거…마셔볼래?'); ok(dmgs(g.fs).every(x => x > 0) && g.fs.every(t => t.st.dot?.pct === 0.05), '김소영 S1: 15%×2 타격 + 중독');
  R = 0.9; const h = fresh('10061'); use(h.u, '이거…마셔볼래?'); ok(h.fs.every(t => !t.st.dot), '김소영 S1: 50% 확률 (실패 시 중독 없음)');
  const k = fresh('10061'); use(k.u, '저기…나랑 갈래?'); ok(dmgs(k.fs).every(x => x > 0) && k.fs.every(t => t.st.dot?.mpDrainEnd === 0.3), '김소영 S2: 15%×3 + 100% 중독'); }
{ R = 0.9; const g = fresh('10508'); use(g.u, '계약 성사'); ok(g.fs.every(t => !t.st.para && !t.st.wingPoison && !t.st.dot), '계약 성사: 중독 50% (실패)'); R = 0; const h = fresh('10508'); use(h.u, '계약 성사'); ok(h.fs.every(t => t.st.para && Object.values(t.st).some(s => s.kind === 'dot' || s.kind === 'poison')), '계약 성사: 마비 + 중독'); }
{ R = 0.99; const T = { ...M, DEF: 0 }; const g = fresh('10513', [T, { ...T, gender: 'FEMALE' }]); use(g.u, '용서...못해...'); const [dm, df] = dmgs(g.fs);
  ok(dm > df * 1.08, '용서...못해...: 적 전체 타격 · 남성 +10% (' + dm + '/' + df + ')'); R = 0; const h = fresh('10513', [F]); ok(skillState(h.u, h.u.sk[2]).ok, '용서...못해...: 남성 없어도 사용 가능'); use(h.u, '용서...못해...'); ok(h.fs[0].st.para, '40% 마비'); }
{ R = 0.99; const T = { ...M, DEF: 0 }; const g = fresh('10521', [T, { ...T, gender: 'FEMALE' }]); use(g.u, '그녀가 따라가요'); const [dm, df] = dmgs(g.fs); ok(dm > df && df > 0, '그녀가 따라가요: 여성도 타격 · 남성 추가 피해');
  R = 0; const h = fresh('10521', [F]); use(h.u, '그녀를 따라와요'); ok(h.fs[0].st.bleed, '그녀를 따라와요: 40% 출혈'); }
{ R = 0.5; const g = fresh('10047', [{ ...M, MOR: 10 }, { ...F, MOR: 90 }]); use(g.u, '당신...정말 위험합니다.'); ok(dmgs(g.fs)[0] > 0 && dmgs(g.fs)[1] === 0 && g.fs[0].st.bleed, '길선재: 품성 최저 40%×4 + 출혈'); }

// ---- 신캐: 모든 액티브 구현 ----
{ const miss = NEW.flatMap(c => c.skills.filter(s => s.mode === 'active' && !ACTIVE[s.name]).map(s => c.name + ':' + s.name)); ok(!miss.length, '신캐 액티브 전부 구현 ' + (miss.join(', ') || '')); }
{ R = 0.5; let bad = []; for (const c of NEW) for (const s of c.skills) { if (s.mode !== 'active') continue; const g = fresh(NC(c.name), [M, F], 99999, [F]); g.u.level = 10; try { const r = use(g.u, s.name); if (!r.ok) bad.push(s.name + '(' + r.reason + ')'); } catch (e) { bad.push(s.name + ': ' + e.message); } }
  ok(!bad.length, '신캐 액티브 전부 실행 가능 ' + bad.join(', ')); }
{ R = 0.5; const g = fresh(NC('강경수'), [M, F], 10); g.fs[1].boss = 1; use(g.u, '너 하나는 확실히 끝내줄게!'); const s = g.u.sk[0]; ok(!g.B.field.includes(g.fs[0]) && g.B.field.includes(g.fs[1]) && !(g.u.cd[s.name] > 0), '강경수: 보스 제외 · 처치 시 쿨타임 리셋'); }
{ R = 0.5; const g = fresh(NC('강준식'), [M], 99999, [F]); const h0 = g.as[0].hp; use(g.u, '우리 이거 교환할까요?'); ok(g.as[0].hp < h0 && g.as[0].st.endure && g.as[0].st['우리 이거 교환할까요?']?.atk > 0, '강준식: HP -5% · ATK/DEF +10% · 불사'); }
{ R = 0.5; const g = fresh(NC('김승은'), [M, F, M], 1); use(g.u, '논리적으로 이게 맞거든?'); ok(g.B.field.length === 0, '김승은: 처치하면 다음 적에게 계속'); }
{ R = 0.5; const g = fresh(NC('김한선'), [M], 99999, [F, M]); g.as[0].hp = 10; use(g.u, '제가 꼭 해야 하는 거죠?'); ok(g.as[0].hp >= Math.round(g.as[0].maxHp * 0.8), '김한선: 가장 많이 다친 아군 80% 회복'); }
{ R = 0.5; const g = fresh(NC('김정대')); g.B.raid = true; use(g.u, '이게 말이 되는 겁니까?'); ok(g.fs.every(t => t.hp === t.maxHp), '김정대: 토벌전 무효'); const h = fresh(NC('김정대'), [M], 1000); use(h.u, '이게 말이 되는 겁니까?'); ok(h.fs[0].hp === 800, '김정대: 현재 HP 4/5 (' + h.fs[0].hp + ')'); }
{ R = 0.5; const g = fresh(NC('김혜리')); g.fs.forEach(t => { t.mp = 100; }); turnStart(g.B); ok(g.fs.every(t => t.mp < 100 + t.mpRegen), '김혜리: 상대 턴 시작 MP -5%'); }
{ R = 0; const g = fresh(NC('김혜원')); g.fs[0].cd = { x: 3 }; turnEnd(g.A); turnStart(g.B); ok(g.fs[0].cd.x === 3, '김혜원: 5% 확률로 상대 쿨타임 회복 저지'); turnEnd(g.B); turnStart(g.B); ok(g.fs[0].cd.x === 2, '다음 턴엔 정상'); }
{ R = 0.5; const g = fresh(NC('장준영'), [M, F], 99999, [C('10061')]); g.as[0].level = 10; use(g.as[0], '이거…마셔볼래?'); ok(EV.some(e => e.type === 'passive' && e.name === '제가 힘을 보탭니다.'), '장준영 S1: 아군 스킬 후 추가 기본 공격'); }
{ R = 0.5; const g = fresh('10061', [NC('장준영'), M]); const ev0 = EV.length; use(g.u, '이거…마셔볼래?'); ok(EV.slice(ev0).some(e => e.type === 'passive' && e.name === '저들은 후회할 것입니다.'), '장준영 S2: 적 스킬 후 반격성 기본 공격'); }
{ R = 0.5; const g = fresh(NC('이찬주'), []); const b = placeUnit(g.B, C('10061'), makeUnit); b.level = 10; refreshAll(g.B); TURN.p = g.B; use(b, '이거…마셔볼래?'); ok(b.st.burn, '이찬주: 피격 시 공격자 화상'); }
{ R = 0; const g = fresh(NC('김혜진'), []); const b = placeUnit(g.B, C('10061'), makeUnit); b.level = 10; refreshAll(g.B); TURN.p = g.B; use(b, '이거…마셔볼래?'); ok(b.st.freeze, '김혜진: 피격 시 40% 공격자 동결'); }
{ R = 0.5; const g = fresh(NC('김현지')); addStatus(g.fs[0], 'freeze', 1, {}, 'freeze'); refreshAll(g.B); ok(evadeChance(g.fs[0]) === 0 && evadeChance(g.fs[1]) > 0, '김현지: 동결된 적 회피 0'); ok(g.fs[0].card.DEF < g.fs[1].card.DEF * 1.0 || g.fs[0].card.DEF < g.fs[0].raw.DEF, '김현지: 동결된 적 DEF 하락'); }
{ const g = fresh(NC('임철영')); ok(accDown(g.fs[0]) === 0.05 && accDown(g.u) === 0, '임철영 맹수의 표식: 적 명중 -5%'); }
{ R = 0.5; const g = fresh(NC('김도현')); const e0 = evadeChance(g.fs[0]); use(g.u, 'THE FOOL'); ok(evadeChance(g.fs[0]) < e0 || e0 === 0, 'THE FOOL: 회피 -40%'); }
{ R = 0.5; const lo = pool.find(c => (c.cost || 0) <= 45 && c.HP > 0), hi = pool.find(c => (c.cost || 0) > 45 && c.HP > 0); const g = fresh(NC('김도현'), [lo, hi]); use(g.u, 'THE HERMIT'); ok(!g.B.field.includes(g.fs[0]) && g.B.field.includes(g.fs[1]), 'THE HERMIT: 코스트 45 이하 즉사'); }
{ R = 0.5; const g = fresh(NC('유택근'), [M], 99999, [F]); g.as[0].hp = 100; use(g.u, '모두들 힘내주세요.'); ok(g.as[0].hp > 100, '유택근: 준 피해만큼 아군 회복'); }
{ R = 0.5; const g = fresh(NC('한세진'), [M], 99999, [F]); use(g.u, '활기찬 아침에는 진군입니다!'); ok(g.as[0].st['활기찬 아침에는 진군입니다!']?.crit === 0.05, '한세진 S1: 치명타 +5%');
  addStatus(g.as[0], 'para', 3, {}, 'para'); use(g.u, '밤에도 활기찬 우리는 승리합니다!'); turnStart(g.A); ok(!g.as[0].st.para, '한세진 S2: 매 턴 디버프 1개 해제'); }
{ R = 0.5; const g = fresh(NC('경규리')); turnStart(g.A); ok(dmgs(g.fs).every(x => x > 0), '경규리: 턴 시작 적 전체 5%'); }
{ const g = fresh(NC('장은비'), [M], 99999, [{ ...F, name: '장호' }]); const r = redirectAttack(g.fs[0], g.as[0]); ok(r.target === g.u && r.ratio === 0.7, '장은비: 장호 대신 맞기 (피해 70%)'); }

// ---- AI: 버프·회복·도발 스킬도 쓴다 ----
{ R = 0.5; const g = fresh('10062'); ok(aiSkillScores(g.u, { noSave: true }).some(([s]) => s.name === '우습네요'), 'AI 후보: 우습네요'); }
{ R = 0.5; const g = fresh('10256', [M], 99999, [F]); ok(aiSkillScores(g.u, { noSave: true }).some(([s]) => s.name === '촉촉한가요?'), 'AI 후보: 촉촉한가요?'); }

// ---- 맞는 순간 연출 이벤트 ----
{ R = 0; const g = fresh('10061', [M], 99999, []); EV = []; addStatus(g.u, 'para', 2, {}, 'para');
  const st = EV.filter(e => e.type === 'status'); ok(st.length === 1 && 'atk' in st[0], 'status 이벤트에 atk·def 실림'); }
{ R = 0.5; const g = fresh(NC('오효정'), [M], 99999, [F]); addStatus(g.as[0], 'para', 2, {}, 'para'); EV = []; use(g.u, '여러분~ 제가 해결해 볼게요!'); ok(EV.some(e => e.type === 'fx' && e.fx === 'cleanse' && e.unit === g.as[0]) && !g.as[0].st.para, '디버프 해제 → fx cleanse'); }
{ R = 0.5; const g = fresh(NC('장호'), [M]); addStatus(g.fs[0], 'immune', 2, {}, 'immune'); EV = []; use(g.u, '내가...당신에게 질 것 같아?'); ok(EV.some(e => e.type === 'fx' && e.fx === 'strip'), '버프 제거 → fx strip'); }

// ---- 피니시 스타일 ----
ok(['poison', 'bubble', 'pistol', 'shotgun', 'explode'].every(k => KILL_FX_MS[k] > 0), '새 피니시 5종 등록');
{ const id = Object.keys(KILL_FX_SKILL).find(k => KILL_FX_SKILL[k].includes('pistol')); const i = KILL_FX_SKILL[id].indexOf('pistol'); const sk = SK[id];
  ok(skillKillKind({ card: { id }, sk }, sk[i]) === 'pistol', '스킬별 피니시: ' + id + ' S' + (i + 1) + ' pistol'); }
ok(KILL_FX_SKILL['10532']?.includes('explode'), '10532 expolde → explode');

// ---- 스테이징 SQL (엔진 해시·해금) 최신인지 ----
{ let e = null; try { execSync('python3 tools/build_skills1214_sql.py --check', { cwd: new URL('..', import.meta.url), stdio: 'pipe' }); } catch (x) { e = String(x.stderr || x); } ok(!e, 'skills1214_staging.sql 최신 ' + (e || '')); }

if (fails) { console.log(fails + ' FAIL'); process.exit(1); } else console.log('all ok');
