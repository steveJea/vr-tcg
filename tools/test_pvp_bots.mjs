// PvP 봇(불량배001~100) SQL 검사 — 네트워크 없이 PGlite 빈 DB(테섭 설치본) 위에서.
// 생성기 규칙(덱·UR/MR 상한·레벨 범위) + 패치/시드/확인/되돌림 SQL + 매칭·점수 고정·보상·친구·우편·관리자 제외.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildSql, INSTALL_ACK } from './build_staging_sql.mjs';
import { generate, FILES, PATCHES, LV_CAP, levelRange, bandOf, N_BOTS, ENGINE_HASH, botName } from './build_pvp_bots_sql.mjs';
import { setSkillData } from '../js/skills.js';
import { parseCSV, setCardPool } from '../js/rules.js';
import { runSeries, snapCard, deckCheck } from '../js/pvp-core.js';
const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok  ', m); };

// ---- 1) 생성기 규칙 ----
for (const [f, fn] of Object.entries(FILES)) assert.equal(await rd(f), fn(), `${f} 가 생성 결과와 다름: node tools/build_pvp_bots_sql.mjs`);
ok(true, 'SQL 4개 = 생성기 결과 (재생성 가능)');
const { bots, card } = generate();
ok(JSON.stringify(generate().bots) === JSON.stringify(bots), '같은 입력 → 같은 봇 (결정적)');
ok(bots.length === N_BOTS && bots.every((b, k) => b.name === '불량배' + String(k + 1).padStart(3, '0')), '이름 불량배001~불량배100');
const pool = parseCSV(await rd('data/cards.csv')); setCardPool(pool);
setSkillData(JSON.parse(await rd('data/skills.json')), JSON.parse(await rd('data/combos.json')));
const byId = id => pool.find(c => String(c.id) === String(id));
let urBots = 0;
for (const b of bots) {
  const lvOf = Object.fromEntries(b.owned), lr = levelRange(b.band);
  let hasUr = false;
  for (const [key, slots] of Object.entries(b.decks)) {
    const [league, mode] = key.split(':');
    const want = mode === '3v3' ? 3 : 1; assert.equal(slots.length, want, `${b.name} ${key} 덱 수`);
    const all = slots.flat(); assert.equal(new Set(all).size, all.length, `${b.name} ${key} 같은 카드 중복(3v3 세 덱 포함)`);
    const ur = all.filter(id => card(id).grade === 'ULTRA RARE').length;
    assert.ok(all.every(id => card(id) && byId(id)), `${b.name} ${key} cards.csv 에 없는 카드`);
    assert.ok(all.every(id => !['MYTHIC RARE', 'LEGENDARY RARE'].includes(card(id).grade)), `${b.name} ${key} MR/LR 금지`);
    assert.ok(ur <= 1 && (league === 'open' || ur === 0), `${b.name} ${key} UR 상한 (리그·모드 합쳐 1장, HR 리그 0장): ${ur}`);
    if (ur) { hasUr = true; assert.ok(b.band === 9, `${b.name} UR 은 최상위 점수대만`); }
    for (const d of slots) {
      const cards = d.map(id => byId(id));
      if (mode === 'boss') {
        assert.ok(d.length >= 2 && d.length <= 6 && ['NORMAL', 'RARE', 'HIGH RARE'].includes(cards[0].grade), `${b.name} ${key} 보스 리더 HR 이하 · 2~6장`);
        assert.equal(deckCheck(cards, league, 'boss'), '', `${b.name} ${key} deckCheck`);
      } else assert.equal(deckCheck(cards, league, mode), '', `${b.name} ${key} deckCheck ${deckCheck(cards, league, mode)}`);
      if (league === 'hr') assert.ok(cards.reduce((a, c) => a + c.cost, 0) <= 150, `${b.name} ${key} HR 코스트 150`);
      const lvs = d.map(id => lvOf[id]);
      assert.ok(d.length < 2 || new Set(lvs).size >= 2, `${b.name} ${key} 덱 안 레벨이 모두 같음 ${lvs}`);
    }
  }
  if (hasUr) urBots++;
  for (const [id, lv] of b.owned) {
    assert.ok(Number.isInteger(lv) && lv >= 5 && lv <= lr.max && lv < LV_CAP[card(id).grade], `${b.name} ${id} 레벨 범위 5~${lr.max}(등급 최대 미만): ${lv}`);
  }
  assert.ok(Object.values(b.ratings).every(r => r >= 800 && r <= 1400 && bandOf(r) >= b.band - 1 && bandOf(r) <= b.band + 1), `${b.name} 점수 800~1400`);
}
ok(true, '모든 봇 덱 규칙: 1~5장 · 중복 없음 · 3v3 세 덱 간 중복 없음 · HR 리그 N/R/HR 코스트 150 · 보스 리더 HR 이하');
ok(urBots > 0 && urBots <= 10, `UR/MR 상한: MR 0장 · UR 은 덱(리그·모드)당 최대 1장, 최상위 일부 봇만 (${urBots}명)`);
const lvAll = bots.flatMap(b => b.owned.map(o => o[1]));
ok(Math.min(...lvAll) >= 5 && Math.max(...lvAll) <= 37 && new Set(lvAll).size > 15, `레벨 범위 5~37, 들쭉날쭉 (${Math.min(...lvAll)}~${Math.max(...lvAll)})`);
const avgLv = band => { const l = bots.filter(b => b.band === band).flatMap(b => b.owned.map(o => o[1])); return l.reduce((a, x) => a + x, 0) / l.length; };
ok(avgLv(0) < avgLv(3) && avgLv(3) < avgLv(6) && avgLv(6) < avgLv(9), '점수대가 높을수록 평균 레벨이 높음');
// 실제 전투 코어가 봇 덱을 그대로 돌릴 수 있는지 (엔진 JS 는 그대로)
{ const b = bots[99], a = bots[0], tc = (bb, k) => bb.decks[k].map(d => d.map(id => snapCard({ id, level: Object.fromEntries(bb.owned)[id] }, byId)));
  const r = runSeries('3v3', tc(b, 'open:3v3'), tc(a, 'open:3v3'), 4242); ok(r.wins === 2 || r.losses === 2, `전투 코어로 봇 3v3 한 판 (${r.wins}-${r.losses})`); }

