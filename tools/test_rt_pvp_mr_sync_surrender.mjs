import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const game = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../css/pvp.css', import.meta.url), 'utf8');
// 실시간 PvP: 내 스킬은 MR 영상·컷인 전에 서버로 보내고, 연출 뒤 arcadeRun 에서는 다시 보내지 않음
const cast = game.slice(game.indexOf('async function castSkill('), game.indexOf('/** 엔진 이벤트 → 로그·연출 */'));
const sendAt = cast.indexOf('S.rt.sendAction({ k: \'skill\'');
const vidAt = cast.indexOf('await mrVideo(u, s)');
const runAt = cast.indexOf("arcadeRun(who,{k:'skill'");
assert.ok(sendAt > 0 && vidAt > 0 && runAt > 0, '스킬 전송·영상·엔진 적용 위치');
assert.ok(sendAt < vidAt && vidAt < runAt, '실시간 스킬은 영상 전에 서버로 전송');
assert.match(cast, /S\?\.rt && who === 'me' && !S\.rt\.replaying && S\.arcade/, '내 실시간 스킬만 미리 전송 (상대 행동 재생·재접속 복원은 제외)');
assert.match(game, /if \(a\.k==='skill' && S\.rt\.sentSkill\) S\.rt\.sentSkill=null; else S\.rt\.sendAction\(a\);/, '미리 보낸 스킬은 중복 전송 안 함');
assert.match(cast, /if \(S\?\.rt\) S\.rt\.sentSkill = null;/, '스킬 종료 시 표시 초기화');
// 대전 포기 버튼: 좌측 상단 별도 버튼 + 확인 팝업 + 정리
assert.match(game, /ff\.id = 'rt-pvp-surrender'; ff\.className = 'rt-surrender'; ff\.textContent = '대전 포기'/);
assert.doesNotMatch(game, /data-rt-ff>기권/);
assert.match(game, /정말 대전을 포기하시겠습니까\?/);
assert.match(game, /rtSession\.onForfeit\?\.\(\)/);
assert.match(game, /rt\.ffEl\?\.remove\(\); rt\.ffEl = null;/);
assert.match(css, /\.rt-surrender\{position:fixed;left:8px;top:8px/);
console.log('PASS rt-pvp MR sync + surrender button');
