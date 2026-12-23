import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const js = await readFile(new URL('../js/rt-pvp.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../css/pvp.css', import.meta.url), 'utf8');
// 드래프트 카드에 등급 클래스(g-*) 부여 + LR 매핑
assert.match(js, /class="rt-dr-card g-\$\{gc\} \$\{picked/);
assert.match(js, /'LEGENDARY RARE': 'lr'/);
// 등급 테두리 색 = 기존 .rar-* 색
for (const [g, c] of [['n', '#9ca3af'], ['r', '#84cc16'], ['hr', '#3b82f6'], ['sr', '#a855f7'], ['ur', '#eab308'], ['mr', '#ef4444']]) {
  assert.ok(css.includes(`.rt-dr-card.g-${g}{--rc:${c}`), `등급 테두리 ${g}`);
}
assert.match(css, /\.rt-dr-card\.g-lr\{[^}]*border-box/);
// 선택 가능·픽 상태가 등급 테두리 색을 덮어쓰지 않음
assert.doesNotMatch(css, /\.rt-dr-card\.pickable\{[^}]*border-color/);
assert.doesNotMatch(css, /\.rt-dr-card\.pickable:hover\{[^}]*border-color/);
assert.doesNotMatch(css, /\.rt-dr-card\.picked-(me|opp)\{[^}]*border-color/);
assert.match(css, /\.rt-dr-card\.picked-me::after\{box-shadow:inset/);
assert.match(css, /\.rt-dr-card\.picked-opp::after\{box-shadow:inset/);
console.log('PASS rt-pvp draft grade border');
