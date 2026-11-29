// 메인 BGM 제스처 언락: 실패해도 리스너를 버리지 않고, hold 중에도 유지, 소리 OFF 는 시도하지 않음.
// 백그라운드(탭 숨김·pagehide)에서는 재생을 막고, 복귀 때 설정이 켜져 있으면 다시 시도.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../js/main-screen.js', import.meta.url), 'utf8');
assert.match(src, /const tryPlay = /);
assert.match(src, /visibilitychange/);
assert.match(src, /touchstart/);
assert.match(src, /pointerdown/);
assert.doesNotMatch(src, /removeEventListener\('pointerdown'/);
assert.doesNotMatch(src, /const first = \(\) => \{ play\(\); removeEventListener/);
assert.match(src, /if \(!soundOn \|\| held \|\| jingleA \|\| pageHidden\) return Promise\.resolve\(false\)/);
assert.match(src, /held \? stop\(\) : play\(\)/);
assert.match(src, /soundOn \? play\(\) : stop\(\)/);
assert.match(src, /addEventListener\('pagehide'/);
assert.match(src, /addEventListener\('pageshow'/);
assert.match(src, /setHidden\(document\.hidden\)/);
assert.match(src, /ytCmd\('pauseVideo'\)/);
assert.match(src, /HTMLMediaElement\.prototype\.play/);
assert.doesNotMatch(src, /addEventListener\('blur'/);
console.log('ALL OK');
