// QA 75·76·77: 출석/아케이드 확인창 안내 문구 제거, PC 아케이드 전장 줌 비활성
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const att = readFileSync('js/attendance.js', 'utf8');
const gem = readFileSync('css/gem.css', 'utf8');
const hubs = readFileSync('js/hubs.js', 'utf8');
const game = readFileSync('js/game.js', 'utf8');
const fx = readFileSync('css/battle-fx2.css', 'utf8');

assert.doesNotMatch(att, /출석한 횟수만큼 칸이 열려요/, '75: bottom note removed');
assert.doesNotMatch(att, /드링크는 거래할 수 없어요/, '75: drink note removed');
assert.doesNotMatch(att, /이번 달 \$\{M\.claims\}회 출석/, '75: monthly header small removed');
assert.doesNotMatch(att, /신규 가입 한정/, '75: lucky header small removed');
assert.match(att, /\$\{mon\}월 접속 선물/, '75: monthly title kept');
assert.match(att, /7일 간의 행운/, '75: lucky title kept');
assert.doesNotMatch(gem, /\.att-note/, '75: unused .att-note CSS dropped');

assert.match(hubs, /<b>아케이드 전투를 시작할까요\?<\/b>/, '76: confirm title kept');
assert.doesNotMatch(hubs, /지금 아케이드 설정으로 바로 대전이 시작되고/, '76: confirm helper removed');
assert.doesNotMatch(hubs, /결과는 아케이드 전적에 기록돼요/, '76: confirm helper removed');

assert.match(game, /pcArcade/, '77: PC arcade zoom skip in JS');
assert.match(game, /min-width: 768px/, '77: non-mobile breakpoint');
assert.match(game, /story-field/, '77: arcade = no story-field');
assert.match(fx, /#game:not\(\.story-field\) #field-box\.bfx-zoom/, '77: CSS disables zoom on PC arcade');
assert.match(fx, /@media \(min-width: 768px\)/, '77: CSS is PC-only');

console.log('QA 75·76·77 UI OK');
