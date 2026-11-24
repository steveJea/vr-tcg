// 우편 뱃지(mail_unread) 호출 줄이기: 15초 캐시 · 동시 호출 1번 · force · 계정 바뀌면 다시
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/gear.js', import.meta.url), 'utf8');
const a = src.indexOf('  let unread = null,'), b = src.indexOf('unreadP = p; return p;\n  }', a);
assert.ok(a > 0 && b > a, 'refreshUnread block');
const block = src.slice(a, b + 'unreadP = p; return p;\n  }'.length);
const hasAtt = src.match(/const hasAtt = [^\n]+/)[0];
let calls = 0, now = 1e6, events = [], uid = 'u1';
const env = {
  window: { get VRCloud() { return { user: { id: uid } }; } },
  document: { dispatchEvent: e => events.push(e.detail) },
  CustomEvent: class { constructor(t, o) { this.detail = o.detail; } },
  Date: { now: () => now },
  sb: () => ({ rpc: async fn => { assert.equal(fn, 'mail_unread'); calls++; await new Promise(r => setTimeout(r, 5)); return { data: 3, error: null }; } })
};
const f = new Function(...Object.keys(env), `${block}\n${hasAtt}\nreturn { refreshUnread, setUnread, unreadOf };`)(...Object.values(env));
await Promise.all([f.refreshUnread(), f.refreshUnread(), f.refreshUnread()]);
assert.equal(calls, 1, 'concurrent calls share one request');
assert.equal(await f.refreshUnread(), 3); assert.equal(calls, 1, 'cached within 15s');
assert.equal(events.at(-1), 3, 'cached value is still announced to badges');
now += 16000; await f.refreshUnread(); assert.equal(calls, 2, 'refetch after 15s');
await f.refreshUnread(true); assert.equal(calls, 3, 'force refetches');
uid = 'u2'; await f.refreshUnread(); assert.equal(calls, 4, 'account change refetches');
// 목록으로 직접 셈 = 서버 mail_unread 조건 (msg 가 아니거나, 안 읽었거나, 첨부 남음)
const list = [{ kind: 'gear', payload: {} }, { kind: 'msg', read: true, payload: {} }, { kind: 'msg', read: true, payload: { gem: 1 } }, { kind: 'msg', read: false, payload: {} }];
assert.equal(f.unreadOf(list), 3);
f.setUnread(7); assert.equal(await f.refreshUnread(), 7); assert.equal(calls, 4, 'list count is cached');
// 오래된 요청 결과가 force 결과를 덮지 않음
now += 16000; const slow = f.refreshUnread(); f.setUnread(9); assert.equal(await slow, 9);
// 우편함 열 때 mail_list 뒤에 mail_unread 를 또 부르지 않음
assert.doesNotMatch(src, /rpc\('mail_list'\);\s*refreshUnread\(\)/);
console.log('mail unread throttle ok');
