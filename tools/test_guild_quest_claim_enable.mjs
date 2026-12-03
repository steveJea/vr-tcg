// 조직 의뢰 보상 열기 (guild_quest_claim_enable_staging.sql) — 네트워크 없이 PGlite 빈 DB 설치 위에서 검사.
// 근거는 서버 기록(guild_attendance · story_gacha_log · pvp_events_v3 · battle_events_v2 · wallet_log)만, 예전 progress 는 무시.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildSql, INSTALL_ACK } from './build_staging_sql.mjs';
const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const db = new PGlite();
const me = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222', third = '33333333-3333-4333-8333-333333333333';
const q = async (s, p = []) => (await db.query(s, p)).rows, val = async (s, p = []) => (await q(s, p))[0]?.v;
async function as(u, fn) { await q(`select set_config('request.jwt.claim.sub',$1,false)`, [u]); await db.exec('set role authenticated'); try { return await fn(); } finally { await db.exec('reset role'); } }
const rpc = (s, u = me) => as(u, () => val(s));
const rejects = (s, pat, u = me) => as(u, () => assert.rejects(q(s), pat));
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}',created_at timestamptz default now(),last_sign_in_at timestamptz,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth,public to anon,authenticated,service_role;`);
await db.exec((await buildSql()).replace(`confirmed_ref text := '${INSTALL_ACK}'`, "confirmed_ref text := 'abcdefghijklmnopqrst'"));
const sys = await val('select system_identifier::text v from pg_control_system()');
const src = await rd('supabase/guild_quest_claim_enable_staging.sql');
await assert.rejects(db.exec(src), /STOP: guild quest claim enable is staging/); await db.exec('rollback');
const sql = src.replaceAll("'7703759698107299042'", `'${sys}'`);
await db.exec(sql); await db.exec(sql); // 재실행 안전
const chk = (await rd('supabase/guild_quest_claim_enable_check_staging.sql')).replaceAll("'7703759698107299042'", `'${sys}'`);
assert.equal((await q(chk))[0].ok, true, 'check SQL');

await q(`insert into auth.users(id,email) values($1,'a@x.invalid'),($2,'b@x.invalid'),($3,'c@x.invalid')`, [me, other, third]);
for (const u of [me, other, third]) {
  await q(`insert into player_state(user_id,level) values($1,80) on conflict do nothing`, [u]);
  await q(`insert into story_progress(user_id,data) values($1,'{"starter":"10111","owned":[]}') on conflict do nothing`, [u]);
}
const gid = await val(`insert into guilds(name,name_key,boss) values('테스트','테스트',$1) returning id v`, [me]);
await q(`insert into guild_members(user_id,guild_id,role,joined_at) values($1,$3,'boss',now()-interval '30 days'),($2,$3,'member',now()-interval '30 days')`, [me, other, gid]);
const card = await val(`select id v from story_card_pool order by id limit 1`);
const day = await val(`select public._guild_day()::text v`), week = await val(`select public._guild_week()::text v`);
// 일일 3개: PvP 2승 · 인재 소환 1 · 집결 1 — 예전 progress 를 목표치로 위조해 둠 (근거 아님)
await q(`delete from guild_daily_quests where user_id=$1`, [me]);
await q(`insert into guild_daily_quests(user_id,day,slot,qkey,goal,progress) values($1,$2,1,'d_pvp',2,2),($1,$2,2,'d_phase',1,1),($1,$2,3,'d_checkin',1,1)`, [me, day]);
let Q = await rpc('select public.guild_quests() v');
assert.deepEqual(Q.daily.map(x => [x.event, x.verified, x.claimable, x.progress]), [['pvp_win', true, false, 0], ['draw', true, false, 0], ['checkin', true, false, 0]]);
assert.equal((await rpc('select public.guild_dots() v')).quest, false, '위조 progress 로 빨간 점 X');
await rejects('select public.guild_quest_claim(1)', /not reached/);
await rejects('select public.guild_quest_claim(2)', /not reached/);
await rejects('select public.guild_quest_claim(0)', /not reached/);

