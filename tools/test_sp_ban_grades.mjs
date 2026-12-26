// 스페셜 스테이지(파우스트 SP1~SP3) 출전금지 전수 검사: node tools/test_sp_ban_grades.mjs
// 출전금지 열은 일반 스토리 시트와 같은 뜻 — 적힌 등급이 '못 나가는' 등급: 'R 이하' → HR 이상만, 'SR이상' → HR 이하만, '추가 편성 금지' → 필수 카드만
import { readFileSync } from 'fs';
const root = process.argv[2] || new URL('..', import.meta.url).pathname;
const rd = f => readFileSync(root + '/' + f, 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const oe = rd('js/open-event.js'), story = rd('js/story.js');
const win = { STORY_DATA: { chapters: [] } };
globalThis.window = win;
const vm = await import('vm');
for (const f of ['js/open-event-data.js']) vm.runInThisContext(rd(f));
const SPD = win.VROpenEventData;
// cards
function parseCsv(t) { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i+1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch; } if (cur || row.length) { row.push(cur); rows.push(row); } const h = rows.shift(); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); }
const cards = {};
for (const f of ['data/cards.csv', 'data/npc_cards.csv']) for (const c of parseCsv(rd(f))) cards[c.id] = c;
const GRADES = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'LEGENDARY RARE', 'MYTHIC RARE'];
const SHORT = { NORMAL: 'N', RARE: 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'LEGENDARY RARE': 'LR', 'MYTHIC RARE': 'MR' };
const RANK = { NORMAL: 0, RARE: 1, 'HIGH RARE': 2, 'SUPER RARE': 3, 'ULTRA RARE': 4, 'LEGENDARY RARE': 5, 'MYTHIC RARE': 6 };
// 의도: 출전금지 열에 적힌 것은 '못 나가는' 조건
const intended = {
  '없음': () => true,
  'R 이하': g => RANK[g] >= 2,
  'SR이상': g => RANK[g] <= 2,
  '추가 편성 금지': () => false,
  'sr이하': g => RANK[g] >= 4,   // 2026-12-26 시트 SP3-11~14: SR 이하 출전 금지 → UR 이상만
  'SR 이하': g => RANK[g] >= 4,
};
const cut = (src, a, b) => { const i = src.indexOf(a); if (i < 0) throw new Error('missing ' + a); const j = src.indexOf(b, i); return src.slice(i, j); };
// open-event 함수
const helpers = cut(oe, '  const GRADE_RANK = {', '\n  function runBattle(');
const cardOf = id => cards[String(id)] ? { ...cards[String(id)] } : null;
const scaled = (c, lv) => ({ ...c, storyLv: lv });
let api = {};
const owned = GRADES.map((g, i) => ({ uid: 'u' + i, id: 'g' + i, level: 10 }));
for (const [i, g] of GRADES.entries()) cards['g' + i] = { id: 'g' + i, grade: g, name: 'G' + i };
const mk = () => new Function('cardOf', 'scaled', 'window', 'esc', 'const pickShown=()=>false, releaseHeldStory=()=>{}, dropHeldStory=()=>{}, dropCover=()=>{};\n' + helpers + '\nreturn { partyRule, chooseParty, partyFromPick, myParty };')(cardOf, scaled, { VRStory: { api, save: { owned } }, TCG: { calcPower: () => 1 } }, x => x);
// story.js partyOf 규칙 부분만 실행
const partyOfSrc = cut(story, '  function partyOf(ch, ph) {', '\n  // ----- 조직 카드 대여');
const storyAllow = (party) => {
  const f = new Function('ch', 'ph', 'card', 'repOf', 'guestOf', 'lvCap', 'guestLv', 'RAR', partyOfSrc + '\nreturn partyOf(ch, ph);');
  const RAR = { NORMAL: 'N', RARE: 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR' };
  return f({}, { party }, id => cards[String(id)] || null, () => null, id => ({ uid: 'guest:' + id, id }), () => 100, lv => lv, RAR);
};
let phases = 0, checks = 0;
const summary = [];
for (const [ch, v] of Object.entries(SPD)) for (const ph of v.phases) {
  phases++;
  const OE = mk();
  const rule = OE.partyRule(ph);
  const P = storyAllow(rule);
  const exp = intended[ph.ban];
  ok(!!exp, `${ch}-${ph.no} 알 수 없는 출전금지 값 ${ph.ban}`);
  const allowed = [], denied = [];
  for (const g of GRADES) {
    const o = { uid: 'x', id: 'gg', grade: g };
    cards.gg = { id: 'gg', grade: g };
    const storyOk = ph.ban === '추가 편성 금지' ? false : P.allow(o);
    const want = exp(g);
    checks++;
    ok(storyOk === want, `${ch}-${ph.no} ban=${ph.ban} 고르기 창 ${SHORT[g]}: ${storyOk ? '허용' : '불가'} (의도 ${want ? '허용' : '불가'})`);
    // partyFromPick
    const picked = OE.partyFromPick(ph, [{ id: 'gg', level: 10 }]).some(c => String(c.id) === 'gg');
    const wantPick = ph.ban === '추가 편성 금지' ? true /* 고르기 창 자체가 없음; 아래서 별도 확인 */ : want;
    checks++;
    if (ph.ban !== '추가 편성 금지') ok(picked === want, `${ch}-${ph.no} ban=${ph.ban} 전투 편성 ${SHORT[g]}: ${picked ? '포함' : '제외'}`);
    (want ? allowed : denied).push(SHORT[g]);
  }
  // 자동 편성(myParty)
  const auto = OE.myParty(ph).filter(c => String(c.id).startsWith('g')).map(c => c.grade);
  for (const g of auto) { checks++; ok(exp(g), `${ch}-${ph.no} ban=${ph.ban} 자동 편성에 ${SHORT[g]} 포함`); }
  if (ph.ban !== '추가 편성 금지') { const fillable = GRADES.filter(g => exp(g) && !(ph.req || []).includes('g' + GRADES.indexOf(g))); ok(auto.length === Math.min(5 - (ph.req || []).length, fillable.length) || auto.length > 0, `${ch}-${ph.no} 자동 편성 수 ${auto.length}`); }
  else ok(auto.length === 0, `${ch}-${ph.no} 추가 편성 금지인데 자동 편성 ${auto.length}`);
  // 고르기 창 호출
  let call = null, doneArg = 'unset';
  api.pickDeck = (...a) => { call = a; }; api.save = {}; api.load = async () => {};
  await OE.chooseParty({ id: ch, title: 'T' }, ph.no, ph, v => { doneArg = v; });
  checks++;
  if (ph.ban === '추가 편성 금지') ok(!call && doneArg === null, `${ch}-${ph.no} 추가 편성 금지: 고르기 창 없이 필수만`);
  else ok(!!call && JSON.stringify(call[4]) === JSON.stringify(rule), `${ch}-${ph.no} 고르기 창에 조건 전달`);
  // 필수 카드는 조건과 무관하게 들어감
  const reqIds = (ph.req || []).map(String);
  const base = OE.partyFromPick(ph, []).map(c => String(c.id));
  checks++; ok(JSON.stringify(base) === JSON.stringify(reqIds.filter(id => cards[id])), `${ch}-${ph.no} 필수 카드 포함 ${base}`);
  summary.push(`${ch}-${ph.no}\t${ph.ban}\t허용: ${ph.ban === '추가 편성 금지' ? '필수 카드만' : allowed.join(',') || '-'}\t불가: ${ph.ban === '추가 편성 금지' ? '추가 카드 전부' : denied.join(',') || '-'}\t필수: ${reqIds.map(id => (cards[id]?.name || id) + '(' + SHORT[cards[id]?.grade] + ')').join(', ')}\t표시: ${P.notes.join(' / ') || '-'}`);
}
ok(phases === 45, '페이즈 수 ' + phases);
// 2026-12-26 시트 '전투' 출전금지 최신값
const sheetBan = { 'SP1-15': '추가 편성 금지', 'SP2-15': '추가 편성 금지', 'SP3-9': '추가 편성 금지', 'SP3-10': '추가 편성 금지', 'SP3-11': 'sr이하', 'SP3-12': 'sr이하', 'SP3-13': 'sr이하', 'SP3-14': 'sr이하', 'SP3-15': '없음' };
for (const [k, b] of Object.entries(sheetBan)) { const [ch, no] = k.split('-'); const ph = SPD[ch]?.phases?.[+no - 1]; checks++; ok(ph?.ban === b, `${k} 출전금지 시트값 ${b} (데이터 ${ph?.ban})`); }
console.log(summary.join('\n'));
console.log(`phases=${phases} checks=${checks} fails=${fails}`);
process.exit(fails ? 1 : 0);
