// Offline/headless: 전투정리2 클리어 보상 + 스탯 폐지. DB 없이 시트·SQL·클라이언트 정합을 검사.
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import vm from 'vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');
const FIX = JSON.parse(read('tools/story_clear_rewards_20261129.json'));
const csv = read('data/cards.csv');
const nameOf = {};
for (const line of csv.split(/\r?\n/).slice(1)) {
  if (!line.trim()) continue;
  const cols = line.split(',');
  if (cols[0]) nameOf[String(cols[0])] = cols[1];
}

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

const phases = FIX.phases;
ok(phases.length === 333, '고유 페이즈 333');
ok(phases.filter(p => p.clearGold === 1000 && p.clearBlood === 500).length === 300, '골드 1000/피 500 페이즈 300');
ok(phases.reduce((a, p) => a + p.clearGold, 0) === 300000, '골드 합 300000');
ok(phases.reduce((a, p) => a + p.clearBlood, 0) === 150000, '피 합 150000');
ok(phases.reduce((a, p) => a + p.specialTickets, 0) === 60, '스페셜 소환권 60 (19-24 피날레 ×10)');
ok(phases.reduce((a, p) => a + p.rewardCards.length, 0) === 29, '인재 29장 (한 루트)');
ok(phases.every(p => !p.tickets), '시트 일반 소환권 없음');

const expectCards = {
  '0:1': ['10256'], '0:5': ['10392'],
  '1:3': ['10298'], '1:4': ['10081'],
  '2:10': ['10384'], '3:10': ['10300'],
  '9:18': ['10413', '10414'],
  '16:12': ['10307'],
  '17:15': ['10341', '10117'],
  '18:16': ['10118'],
};
for (const [k, ids] of Object.entries(expectCards)) {
  const [ch, ph] = k.split(':').map(Number);
  const p = phases.find(x => x.chapter === ch && x.phase === ph);
  ok(p && JSON.stringify(p.rewardCards) === JSON.stringify(ids) && p.clearGold === 0, `${k} 인재 ${ids.join(',')} · 시트 골드 0`);
}
for (const [ch, ph] of [[19, 13], [20, 13], [21, 14], [22, 14], [23, 16], [24, 14]]) {
  const p = phases.find(x => x.chapter === ch && x.phase === ph);
  ok(p && p.specialTickets === 10 && p.rewardCards.length === 0 && p.clearGold === 0, `${ch}-${ph} 스페셜 10 · 골드 0`);
}
ok(phases.find(x => x.chapter === 2 && x.phase === 1).clearGold === 1000, '2-1 골드 1000 (피날레가 아닌 페이즈)');
ok(phases.find(x => x.chapter === 16 && x.phase === 11).clearGold === 1000, '16-11 (피날레 직전 보스) 골드 1000');
ok(phases.find(x => x.chapter === 17 && x.phase === 7).clearGold === 1000, '17-7 스토리 페이즈 골드 1000');

for (const p of phases) {
  for (const id of p.rewardCards) {
    ok(nameOf[id] === FIX.cardNames[id], `${id} cards.csv=${nameOf[id]} sheet=${FIX.cardNames[id]}`);
  }
}

// ----- first-clear simulator (SQL 의미: 기존 드롭 + 시트 보너스, 포인트 0, 인재 배열) -----
function dropCalc(ch, type, first, cost = 6) {
  const m = (first ? 3 : 1) * (type === 'boss' ? 2 : 1);
  const gold = Math.round(cost * 20 * (1 + 0.25 * (Math.max(ch, 1) - 1))) * m;
  const blood = cost * 2 * m;
  return { gold, blood };
}
function grant(ch, ph, { first = true, type = 'normal', scene = false, alreadyOwned = [] } = {}) {
  const p = phases.find(x => x.chapter === ch && x.phase === ph);
  if (!p) throw new Error('missing phase ' + ch + '-' + ph);
  if (!first) return { points: 0, reward_ids: [], drops: scene ? {} : dropCalc(ch, type, false), specialTickets: 0 };
  const reward_ids = [...p.rewardCards];
  const base = scene ? { gold: 0, blood: 0 } : dropCalc(ch, type, true);
  return {
    points: 0,
    reward_ids,
    ownedAdd: reward_ids, // 이미 보유해도 한 장 더
    drops: { gold: base.gold + p.clearGold, blood: base.blood + p.clearBlood },
    specialTickets: p.specialTickets,
    chapterTickets: 0, // 챕터 클리어는 _story_ticket_sync, 이 페이즈 시트가 아님
  };
}

