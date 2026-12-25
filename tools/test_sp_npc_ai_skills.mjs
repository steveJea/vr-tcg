// 파우스트 스페셜 전투(SP1~SP3) 적 NPC AI 스킬 사용 검사: node tools/test_sp_npc_ai_skills.mjs
// 스킬이 있는 파우스트 NPC(공격형 제외 버프·회복·도발 포함)는 적 AI가 실제로 스킬을 골라 써야 한다.
import { readFileSync } from "fs";
const R = process.cwd() + "/";
const S = await import(R + "js/skills.js");
const RU = await import(R + "js/rules.js");
const rd = f => readFileSync(R + "data/" + f, "utf8");
const pool = [...RU.parseCSV(rd("cards.csv")), ...RU.parseCSV(rd("npc_cards.csv"))];
RU.setCardPool(pool); S.setSkillData(JSON.parse(rd("skills.json")), JSON.parse(rd("combos.json")));
const EV = []; S.setEmitter(e => EV.push(e));
let seed = +(process.env.SEED || 7); const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; S.setRng(rnd);
const C = id => pool.find(c => String(c.id) === String(id));
const LV_RATE = { NORMAL: 0.01, RARE: 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06, 'LEGENDARY RARE': 0.05 };
const scaled = (c, lv) => { const m = 1 + (LV_RATE[c.grade] || 0.01) * (Math.max(1, lv) - 1); return { ...c, HP: Math.round(c.HP * m), ATK: Math.round(c.ATK * m), DEF: Math.round(c.DEF * m), storyLv: lv }; };
const t = readFileSync(R + "js/open-event-data.js", "utf8"); const D = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
const NAMES = Object.fromEntries(pool.map(c => [String(c.id), c.name]));
const total = {}; const runs = +(process.env.RUNS || 30);
for (const [ch, v] of Object.entries(D)) v.phases.forEach((ph, pi) => {
  const p = pi + 1, boss = !!ph.boss || p === 15;
  for (let run = 0; run < runs; run++) {
    let aiCards = (ph.foes || []).map(id => scaled(C(id), ph.lv));
    if (boss) { const bi = aiCards.findIndex(c => String(c.id) === String(ph.boss)); if (bi > 0) aiCards = [aiCards[bi], ...aiCards.filter((_, k) => k !== bi)]; if (bi < 0 && ph.boss && C(ph.boss)) aiCards = [scaled(C(ph.boss), ph.lv), ...aiCards.slice(1)]; }
    const bossId = boss ? String(ph.boss || aiCards[0].id) : null;
    const myIds = [...(ph.req || [])]; for (const id of ["10058", "10439", "10127", "10367", "10213"]) if (myIds.length < 5 && !myIds.includes(id)) myIds.push(id);
    const me = { name: "me", field: [], hand: [], deck: [], hp: 1000, maxHp: 1000, noBase: true };
    const ai = { name: "ai", field: [], hand: [], deck: [], hp: 1500, maxHp: 1500, noBase: !boss };
    S.initPlayers(me, ai, me);
    for (const id of myIds) { const u = S.placeUnit(me, scaled(C(id), Math.max(ph.lv, 30)), RU.makeUnit); u.canAttack = true; }
    for (const c of aiCards) { const u = S.placeUnit(ai, c, RU.makeUnit); if (bossId && String(c.id) === bossId && !ai.field.some(x => x.undying)) { u.undying = true; u.boss = true; } }
    // 체력을 넉넉히 줘서 전투가 오래 가게 (스킬 해금 레벨 도달 기회)
    for (const u of [...me.field, ...ai.field]) { u.maxHp *= 6; u.hp = u.maxHp; }
    for (let turn = 0; turn < 14; turn++) {
      // 아군 턴: 무작위 공격
      S.turnStart(me);
      for (const u of me.field) { u.canAttack = true; }
      for (const u of [...me.field]) { const tg = ai.field.filter(x => x.hp > 0); if (!tg.length) break; RU.resolveAttack(me, ai, u, tg[Math.floor(rnd() * tg.length)]); S.checkDeath?.(u); }
      RU.endTurnXp(me); S.turnEnd(me);
      // 적 턴: game.js aiTurn 과 같은 판단
      S.turnStart(ai);
      for (const u of ai.field) u.canAttack = true;
      for (const u of [...ai.field]) {
        if (!ai.field.includes(u) || !u.canAttack || u.hp <= 0) continue;
        if (S.spareBlocked(u)) { u.canAttack = false; continue; }
        const sk = S.aiPickSkill(u);
        if (sk) { const r = S.useSkill(u, sk); const id = String(u.base.id); total[id] ||= { name: u.base.name, casts: {}, phases: new Set() }; total[id].casts[sk.name] = (total[id].casts[sk.name] || 0) + 1; total[id].phases.add(ch + "-" + p); if (r && r.ok === false) total[id].fail = (total[id].fail || 0) + 1; continue; }
        const tg = RU.aiPickTarget(u, ai, me); if (tg === undefined) continue;
        RU.resolveAttack(ai, me, u, tg || null);
      }
      RU.endTurnXp(ai); S.turnEnd(ai);
      if (!me.field.some(x => x.hp > 0) || !ai.field.some(x => x.hp > 0)) break;
    }
    for (const c of aiCards) { const id = String(c.id); total[id] ||= { name: c.name, casts: {}, phases: new Set() }; total[id].seen = (total[id].seen || 0) + 1; }
  }
});
for (const id of Object.keys(total).sort()) { const x = total[id]; console.log(id, x.name, "등장", x.seen, "스킬사용", JSON.stringify(x.casts), x.fail ? "실패" + x.fail : "", "단계", [...x.phases].join(",")); }
const errs = EV.filter(e => e.type === "error"); console.log("events", EV.length, "skill events", EV.filter(e => e.type === "skill").length);

