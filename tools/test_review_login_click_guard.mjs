// 심의용 로그인 창(#review-login-ov)은 로그인 전 클릭 차단에서 빠져야 함.
// js/main-menu.js 의 로그인 전 클릭 가드(capture)가 #review-login-ov 안의 클릭을 막으면
// /?review=1 창의 '로그인'·'닫기' 버튼이 먹통이 된다 (2026-12-20 운영 버그).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const menu = await readFile(new URL('../js/main-menu.js', import.meta.url), 'utf8');

// 1) 가드 코드 찾기
const m = menu.match(/document\.addEventListener\('click', e => \{\s*if \(playReady\(\)\) return;\s*if \(e\.target\.closest\('([^']+)'\)\) return;\s*e\.preventDefault\(\);\s*e\.stopPropagation\(\);\s*\}, true\);/);
assert.ok(m, '로그인 전 클릭 가드를 찾지 못함 (구조가 바뀌었으면 이 테스트도 함께 고칠 것)');
const allow = m[1].split(',').map(s => s.trim());
assert.ok(allow.includes('#review-login-ov'), '로그인 전 클릭 가드 허용 목록에 #review-login-ov 가 없음');
for (const sel of ['#intro', '#age-gate-ov', '#consent-ov', '#nick-ov']) assert.ok(allow.includes(sel), '기존 허용 항목 유지: ' + sel);

console.log('review login click guard ok');
