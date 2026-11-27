// First-clear specialTickets grant: catalog field, no retroactive, no double grant, chapter tickets unchanged.
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const root = new URL('../', import.meta.url);
const rd = f => readFileSync(new URL(f, root), 'utf8');
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };

const finales = { 19:13, 20:13, 21:14, 22:14, 23:16, 24:14 };
for (const [ch, no] of Object.entries(finales)) {
  const s = rd(`js/story-data-ch${ch}.js`);
  const start = s.indexOf('push(') + 5, end = s.lastIndexOf(')');
  const data = JSON.parse(s.slice(start, end));
  const ph = data.phases.find(p => p.no === +no);
  ok(ph?.specialTickets === 10, `${ch}-${no} story-data specialTickets=10`);
  ok(data.phases.filter(p => p.specialTickets).length === 1, `${ch} only the finale has specialTickets`);
}
const cat = rd('supabase/security_phase2_clears.sql');
for (const [ch, no] of Object.entries(finales)) {
  const re = new RegExp(`\\(${ch},${no},'','\\{[^\\n]*"specialTickets":10`);
  ok(re.test(cat), `catalog ${ch}-${no} specialTickets=10`);
}
ok(!/\(20,8,'',\{[^\n]*"specialTickets"/.test(cat) && !/\(23,15,'',\{[^\n]*"specialTickets"/.test(cat), 'mid phases have no specialTickets');
const story = rd('js/story.js');
ok(story.includes('ticket_special.webp') && story.includes('스페셜 소환권 +${tk.special_added}') && story.includes('function toastSpecial') && story.includes('VRSpecial?.refresh'), 'clear-screen / toast UI + VRSpecial.refresh');

const grant = cat.match(/create or replace function public\._clear_grant_v2[\s\S]*?end \$\$;/);
const sync = cat.match(/create or replace function public\._story_ticket_sync[\s\S]*?end \$\$;/);
ok(grant && /special_tickets/.test(grant[0]) && /story_phase_v2/.test(grant[0]), '_clear_grant_v2 accepts special_tickets');
ok(sync && /specialTickets/.test(sync[0]) && /settled_at >= now\(\)/.test(sync[0]), '_story_ticket_sync grants only this-tx first clears');

const db = new PGlite();
await db.exec(`
create schema if not exists auth;
create table auth.users(id uuid primary key);
create table public.reward_claims(
  user_id uuid not null, reward_kind text not null, source_or_period text not null,
  reward jsonb, rule_version int, result jsonb,
  primary key(user_id, reward_kind, source_or_period));
create table public.story_gacha(user_id uuid primary key, last_draw date, tickets int not null default 0, ticket_chapters int[] not null default '{}', updated_at timestamptz);
create table public.special_wallet(user_id uuid primary key, tickets int not null default 0);
create table public.battle_clear_receipts_v2(
  user_id uuid not null, mode text not null, target text not null, session_id uuid, stars int default 0,
  settled_at timestamptz not null default clock_timestamp(), primary key(user_id,mode,target));
create table public.battle_story_defs_v2(chapter int, phase int, variant text, definition jsonb, primary key(chapter,phase,variant));
create table public.story_phase_config(chapter int, phase int, primary key(chapter,phase));
create table public.gem_ledger(user_id uuid, ref text);
create function public._clear_enabled_v2(m text) returns boolean language sql as $$ select true $$;
create function public._gem_day() returns date language sql as $$ select current_date $$;
create function public._gem_chapter_reward() returns int language sql as $$ select 50 $$;
create function public._gem_add(u uuid, f int, p int, reason text, ref text, meta jsonb) returns jsonb language sql as $$ select jsonb_build_object('gem', f) $$;
create function public._wallet_add(u uuid, w jsonb, reason text) returns jsonb language sql as $$ select w $$;
`);
await db.exec(grant[0]);
await db.exec(sync[0]);

const uid = '00000000-0000-0000-0000-000000000001';
await db.exec(`insert into public.battle_story_defs_v2 values
  (19,12,'','{"no":12}'::jsonb),
  (19,13,'','{"no":13,"specialTickets":10}'::jsonb),
  (20,8,'','{"no":8}'::jsonb),
  (20,13,'','{"no":13,"specialTickets":10}'::jsonb);
insert into public.story_phase_config values (19,12),(19,13);`);

// 1) already-cleared finale (old receipt): no special grant, even on sync
await db.exec(`insert into public.battle_clear_receipts_v2(user_id,mode,target,settled_at)
  values ('${uid}','story','19:13', now() - interval '2 days');`);
let r = await db.query(`select public._story_ticket_sync('${uid}'::uuid) v`);
ok(r.rows[0].v.special_added === 0 && r.rows[0].v.special_tickets === 0, 'already-cleared 19-13 is not granted retroactively');

// 2) first clear of 20-13 in this transaction (chapter 20 not fully configured → chapter tickets stay 0)
await db.exec(`insert into public.battle_clear_receipts_v2(user_id,mode,target)
  values ('${uid}','story','20:13');`);
r = await db.query(`select public._story_ticket_sync('${uid}'::uuid) v`);
ok(r.rows[0].v.special_added === 10 && r.rows[0].v.special_tickets === 10 && r.rows[0].v.special_phases?.[0]==='20:13', 'first clear 20-13 grants special 10');
ok((r.rows[0].v.added|0) === 0, 'chapter tickets not granted for incomplete chapter 20');

// 3) same-tx second sync is idempotent (claim exists)
r = await db.query(`select public._story_ticket_sync('${uid}'::uuid) v`);
ok(r.rows[0].v.special_added === 0 && r.rows[0].v.special_tickets === 10, 'same-tx second sync does not double-grant');

// 4) new transaction replay (receipt already there, settled_at in the past relative to new now? 
//    We just stay in same connection; start a new tx with begin after commit)
await db.exec('commit'); // pglite may autocommit; force a new now() window
await db.exec(`update public.battle_clear_receipts_v2 set settled_at = now() - interval '1 second' where user_id='${uid}' and target='20:13'`);
r = await db.query(`select public._story_ticket_sync('${uid}'::uuid) v`);
ok(r.rows[0].v.special_added === 0 && r.rows[0].v.special_tickets === 10, 'replay / later sync does not grant again');

// 5) chapter-complete still grants normal tickets 10 + gem 50, and 19-13 old receipt still no special
await db.exec(`insert into public.battle_clear_receipts_v2(user_id,mode,target,settled_at)
  values ('${uid}','story','19:12', now() - interval '2 days')
  on conflict do nothing;`);
r = await db.query(`select public._story_ticket_sync('${uid}'::uuid) v`);
ok(r.rows[0].v.added === 10 && r.rows[0].v.chapters?.includes(19), 'chapter 19 first complete still grants normal tickets 10');
const gacha = await db.query(`select tickets from public.story_gacha where user_id='${uid}'`);
ok(gacha.rows[0].tickets === 10, 'story_gacha tickets = 10');
const sp = await db.query(`select tickets from public.special_wallet where user_id='${uid}'`);
ok(sp.rows[0].tickets === 10, 'special_wallet still 10 after chapter ticket grant');
const claims = await db.query(`select reward_kind, source_or_period, reward from public.reward_claims where user_id='${uid}' order by 1,2`);
ok(claims.rows.some(x => x.reward_kind==='chapter_v2' && x.source_or_period==='chapter:19' && x.reward.tickets===10 && x.reward.gem===50), 'chapter_v2 claim is tickets 10 + gem 50');
ok(claims.rows.some(x => x.reward_kind==='story_phase_v2' && x.source_or_period==='story:20:13' && x.reward.special_tickets===10), 'story_phase_v2 claim for 20-13');
ok(!claims.rows.some(x => x.source_or_period==='story:19:13'), 'no special claim for already-cleared 19-13');

// 6) SQL files guards exist
const st = rd('supabase/fix_story_final_special_tickets_staging.sql');
const pr = rd('supabase/fix_story_final_special_tickets_production.sql');
ok(st.includes('7703759698107299042') && pr.includes('7692130048193495360'), 'SQL guards present');
ok(/STOP: story finale special tickets update is staging only/.test(st) && /production htarwisgkkphutxxnuak/.test(pr), 'SQL stop messages');

console.log('ALL OK');
await db.close();
