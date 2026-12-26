// 아케이드 히든 카드 장서아(10334)·장서현(10335): node tools/test_arcade_hidden_jang.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { parseCSV, setCardPool } from '../js/rules.js';
import { setSkillData, skillState } from '../js/skills.js';
import { createArcade, replayArcade, arcadePool, hiddenArcadeCard, ARCADE_HIDDEN_CARDS } from '../js/arcade-core.js';

const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const base = parseCSV(rd('data/cards.csv')), npc = parseCSV(rd('data/npc_cards.csv')), extra = parseCSV(rd('data/arcade_cards.csv'));
const pool = [...arcadePool(base), ...extra];
setCardPool(pool);
setSkillData({ ...JSON.parse(rd('data/skills.json')), ...JSON.parse(rd('data/arcade_skills.json')) }, JSON.parse(rd('data/combos.json')));
const opts = { grades: null, turns: 0, clearFirst: false };
const HID = ['10334', '10335'];
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok  ', m); };

// 1. 원본은 npc_cards.csv 에만 있고, 일반 카드·아케이드 카드에는 없음 (갤러리·도감·소환 목록 비노출)
for (const id of HID) {
  ok(npc.some(c => c.id === id), id + ' npc_cards.csv 유지');
  ok(!base.some(c => c.id === id) && !extra.some(c => c.id === id), id + ' cards.csv·arcade_cards.csv 에 없음');
  ok(JSON.stringify(npc.find(c => c.id === id)) === JSON.stringify(ARCADE_HIDDEN_CARDS[id]), id + ' 엔진 내장 정의 = npc_cards.csv 원본');
}
ok(!/npc_cards/.test(rd('js/gallery.js')), '갤러리는 npc_cards.csv 를 읽지 않음');
const gal = rd('js/gallery.js');
ok(/fetch\('data\/cards\.csv'\)/.test(gal) && /fetch\('data\/arcade_cards\.csv'\)/.test(gal), '갤러리 목록 = cards.csv + arcade_cards.csv');

// 2. 조우 이벤트: 장서현 × [각성] 임유리(m0076)는 전투 연출용이며 목록 화면이 없음. 데이터는 전투 발동용으로 유지.
const events = JSON.parse(rd('data/events.json')).events || [];
const enc = events.filter(e => e.type === 'encounter' && (e.sides || []).flat().map(String).some(x => HID.includes(x)));
console.log('    조우 이벤트 중 히든 카드 포함:', enc.map(e => e.id + ' ' + e.title).join(', ') || '없음');
const galleryLike = ['js/gallery.js', 'js/mypage.js', 'js/pages.js'].map(rd).join('\n');
ok(!/events\.json/.test(galleryLike), '갤러리·마이페이지에 조우 이벤트 목록 없음');

// 3. 확률 분기
ok(hiddenArcadeCard(1, '10334').cost === 100 && hiddenArcadeCard(1, '10335').cost === 80, '강제 합류 코스트 장서아 100 · 장서현 80');
ok(npc.find(c => c.id === '10334').cost === 185 && npc.find(c => c.id === '10335').cost === 100, '원본 코스트는 그대로(185/100)');
let a = 0, b = 0; const N = 1000000;
for (let s = 0; s < N; s++) { const c = hiddenArcadeCard((Math.imul(s, 2654435761) >>> 0)); if (c?.id === '10334') a++; else if (c?.id === '10335') b++; }
ok(Math.abs(a / N - 0.0005) < 0.00012, '장서아 확률 ≈0.05% (' + a + '/' + N + ')');
ok(Math.abs(b / N - 0.001) < 0.00015, '장서현 확률 ≈0.1% (' + b + '/' + N + ')');

// 4. 시작 손패 합류, 한 판 1장, 원본 객체 불변
for (const [id, cost] of [['10334', 100], ['10335', 80]]) {
  const c = createArcade(42, opts, pool, id);
  const got = [...c.state.me.hand, ...c.state.me.deck].filter(x => HID.includes(String(x.id)));
  ok(got.length === 1 && String(got[0].id) === id && c.state.me.hand.includes(got[0]), id + ' 내 시작 손패에 1장');
  ok(got[0].cost === cost, id + ' 합류 코스트 ' + cost);
  ok(![...c.state.ai.hand, ...c.state.ai.deck].some(x => HID.includes(String(x.id))), id + ' 적 손패·덱에는 없음');
  ok(ARCADE_HIDDEN_CARDS[id].cost === npc.find(x => x.id === id).cost, id + ' 원본 정의 객체 변경 없음');
  ok(got[0] !== ARCADE_HIDDEN_CARDS[id], id + ' 얕은 복사본 사용');
}
{
  let both = 0, hits = 0;
  for (let s = 1; s <= 30000; s++) { const c = createArcade(s, opts, pool); const n = c.state.me.hand.filter(x => HID.includes(String(x.id))).length; if (n) hits++; if (n > 1) both++; }
  ok(both === 0, '자연 등장 시 한 판 최대 1장 (hits ' + hits + ')');
}

