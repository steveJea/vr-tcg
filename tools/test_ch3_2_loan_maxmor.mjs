// 3-2: 보유 중인 챕터 loan(조윤이)도 maxMor 조건을 적용 (서버와 동일)
// 실행: node tools/test_ch3_2_loan_maxmor.mjs
import { readFileSync } from 'fs';
import { parseCSV } from '../js/rules.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

const pool = [...parseCSV(rd('data/cards.csv')), ...parseCSV(rd('data/npc_cards.csv'))];
const C = id => pool.find(c => String(c.id) === String(id));

globalThis.window = { STORY_DATA: { chapters: [] } };
for (const f of ['js/story-data.js', 'js/story-data-ch3.js']) eval(rd(f));
const c3 = window.STORY_DATA.chapters.find(c => c.id === 3);
const P = n => c3.phases.find(p => p.no === n);
const pt = P(2).party;

ok(c3.loan?.map(String).includes('10383') && c3.loan?.map(String).includes('10384'), 'CH3 loan: 조윤하·조윤이');
// 11/28 시트: 3-2 는 품성 50 이상 금지 대신 SR 이상·남성 금지 (조윤이 SR 도 등급으로 걸림). maxMor 규칙 자체는 다른 챕터가 쓰므로 코드 검사는 그대로 둠
ok(pt.forced?.map(String).join() === '10384' && pt.noMale === true && pt.maxGrade === 'HIGH RARE' && pt.maxMor == null && !pt.solo, '클라 3-2: 조윤하 필수 · 남성·SR 이상 금지 (11/28 시트)');

const yunha = C('10384'), yuni = C('10383');
ok(yunha && +yunha.MOR === 55 && yunha.name === '조윤하', '조윤하 MOR 55 (필수라 예외)');
ok(yuni && +yuni.MOR === 85 && yuni.name === '조윤이' && yuni.grade === 'SUPER RARE', '조윤이 MOR 85 > 49 · SR');

const allow = c => !!c && (+c.MOR || 0) <= 49;
ok(!allow(yuni), '조윤이는 maxMor 49에 안 맞음');
ok(!allow(yunha), '조윤하도 수치상으로는 넘지만 필수로 예외');
ok(allow({ ...yuni, MOR: 49 }) && !allow({ ...yuni, MOR: 50 }), '경계: 49 허용 · 50 거절');

const story = rd('js/story.js');
ok(/asLoan = o => o \? \{ \.\.\.o, loan: true \} : o/.test(story), '보유 중인 chapter.loan 에도 loan:true');
ok(/guests\.filter\(o => !exclude\.has\(o\.id\) && \(!o\.loan \|\| allow\(o\)\)\)/.test(story), '고르기: loan 은 allow() 통과해야 목록에 듦');
ok(/some\(g => !g\.loan && \(uidEq\(g\.uid, o\.uid\) \|\| String\(g\.id\) === String\(o\.id\)\)\)/.test(story), '출전 직전 검사: party.guests 만 예외, loan 은 allow()');
ok(!/some\(g => uidEq\(g\.uid, o\.uid\) \|\| String\(g\.id\) === String\(o\.id\)\)/.test(story.match(/const illegal = partyList\.filter\(o => \{[\s\S]*?return !pp\.allow\(o\);\s*\};/)?.[0] || ''), '출전 검사가 모든 guests 를 예외로 두지 않음');

const startFn = rd('supabase/security_phase2_clears.sql');
const gate = "if p_mode='story' and not forced @> to_jsonb(cid) and not coalesce(pp->'guests','[]') @> to_jsonb(cid) then";
const gi = startFn.indexOf(gate);
const clause = gi >= 0 ? startFn.slice(gi, gi + 1600) : '';
ok(gi >= 0 && /pp \? 'maxMor'/.test(clause) && /raise exception 'party restriction'/.test(clause), '서버는 forced·party.guests 만 예외, chapter.loan 은 maxMor 적용');
ok(!/chapter\.loan|ch\.loan/.test(clause), '서버 예외 절에 chapter.loan 없음');

const row = (sql, ch, ph) => {
  const m = sql.match(new RegExp(`\\(${ch},${ph},'','(\\{.*\\})'::jsonb\\)`));
  return m ? JSON.parse(m[1].replace(/\\'/g, "'")) : null;
};
for (const f of ['supabase/security_phase2_clears.sql']) {
  const d = row(rd(f), 3, 2);
  ok(d && d.party?.forced?.[0] === '10384' && d.party?.noMale === true && d.party?.maxGrade === 'HIGH RARE' && d.party?.maxMor == null && !d.party?.guests, `${f} 3-2 카탈로그: 조윤하 필수 · 남성·SR 이상 금지 · party.guests 없음`);
  ok(d && JSON.stringify(d.loan || []) === JSON.stringify(['10384', '10383']), `${f} 3-2 definition.loan 은 조윤하·조윤이 (서버 조건 예외 아님)`);
}

if (fails) { console.log('\n' + fails + ' failed'); process.exit(1); }
console.log('\nall ok');
