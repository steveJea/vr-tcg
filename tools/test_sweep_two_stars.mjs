// 일반 스토리 · 스페셜 스테이지(파우스트) 2성 이상 소탕 조건 검사: node tools/test_sweep_two_stars.mjs
import { readFileSync } from 'fs';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const story = rd('js/story.js'), oe = rd('js/open-event.js'), sql = rd('supabase/story_sweep_two_stars_staging.sql');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const cut = (src, start, end) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); const j = src.indexOf(end, i); if (j < 0) throw new Error('missing end ' + end); return src.slice(i, j); };

// ---- 일반 스토리 성급 계산 ----
const calcSrc = cut(story, 'const STAR_TURNS = 10', 'const starsOf =');
const starsCalc = new Function(calcSrc + '\nreturn starsCalc;')();
const cases = [
  [{ myTurns: 12, mana: 10, maxMana: 200 }, 1, '1성: 12턴 · 마나 5%'],
  [{ myTurns: 10, mana: 10, maxMana: 200 }, 2, '2성: 10턴 이내'],
  [{ myTurns: 12, mana: 60, maxMana: 200 }, 2, '2성: 남은 마나 30%'],
  [{ myTurns: 8, mana: 60, maxMana: 200 }, 3, '3성: 둘 다'],
  [{ myTurns: 8, mana: 59, maxMana: 200 }, 2, '마나 30% 미만(59/200)은 마나 별 없음'],
];
for (const [st, want, m] of cases) ok(starsCalc({}, st) === want, '일반 ' + m);