// ---- 2) SQL (PGlite) ----
const db = new PGlite();
const q = async (s, p = []) => (await db.query(s, p)).rows, val = async (s, p = []) => (await q(s, p))[0]?.v;
async function as(u, fn, role = 'authenticated', email = '') {
  await q(`select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)`, [u || '', JSON.stringify({ sub: u, email })]);
  await db.exec(`set role ${role}`); try { return await fn(); } finally { await db.exec('reset role'); }
}
const rpc = (s, u, p = []) => as(u, () => val(s, p));
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}',created_at timestamptz default now(),last_sign_in_at timestamptz,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth,public to anon,authenticated,service_role;`);
await db.exec((await buildSql()).replace(`confirmed_ref text := '${INSTALL_ACK}'`, "confirmed_ref text := 'abcdefghijklmnopqrst'"));
await db.exec(await rd('supabase/pvp_rating_persist.sql'));   // 테섭에 이미 붙여 넣은 점수 유지 패치
// Supabase auth.users 의 나머지 열 (GoTrue 형태) 흉내
await db.exec(`alter table auth.users add column instance_id uuid, add column aud varchar(255), add column role varchar(255), add column encrypted_password varchar(255),
 add column banned_until timestamptz, add column updated_at timestamptz, add column confirmation_token varchar(255), add column recovery_token varchar(255),
 add column email_change_token_new varchar(255), add column email_change varchar(255)`);