// PvP: 검증된 승리만
let att = 0;
async function pvp(u, { win = true, verified = true } = {}) {
  const id = await val(`insert into pvp_attempts(user_id,league,mode,season,day,seed,my_snap,opp_snap,my_rating,opp_rating,dw,dl,reported_at,win,verified)
    values($1,'open','1v1',current_date,$2::date,1,'{}','{}',1000,1000,10,10,now(),$3,$4) returning id v`, [u, day, win, verified]);
  await q(`insert into pvp_sessions_v3(id,user_id,request_id,control,engine_hash,expires_at,status,verified) values($1,$2,gen_random_uuid(),'auto','x',now()+interval '1 hour','settled',$3)`, [id, u, verified]);
  if (verified) await q(`insert into pvp_events_v3(session_id,user_id,day,week,win,skills) values($1,$2,$3::date,$4::date,$5,0)`, [id, u, day, week, win]);
  att++; return id;
}
await pvp(me); await pvp(me, { win: false }); await pvp(me, { verified: false });
await rejects('select public.guild_quest_claim(1)', /not reached/);
await pvp(me);
Q = await rpc('select public.guild_quests() v');
assert.equal(Q.daily[0].progress, 2); assert.equal(Q.daily[0].claimable, true);
assert.equal((await rpc('select public.guild_dots() v')).quest, true);
const loy0 = Number(await val(`select coalesce((select balance from loyalty_wallet where user_id=$1),0) v`, [me]));
const got = await rpc('select public.guild_quest_claim(1) v');
assert.equal(got.got.loyalty, 20); assert.equal(got.daily[0].claimed, true); assert.equal(got.daily[0].claimable, false);
assert.equal(Number(await val(`select balance v from loyalty_wallet where user_id=$1`, [me])), loy0 + 20);
await rejects('select public.guild_quest_claim(1)', /already claimed/);
assert.equal(await val(`select count(*)::int v from reward_claims where user_id=$1 and reward_kind='guild_guild_daily_v4' and source_or_period=$2`, [me, `dq:${day}:1:v4`]), 1);

// 소환: 우편 카드(shop)는 제외, 소환권(ticket)은 셈
await q(`insert into story_gacha_log(user_id,card_id,grade,kind) values($1,$2,'NORMAL','shop')`, [me, card]);
await rejects('select public.guild_quest_claim(2)', /not reached/);
await q(`insert into story_gacha_log(user_id,card_id,grade,kind) values($1,$2,'NORMAL','ticket')`, [me, card]);
assert.equal((await rpc('select public.guild_quest_claim(2) v')).daily[1].claimed, true);

// 집결: guild_attendance 기록
await rejects('select public.guild_quest_claim(3)', /not reached/);
await q(`insert into guild_attendance(user_id,day,guild_id) values($1,$2::date,$3)`, [me, day, gid]);
Q = await rpc('select public.guild_quest_claim(3) v');
assert.equal(Q.all_claimable, true); assert.equal(Q.all_paid, 3);
Q = await rpc('select public.guild_quest_claim(0) v');
assert.deepEqual(Q.got, { loyalty: 20 }); assert.equal(Q.all_claimed, true); assert.equal(Q.all_claimable, false);
await rejects('select public.guild_quest_claim(0)', /already claimed/);

// 보류 종류 (행동력): 받기 불가 + held 표시, 3개 보너스도 막힘
await q(`insert into guild_members(user_id,guild_id,role,joined_at) values($1,$2,'member',now())`, [third, gid]);
await q(`delete from guild_daily_quests where user_id=$1`, [third]);
await q(`insert into guild_daily_quests(user_id,day,slot,qkey,goal,progress) values($1,$2,1,'d_stamina',60,60),($1,$2,2,'d_tower',1,0),($1,$2,3,'d_levelup',1,0)`, [third, day]);
Q = await rpc('select public.guild_quests() v', third);
assert.deepEqual(Q.daily.map(x => [x.event, x.held, x.claimable]), [['stamina', true, false], ['tower', false, false], ['levelup', false, false]]);
await rejects('select public.guild_quest_claim(1)', /reward verification pending/, third);
// 탑: 검증 정산된 승리만
const tsess = async (win, status = 'settled') => {
  const sid = await val(`insert into battle_sessions_v2(user_id,request_id,mode,target,party,seed,snapshot,status,finished_at) values($1,gen_random_uuid(),'tower','normal:1','[]',1,'{}',$2,now()) returning id v`, [third, status]);
  await q(`insert into battle_events_v2(session_id,user_id,mode,win,skills,day,week) values($1,$2,'tower',$3,0,$4::date,$5::date)`, [sid, third, win, day, week]);
};
await tsess(false); await tsess(true, 'aborted');
await rejects('select public.guild_quest_claim(2)', /not reached/, third);
await tsess(true);
assert.equal((await rpc('select public.guild_quest_claim(2) v', third)).daily[1].claimed, true);
// 카드 강화: 재화 차감된 card_levelup 줄만
await q(`insert into wallet_log(user_id,delta,after,reason) values($1,'{"gold":5}','{}','card_levelup'),($1,'{"gold":-5}','{}','admin')`, [third]);
await rejects('select public.guild_quest_claim(3)', /not reached/, third);
await q(`insert into wallet_log(user_id,delta,after,reason) values($1,'{"gold":-500,"blood":-10}','{}','card_levelup')`, [third]);
Q = await rpc('select public.guild_quest_claim(3) v', third);
assert.equal(Q.daily[2].claimed, true); assert.equal(Q.all_paid, 2); assert.equal(Q.all_claimable, false);
await rejects('select public.guild_quest_claim(0)', /not reached/, third);

