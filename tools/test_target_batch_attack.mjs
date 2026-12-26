// 수동 일괄공격 우선 타깃: 실제 규칙(rules.js)·화면 전투 제어(battle-view-controls.js)·엔진(pvp-core)으로 검증
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { batchAttackReady, nextBatchAttack, batchTarget } from '../js/battle-view-controls.js';
import { parseCSV, setCardPool, attackTargets, autoTarget, canTarget } from '../js/rules.js';
import { setSkillData } from '../js/skills.js';
import { snapCard, manualMatch } from '../js/pvp-core.js';

const pool = parseCSV(fs.readFileSync('data/cards.csv', 'utf8'));
setCardPool(pool); setSkillData(JSON.parse(fs.readFileSync('data/skills.json')), JSON.parse(fs.readFileSync('data/combos.json')));
const byId = id => pool.find(c => String(c.id) === String(id));
const hr = pool.filter(c => ['NORMAL', 'RARE', 'HIGH RARE'].includes(c.grade));
const strong = hr.slice().sort((a, b) => b.ATK - a.ATK).slice(0, 6);
const weak = hr.filter(c => c.grade === 'NORMAL').sort((a, b) => a.ATK - b.ATK).slice(0, 2);
const toCards = deck => deck.map(o => snapCard(o, byId));
const foes = hr.slice().sort((a, b) => a.ATK - b.ATK).slice(0, 6);

function setup() {
  const st = manualMatch(toCards(strong), toCards(foes), 37, null, { boss: true, view: true });
  const x = st.next().value, { A, B, A0, B0 } = x;
  A.turnsTaken = 3;
  for (const u of A0) u.canAttack = true;
  return { st, A, B, A0, B0 };
}
const idx = (B0, u) => B0.indexOf(u);

// 1) 적 카드 지정: 본진 개방(적 필드 ≤3)이어도 지정 카드 우선
{
  const { A, B, A0, B0 } = setup();
  const atk = A0[1];
  B.field = B0.slice(1, 4);
  assert.equal(attackTargets(A, B, atk).hero, true, '본진 개방 상태');
  assert.equal(autoTarget(atk, A, B), null, '기존: 본진 공격');
  const foe = B.field[2];
  assert.equal(batchTarget(atk, A, B, { type: 'unit', uid: foe.uid }), foe);
  const view = { batch: [atk], A0, B0 };
  assert.deepEqual(nextBatchAttack(view, A, B, { type: 'unit', uid: foe.uid }), { k: 'atk', i: A0.indexOf(atk), t: idx(B0, foe) });
  // 지정 없음: 기존 그대로
  assert.deepEqual(nextBatchAttack({ batch: [atk], A0, B0 }, A, B), { k: 'atk', i: A0.indexOf(atk), t: -1 });
  console.log('PASS 적 카드 지정 시 본진 개방이어도 지정 카드 우선');
}

// 2) 본진 지정: 조건 충족이면 본진, 4장 이상이면 미작동(기존대로 카드)
{
  const { A, B, A0, B0 } = setup();
  const atk = A0[1];
  B.field = B0.slice(1, 3);
  assert.equal(batchTarget(atk, A, B, { type: 'base' }), null);
  B.field = B0.slice(1, 5);
  assert.equal(attackTargets(A, B, atk).hero, false);
  const t = batchTarget(atk, A, B, { type: 'base' });
  assert(t && t !== null && B.field.includes(t), '4장이면 본진 지정 미작동');
  assert.equal(t, autoTarget(atk, A, B));
  // 첫 2턴 본진 잠금도 동일
  B.field = B0.slice(1, 3); A.turnsTaken = 2;
  assert.equal(batchTarget(atk, A, B, { type: 'base' }), autoTarget(atk, A, B));
  console.log('PASS 본진 지정: 조건 충족 시 본진, 미충족 시 기존 로직');
}

// 3) 도발 / 도발당함 제약 준수
{
  const { A, B, A0, B0 } = setup();
  const atk = A0[1];
  B.field = B0.slice(1, 4);
  const [f0, f1, f2] = B.field;
  f0.skills = [...(f0.skills || []), 'taunt'];
  assert(attackTargets(A, B, atk).units.includes(f0));
  assert.equal(canTarget(A, B, f2, atk), false, '도발 카드가 있으면 다른 카드 공격 불가');
  assert.equal(batchTarget(atk, A, B, { type: 'unit', uid: f2.uid }), autoTarget(atk, A, B));
  assert.equal(batchTarget(atk, A, B, { type: 'unit', uid: f0.uid }), f0);
  f0.skills = f0.skills.filter(k => k !== 'taunt');
  atk.st.provoked = { by: f1 };
  assert.equal(batchTarget(atk, A, B, { type: 'unit', uid: f2.uid }), f1, '도발당함: 도발한 카드만');
  assert.equal(batchTarget(atk, A, B, { type: 'base' }), f1, '도발당함: 본진 지정도 무시');
  console.log('PASS 도발·도발당함 제약 준수');
}