const sys = await val('select system_identifier::text v from pg_control_system()');
const src = {}; for (const f of Object.keys(FILES)) src[f.split('/')[1]] = (await rd(f));
const local = s => s.replaceAll("'7703759698107299042'", `'${sys}'`);
// ---- Supabase SQL 편집기 흉내: 문장 분리기(달러 인용 인식) + 실행 방식 3가지 ----
function splitStatements(sql) {
  const out = []; let cur = '', i = 0, tag = null;
  while (i < sql.length) {
    const ch = sql[i];
    if (tag) { if (sql.startsWith(tag, i)) { cur += tag; i += tag.length; tag = null; } else cur += sql[i++]; continue; }
    if (ch === '-' && sql[i + 1] === '-') { const e = sql.indexOf('\n', i); const j = e < 0 ? sql.length : e; i = j; continue; }
    if (ch === "'") { let j = i + 1; while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1; cur += sql.slice(i, j + 1); i = j + 1; continue; }
    const m = ch === '$' && /^\$[A-Za-z_0-9]*\$/.exec(sql.slice(i, i + 80));
    if (m) { tag = m[0]; cur += tag; i += tag.length; continue; }
    if (ch === ';') { if (cur.trim()) out.push(cur.trim() + ';'); cur = ''; i++; continue; }
    cur += sql[i++];
  }
  if (cur.trim()) out.push(cur.trim() + ';');
  return out;
}
// whole: 통째 exec · onequery: 한 번의 query(문장 하나만 허용) · split: 문장마다 따로, 사이마다 DISCARD ALL (= 새 세션: 임시표·세션 설정 사라짐)
async function editorRun(sql, mode) {
  if (mode === 'whole') return db.exec(sql);
  if (mode === 'onequery') return db.query(sql);
  for (const st of splitStatements(sql)) { await db.exec(st); await db.exec('discard all'); }
}
for (const f of ['pvp_bots_patch_staging.sql', 'pvp_bots_seed_staging.sql', 'pvp_bots_rollback_staging.sql']) {
  await assert.rejects(db.exec(src[f]), /STOP: pvp bots .* staging/); await db.exec('rollback');
}
ok(true, '테섭 DB 식별번호가 아니면 패치·시드·되돌림 모두 STOP');
for (const [f, t] of Object.entries(src)) {
  const st = splitStatements(t);
  assert.ok(f.includes('check') ? st.length === 1 : st.length === 1 && /^do \$pvpbots_\w+\$/.test(st[0]), `${f}: 문장이 하나(DO 블록)여야 함 — ${st.length}개`);
  assert.ok(!/\btemp(orary)?\s+table\b|\bon commit\b|^\s*(begin|commit|start transaction)\s*;/im.test(t.replace(/--.*$/gm, '')), `${f}: 임시표·begin/commit 없음`);
}
ok(true, 'SQL 4개 모두 문장 하나 · 임시표(TEMP)·begin/commit 없음 → 편집기가 문장·세션을 나눠도 안전');
const sigs = [...new Set(PATCHES.map(p => p.fn))];
const defs = async () => Object.fromEntries(await Promise.all(sigs.map(async s => [s, await val(`select pg_get_functiondef('${s}'::regprocedure) v`)])));
const before = await defs(), policy0 = await val(`select engine_hash v from pvp_policy_v3 where singleton`);
await assert.rejects(db.exec(local(src['pvp_bots_seed_staging.sql'])), /STOP: pvp_bots_patch_staging.sql/); await db.exec('rollback');
ok(true, '패치 전 시드 → STOP');
await editorRun(local(src['pvp_bots_patch_staging.sql']), 'whole'); const once = await defs(); await editorRun(local(src['pvp_bots_patch_staging.sql']), 'split');
ok(JSON.stringify(await defs()) === JSON.stringify(once), '패치 재실행 안전 (두 번째는 그대로)');
ok(sigs.every(s => once[s].includes('_pvp_is_bot') && once[s] !== before[s]), '함수 6개 패치됨');
ok(policy0 === ENGINE_HASH && await val(`select engine_hash v from pvp_policy_v3 where singleton`) === ENGINE_HASH, 'PvP 엔진 해시 0817368c 그대로');
// 패치 원문이 바뀌어 있으면 STOP
{ await db.exec('begin'); await db.exec(`create or replace function public.friends_search(p_q text) returns jsonb language sql as $$ select '[]'::jsonb $$`);
  await assert.rejects(db.exec(local(src['pvp_bots_patch_staging.sql']).replace(/^begin;/m, '')), /STOP: pvp bots patch public.friends_search/); await db.exec('rollback'); }
