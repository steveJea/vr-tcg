// 챕터 0 전투 전 대사: 기기에 남은 '본 표시'로 건너뛰지 않고, 본 표시는 계정별 키를 쓴다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/story.js', import.meta.url), 'utf8');
const m = /const PS_KEY = [^\n]+\n\s*function phaseSeen\(ch, ph\) \{[\s\S]*?\n  \}/.exec(src);
assert(m, 'PS_KEY/phaseSeen not found');
assert(/user\(\)\?\.id/.test(m[0].split('\n')[0]), 'PS_KEY must include the user id');
assert(!/vr-story-phseen-\$/.test(src), 'old account-less key must be gone');
const store = new Map();
const mk = (user, cleared) => new Function('localStorage', 'user', 'save', 'clearedOf', `${m[0]}; return { PS_KEY, phaseSeen };`)(
  { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, () => user, { starter: null }, () => cleared);
const ch0 = { id: 0, tutorial: true }, ch5 = { id: 5 }, ph = { no: 2 };
let t = mk({ id: 'A' }, []);
store.set(t.PS_KEY(ch0, ph), '1'); store.set(t.PS_KEY(ch5, ph), '1');
assert.equal(t.phaseSeen(ch0, ph), false, 'ch0 uncleared phase always shows dialogue');
assert.equal(t.phaseSeen(ch5, ph), true, 'normal chapter keeps seen flag');
assert.equal(mk({ id: 'B' }, []).phaseSeen(ch5, ph), false, 'another account does not inherit seen flag');
assert.equal(mk({ id: 'A' }, [2]).phaseSeen(ch0, ph), true, 'cleared phase skips');
console.log('ok test_ch0_story_seen');
