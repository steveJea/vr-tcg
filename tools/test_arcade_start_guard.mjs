import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arcadeUserError } from '../js/arcade-session.js';

assert.equal(arcadeUserError({ message: 'rate limited' }), '너무 자주 시작해서 잠시 막혔어요. 잠시 후 다시 시작해 주세요.');
assert.equal(arcadeUserError(Error('active session')), '이미 진행 중인 아케이드 전투가 있어요.');
assert.equal(arcadeUserError('submission conflict'), '이미 다른 결과로 저장된 전투예요. 새로 시작해 주세요.');
assert.equal(arcadeUserError('verifier unavailable'), '아케이드 검증 서버를 준비하는 중이에요. 잠시 후 다시 시도해 주세요.');
assert.equal(arcadeUserError('서버 응답이 늦어요. 다시 시도해 주세요.'), '서버 응답이 늦어요. 다시 시도해 주세요.');

const game = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const session = readFileSync(new URL('../js/arcade-session.js', import.meta.url), 'utf8');
assert.match(session, /export function arcadeUserError/);
assert.match(game, /arcadeUserError/);
assert.match(game, /startGame\.arcadeBusy \|\| \(typeof S !== 'undefined' && S\?\.arcadeSession && !S\.arcadeSettled\)/);
assert.match(game, /이미 아케이드 전투가 진행 중이에요/);
assert.match(game, /finally \{ startGame\.arcadeBusy = false; \}/);
// 시작 실패·검증 실패 토스트는 영어 raw 메시지 대신 한글 변환을 쓴다.
assert.match(game, /\(window\.VRGem\?\.toast \|\| alert\)\(arcadeUserError\(e\)\)/);
assert.match(game, /\$\('end-text'\)\.textContent=arcadeUserError\(e\)/);
assert.doesNotMatch(game, /\(window\.VRGem\?\.toast \|\| alert\)\(e\.message\)/);

console.log('test_arcade_start_guard ok');