const g13 = grant(1, 3);
ok(g13.points === 0 && g13.reward_ids.join() === '10298' && g13.drops.gold === dropCalc(1, 'normal', true).gold && g13.drops.blood === 36, '1-3 이명진, 스탯 0, 시트 골드 없음(기존 드롭만)');
const g14 = grant(1, 4);
ok(g14.reward_ids.join() === '10081' && g14.points === 0, '1-4 김후, 스탯 0');
const g210 = grant(2, 10, { type: 'boss' });
ok(g210.reward_ids.join() === '10384' && g210.points === 0 && g210.drops.gold === dropCalc(2, 'boss', true).gold && g210.drops.blood === dropCalc(2, 'boss', true).blood, '2-10 조윤하, 시트 골드 0 · 기존 보스 드롭만');
const g21 = grant(2, 1);
ok(g21.reward_ids.length === 0 && g21.drops.gold === dropCalc(2, 'normal', true).gold + 1000 && g21.drops.blood === 36 + 500, '2-1 인재 없음, 기존 드롭+1000/500');
const g918 = grant(9, 18, { type: 'boss' });
ok(g918.reward_ids.join() === '10413,10414' && g918.points === 0 && g918.drops.gold === dropCalc(9, 'boss', true).gold, '9-18 최윤아+최윤정 2장, 시트 골드 0');
const g1612 = grant(16, 12, { scene: true });
ok(g1612.reward_ids.join() === '10307' && g1612.drops.gold === 0 && g1612.drops.blood === 0 && g1612.points === 0, '16-12 이영하(스토리), 시트 골드 0 · 기존 드롭 없음');
const g177 = grant(17, 7, { scene: true });
ok(g177.reward_ids.length === 0 && g177.drops.gold === 1000 && g177.drops.blood === 500 && g177.points === 0, '17-7 스토리 페이즈 1000/500만');
const g1715 = grant(17, 15, { scene: true });
ok(g1715.reward_ids.join() === '10341,10117' && g1715.drops.gold === 0, '17-15 장초롱+민지은');
const g1816 = grant(18, 16, { type: 'boss' });
ok(g1816.reward_ids.join() === '10118', '18-16 민홍기');
const g1913 = grant(19, 13, { type: 'boss' });
ok(g1913.reward_ids.length === 0 && g1913.specialTickets === 10 && g1913.drops.gold === dropCalc(19, 'boss', true).gold && g1913.points === 0, '19-13 스페셜 10, 스탯 0, 시트 골드 0');
const g2414 = grant(24, 14, { type: 'boss' });
ok(g2414.specialTickets === 10 && g2414.points === 0, '24-14 스페셜 10, 스탯 0');
const again = grant(2, 1, { first: false });
ok(again.points === 0 && again.reward_ids.length === 0 && again.drops.gold === dropCalc(2, 'normal', false).gold, '재클리어: 인재·보너스 없음, 반복 드롭만');

// ----- revoke backup is reversible-safe / idempotent -----
function snapshot(acc) {
  return {
    points: acc.points | 0,
    owned_stats: (acc.owned || []).map(o => ({ uid: o.uid, id: o.id, boost: { ...(o.boost || {}) }, cpts: o.cpts | 0, spentCard: o.spentCard | 0 })),
    data: JSON.parse(JSON.stringify(acc)),
  };
}
function wipe(acc) {
  acc.points = 0;
  acc.statV = 4;
  for (const o of acc.owned || []) { o.boost = {}; o.cpts = 0; o.spentCard = 0; }
}
function revoke(accounts, backup) {
  for (const [uid, acc] of Object.entries(accounts)) {
    if (!backup[uid]) backup[uid] = snapshot(acc);
    wipe(acc);
  }
}
const accounts = {
  a: { points: 12, owned: [{ uid: 'c1', id: '10248', level: 5, boost: { ATK: 3, HP: 2 }, cpts: 1, spentCard: 2 }], cleared: { 1: [1, 2] } },
  b: { points: 0, owned: [{ uid: 'c2', id: '10093', level: 1, boost: {}, cpts: 0, spentCard: 0 }], cleared: {} },
};
const backup = {};
revoke(accounts, backup);
const bakA = JSON.parse(JSON.stringify(backup.a));
accounts.a.points = 99; // should not land in backup on re-run
revoke(accounts, backup);
ok(backup.a.points === 12 && backup.a.owned_stats[0].boost.ATK === 3 && JSON.stringify(backup.a) === JSON.stringify(bakA), '재실행해도 백업을 덮어쓰지 않음');
ok(accounts.a.points === 0 && accounts.a.owned[0].boost.ATK == null && accounts.a.owned[0].cpts === 0 && accounts.a.owned[0].level === 5, '회수 후 포인트·강화 0, 레벨은 유지');
// restore from backup.data
const restored = JSON.parse(JSON.stringify(backup.a.data));
ok(restored.points === 12 && restored.owned[0].boost.ATK === 3 && restored.owned[0].level === 5, '백업 data 로 스탯 복구 가능');

