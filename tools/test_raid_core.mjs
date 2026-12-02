// js/raid-core.js 검증: 같은 seed = 같은 결과 · 보스 목록 = guild3.sql · 한 판 피해 ≤ 서버 상한
import { readFileSync } from 'fs';
import { setSkillData } from '../js/skills.js';
import { parseCSV, setCardPool } from '../js/rules.js';
import { runRaid, RAID_BOSSES, hitCap, tickCap } from '../js/raid-core.js';
import { snapCard } from '../js/pvp-core.js';
const rd = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const pool = parseCSV(rd('../data/cards.csv')); setCardPool(pool); setSkillData(JSON.parse(rd('../data/skills.json')), JSON.parse(rd('../data/combos.json')));
const byId = id => pool.find(c => String(c.id) === String(id));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sql = rd('../supabase/guild3.sql');
for (const b of RAID_BOSSES) ok(sql.includes(`"id":${b.id ? `"${b.id}"` : 'null'},"name":"${b.name}","weak":"${b.weak}"`), `보스 ${b.name} = guild3.sql`);
for (const b of RAID_BOSSES) if (b.id) ok(!!byId(b.id), `${b.name} 카드 있음`);
// 검증 서버(v4)가 쓰는 값: security_phase4_raid_guildwar.sql 의 _raid_numbers_v4 (guild3.sql 값에 상한 패치, tools/build_phase4_sql.mjs)
const N = JSON.parse(rd('../supabase/security_phase4_raid_guildwar.sql').match(/_raid_numbers_v4\(\) returns jsonb language sql immutable as \$\$ select '([\s\S]*?)'::jsonb/)[1]);
ok(hitCap(1) === N.hit_cap && hitCap(3) === Math.round(N.hit_cap * N.hit_cap_growth ** 2), `행동 상한 = _raid_numbers_v4 (${N.hit_cap})`);
ok(tickCap(1) === N.tick_cap && tickCap(3) === Math.round(N.tick_cap * N.hit_cap_growth ** 2), `지속 피해 상한 = _raid_numbers_v4 (${N.tick_cap})`);
ok(hitCap(1) === 30000 && hitCap(2) === 33000 && tickCap(1) === 6000 && tickCap(2) === 6600, '상한 30,000 / 지속 6,000 (단계 ×1.1)');
{ // 약점 속성 ×1.25 가 실제로 들어감: 같은 카드를 속성만 바꿔 같은 seed 로 비교 (1단계 임유리 약점 CHARGE)
  const ch = pool.filter(c => c.attribute === 'CHARGE').sort((a, b) => b.ATK - a.ATK).slice(0, 3).map(c => snapCard({ id: c.id, level: 60 }, byId));
  let more = 0, n = 0;
  for (let k = 0; k < 6; k++) { const w = runRaid(ch.map(c => ({ ...c })), 1, 'normal', 900 + k, byId), x = runRaid(ch.map(c => ({ ...c, attribute: 'SUPPORT' })), 1, 'normal', 900 + k, byId); n++; if (w.damage > x.damage) more++; }
  ok(more === n, `약점 속성 덱 피해 > 같은 덱 비약점 (${more}/${n})`);
  const one = [snapCard({ id: ch[0].id, level: 60 }, byId)], rw = [], rx = [];
  runRaid(one, 1, 'normal', 77, byId, rw); runRaid([{ ...one[0], attribute: 'SUPPORT' }], 1, 'normal', 77, byId, rx);
  const fa = rw.find(r => r.k === 'atk' && r.side === 'A'), fx = rx.find(r => r.k === 'atk' && r.side === 'A');
  ok(fa && fx && fa.d > fx.d && Math.abs(fa.d / fx.d - 1.25) < 0.05, `첫 일반 공격 약점 ${fa?.d} / 비약점 ${fx?.d} (×${(fa?.d / fx?.d).toFixed(3)})`);
}
{ // 행동 뒤 정산 ≤ hitCap, 턴 경계(내 턴 끝 + 보스 턴 시작·끝 + 내 턴 시작) 정산 ≤ 지속 상한 (보스 HP 막대 1,000만의 % 출혈·중독이 수십만으로 들어가지 않음)
  const mr = pool.filter(c => c.grade === 'MYTHIC RARE').map(c => snapCard({ id: c.id, level: 100, ex: 6, exb: 60 }, byId));
  let actOk = true, tickOk = true, maxTick = 0;
  for (let k = 0; k < 8; k++) { const rec = []; runRaid(mr.map(c => ({ ...c })), 1 + (k % 3), 'normal', 4242 + k, byId, rec); const st = 1 + (k % 3);
    for (let i = 1; i < rec.length; i++) { const x = rec[i], dd = x.dmg - rec[i - 1].dmg;
      if (x.k === 'atk' || x.k === 'skill') { if (x.d > hitCap(st)) actOk = false; }
      else if (x.k === 'turn') { maxTick = Math.max(maxTick, dd); if (dd > 2 * tickCap(st)) tickOk = false; } } }
  ok(actOk, '행동 1번 정산 ≤ hitCap'); ok(tickOk, `턴 경계 지속 피해 ≤ tickCap ×2 (최대 ${maxTick})`);
}
const top = pool.filter(c => ['MYTHIC RARE', 'LEGENDARY RARE'].includes(c.grade)).sort((a, b) => b.power - a.power);
let maxRatio = 0;
for (let k = 0; k < 20; k++) {
  const deck = [0, 1, 2, 3, 4].map(i => snapCard({ id: top[(k * 3 + i) % top.length].id, level: 80, exb: 30 }, byId));
  for (const st of [1, 3, 5]) { const r = runRaid(deck, st, 'normal', 99 + k, byId); maxRatio = Math.max(maxRatio, r.damage / (hitCap(st) * N.attempt_hits)); }
}
ok(maxRatio < 1, `강한 덱도 한 판 상한 안 (최대 ${(maxRatio * 100).toFixed(0)}%)`);
const d = [0, 1, 2].map(i => snapCard({ id: top[i].id, level: 30 }, byId));
const a = runRaid(d, 2, 'hard', 777, byId), b = runRaid(d, 2, 'hard', 777, byId);
ok(a.damage === b.damage && a.hits === b.hits && a.damage > 0, '같은 seed = 같은 결과');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
