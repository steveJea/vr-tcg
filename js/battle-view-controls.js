// Presentation-only controls. Use the exact shared targeting rules; null means
// a legal base attack, while undefined means there is no legal target.
import { autoTarget, canTarget } from './rules.js';
export const batchAttackReady = (me, opp) => me.field.some(u => u.hp > 0 && u.canAttack && autoTarget(u, me, opp) !== undefined);
export function nextBatchAttack(view, me, opp, focus = null) {
  while (view.batch?.length) {
    const u = view.batch.shift();
    if (!me.field.includes(u) || !u.canAttack || u.hp <= 0) continue;
    const target = focus && !view.auto ? batchTarget(u, me, opp, focus) : autoTarget(u, me, opp);   // AUTO 중엔 지정 타깃 미적용
    if (target === undefined) continue;
    const i = view.A0.indexOf(u), t = target === null ? -1 : view.B0.indexOf(target);
    if (i >= 0 && (target === null || t >= 0)) return { k: 'atk', i, t };
  }
  return null;
}

/** 수동 일괄공격 우선 타깃: focus = { type: 'unit', uid } | { type: 'base' } | null.
 *  지정 타깃을 이 공격자가 칠 수 있으면(현행 canTarget 규칙) 그 대상, 아니면 기존 autoTarget. */
export function batchTarget(u, me, opp, focus) {
  if (focus?.type === 'base' && !opp.noBase && canTarget(me, opp, null, u)) return null;
  if (focus?.type === 'unit') {
    const t = opp.field.find(x => String(x.uid) === String(focus.uid) && x.hp > 0 && !x.undying);
    if (t && canTarget(me, opp, t, u)) return t;
  }
  return autoTarget(u, me, opp);
}
