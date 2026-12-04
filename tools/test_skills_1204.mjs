// 2026-12-04 스킬 시트 수정 (김수진·이수영·하승진·임예리·이진경·임규리·김진호·조윤이·인창수) 검사: node tools/test_skills_1204.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'node:module';
import { setSkillData, setEmitter, setRng, initPlayers, placeUnit, turnStart, turnEnd, refreshAll, useSkill, TURN, aiSkillScores } from '../js/skills.js';
import { parseCSV, makeUnit, setCardPool } from '../js/rules.js';
const rd = f => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
const cards = parseCSV(rd('cards.csv')), pool = [...cards, ...parseCSV(rd('npc_cards.csv'))];
const SK = JSON.parse(rd('skills.json'));
setCardPool(pool); setSkillData(SK, JSON.parse(rd('combos.json'))); setEmitter(() => {});
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const C = id => pool.find(c => String(c.id) === String(id));
const sk = (id, name) => SK[id].find(s => s.name === name);
let R = 0; setRng(() => R);
const M = pool.find(c => c.gender === 'MALE' && c.HP > 0 && c.class !== 'LIGHT'), F = pool.find(c => c.gender === 'FEMALE' && c.HP > 0 && c.class !== 'LIGHT');
function fresh(id, foes = [M, F], hp = 99999) {
  const A = { name: 'A', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 }, B = { name: 'B', hp: 9999, maxHp: 9999, field: [], hand: [], deck: [], grave: [], mana: 0 };
  initPlayers(A, B, A); TURN.p = A;
  const u = placeUnit(A, C(id), makeUnit); u.level = 10; u.mp = 999; u.canAttack = true;
  const fs = foes.map(c => placeUnit(B, { ...c, HP: hp }, makeUnit)); refreshAll(A); refreshAll(B);
  return { A, B, u, fs };
}
const use = (u, id, name) => { u.canAttack = true; u.mp = 999; u.cd = {}; return useSkill(u, sk(id, name)); };
const dmgs = fs => fs.map(t => t.maxHp - t.hp);

// 시트와 스킬 데이터 일치 (모드·MP·쿨타임)
const shape = (id, i) => { const s = SK[id][i]; return `${s.mode}/${s.mp}/${s.cooldown}/${s.unlock}`; };
ok(shape('10525', 2) === 'active/60/5/7' && shape('10525', 0) === 'active/40/3/2' && shape('10525', 1) === 'active/50/4/5', '김수진 3스킬 전부 액티브 (S3 MP 60·쿨 5)');
ok(sk('10435', '힘들면...죽어').target === '적 전체' && sk('10525', '하지만 넌 안 될 거야').target === '적 전체', '하승진 S3·김수진 S3 대상 적 전체');
ok(SK['10322'][2].duration === 99, '임규리 천사의 절규 지속 99 (배틀 종료까지)');
ok(sk('10383', '다 괜찮아').desc.includes('배틀 레벨'), '조윤이 다 괜찮아: 배틀 레벨');
ok(sk('10528', '범이 내려온다!').desc.includes('100% 확률로 화상'), '김진호 설명 시트와 동일');
ok(cards.find(c => c.id === '10525').power === 74366, '김수진 POWER 74366 (액티브 3)');

// 이수영 면역 겹침: 같은 2턴, 더 길어지지 않음
{ const g = fresh('10522', []); use(g.u, '10522', '우리 만난 적 있죠?'); const t = g.u.st.immune.t; use(g.u, '10522', '다음에 또 볼까요?'); ok(g.u.st.immune.t === t && t <= 3, `면역 겹쳐도 지속 그대로 (${t})`); }

// 임예리 패시브: 매 턴 시작 시 적 전체 10% 타격, 준 피해만큼 임예리 회복
{ const g = fresh('10324'); g.u.hp = Math.round(g.u.maxHp * 0.5); const h0 = g.u.hp; turnStart(g.A);
  const d = dmgs(g.fs); ok(d.every(x => x > 0) && g.u.hp > h0 && g.u.hp - h0 <= d.reduce((a, b) => a + b, 0), `지옥 교향곡: 적 전체 타격 ${d.join('/')} · 임예리 회복 +${g.u.hp - h0}`);
  const before = dmgs(g.fs); turnStart(g.B); ok(JSON.stringify(dmgs(g.fs)) === JSON.stringify(before), '상대 턴 시작에는 발동하지 않음 (한 턴에 한 번)'); turnStart(g.A); ok(dmgs(g.fs).every((x, i) => x > before[i]), '다음 내 턴에 다시 발동'); }

// 이진경 패시브: 적 전체 10% 타격, 처치 1명마다 모든 스킬 쿨타임 -1
{ const g = fresh('10312'); g.u.cd = { 'My Black Sun': 5, 'Esoteric Method': 6 }; turnStart(g.A); ok(dmgs(g.fs).every(x => x > 0) && g.u.cd['My Black Sun'] === 4, 'SATAN: 적 전체 타격 · 처치 없으면 일반 쿨타임 감소(-1)만'); }
{ const g = fresh('10312'); g.fs[0].hp = 1; g.fs[1].hp = 1; g.u.cd = { 'My Black Sun': 5, 'Esoteric Method': 6 }; turnStart(g.A); ok(g.B.field.length === 0 && g.u.cd['My Black Sun'] === 2 && g.u.cd['Esoteric Method'] === 3, `SATAN: 2명 처치 → 일반 -1 에 더해 모든 스킬 쿨타임 -2 (${JSON.stringify(g.u.cd)})`); }
{ const g = fresh('10312'); use(g.u, '10312', 'My Black Sun'); ok(dmgs(g.fs).every(x => x > 0) && g.fs.every(t => t.st.disrupt), 'My Black Sun: 10%×2 타격 + 50% 교란'); }
{ const g = fresh('10312'); use(g.u, '10312', 'Esoteric Method'); ok(dmgs(g.fs).every(x => x > 0) && g.fs.every(t => t.st.poison?.pct === 0.15), 'Esoteric Method: 15%×2 타격 + 중독 (최대 HP 15%)'); }