// ----- SQL 파일 가드·본문 -----
const stg = read('supabase/story_clear_rewards_20261129_staging.sql');
const prd = read('supabase/story_clear_rewards_20261129_production.sql');
const stgC = read('supabase/story_clear_rewards_20261129_check_staging.sql');
const prdC = read('supabase/story_clear_rewards_20261129_check_production.sql');
ok(stg.includes('7703759698107299042') && !stg.includes('7692130048193495360'), 'staging SQL 가드만 있음');
ok(prd.includes('7692130048193495360') && !prd.includes('7703759698107299042'), 'production SQL 가드만 있음');
ok(stgC.includes('7703759698107299042') && stgC.includes('ok=true') && stgC.includes('= 300000'), 'staging check 기대 ok=true · 골드 합');
ok(prdC.includes('7692130048193495360') && prdC.includes('as ok'), 'production check 가드');
ok(prd.includes('에이전트는 이 파일을 실행하지 않음'), 'production SQL 실행 금지 문구');
for (const [name, sql] of [['staging', stg], ['production', prd]]) {
  ok(sql.includes('story_stat_backup_20261129') && sql.includes('where not exists (select 1 from public.story_stat_backup_20261129'), `${name} 백업 테이블 · 덮어쓰기 방지`);
  ok(sql.includes('order by x.i'), `${name} owned 순서 유지`);
  ok(sql.includes('story-clear stat points retired') && sql.includes("'points', 0"), `${name} e0 포인트 지급 안 함`);
  ok(sql.includes('reward_cards') && sql.includes("'10413','10414'") || sql.includes('10413,10414'), `${name} 2인재 배열`);
  ok(sql.includes('_story_add_clear_bonus') && sql.includes('story_first_clear_bonus'), `${name} 보너스 골드/피`);
  ok(sql.includes('enemy_count') && sql.includes('_story_ticket_sync'), `${name} 씬 페이즈 챕터권 판정`);
  ok(sql.includes('reward_ids') && sql.includes('grant_id') && sql.includes('mustkill'), `${name} settle 다중 인재 + mustkill 유지`);
  ok(!sql.includes('skills.js') && !sql.includes('pvp-core.js') && !sql.includes('arcade-core.js') && !/update[\s\S]{0,120}engine_hash\s*=/.test(sql), `${name} 해시 파일/엔진 해시 값을 바꾸지 않음`);
}

// 클라
const js = read('js/story.js');
const help = read('js/help.js');
const data = read('js/story-data.js');
const rw = read('js/story-clear-rewards.js');
const idx = read('index.html');
ok(!js.includes('📈 스탯업') && !js.includes('스탯 분배하기') && !js.includes('data-go="stats"'), '클리어/인재 화면 스탯 버튼 없음');
ok(!js.includes('내 인재 · 스탯 분배') && !js.includes('story-d-stats'), '내 인재 뱃지/상세 분배 버튼 없음');
ok(js.includes('sv.points = 0') && js.includes('o.boost = {}') && !js.includes('save.points += D.statPoints'), 'clamp 이 포인트를 0으로, 클리어 시 가산 없음');
ok(js.includes('rewardIdsOf') && js.includes('reward_ids'), '보상 인재 2장 표시');
ok(help.includes('클리어하면 인재와 골드·순수한 피') && !help.includes('스탯 포인트'), 'help.js 스토리 줄');
ok(data.includes("3: '10298'") && data.includes("4: '10081'") && data.includes('statPoints: { normal: 0, boss: 0 }'), 'story-data.js CH1 이명진·김후, 스탯 0');
ok(idx.includes('js/story-clear-rewards.js'), 'index.html 보상 스크립트');
ok(rw.includes('10298') && rw.includes('18: ["10413", "10414"]') && rw.includes('10384') && rw.includes('statPoints = { normal: 0, boss: 0 }'), 'story-clear-rewards.js 핵심 인재');

// apply script against a mock chapter list
const context = { window: { STORY_DATA: { chapters: [
  { id: 1, phases: [], rewardCards: { 3: '10185', 4: '10130' } },
  { id: 2, phases: [] },
  { id: 9, phases: [] },
  { id: 17, phases: [] },
  { id: 19, phases: [], specialTickets: {} },
] } } };
vm.runInNewContext(rw, context);
const chs = context.window.STORY_DATA.chapters;
ok(chs[0].rewardCards[3] === '10298' && chs[0].rewardCards[4] === '10081', 'apply: CH1 이명진·김후 덮어씀');
ok(chs[1].rewardCards[10] === '10384' && chs[1].clearGold[1] === 1000, 'apply: 2-10 조윤하, 2-1 골드 1000');
ok(Array.isArray(chs[2].rewardCards[18]) && chs[2].rewardCards[18].join() === '10413,10414', 'apply: 9-18 2장');
ok(Array.isArray(chs[3].rewardCards[15]) && chs[3].rewardCards[15].join() === '10341,10117', 'apply: 17-15 2장');
ok(chs[4].specialTickets[13] === 10, 'apply: 19-13 스페셜 10');

console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
