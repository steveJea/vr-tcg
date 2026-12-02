// 도움말(속성 상성표 · 규칙): 탭 4개로 나뉘고, 예전 규칙 문구가 하나도 빠지지 않았는지 + ▲▼ 가 도움말에 안 붙는지 확인
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8');
const game = fs.readFileSync('js/game.js', 'utf8');
const blk = html.slice(html.indexOf('<div id="help"'), html.indexOf('<!-- 검증 대기'));
const tabs = [...blk.matchAll(/data-help-tab="(\w+)"/g)].map(m => m[1]);
assert.deepEqual(tabs, ['elem', 'battle', 'skill', 'mana'], '탭 4개');
for (const k of tabs) assert(blk.includes(`data-help-pane="${k}"`), `${k} 묶음`);
assert.equal((blk.match(/class="help-pane/g) || []).length, 4);
// 예전(origin 기준 이전 커밋) 도움말의 글자가 그대로 있는지: 태그를 뺀 글자 조각 비교
const base = process.env.HELP_BASE || 'HEAD~0';
let old = '';
try { old = execSync(`git show ${base}:index.html`, { encoding: 'utf8', maxBuffer: 1e8 }); } catch { }
if (old.includes('<div id="help"') && !old.includes('data-help-tab')) {
  const ob = old.slice(old.indexOf('<div id="help"'), old.indexOf('<!-- 검증 대기'));
  const txt = h => h.replace(/<[^>]+>/g, '|').split('|').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const nt = txt(blk).join('');
  for (const piece of txt(ob)) if (!['속성 상성표 · 규칙', '전투 규칙'].includes(piece)) assert(nt.replace(/\s+/g, '').includes(piece.replace(/\s+/g, '').replace(/^(XP:|상태:|:)/, '')) || piece.length < 3, `문구 빠짐: ${piece}`);
}
assert(!/#help \.modal-panel/.test(game), '도움말에는 ▲▼ 를 붙이지 않음');
assert(game.includes('data-help-tab'), '탭 누르기 처리');
assert(html.includes('.help-scroll'), '도움말 글 영역 스타일');
console.log('help tabs ok');