// 스킬 데이터가 있는 파우스트 NPC 중 적 AI가 한 번도 스킬을 쓰지 않으면 실패
const MUST = ["10600", "10601", "10602", "10609", "10610", "10611", "10612", "10613", "10614", "10615", "10616", "10617"];
let bad = 0;
for (const id of MUST) { const n = Object.values(total[id]?.casts || {}).reduce((a, b) => a + b, 0); if (!n) { bad++; console.log("FAIL", id, total[id]?.name, "스킬 사용 0회"); } }
// 하지혜(과거) 10599 는 스페셜 전투에서 아군이지만, 적 AI 판단에서도 세 스킬 모두 후보가 되어야 한다
{
  const me = { name: "me", field: [], hand: [], deck: [], hp: 1000, maxHp: 1000 }, ai = { name: "ai", field: [], hand: [], deck: [], hp: 1000, maxHp: 1000 };
  S.initPlayers(ai, me, ai); S.TURN.p = ai;
  const u = S.placeUnit(ai, C("10599"), RU.makeUnit); u.level = 10; u.mp = 999; u.canAttack = true; u.hp = u.maxHp * 0.5;
  const a = S.placeUnit(ai, C("10600"), RU.makeUnit); a.hp = a.maxHp * 0.5;
  ["10058", "10439", "10127"].forEach(x => S.placeUnit(me, C(x), RU.makeUnit));
  const names = new Set(S.aiSkillScores(u, { noSave: true }).map(([s]) => s.name));
  for (const s of u.sk) if (!names.has(s.name)) { bad++; console.log("FAIL 10599", s.name, "AI 후보 아님"); }
}
console.log(bad ? `FAILED ${bad}` : "SP NPC AI skills OK");

// 망령 E 10614 전체 혼란: 상대 필드가 1~2장이어도, 기본 공격으로 처치할 카드가 있어도 AI 후보가 되어야 한다 (상대 필드 0장이면 제외)
{
  let bad2 = 0;
  for (const n of [1, 2, 3, 5]) for (const low of [false, true]) {
    const A = { name: "ai", field: [], hand: [], deck: [], hp: 1500, maxHp: 1500, noBase: true }, B = { name: "me", field: [], hand: [], deck: [], hp: 1000, maxHp: 1000, noBase: true };
    S.initPlayers(A, B, A); S.TURN.p = A;
    const u = S.placeUnit(A, C("10614"), RU.makeUnit); u.level = 5; u.mp = 999; u.canAttack = true;
    const ts = ["10599", "10439", "10127", "10058", "10367"].slice(0, n).map(x => S.placeUnit(B, C(x), RU.makeUnit));
    if (low) ts[0].hp = 1;
    const ok = S.aiSkillScores(u, { noSave: true }).some(([s]) => s.name === "미래를...알고 싶으신가요? 정말?");
    if (!ok) { bad2++; console.log("FAIL 10614 상대", n, low ? "처치 가능 카드 있음" : "", "AI 후보 아님"); }
  }
  console.log(bad2 ? `FAILED 망령 E ${bad2}` : "망령 E AI skill OK");
  if (bad || bad2) process.exit(1);
}