// ---- 일반 스토리 소탕 게이트 ----
ok(/SWEEP_STARS = 2/.test(story), '일반: 소탕 성급 기준 2');
ok(/const swStars = canSw && starsOf\(ch\.id, ph\.no\) < SWEEP_STARS/.test(story), '일반: 최고 성급 2 미만이면 소탕 버튼 잠금');
ok(/data-ph-sw \$\{swStars \? 'disabled/.test(story), '일반: 잠긴 소탕 버튼 disabled');
ok(/story-sweep-need">★★ 이상 소탕 가능/.test(story), '일반: 짧은 안내 ★★ 이상 소탕 가능');
ok(/function sweepPop\(ch, ph\) \{\n\s*if \(!sweepStarsOk\(ch, ph\)\)/.test(story), '일반: 소탕 창 열기 전 성급 확인');
ok(/async function doSweep\(ch, ph, n, pop\) \{\n\s*if \(!sweepStarsOk\(ch, ph\)\)/.test(story), '일반: 소탕 실행(다시 소탕 포함) 전 성급 확인');
ok(/needs 2 stars/.test(story), '일반: 서버 거부(needs 2 stars) 안내 처리');
ok(/unlocks\?\.sweep \?\? SWEEP_LV/.test(story), '일반: 기존 플레이어 레벨 조건 유지');
// 최고 성급: 저장은 더 높을 때만
ok(/if \(!n \|\| n <= starsOf\(ch\.id, ph\.no\)\) return;/.test(story), '일반: 최고 성급만 갱신(3성 뒤 1성 클리어해도 3성 유지)');

// ---- 스페셜 스테이지 ----
const spSrc = cut(oe, 'const SP_STAR_TURNS = 10', 'const spStarHtml =');
function mkSP(TS) {
  const saves = [];
  const f = new Function('ts', 'tsSave', 'tCleared', spSrc + '\nreturn { spStarsCalc, spStarsOf, spSaveStars, spSweepOk };');
  const tCleared = id => Array.isArray(TS.cleared[id]) ? TS.cleared[id] : [];
  return { ...f(() => TS, () => saves.push(1), tCleared), TS };
}
let sp = mkSP({ cleared: {}, shards: 0 });
for (const [st, want, m] of cases) ok(sp.spStarsCalc(st) === want, 'SP ' + m);
ok(sp.spStarsCalc(undefined) === 1 && sp.spStarsCalc({ mana: null, maxMana: null }) === 1, 'SP: 마나 정보 없으면 클리어 1성');

// 저장·최고 성급 유지
sp = mkSP({ cleared: { SP1: [] } });
const ch1 = { id: 'SP1' };
sp.TS.cleared.SP1.push(1);
sp.spSaveStars(ch1, 1, sp.spStarsCalc({ myTurns: 12, mana: 0, maxMana: 200 }));
ok(sp.spStarsOf('SP1', 1) === 1, 'SP: 1성 클리어 저장');
ok(!sp.spSweepOk(ch1, 1), 'SP: 1성 → 소탕 불가');
sp.spSaveStars(ch1, 1, 3);
ok(sp.spStarsOf('SP1', 1) === 3 && sp.spSweepOk(ch1, 1), 'SP: 3성으로 갱신 → 소탕 가능');
sp.spSaveStars(ch1, 1, 1);
ok(sp.spStarsOf('SP1', 1) === 3, 'SP: 3성 뒤 1성 클리어해도 3성 유지');
sp.TS.cleared.SP1.push(2); sp.spSaveStars(ch1, 2, 2);
ok(sp.spStarsOf('SP1', 2) === 2 && sp.spSweepOk(ch1, 2), 'SP: 2성 → 소탕 가능');
ok(sp.TS.stars.SP1[1] === 3 && sp.TS.stars.SP1[2] === 2, 'SP: 성급이 기존 진행 저장(ts)에 함께 저장됨');

// 예전 저장: cleared 만 있고 stars 없음 → 1성
sp = mkSP({ cleared: { SP1: [1, 2], SP2: [1] } });
ok(sp.spStarsOf('SP1', 1) === 1 && sp.spStarsOf('SP2', 1) === 1, 'SP: 예전 cleared 전용 저장은 1성 취급');
ok(!sp.spSweepOk(ch1, 1) && !sp.spSweepOk({ id: 'SP2' }, 1), 'SP: 예전 저장 1성 → 소탕 불가');
ok(sp.spStarsOf('SP1', 3) === 0 && !sp.spSweepOk(ch1, 3), 'SP: 미클리어 → 소탕 불가');
sp = mkSP({ cleared: { SP1: [] }, stars: { SP1: { 1: 3 } } });
ok(!sp.spSweepOk(ch1, 1), 'SP: 클리어 기록 없으면 성급이 있어도 소탕 불가');

// 이전 챕터 잠금 유지
ok(/const chapterOpen = ch => \(isTester\(\) \|\| state\.day > ch\.openDay\) && prevCleared\(ch\);/.test(oe), 'SP: 이전 챕터 클리어 잠금 유지');
ok(/if \(act === 'sweep' && ch\) \{ if \(!chapterOpen\(ch\)\)/.test(oe), 'SP: 소탕 실행 시 챕터 잠금 확인 유지');
ok(/if \(!spSweepOk\(ch, p\)\) \{ toast\('★★ 이상 소탕 가능'\); return; \}/.test(oe), 'SP: 소탕 실행 전 2성 확인');
ok(/clr && open \? \(spSweepOk\(ch, p\)/.test(oe), 'SP: 잠긴 챕터에서는 소탕 버튼 없음 + 2성 미만 잠금');
ok(/oe-sweep-need">★★ 이상 소탕 가능/.test(oe), 'SP: 짧은 안내 ★★ 이상 소탕 가능');
ok(/spSaveStars\(ch, p, stars\)/.test(oe) && /resultPop\(ch, p, true, gained, null, false, stars\)/.test(oe), 'SP: 전투 결과 성급 저장·표시');
ok(/spStarHtml\(spStarsOf\(ch\.id, p\), 'node'\)/.test(oe) && /oe-sheet-stars/.test(oe), 'SP: 페이즈 목록·상세 창 성급 표시');

// ---- 서버 SQL ----
ok(/sweep needs 2 stars/.test(sql) && /< 2 then raise exception/.test(sql), 'SQL: 서버에서도 2성 미만 소탕 거부');
ok(/_sweep2_prev_story_sweep/.test(sql) && /begin;/.test(sql) && /commit;/.test(sql), 'SQL: 기존 함수 보존 래퍼 · 트랜잭션');

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