// 4) 상태이상: 기절 등은 canAttack=false → 일괄공격에서 제외
{
  const { A, B, A0, B0 } = setup();
  B.field = B0.slice(1, 3);
  const atk = A0[1]; atk.canAttack = false;
  assert.equal(nextBatchAttack({ batch: [atk], A0, B0 }, A, B, { type: 'unit', uid: B.field[1].uid }), null);
  console.log('PASS 공격 불가 상태 카드는 일괄공격에서 제외');
}

// 5) 남성유혹(maleLure): 대상 선택은 그대로, 실제 해결(resolveAttack)에서 유도 유지
{
  const game = fs.readFileSync('js/game.js', 'utf8');
  assert(game.includes("await attack('me', u, t, true);"), '일괄공격은 기존 attack() 경로 사용');
  const rules = fs.readFileSync('js/rules.js', 'utf8');
  assert(/const lure = maleLure\(unit, opp\);[^\n]*\n\s*if \(lure && lure !== target\) target = lure;/.test(rules), 'maleLure 유도 유지');
  console.log('PASS 남성유혹은 resolveAttack 기존 규칙 유지');
}

// 6) 도중 사망 fallback: 지정 카드가 죽으면 남은 공격은 autoTarget
{
  const { A, B, A0, B0 } = setup();
  B.field = B0.slice(1, 4);
  const foe = B.field[2];
  const focus = { type: 'unit', uid: foe.uid };
  const view = { batch: [A0[1], A0[2]], A0, B0 };
  const first = nextBatchAttack(view, A, B, focus);
  assert.equal(first.t, idx(B0, foe));
  A0[1].canAttack = false;
  foe.hp = 0; B.field = B.field.filter(u => u !== foe);   // 지정 카드 사망
  const second = nextBatchAttack(view, A, B, focus);
  const exp = autoTarget(A0[2], A, B);
  assert.deepEqual(second, { k: 'atk', i: A0.indexOf(A0[2]), t: exp === null ? -1 : idx(B0, exp) });
  console.log('PASS 지정 타깃 사망 시 남은 카드 autoTarget fallback');
}

// 7) AUTO 자동전투에서는 지정 타깃 미적용
{
  const { A, B, A0, B0 } = setup();
  B.field = B0.slice(1, 4);
  const foe = B.field[2];
  const r = nextBatchAttack({ batch: [A0[1]], A0, B0, auto: true }, A, B, { type: 'unit', uid: foe.uid });
  assert.equal(r.t, -1, 'AUTO면 기존대로 본진');
  const game = fs.readFileSync('js/game.js', 'utf8');
  assert(game.includes('const inp = V.auto ? { k: \'auto\' } : fromBatch()'), '화면 전투 AUTO는 엔진 auto 행동');
  assert(game.includes('manualBatchFocus()'), '수동 일괄공격에만 지정 타깃 전달');
  console.log('PASS AUTO에서는 지정 타깃 미적용');
}

// 8) 클릭 UX 배선: 아군 선택 시 단일 공격 우선, 롱프레스 가드, 상대 턴 상세
{
  const game = fs.readFileSync('js/game.js', 'utf8');
  const click = game.slice(game.indexOf('function onUnitClick('), game.indexOf('function onHeroClick('));
  const single = click.indexOf('if (a?.canAttack) { attack(\'me\', a, u); return; }');
  const focus = click.indexOf('toggleBatchFocus({ type: \'unit\', uid: u.uid })');
  assert(single > 0 && focus > single, '아군 선택 상태의 단일 공격이 타깃 지정보다 먼저');
  assert(click.includes('if (myTurn && selected == null && !batchAutoNow())'), '내 턴·아군 미선택에서만 지정');
  assert(click.includes('showDetail(u.card, { hp: u.hp, view: u });'), '상대 턴은 기존 상세 보기');
  assert(game.includes("if (who === 'ai' && lpTook())"), '롱프레스 뒤 click 무시');
  assert(game.includes("bindEnemyLongPress(el, u)"));
  assert(!/batch-focus[^\n]*textContent/.test(game), '설명 문구 없음');
  console.log('PASS 단일 공격 비충돌·롱프레스 가드·상대 턴 상세 배선');
}
