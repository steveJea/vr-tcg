import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canonCardId, dedupeOwned, dedupeDeckUids, deckHasCard } from '../js/rt-pvp-deck.js';

// 옛 ID → 새 ID 별칭 (테스트용)
const alias = id => ({ '1000300054': '10001' }[String(id)] || id);

// 스크린샷 상황: 고정태 SR 코스트 37 이 Lv.48 과 Lv.1 로 2장
const owned = [
  { uid: 'u1', id: '10186', level: 48, ex: 0, power: 900 },
  { uid: 'u2', id: '10186', level: 1, ex: 0, power: 500 },
  { uid: 'u3', id: '10001', level: 10, power: 100 },
  { uid: 'u4', id: '1000300054', level: 20, power: 150 },   // 옛 ID 별칭 → 10001 과 같은 카드
  { uid: 'u5', id: '10002', level: 5, ex: 1, power: 200 },
  { uid: 'u6', id: '10002', level: 5, ex: 3, power: 260 },   // 레벨 동률 → EX 높은 쪽
];

const list = dedupeOwned(owned, alias);
assert.deepEqual(list.map(o => o.uid), ['u1', 'u4', 'u6'], '같은 카드는 가장 좋은 1장만');
assert.equal(list.filter(o => o.id === '10186').length, 1, '고정태 1장');
assert.equal(list.find(o => o.id === '10186').level, 48, '고정태는 Lv.48 유지');
assert.equal(canonCardId('1000300054', alias), '10001');

// 덱: 같은 카드 두 장이 저장돼 있으면 1장, 낮은 장이 들어 있으면 높은 장으로
assert.deepEqual(dedupeDeckUids(['u2', 'u1', 'u3'], owned, alias), ['u1', 'u4']);
assert.deepEqual(dedupeDeckUids(['u2'], owned, alias), ['u1'], '낮은 장 → 가장 좋은 장으로 교체');
assert.deepEqual(dedupeDeckUids(['u1', 'missing', 'u5'], owned, alias), ['u1', 'u6']);
assert.deepEqual(dedupeDeckUids(['u6', 'u5'], owned, alias), ['u6']);

// 덱 중복 추가 차단 판정
assert.equal(deckHasCard(['u1'], owned, '10186', alias), true);
assert.equal(deckHasCard(['u4'], owned, '1000300054', alias), true, '별칭 ID 도 같은 카드로 판정');
assert.equal(deckHasCard(['u1'], owned, '10002', alias), false);

// 소스 검증: 클라이언트 목록·서버 검증·스크롤 유지
const client = await readFile(new URL('../js/rt-pvp.js', import.meta.url), 'utf8');
assert.match(client, /dedupeOwned\(state\.owned\)\.filter/, '보유 목록 중복 제거');
assert.match(client, /draw\(\{ keepScroll: true \}\)/, '선택/해제 시 스크롤 유지');
assert.doesNotMatch(client, /data-ed-f[\s\S]{0,200}keepScroll: true/, '필터 변경은 스크롤 유지 안 함');
const room = await readFile(new URL('../worker/rt-pvp-room.mjs', import.meta.url), 'utf8');
assert.match(room, /duplicate_card/, '서버 덱 검증 중복 차단');

console.log('PASS rt-pvp deck dedup');
