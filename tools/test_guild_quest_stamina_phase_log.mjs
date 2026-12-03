// 조직 의뢰 2차 (guild_quest_stamina_phase_log_staging.sql) — PGlite 빈 DB 설치 + #807 SQL 위에서 검사.
// 행동력 소모 · 균열 정리는 새 서버 기록(guild_quest_ledger_v5)만 근거. 예전 progress 무시, 기록 시작 이후만.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildSql, INSTALL_ACK } from './build_staging_sql.mjs';
const rd = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const db = new PGlite();
const me = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222';
const q = async (s, p = []) => (await db.query(s, p)).rows, val = async (s, p = []) => (await q(s, p))[0]?.v;
async function as(u, fn, role = 'authenticated') { await q(`select set_config('request.jwt.claim.sub',$1,false)`, [u]); await db.exec(`set role ${role}`); try { return await fn(); } finally { await db.exec('reset role'); } }
const rpc = (s, u = me) => as(u, () => val(s));
const rejects = (s, pat, u = me) => as(u, () => assert.rejects(q(s), pat));
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}',created_at timestamptz default now(),last_sign_in_at timestamptz,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth,public to anon,authenticated,service_role;`);
await db.exec((await buildSql()).replace(`confirmed_ref text := '${INSTALL_ACK}'`, "confirmed_ref text := 'abcdefghijklmnopqrst'"));
const sys = await val('select system_identifier::text v from pg_control_system()');
const fix = s => s.replaceAll("'7703759698107299042'", `'${sys}'`);
const src = await rd('supabase/guild_quest_stamina_phase_log_staging.sql');
await assert.rejects(db.exec(fix(src)), /run guild_quest_claim_enable_staging.sql first/); await db.exec('rollback');
await db.exec(fix(await rd('supabase/guild_quest_claim_enable_staging.sql')));
await assert.rejects(db.exec(src), /STOP: guild quest stamina\/phase log is staging/); await db.exec('rollback');
const sweepBefore = await val(`select pg_get_functiondef('public.story_sweep(int,int,int)'::regprocedure) v`);
await db.exec(fix(src)); await db.exec(fix(src)); // 재실행 안전
// 소탕 래퍼: 기록 한 줄 말고는 phase2 와 같음
const sweepAfter = await val(`select pg_get_functiondef('public.story_sweep(int,int,int)'::regprocedure) v`);
const norm = s => s.replace(/declare u uuid:=auth\.uid\(\); r jsonb;/, 'declare u uuid:=auth.uid();').replace(/ r:=public\._phase2_old_story_sweep\(p_chapter,p_phase,p_runs\);\n perform public\._guild_quest_log_v5\([^\n]*\n return r;/, ' return public._phase2_old_story_sweep(p_chapter,p_phase,p_runs);');
assert.equal(norm(sweepAfter), sweepBefore, 'story_sweep 은 기록 줄만 추가');
assert.equal((await q(fix(await rd('supabase/guild_quest_stamina_phase_log_check_staging.sql'))))[0].ok, true, 'check SQL');
assert.equal((await q(fix(await rd('supabase/guild_quest_claim_enable_check_staging.sql'))))[0].ok, true, '#807 check SQL');

await q(`insert into auth.users(id,email) values($1,'a@x.invalid'),($2,'b@x.invalid')`, [me, other]);
for (const u of [me, other]) await q(`insert into player_state(user_id,level,stamina) values($1,80,500) on conflict (user_id) do update set level=80,stamina=500`, [u]);
const gid = await val(`insert into guilds(name,name_key,boss) values('테스트','테스트',$1) returning id v`, [me]);
await q(`insert into guild_members(user_id,guild_id,role,joined_at) values($1,$3,'boss',now()-interval '30 days'),($2,$3,'member',now()-interval '30 days')`, [me, other, gid]);
const day = await val(`select public._guild_day()::text v`), week = await val(`select public._guild_week()::text v`);
await q(`insert into guild_daily_quests(user_id,day,slot,qkey,goal,progress) values($1,$2,1,'d_stamina',60,60),($1,$2,2,'d_pvp',2,0),($1,$2,3,'d_tower',1,0)`, [me, day]);
let Q = await rpc('select public.guild_quests() v');
assert.deepEqual([Q.daily[0].verified, Q.daily[0].held, Q.daily[0].progress, Q.daily[0].claimable], [true, false, 0, false], '예전 progress 60 무시');
await rejects('select public.guild_quest_claim(1)', /not reached/);

// 스토리 승리 (서버 검증 정산이 battle_events_v2 에 넣는 것과 같은 모양)
const story = async (u, cost, win, target = '1:1') => {
  const sid = await val(`insert into battle_sessions_v2(user_id,request_id,mode,target,party,seed,snapshot,status,finished_at) values($1,gen_random_uuid(),'story',$2,'[]',1,jsonb_build_object('cost',$3::int),'settled',now()) returning id v`, [u, target, cost]);
  await q(`insert into battle_events_v2(session_id,user_id,mode,win,skills,day,week) values($1,$2,'story',$3,0,$4::date,$5::date) on conflict (session_id) do update set win=excluded.win`, [sid, u, win, day, week]);
  return sid;
};
await story(me, 30, false);                    // 패배: 기록 없음
assert.equal(await val(`select count(*)::int v from guild_quest_ledger_v5`), 0);
await story(me, 30, true);
const lost = await story(me, 30, false);
await q(`update battle_events_v2 set win=true where session_id=$1`, [lost]);   // on conflict 로 승리 갱신되는 경로
await q(`update battle_events_v2 set win=true where session_id=$1`, [lost]);   // 중복 기록 X
assert.deepEqual(await q(`select kind, sum(amount)::int n from guild_quest_ledger_v5 where user_id=$1 group by kind order by kind`, [me]), [{ kind: 'phase', n: 2 }, { kind: 'stamina', n: 60 }]);
// 탑 이벤트는 무시
const tsid = await val(`insert into battle_sessions_v2(user_id,request_id,mode,target,party,seed,snapshot,status) values($1,gen_random_uuid(),'tower','normal:1','[]',1,'{"cost":99}','settled') returning id v`, [me]);
await q(`insert into battle_events_v2(session_id,user_id,mode,win,skills,day,week) values($1,$2,'tower',true,0,$3::date,$4::date)`, [tsid, me, day, week]);
assert.equal(await val(`select count(*)::int v from guild_quest_ledger_v5`), 4);
Q = await rpc('select public.guild_quests() v');
assert.deepEqual([Q.daily[0].progress, Q.daily[0].claimable], [60, true]);
assert.equal((await rpc('select public.guild_dots() v')).quest, true);
Q = await rpc('select public.guild_quest_claim(1) v');
assert.equal(Q.got.loyalty, 15); assert.equal(Q.daily[0].claimed, true);
await rejects('select public.guild_quest_claim(1)', /already claimed/);

// 실제 story_sweep 호출: 성공하면 행동력·소탕 횟수 기록, 실패하면 기록 없음 (전체 롤백)
const ph = await q(`select chapter, phase from story_phase_config where chapter>=1 order by chapter, phase limit 1`);
const { chapter: ch, phase: pp } = ph[0];
await q(`update story_progress set data=jsonb_build_object('starter','10111','owned','[]'::jsonb,'cleared',jsonb_build_object($2::text,jsonb_build_array($3::int))) where user_id=$1`, [other, ch, pp]);
await q(`insert into story_progress(user_id,data) select $1, jsonb_build_object('starter','10111','owned','[]'::jsonb,'cleared',jsonb_build_object($2::text,jsonb_build_array($3::int))) where not exists(select 1 from story_progress where user_id=$1)`, [other, ch, pp]);
const rsid = await story(other, 0, false, `${ch}:${pp}`);
await q(`insert into battle_clear_receipts_v2(user_id,mode,target,session_id) values($1,'story',$2,$3)`, [other, `${ch}:${pp}`, rsid]);
const cost = await val(`select public._stamina_cost($1,$2) v`, [ch, pp]);
await rejects(`select public.story_sweep(${ch},${pp},7)`, /invalid runs/, other);
const sw = await rpc(`select public.story_sweep(${ch},${pp},5) v`, other);
assert.equal(sw.runs, 5); assert.equal(sw.stamina, cost * 5);
assert.deepEqual(await q(`select kind, amount, source from guild_quest_ledger_v5 where user_id=$1 order by kind`, [other]), [{ kind: 'phase', amount: 5, source: 'story_sweep' }, ...(cost > 0 ? [{ kind: 'stamina', amount: cost * 5, source: 'story_sweep' }] : [])]);
await q(`update player_state set stamina=0 where user_id=$1`, [other]);
if (cost > 0) await rejects(`select public.story_sweep(${ch},${pp},1)`, /not enough stamina/, other);
assert.equal(await val(`select count(*)::int v from guild_quest_ledger_v5 where user_id=$1`, [other]), cost > 0 ? 2 : 1);

// 주간 균열 정리 · 행동력 헌납: 조직원 기록 합계, 가입 이후만
await q(`delete from guild_weekly_quests where guild_id=$1`, [gid]);
await q(`insert into guild_weekly_quests(guild_id,week,slot,qkey,goal,progress) values($1,$2::date,1,'w_phase',10,999),($1,$2::date,2,'w_stamina',100,999),($1,$2::date,3,'w_tower',4,0)`, [gid, week]);
Q = await rpc('select public.guild_quests() v', other);
assert.deepEqual([Q.weekly[0].verified, Q.weekly[0].progress, Q.weekly[0].mine], [true, 7, 5]);
assert.deepEqual(Q.weekly[0].tiers.map(t => t.claimable), [true, false, false]);
assert.equal(Q.weekly[1].progress, 60 + cost * 5);
assert.equal((await rpc('select public.guild_weekly_claim(1,50) v', other)).weekly[0].tiers[0].claimed, true);
await q(`update guild_members set joined_at=now() where user_id=$1`, [me]);
Q = await rpc('select public.guild_quests() v', me);
assert.deepEqual([Q.weekly[0].progress, Q.weekly[0].mine], [5, 0], '가입 전 기록 제외');

// 권한
await as(me, () => assert.rejects(q('select * from guild_quest_ledger_v5'), /permission denied/));
await as(me, () => assert.rejects(q(`select public._guild_quest_log_v5('${me}'::uuid,'story_clear','x',100,100)`), /permission denied/));
await as(me, () => assert.rejects(q(`select public.story_sweep(1,1,1)`), /permission denied/), 'anon');
console.log(`guild quest stamina/phase log (staging): OK (sweep cost ${cost})`);