ok(true, '바꿀 문장을 못 찾으면 STOP (아무것도 안 바뀜)');

// 닉네임 가드
const me = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222', adm = '33333333-3333-4333-8333-333333333333';
await q(`insert into auth.users(id,email,email_confirmed_at) values($1,'me@x.invalid',now()),($2,'o@x.invalid',now()),($3,'stevejean77@gmail.com',now())`, [me, other, adm]);
await q(`update profiles set nickname='불량배042' where id=$1`, [other]);
await assert.rejects(db.exec(local(src['pvp_bots_seed_staging.sql'])), /STOP: 닉네임을 이미 쓰는 계정이 있음: 불량배042/); await db.exec('rollback');
await q(`update profiles set nickname='다른이름' where id=$1`, [other]);
ok(true, '불량배NNN 닉네임을 이미 쓰는 계정이 있으면 STOP');

await editorRun(local(src['pvp_bots_seed_staging.sql']), 'whole');
const botRows = () => val(`select count(*)::int v from pvp_bots`);
ok(await botRows() === 100, '시드 (통째 실행)');
// 다시 실행: 이미 있는 봇은 지우고 새로 (결과 동일, 100명)
await q(`update pvp_ratings_v3 set rating = 1 where user_id in (select user_id from pvp_bots)`);
await editorRun(local(src['pvp_bots_seed_staging.sql']), 'whole');
ok(await botRows() === 100 && await val(`select min(rating)::int v from pvp_ratings_v3 where user_id in (select user_id from pvp_bots)`) >= 800, '시드 재실행 안전 (봇 100명 그대로, 점수 새로)');
const chk = (await q(local(src['pvp_bots_check_staging.sql'])))[0];
ok(chk.ok === true && +chk.bots === 100 && +chk.ur_bots === urBots, `확인 SQL ok (봇 ${chk.bots}, UR 보유 ${chk.ur_bots})`);
ok(await val(`select count(*)::int v from auth.users u join pvp_bots b on b.user_id=u.id where u.banned_until > now() and u.encrypted_password = '' and u.email like '%@bots.invalid' and u.confirmation_token = ''`) === 100, '봇 로그인 불가: 비밀번호 없음 · 영구 차단 · 받을 수 없는 메일');
ok(await val(`select count(*)::int v from profiles p join pvp_bots b on b.user_id=p.id where p.nick_set and p.nickname=b.nickname`) === 100, '닉네임 고정 (nick_set)');
await as(me, () => assert.rejects(q('select * from pvp_bots'), /permission denied/));
await as(me, () => assert.rejects(q(`select public._pvp_is_bot('${me}')`), /permission denied/));
ok(true, '앱에서 pvp_bots · _pvp_is_bot 직접 접근 불가');

// 순위표: 일반 유저처럼 (봇 표시 없음)
const top = await rpc(`select pvp_rankings('open','1v1',null) v`, null);
ok(top.top.length === 100 && top.top[0].name.startsWith('불량배') && top.top.every(x => !('bot' in x)), `순위표 노출 (1위 ${top.top[0].name} ${top.top[0].rating})`);
const info = await rpc(`select pvp_user_info('open','1v1',1) v`, me);
ok(info.name.startsWith('불량배') && info.decks.length === 1 && info.leader, '랭커 정보 (이름·리더·덱)');

