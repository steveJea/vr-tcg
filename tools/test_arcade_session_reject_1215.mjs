// 서버가 거절(422)한 미전송 결과가 새 아케이드 시작을 막지 않는지: node tools/test_arcade_session_reject_1215.mjs
import assert from 'node:assert/strict';
const store = new Map();
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const calls = [];
const ok = r => ({ data: { ok: true, ...r }, error: null });
const invoke = async (_n, { body }) => {
  calls.push(body.op);
  if (body.op === 'finish') return { data: null, error: { message: 'x', context: { json: async () => ({ error: 'illegal or incomplete battle actions', detail: 'incomplete arcade transcript', trace: 't1' }) } } };
  if (body.op === 'forfeit') return ok({ status: 'settled', result: { result: 'lose', reason: 'forfeit', damage: 0, skills: 0, turns: 0 } });
  if (body.op === 'start') return ok({ id: '9', seed: 1, options: body.options, status: 'active' });
  return ok({});
};
globalThis.window = { VRCloud: { user: { id: 'u1' }, sb: { functions: { invoke } } } };
const { startArcadeVerified, finishArcadeVerified, arcadeUserError } = await import('../js/arcade-session.js');
// 1) 거절된 finish 가 저장된 상태
const s0 = await startArcadeVerified({ grades: null, turns: 40, clearFirst: false });
await assert.rejects(finishArcadeVerified(s0, [{ k: 'end' }]), /illegal or incomplete/);
assert.ok(JSON.parse(store.get('vrArcade.pendingV5:u1')).body.op === 'finish');
calls.length = 0;
// 2) 새로 시작: 거절된 기록은 포기 처리되고 새 세션이 열려야 함
const s1 = await startArcadeVerified({ grades: null, turns: 40, clearFirst: false });
assert.equal(s1.id, '9'); assert.deepEqual(calls.slice(-2), ['forfeit', 'start']); assert.ok(calls.includes('finish'));
// 3) 영어 오류는 화면에 그대로 나가지 않음
assert.ok(!/[a-z]/i.test(arcadeUserError(new Error('illegal or incomplete battle actions'))));
assert.ok(!/[a-z]/i.test(arcadeUserError(new Error('something odd'))));
console.log('ok   arcade-session 거절 기록 정리 + 한국어 메시지');