// 5. 소환·공격·스킬·승리·리플레이(서버 검증과 같은 경로)
function play(seed, id, force) {
  const c = createArcade(seed, opts, pool, force);
  let guard = 0; const used = new Set();
  while (!c.result && guard++ < 3000) {
    if (c.nextWho) c.begin(c.nextWho); if (c.result) break;
    if (c.state.turn === 'ai') { for (const x of c.plan()) { if (c.result) break; c.act(x, 'ai'); } continue; }
    const me = c.state.me, inHand = me.hand.find(x => String(x.id) === id);
    if (inHand && me.mana >= inHand.cost) { try { c.act({ k: 'summon', id }); } catch {} if (!c.result && c.state.turn === 'me' && me.hand.includes(inHand)) c.act({ k: 'end' }); continue; }
    const u = me.field.find(x => String(x.card.id) === id && !x.guard);
    if (u) for (const sk of u.sk.filter(s => s.mode === 'active').reverse()) { if (c.result || c.state.turn !== 'me') break; try { c.act({ k: 'skill', i: me.field.indexOf(u), s: sk.name }); used.add(sk.name); break; } catch {} }
    if (!c.result && c.state.turn === 'me' && u && me.field.includes(u) && u.canAttack) { try { c.act({ k: 'atk', i: me.field.indexOf(u), t: -1 }); } catch {} }
    if (!c.result && c.state.turn === 'me') c.act({ k: 'end' });
  }
  return { c, used };
}
for (const id of HID) {
  let seed = 1; while (seed < 300000) { const c = createArcade(seed, opts, pool); if (c.state.me.hand.some(x => String(x.id) === id)) break; seed++; }
  const { c, used } = play(seed, id, null);
  ok(c.result && ['win', 'lose', 'draw'].includes(c.result.result), id + ' 자연 등장 전투 종료 (' + c.result?.result + ', seed ' + seed + ')');
  ok(c.actions.some(x => x.k === 'summon' && x.id === id), id + ' 아군 필드 소환 성공');
  const r = replayArcade(seed, opts, c.actions, pool);
  ok(r.result === c.result.result, id + ' 서버 리플레이 결과 일치');
  console.log('    사용 스킬:', [...used].join(', ') || '(레벨 부족으로 없음)');
}
// 레벨을 올려 모든 액티브 스킬 발동 (기록하지 않는 연출 검증용)
for (const id of HID) {
  const c = createArcade(777, opts, pool, id); const fired = new Set(); let guard = 0;
  while (!c.result && guard++ < 3000) {
    if (c.nextWho) c.begin(c.nextWho); if (c.result) break;
    if (c.state.turn === 'ai') { for (const x of c.plan()) { if (c.result) break; c.act(x, 'ai'); } continue; }
    const me = c.state.me, inHand = me.hand.find(x => String(x.id) === id);
    if (inHand && me.mana >= inHand.cost) { try { c.act({ k: 'summon', id }); } catch {} if (!c.result && c.state.turn === 'me' && me.hand.includes(inHand)) c.act({ k: 'end' }); continue; }
    const u = me.field.find(x => String(x.card.id) === id && !x.guard);
    if (u) { u.level = 10; u.mp = Math.max(u.mp, 100); for (const sk of u.sk.filter(s => s.mode === 'active').reverse()) { if (c.result || c.state.turn !== 'me') break; if (!skillState(u, sk).ok) continue; try { c.act({ k: 'skill', i: me.field.indexOf(u), s: sk.name }); fired.add(sk.name); } catch (e) { throw new Error(id + ' ' + sk.name + ' ' + e.message); } } }
    if (!c.result && c.state.turn === 'me') c.act({ k: 'end' });
  }
  const actives = (JSON.parse(rd('data/skills.json'))[id] || []).filter(s => s.mode === 'active').map(s => s.name);
  ok(actives.every(n => fired.has(n)), id + ' 액티브 스킬 전부 발동: ' + [...fired].join(', '));
  const u = [...c.state.me.field].find(x => String(x.card.id) === id);
  ok(c.result?.result === 'win', id + ' 승리 처리 (' + c.result?.result + ')');
}
// 패시브·컷인·보이스 파일
for (const id of HID) {
  const sk = JSON.parse(rd('data/skills.json'))[id];
  ok(sk.some(s => s.mode === 'passive'), id + ' 패시브 있음');
  for (const s of sk) ok(existsSync(new URL('../data/fx/' + s.fx, import.meta.url)), id + ' 컷인 ' + s.fx);
  for (const n of [0, 1, 2, 3, 4, 5, 8, 9]) { ok(existsSync(new URL('../data/voice/' + id + '_' + n + '.mp3', import.meta.url)), id + ' EN 보이스 ' + n); ok(existsSync(new URL('../data/voice/ja/' + id + '_' + n + '.mp3', import.meta.url)), id + ' JA 보이스 ' + n); }
}

// 6. 테섭 ?hidden= 가드
const g = rd('js/game.js');
const i = g.indexOf('function arcadeHiddenForce'), j = g.indexOf('\n', g.indexOf('}', i));
const ctx = vm.createContext({ URLSearchParams, location: { search: '?hidden=10335' }, window: {} });
vm.runInContext(g.slice(i, j) + ';this.f=arcadeHiddenForce', ctx);
ok(ctx.f() === null, '실섭(isStaging 아님) ?hidden=10335 무시');
ctx.window.VRCloud = { isStaging: false }; ok(ctx.f() === null, 'isStaging=false 무시');
ctx.window.VRCloud = { isStaging: true }; ok(ctx.f() === '10335', '테섭 ?hidden=10335');
ctx.location.search = '?hidden=10334'; ok(ctx.f() === '10334', '테섭 ?hidden=10334');
ctx.location.search = '?hidden=1'; ok(ctx.f() === null, '다른 값 무시');
ok(/window\.VRCloud\?\.user && !hiddenForce/.test(g), '테섭 강제 합류 때는 서버 세션 없이 연습 전투');
ok(/MERC_EGG_IDS = \['10335', '10334'\]/.test(g), '용병 유령 카드 이스터에그 유지');
console.log('PASS', pass);