// 매칭 · 점수 고정
await q(`insert into player_state(user_id,level) values($1,80) on conflict (user_id) do update set level=80`, [me]);
const mine = bots[60].decks['open:1v1'][0].map((id, k) => ({ uid: 'm' + k, id, level: 20 }));
await q(`insert into story_progress(user_id,data) values($1,$2) on conflict (user_id) do update set data=excluded.data`, [me, JSON.stringify({ owned: mine })]);
await rpc(`select pvp_set_deck('open','1v1',0,'["m0","m1","m2","m3","m4"]') v`, me);
const st0 = await rpc(`select pvp_status('open','1v1') v`, me);
const req = k => `aaaaaaaa-aaaa-4aaa-8aaa-${String(k).padStart(12, '0')}`;
const start = k => rpc(`select pvp_start_v3('open','1v1','${req(k)}','auto','${ENGINE_HASH}') v`, me);
const botRow = id => q(`select rating, wins, losses, def_wins, def_losses, season from pvp_ratings_v3 where user_id=$1 and league='open' and mode='1v1' order by season`, [id]);
let s1 = await start(1);
const opp1 = await val(`select opp_user v from pvp_attempts where id=$1`, [+s1.id]);
ok(s1.bot === false && s1.opp_name.startsWith('불량배') && await val(`select public._pvp_is_bot($1) v`, [opp1]), `상대 = 불량배 봇 (${s1.opp_name} ${s1.opp_rating}, 거울 봇 아님 · 🤖 표시 없음)`);
const ex = 1 / (1 + 10 ** ((s1.opp_rating - st0.rating) / 400)), dl = Math.max(1, Math.round(32 * ex)), dw = Math.max(1, Math.round(32 * (1 - ex)));
ok(s1.dl === dl && s1.dw === dw, `플레이어 쪽은 정상 Elo (반감 없음): +${dw} / -${dl}`);
const b0 = await botRow(opp1);
const r1 = await as(null, () => val(`select pvp_engine_settle_v3('${me}',${+s1.id},'${ENGINE_HASH}','{"actions":null}','${JSON.stringify({ wins: 1, losses: 0, skills: 0, win: true, rounds: [{ turns: 5, win: true }] })}') v`), 'service_role');
ok(r1.win === true && r1.rating === st0.rating + dw, `플레이어 승리 정산 ${st0.rating} → ${r1.rating}`);
ok(JSON.stringify(await botRow(opp1)) === JSON.stringify(b0), '봇 점수·방어 기록 그대로 (시작·승리 정산 후)');
await db.exec(`update pvp_attempts set created_at = created_at - interval '1 minute' where user_id = '${me}'`);
const s2 = await start(2); const opp2 = await val(`select opp_user v from pvp_attempts where id=$1`, [+s2.id]); const b2 = await botRow(opp2);
const r2 = await as(null, () => val(`select pvp_engine_settle_v3('${me}',${+s2.id},'${ENGINE_HASH}','{"actions":null}','${JSON.stringify({ wins: 0, losses: 1, skills: 0, win: false, rounds: [{ turns: 5, win: false }] })}') v`), 'service_role');
ok(r2.win === false && JSON.stringify(await botRow(opp2)) === JSON.stringify(b2), '플레이어가 져도 봇 점수·방어 승 그대로');
// 실유저끼리는 예전 그대로 (방어 예약승)
await q(`insert into player_state(user_id,level) values($1,80) on conflict (user_id) do update set level=80`, [other]);
await q(`insert into story_progress(user_id,data) values($1,$2) on conflict (user_id) do update set data=excluded.data`, [other, JSON.stringify({ owned: mine })]);
await rpc(`select pvp_set_deck('hr','1v1',0,'["m0"]') v`, other);
await db.exec(`delete from pvp_decks where user_id in (select user_id from pvp_bots) and league='hr' and mode='1v1'`);
await q(`insert into story_progress(user_id,data) values($1,$2) on conflict (user_id) do update set data=excluded.data`, [me, JSON.stringify({ owned: [...mine, { uid: 'h0', id: bots[0].decks['hr:1v1'][0][0], level: 9 }] })]);
await rpc(`select pvp_set_deck('hr','1v1',0,'["h0"]') v`, me);
await db.exec(`update pvp_attempts set created_at = created_at - interval '1 minute' where user_id = '${me}'`);
const s3 = await rpc(`select pvp_start_v3('hr','1v1','${req(3)}','auto','${ENGINE_HASH}') v`, me);
ok(await val(`select opp_user v from pvp_attempts where id=$1`, [+s3.id]) === other && await val(`select def_wins v from pvp_ratings_v3 where user_id=$1 and league='hr' and mode='1v1'`, [other]) === 1, '실유저 상대는 예전처럼 방어 예약승 반영');

