import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const js = await readFile(new URL('../js/rt-pvp.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../css/pvp.css', import.meta.url), 'utf8');
// 보유 카드 그리드 + 선택 덱 바에 등급 클래스(g-*) 부여
assert.match(js, /class="rt-own-card g-\$\{gc\} \$\{picked/);
assert.match(js, /class="rt-sel-th g-\$\{GRADE_CLS\[c\.grade\] \|\| 'n'\}"/);
// 등급 테두리 색 = 기존 .rar-* 색 (드래프트와 동일)
for (const [g, c] of [['n', '#9ca3af'], ['r', '#84cc16'], ['hr', '#3b82f6'], ['sr', '#a855f7'], ['ur', '#eab308'], ['mr', '#ef4444']]) {
  assert.ok(css.includes(`.rt-own-card.g-${g},.rt-sel-th.g-${g}{--rc:${c}`), `등급 테두리 ${g}`);
}
assert.match(css, /\.rt-own-card\.g-lr,\.rt-sel-th\.g-lr\{[^}]*border-box/);
// 선택(.on) 상태가 등급 테두리 색을 덮어쓰지 않음
assert.doesNotMatch(css, /\.rt-own-card\.on\{[^}]*border-color/);
assert.match(css, /\.rt-own-card\.on\{box-shadow:inset/);
assert.match(css, /\.rt-own-card\.on::after\{content:'✓'/);
// 스크롤 유지(PR #954)·중복 제거 유지
assert.match(js, /keepScroll/);
assert.match(js, /dedupeOwned\(state\.owned\)/);
console.log('PASS rt-pvp deck grade border');