// 인창수: 남성 추가 피해 · 출혈 20% 1턴
{ R = 0.5; const M2 = pool.find(c => c.gender === 'MALE' && c.id !== M.id && c.HP > 0 && c.class !== 'LIGHT');
  const g = fresh('10321', [{ ...M, ATK: 1, DEF: 0 }, { ...F, ATK: 1, DEF: 0 }]); const a = fresh('10321', [{ ...F, DEF: 0 }, { ...F, DEF: 0 }]); use(g.u, '10321', '피를 부른다');
  ok(g.fs[0].maxHp - g.fs[0].hp > 0 && g.fs[1].maxHp - g.fs[1].hp > 0, '피를 부른다: 적 전체 타격'); R = 0; const b = fresh('10321'); use(b.u, '10321', '심장이 뛴다'); ok(b.fs.every(t => t.st.bleed?.t === 1), '심장이 뛴다: 20% 확률 출혈 1턴 (R=0 이면 전원)'); R = 0.99; const c = fresh('10321'); use(c.u, '10321', '피를 부른다'); ok(c.fs.every(t => !t.st.bleed), '확률 실패 시 출혈 없음'); }

// 김수진: 옛 패시브 흔적 없음 (남성 DEF 누적·HP 5% 손실 없음)
{ R = 0.99; const g = fresh('10525'); turnStart(g.B); turnStart(g.B); ok(g.fs.every(t => t.hp === t.maxHp), '김수진 필드에 있어도 상대 턴 시작 피해 없음 (패시브 삭제)'); }
// AI 점수: 새 액티브도 후보에 오름
{ R = 0.5; const g = fresh('10525'); const sc = aiSkillScores(g.u, { noSave: true }).map(([s]) => s.name); ok(sc.includes('하지만 넌 안 될 거야'), 'AI 후보: 하지만 넌 안 될 거야'); }

// ---- 엔진 해시 SQL (PGlite): 직전 값(12/2 나이·균열 토벌 후)과 11/27 값 어디서든 새 값으로, 2번 실행해도 안전, 스테이징 아니면 거부 ----
{
  const require = createRequire(import.meta.url);
  let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch { console.log('SKIP SQL: pglite 없음'); PGlite = null; }
  if (PGlite) {
    delete globalThis.window;
    const sql = readFileSync(new URL('../supabase/skills1204_hash_staging.sql', import.meta.url), 'utf8'), chk = readFileSync(new URL('../supabase/skills1204_hash_check_staging.sql', import.meta.url), 'utf8');
    const local = q => q.replaceAll("'7703759698107299042'", '(select system_identifier::text from pg_catalog.pg_control_system())');
    const pol = ['pvp_policy_v3', 'guildbattle_policy_v4', 'arcade_policy_v5', 'battle_replay_policy_v6', 'battle_replay_policy_v7'];
    for (const [label, start] of [['12/2 직후(나이·균열 토벌)', ['0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31', '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e', '470e744e0c059ddc5f44ee9a9d836c83940821f71949940caa57038a485bc9bb', '99388503fd688bf0a934589f4eae863afa5f3af47d40a23348901abe8fc831fb', '5ccec27dbb623794c3704060570dd3ed9d1874a9cfcbaf07dec3bae5e47c5762']],
      ['11/27 직후', ['a9ef1cec45b2265fa3bbfb579ab118a60b5dd1b618148678c04365ba38a39bad', '57745a856afd077a7c7db0b3c1a34a595d85c9ecc897b3114168b5db94a2e0f2', 'f9047535d8e8386709880a0de85927260ee7f9ce8b1bfb67d254133647bd2fe3', 'ef13382e57b896fbe5cf059363050ab1d421cc33998da9b7ecdceff3aae3b3da', 'e6a705517d64b6a01bfa8cf3a0ce137bf20cf8b7b1402e86f04be22ba375bb11']]]) {
      const db = new PGlite();
      await db.exec(pol.map((t, i) => `create table public.${t} (singleton boolean primary key default true, engine_hash text not null); insert into public.${t} values (true, '${start[i]}');`).join('\n'));
      await db.exec(local(sql)); await db.exec(local(sql));
      ok((await db.query(chk.replaceAll("'7703759698107299042'", "(select system_identifier::text from pg_catalog.pg_control_system())"))).rows[0].ok === true, `해시 SQL: ${label} → 새 해시 (2번 실행 후 확인 ok=true)`);
    }
    const db = new PGlite(); await db.exec(pol.map(t => `create table public.${t} (singleton boolean primary key default true, engine_hash text not null); insert into public.${t} values (true, 'zz');`).join('\n'));
    try { await db.exec(sql); ok(false, '가드'); } catch (e) { ok(/STOP: skills 1204/.test(String(e.message || e)), '해시 SQL 가드: 스테이징 아니면 거부'); await db.exec('rollback'); }
    try { await db.exec(local(sql)); ok(false, '낯선 해시'); } catch (e) { ok(/STOP: 엔진 해시/.test(String(e.message || e)), '낯선 해시면 STOP'); }
  }
}
console.log(fails ? `\n${fails} FAIL` : '\nALL OK'); process.exitCode = fails ? 1 : 0;