// 시즌이 바뀌어도: 봇 점수 행은 지난 시즌 것 그대로 → 순위표(최근 시즌)·매칭(최근 시즌 점수)에 계속 씀
await db.exec(`update pvp_ratings_v3 set season = season - 7 where user_id in (select user_id from pvp_bots)`);
const top2 = await rpc(`select pvp_rankings('open','1v1',null) v`, null);
const nb2 = top2.top.filter(x => x.name.startsWith('불량배')).length;
ok(top2.top.length === 100 && nb2 >= 99, `시즌 바뀐 뒤에도 순위표에 봇이 지난 시즌 점수로 남음 (상위 100 중 ${nb2}명 + 사람)`);
await db.exec(`update pvp_attempts set created_at = created_at - interval '1 minute' where user_id = '${me}'`);
const s4 = await start(4); const opp4 = await val(`select opp_user v from pvp_attempts where id=$1`, [+s4.id]);
const last4 = await val(`select rating v from pvp_ratings_v3 where user_id=$1 and league='open' and mode='1v1' order by season desc limit 1`, [opp4]);
ok(s4.opp_rating === last4 && last4 !== 1000 && await val(`select count(*)::int v from pvp_ratings_v3 where user_id=$1 and season=_pvp_season()`, [opp4]) === 0, `새 시즌 매칭도 봇의 지난 시즌 점수 사용 (${s4.opp_name} ${last4}), 봇 새 행 없음`);
// 시즌 순위 보상: 봇 빼고 순위
await q(`insert into pvp_ratings_v3(user_id,league,mode,season,rating,wins,losses,games_verified) values($1,'open','1v1',_pvp_season()-7,850,1,2,3)`, [me]);
const prevSeason = await val(`select (_pvp_season()-7)::text v`);
const claim = await rpc(`select pvp_claim_reward('open','1v1','${prevSeason}'::date) v`, me);
ok(claim.rank === 1, `시즌 순위 보상은 봇을 빼고 계산 (850점인데 ${claim.rank}위)`);

// 친구 · 우편 · 관리자
await q(`update player_state set level=80 where user_id=$1`, [me]);
ok((await rpc(`select friends_search('불량배') v`, me)).length === 0, '친구 검색에 봇 없음');
await as(me, () => assert.rejects(q(`select friend_request('${bots[0].id}')`), /invalid user/));
ok(true, '봇에게 친구 신청 불가');
await q(`insert into player_mail(user_id,kind,payload,reason,title,body,expires_at) values($1,'msg','{}','t','t','b',now()+interval '1 day'),($2,'msg','{}','t','t','b',now()+interval '1 day')`, [bots[0].id, me]);
await as(adm, () => q(`select admin_mail_broadcast('공지','본문','{}'::jsonb,7)`), 'authenticated', 'stevejean77@gmail.com');
await q(`select public._mail_sync($1)`, [bots[1].id]); await q(`select public._mail_sync($1)`, [me]);
ok(await val(`select count(*)::int v from player_mail where user_id in (select user_id from pvp_bots)`) === 0 && await val(`select count(*)::int v from player_mail where user_id=$1`, [me]) >= 2, '봇 우편 없음 (개별·전체 우편), 사람은 그대로');
const users = await as(adm, () => q(`select * from admin_list_users(null,500,0)`), 'authenticated', 'stevejean77@gmail.com');
const found = await as(adm, () => q(`select * from admin_list_users('불량배',500,0)`), 'authenticated', 'stevejean77@gmail.com');
ok(users.length === 3 && found.length === 0, `관리자 계정 목록에서 봇 제외 (${users.length}명)`);

// ---- 3) 되돌림 ----
await db.exec(local(src['pvp_bots_rollback_staging.sql'])); await db.exec(local(src['pvp_bots_rollback_staging.sql']));
const after = await defs();
ok(sigs.every(s => after[s] === before[s]), '되돌림: 함수 6개 원문 그대로');
ok(await val(`select count(*)::int v from auth.users where email like '%@bots.invalid'`) === 0 && await val(`select to_regclass('public.pvp_bots') is null v`)
  && await val(`select count(*)::int v from pg_trigger where tgname='pvp_bot_mail_block'`) === 0 && await val(`select count(*)::int v from profiles where nickname like '불량배%'`) === 0, '되돌림: 봇 계정·표·트리거 삭제 (두 번 실행 안전)');