// 주간: 소환 의식 (목표 10). 조직원 가입 이후 기록 합계, 내 기여 1% 이상
await q(`delete from guild_weekly_quests where guild_id=$1`, [gid]);
await q(`insert into guild_weekly_quests(guild_id,week,slot,qkey,goal,progress) values($1,$2::date,1,'w_draw',10,999),($1,$2::date,2,'w_stamina',100,999),($1,$2::date,3,'w_checkin',6,0)`, [gid, week]);
Q = await rpc('select public.guild_quests() v', other);
let wd = Q.weekly[0];
assert.equal(wd.verified, true); assert.equal(wd.progress, 1, '예전 progress 999 무시, me 의 ticket 1줄만'); assert.equal(wd.mine, 0);
assert.equal(wd.tiers.some(t => t.claimable), false);
assert.deepEqual([Q.weekly[1].held, Q.weekly[1].tiers.some(t => t.claimable)], [true, false]);
await rejects('select public.guild_weekly_claim(2,50)', /reward verification pending/, other);
// 가입 전 소환은 주간 기여에서 제외
await q(`update guild_members set joined_at=now() where user_id=$1`, [other]);
await q(`insert into story_gacha_log(user_id,card_id,grade,kind,created_at) values($1,$2,'NORMAL','daily',now()-interval '1 second')`, [other, card]);
Q = await rpc('select public.guild_quests() v', other); assert.equal(Q.weekly[0].mine, 0); assert.equal(Q.weekly[0].progress, 1);
await rejects('select public.guild_weekly_claim(1,50)', /not reached/, other);
for (let i = 0; i < 4; i++) await q(`insert into story_gacha_log(user_id,card_id,grade,kind) values($1,$2,'NORMAL','special')`, [other, card]);
Q = await rpc('select public.guild_quests() v', other); wd = Q.weekly[0];
assert.equal(wd.progress, 5); assert.equal(wd.mine, 4);
assert.deepEqual(wd.tiers.map(t => [t.tier, t.reached, t.claimable]), [[50, true, true], [100, false, false], [150, false, false]]);
assert.deepEqual(wd.top.map(x => x.amount), [4, 1]);
assert.equal((await rpc('select public.guild_dots() v', other)).quest, true);
const exp0 = Number(await val('select exp v from guilds where id=$1', [gid]));
Q = await rpc('select public.guild_weekly_claim(1,50) v', other);
assert.deepEqual(Q.got, { loyalty: 30 }); assert.equal(Q.weekly[0].tiers[0].claimed, true); assert.equal(Q.weekly[0].tiers[0].claimable, false);
await rejects('select public.guild_weekly_claim(1,50)', /already claimed/, other);
await rejects('select public.guild_weekly_claim(1,100)', /not reached/, other);
// third 는 기여 0 → 1% 미만
await rejects('select public.guild_weekly_claim(1,50)', /contribution too low/, third);
// me 도 50% 받기 가능 (조직 세력은 조직당 한 번)
await rpc('select public.guild_weekly_claim(1,50) v', me);
assert.equal(Number(await val('select exp v from guilds where id=$1', [gid])), exp0 + 100);
// 주간 집결: 이 조직에 남은 집결 기록
Q = await rpc('select public.guild_quests() v', me); assert.equal(Q.weekly[2].progress, 1); assert.equal(Q.weekly[2].mine, 1);
await q(`insert into guild_attendance(user_id,day,guild_id) values($1,$2::date,$3)`, [other, day, gid]);
await q(`insert into guild_attendance(user_id,day,guild_id) values($1,($2::date - 1),$3) on conflict do nothing`, [third, day, gid]);
Q = await rpc('select public.guild_quests() v', me);
assert.equal(Q.weekly[2].progress, day === week ? 2 : 3);

// 내부 함수는 외부에서 호출 불가, 공개 RPC 는 로그인 사용자만
await rejects(`select public._guild_quest_user_count_v5('draw','${me}'::uuid,null,current_date,current_date,null)`, /permission denied/);
await db.exec('set role anon'); await assert.rejects(q('select public.guild_quest_claim(1)'), /permission denied/); await db.exec('reset role');
console.log(`guild quest claim enable (staging): OK (pvp attempts ${att})`);
