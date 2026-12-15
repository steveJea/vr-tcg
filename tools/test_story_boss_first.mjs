// 스토리 보스 페이즈: 보스 카드가 enemies.ids 맨 앞이어야 함.
// 화면(js/story.js)은 보스를 맨 앞으로 옮겨 싸우고, 서버 재계산(story-direct-verify-v7)은 ids 순서 그대로 싸운다.
// 순서가 다르면 불사·보스 표시가 다른 카드에 붙어 '전투 기록이 맞지 않아요'(5-10)가 난다.
import assert from 'node:assert/strict';
import fs from 'node:fs'; import vm from 'node:vm';
const root = new URL('../', import.meta.url).pathname;
const html = fs.readFileSync(root + 'index.html', 'utf8'); const ctx = vm.createContext({ window: {} });
for (const m of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) vm.runInContext(fs.readFileSync(root + m[1], 'utf8'), ctx, { filename: m[1] });
const bad = []; let n = 0;
for (const b of ctx.window.STORY_DATA.chapters) {
  const variants = [['', b], ...Object.entries(b.byStarter || b.byRoute || {}).map(([k, o]) => [k, { ...b, ...o, phases: b.phases.map(p => ({ ...p, ...o.phases?.[p.no] })) }])];
  for (const [v, ch] of variants) for (const ph of ch.phases) {
    if (ph.type !== 'boss' || !ph.enemies?.ids) continue;
    n++;
    const ids = ph.enemies.ids.map(String);
    const at = ph.bossId != null ? ids.indexOf(String(ph.bossId)) : -1;
    if (at !== 0) bad.push(ch.id + '-' + ph.no + (v ? '(' + v + ')' : '') + ' bossId=' + ph.bossId + ' at=' + at);
  }
}
assert.ok(n > 0);
assert.deepEqual(bad, [], 'boss must be first in enemies.ids: ' + bad.join(', '));
console.log('story boss-first ok (' + n + ' boss phases)');