ok(await val(`select engine_hash v from pvp_policy_v3 where singleton`) === ENGINE_HASH, '되돌림 뒤에도 엔진 해시 그대로');
const checkOk = async () => (await q(local(src['pvp_bots_check_staging.sql'])))[0].ok === true;
// 편집기 방식 3가지: 한 번의 query / 문장별 새 세션(DISCARD ALL) / 통째 exec — 패치·시드·되돌림 전부
for (const mode of ['onequery', 'split', 'whole']) {
  await editorRun(local(src['pvp_bots_patch_staging.sql']), mode); await editorRun(local(src['pvp_bots_seed_staging.sql']), mode);
  ok(await checkOk() && await botRows() === 100, `편집기 방식 ${mode}: 패치→시드→확인 ok`);
  await editorRun(local(src['pvp_bots_rollback_staging.sql']), mode);
  ok(await val(`select to_regclass('public.pvp_bots') is null v`) && await val(`select count(*)::int v from auth.users where email like '%@bots.invalid'`) === 0, `편집기 방식 ${mode}: 되돌림 ok`);
}
// 시드가 중간에 끊겨 일부만 남은 상태: 계정 몇 개 · 프로필 · pvp_bots 행 · 덱 일부
await db.exec(local(src['pvp_bots_patch_staging.sql']));
const leftover = async () => {
  for (const k of [1, 2, 7]) {
    const id = `b0700000-0000-4000-8000-${String(k).padStart(12, '0')}`, nm = '불량배' + String(k).padStart(3, '0');
    await q(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values($1,$2,'{"pvp_bot":true}'::jsonb,$3::jsonb)`, [id, `pvp-bot-${String(k).padStart(3, '0')}@bots.invalid`, JSON.stringify({ name: nm })]);
    if (k !== 7) await q(`insert into pvp_bots(user_id,no,nickname) values($1,$2,$3)`, [id, k, nm]);
    await q(`update profiles set nickname=$2, nick_set=true where id=$1`, [id, nm]);
  }
};
await leftover();
await editorRun(local(src['pvp_bots_seed_staging.sql']), 'split');
ok(await checkOk() && await botRows() === 100, '일부만 남은 상태에서 시드 재실행 → 정상 100명');
await editorRun(local(src['pvp_bots_rollback_staging.sql']), 'whole'); await db.exec(local(src['pvp_bots_patch_staging.sql']));
await leftover(); await q(`delete from pvp_bots`);
await editorRun(local(src['pvp_bots_rollback_staging.sql']), 'split');
ok(await val(`select count(*)::int v from auth.users where email like '%@bots.invalid'`) === 0 && await val(`select count(*)::int v from profiles where nickname like '불량배%'`) === 0, '일부만 남은 상태(pvp_bots 비어 있음)도 되돌림이 정리');
// 봇이 아닌 계정이 봇 id 를 쓰면 STOP (남의 계정은 안 지움)
await db.exec(local(src['pvp_bots_patch_staging.sql']));
await q(`insert into auth.users(id,email) values('b0700000-0000-4000-8000-000000000003','real@x.invalid')`);
await assert.rejects(db.exec(local(src['pvp_bots_seed_staging.sql'])), /STOP: 봇 id 를 봇이 아닌 계정이 쓰고 있음/);
ok(await val(`select count(*)::int v from auth.users where email = 'real@x.invalid'`) === 1 && await botRows() === 0, '봇이 아닌 계정이 봇 id 를 쓰면 STOP (그 계정·다른 행은 그대로)');
await q(`delete from auth.users where email = 'real@x.invalid'`);
await db.exec(local(src['pvp_bots_seed_staging.sql']));
ok(await checkOk(), '되돌린 뒤 다시 패치·시드 가능');
console.log(`ALL PASS (${n})`);
