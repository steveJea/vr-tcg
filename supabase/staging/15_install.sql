-- ⚠ 테스트 전용 15/15. 운영 실행 금지. 파일 전체를 번호 순서대로 실행.
-- 대상 프로젝트: cuyqchmdcnsgzkwyclji; 운영 htarwisgkkphutxxnuak 금지.
-- 완료한 파일은 다시 실행해도 건너뜀. 중간 오류는 해당 파일만 되돌아감.
-- 실제 project_ref는 SQL Editor가 보장해서 제공하지 않음: DB 고유번호를 대조.
-- 지정 테스트 DB의 식별번호와 일치할 때만 허용. guard 삭제/SET 우회 금지.
-- docs/STAGING.md 및 supabase/staging/README.md 먼저 확인.

begin;
do $vr_project_guard$
declare
  confirmed_ref text := 'cuyqchmdcnsgzkwyclji';
  expected_db_id text := '7703759698107299042';
  actual_db_id text;
begin
  if confirmed_ref is distinct from 'cuyqchmdcnsgzkwyclji' or confirmed_ref = 'htarwisgkkphutxxnuak' then
    raise exception 'STOP: 지정한 테스트 프로젝트만 허용합니다. 운영 DB 금지.';
  end if;
  if expected_db_id !~ '^[0-9]{16,20}$' then
    raise exception 'STOP: 테스트 DB의 실제 고유번호가 아직 등록되지 않았습니다. 안내 문서를 확인하세요.';
  end if;
  select system_identifier::text into actual_db_id from pg_catalog.pg_control_system();
  if actual_db_id is distinct from expected_db_id then
    raise exception 'STOP: 현재 접속한 DB가 지정된 테스트 DB와 다릅니다. 실행 금지.';
  end if;
exception when insufficient_privilege or undefined_function then
  raise exception 'STOP: DB 식별 조회 권한/기능이 없어 안전하게 중단합니다. guard를 삭제하지 마세요.';
end $vr_project_guard$;

-- 설치 기록은 API에서 접근할 수 없는 별도 스키마에 저장.
select pg_advisory_xact_lock(20261107, 490);
create schema if not exists vr_staging_install;
revoke all on schema vr_staging_install from public, anon, authenticated;
create table if not exists vr_staging_install.parts (
  part_no integer primary key, bundle_hash text not null, part_hash text not null,
  project_ref text not null, db_id text not null, applied_at timestamptz not null default now()
);
alter table vr_staging_install.parts enable row level security;
revoke all on vr_staging_install.parts from public, anon, authenticated;
set local check_function_bodies = off;

do $vr_install_part$
begin
  if exists (select 1 from vr_staging_install.parts where bundle_hash <> 'b1a1a170293f68e7d9c3025e12dfceb78674c22a3f87572f23d0101d9e1a6bfd' or project_ref <> 'cuyqchmdcnsgzkwyclji' or db_id <> '7703759698107299042') then
    raise exception 'STOP: 다른 버전/DB의 설치 기록입니다. 파일을 섞지 마세요.';
  end if;
  if exists (select 1 from vr_staging_install.parts where part_no = 15) then
    if not exists (select 1 from vr_staging_install.parts where part_no = 15 and part_hash = '38d79d80a1ac1d989814493f501d4241d1a09a51a3ca2aab83f10fc4e2c528eb') then
      raise exception 'STOP: 완료한 파일과 내용이 다릅니다.';
    end if;
    raise notice '15_install.sql: 이미 완료, 변경 없이 건너뜀';
    return;
  end if;
  if (select count(*) from vr_staging_install.parts where part_no < 15) <> 14 then
    raise exception 'STOP: 앞 번호 파일을 먼저 실행하세요 (15_install.sql).';
  end if;
  -- 설치 도중에는 클라이언트가 미완성 게임 스키마에 접근하지 못함. 마지막에만 개방.
  revoke usage on schema public from public, anon, authenticated;
  execute $vr_statement$-- Facilities are account-Lv20 features, NOT training-building upgrades.
-- Preserve every existing receipt, building level, EXP rate, price, material and job.
do $facility_policy$
declare levels jsonb:=public._unlock_levels(); intros jsonb:=public._unlock_intros(); e jsonb:='{"key":"facilities","level":20,"title":"연마소 · 도장","text":"⚒️ 연마소 · 🥋 도장 오픈","reward":{"gold":5000},"route":"camp","trigger":"","source_text":"연마소, 도장 설명"}'::jsonb;
begin
 levels:=levels||'{"forge":20,"dojo":20}'::jsonb;
 if not exists(select 1 from jsonb_array_elements(intros) x where x->>'key'=e->>'key') then
  intros:=intros||jsonb_build_array(e);
  select jsonb_agg(x order by (x->>'level')::int,ord) into intros from jsonb_array_elements(intros) with ordinality a(x,ord);
 end if;
 -- CREATE OR REPLACE retains existing function OIDs and ACLs.
 execute format('create or replace function public._unlock_levels() returns jsonb language sql immutable as %L','select '||quote_literal(levels::text)||'::jsonb');
 execute format('create or replace function public._unlock_intros() returns jsonb language sql immutable as %L','select '||quote_literal(intros::text)||'::jsonb');
end $facility_policy$;$vr_statement$;
  execute $vr_statement$do $facility_functions$
declare f record; rule jsonb; body text;
begin
 for rule in select * from jsonb_array_elements($rules$[
  {"name":"camp_forge_start","old":"if (_camp_st(uid)).camp_lv < _camp_forge_lv() then raise exception 'forge locked'; end if;","new":"perform public._unlock_require('forge'); -- facility-account-v1"},
  {"name":"camp_dojo_unlock","old":"if cs.camp_lv < _camp_dojo_lv() then raise exception 'dojo locked'; end if;","new":"perform public._unlock_require('dojo'); -- facility-account-v1"},
  {"name":"camp_dojo_start","old":"begin","new":"begin\n  perform public._unlock_require('dojo'); -- facility-account-v1"},
  {"name":"_camp_json","old":"'forge_lv', _camp_forge_lv(),","new":"'forge_account_level', 20, 'dojo_account_level', 20, 'forge_open', plv >= 20, 'dojo_open', plv >= 20, -- facility-account-v1\n    'forge_lv', _camp_forge_lv(),"}
 ]$rules$::jsonb) loop
  select p.prosrc,pg_get_functiondef(p.oid) def into strict f from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname=rule->>'name';
  if position('facility-account-v1' in f.prosrc)>0 then continue; end if;
  if position(rule->>'old' in f.prosrc)=0 then raise exception 'STOP: unexpected facility function: %',rule->>'name'; end if;
  if rule->>'name'='camp_dojo_start' then body:=regexp_replace(f.prosrc,'\mbegin\M',rule->>'new','i');
  else body:=replace(f.prosrc,rule->>'old',rule->>'new'); end if;
  execute replace(f.def,f.prosrc,body);
 end loop;
end $facility_functions$;$vr_statement$;
  execute $vr_statement$revoke all on function public._unlock_levels(),public._unlock_intros(),public._unlock_require(text),public._unlock_pvp_key(text,text),public._unlock_chapter1(text),public._unlock_intro_eligible(uuid,jsonb),public._unlock_action_done(uuid,text),public._unlock_camp_action() from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$-- CREATE OR REPLACE above does not touch the older helper ACLs; explicitly keep all new helpers private.
revoke all on function public.unlock_status(),public.unlock_intro_claim(text) from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$grant execute on function public.unlock_status(),public.unlock_intro_claim(text) to authenticated;$vr_statement$;
  execute $vr_statement$-- 설치본의 단일 트랜잭션에 포함
notify pgrst,'reload schema';$vr_statement$;
  execute $vr_statement$-- ===== SOURCE: security_phase5_arcade.sql =====
-- 보안 5단계: 아케이드. 기존 스테이징 업그레이드 전용, 전체 파일 1회 실행(재실행 안전).
-- 운영 금지. 원본 matches/과거 지급은 보존하되 검증 전 기록은 공식 전적·랭킹·미션에 합산하지 않음.
-- 설치본의 단일 트랜잭션에 포함
-- Phase5 cluster guard is enforced by installer outer guard.
create table if not exists public.arcade_policy_v5 (
 singleton boolean primary key default true check(singleton), enabled boolean not null default true, engine_hash text not null check(engine_hash ~ '^[a-f0-9]{64}$'));$vr_statement$;
  execute $vr_statement$insert into public.arcade_policy_v5(singleton,engine_hash) values(true,'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829')
on conflict(singleton) do update set engine_hash=excluded.engine_hash;$vr_statement$;
  execute $vr_statement$create table if not exists public.arcade_sessions_v5 (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade, request uuid not null,
 seed bigint not null check(seed between 0 and 4294967295), options jsonb not null,
 engine_hash text not null, status text not null default 'active' check(status in('active','settled')),
 created_at timestamptz not null default now(), expires_at timestamptz not null default (now()+interval '2 hours'),
 submission jsonb, result jsonb, unique(user_id,request));$vr_statement$;
  execute $vr_statement$create unique index if not exists arcade_one_active_v5 on public.arcade_sessions_v5(user_id) where status='active';$vr_statement$;
  execute $vr_statement$create index if not exists arcade_session_day_v5 on public.arcade_sessions_v5(user_id,created_at);$vr_statement$;
  execute $vr_statement$create table if not exists public.arcade_records_v5 (
 session_id bigint primary key references public.arcade_sessions_v5(id), user_id uuid not null references auth.users(id) on delete cascade,
 result text not null check(result in('win','lose','draw')), verified boolean not null,
 skills int not null default 0 check(skills between 0 and 20000), turns int not null default 0 check(turns between 0 and 400),
 damage bigint not null default 0 check(damage>=0), mvp_id text, mvp_name text, merc_id text,
 day date not null default public._gem_day(), week date not null default public._weekly_week(), created_at timestamptz not null default now(),
 check(verified or (result='lose' and skills=0 and damage=0)));$vr_statement$;
  execute $vr_statement$create index if not exists arcade_records_user_v5 on public.arcade_records_v5(user_id,day,week);$vr_statement$;
  execute $vr_statement$alter table public.arcade_policy_v5 enable row level security;$vr_statement$;
  execute $vr_statement$alter table public.arcade_sessions_v5 enable row level security;$vr_statement$;
  execute $vr_statement$alter table public.arcade_records_v5 enable row level security;$vr_statement$;
  execute $vr_statement$revoke all on public.arcade_policy_v5,public.arcade_sessions_v5,public.arcade_records_v5 from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$revoke all on sequence public.arcade_sessions_v5_id_seq from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$create or replace function public._arcade_enabled_v5() returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select coalesce((select enabled from public.arcade_policy_v5 where singleton),false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._arcade_options_v5(o jsonb) returns jsonb language plpgsql immutable set search_path=pg_catalog,public,pg_temp as $$
begin
 if o is null or jsonb_typeof(o)<>'object' or (select count(*) from jsonb_object_keys(o))<>3 or not(o ?& array['grades','turns','clearFirst'])
 or o->'turns' not in ('0'::jsonb,'10'::jsonb,'40'::jsonb) or jsonb_typeof(o->'clearFirst')<>'boolean' then raise exception 'invalid arcade options'; end if;
 if o->'grades'<>'null'::jsonb then
  if jsonb_typeof(o->'grades')<>'array' then raise exception 'invalid arcade options'; end if;
  if jsonb_array_length(o->'grades') not between 1 and 6
  or exists(select 1 from jsonb_array_elements(o->'grades') g where g not in ('"NORMAL"','"RARE"','"HIGH RARE"','"SUPER RARE"','"ULTRA RARE"','"MYTHIC RARE"'))
  or (select count(distinct g) from jsonb_array_elements(o->'grades') g)<>jsonb_array_length(o->'grades') then raise exception 'invalid arcade options'; end if;
 end if;return o;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._arcade_close_v5(s public.arcade_sessions_v5, sub jsonb, r jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare receipt jsonb; verified_ boolean:=r is not null;
begin
 if r is null then r:=jsonb_build_object('result','lose','reason','forfeit','skills',0,'turns',0,'damage',0); end if;
 receipt:=r||jsonb_build_object('session_id',s.id::text,'verified',verified_);
 insert into public.arcade_records_v5(session_id,user_id,result,verified,skills,turns,damage,mvp_id,mvp_name,merc_id)
 values(s.id,s.user_id,r->>'result',verified_,(r->>'skills')::int,(r->>'turns')::int,(r->>'damage')::bigint,r->>'mvp_id',r->>'mvp_name',r->>'merc_id');
 update public.arcade_sessions_v5 set status='settled',submission=sub,result=receipt where id=s.id;
 return jsonb_build_object('ok',true,'status','settled','result',receipt);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_start_v5(p_request uuid,p_options jsonb,p_engine_hash text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s public.arcade_sessions_v5; pol public.arcade_policy_v5; seed_ bigint;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('arcade-v5:'||u::text));
 select * into pol from public.arcade_policy_v5 where singleton for share;
 if pol.enabled is not true or pol.engine_hash is distinct from p_engine_hash then raise exception 'verifier unavailable'; end if;
 perform public._arcade_options_v5(p_options);if p_request is null then raise exception 'request required';end if;
 select * into s from public.arcade_sessions_v5 where user_id=u and request=p_request;
 if found then
  if s.options is distinct from p_options or s.engine_hash is distinct from p_engine_hash then raise exception 'request conflict';end if;
  return jsonb_build_object('ok',true,'id',s.id::text,'seed',s.seed,'options',s.options,'status',s.status,'result',s.result);
 end if;
 for s in select * from public.arcade_sessions_v5 where user_id=u and status='active' for update loop
  if s.expires_at>now() then raise exception 'active session';end if;
  perform public._arcade_close_v5(s,jsonb_build_object('expired',true),null);
 end loop;
 if (select count(*) from public.arcade_sessions_v5 where user_id=u and created_at>=(public._gem_day()::timestamp at time zone 'Asia/Seoul'))>=500
 or exists(select 1 from public.arcade_sessions_v5 where user_id=u and created_at>now()-interval '2 seconds') then raise exception 'rate limited';end if;
 seed_:=(('x'||substr(replace(gen_random_uuid()::text,'-',''),1,8))::bit(32)::bigint);
 insert into public.arcade_sessions_v5(user_id,request,seed,options,engine_hash) values(u,p_request,seed_,p_options,p_engine_hash) returning * into s;
 return jsonb_build_object('ok',true,'id',s.id::text,'seed',s.seed,'options',s.options,'status',s.status,'result',s.result);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_engine_session_v5(p_uid uuid,p_id bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.arcade_sessions_v5;
begin
 select * into s from public.arcade_sessions_v5 where id=p_id and user_id=p_uid;
 if not found then raise exception 'session not found';end if;
 return jsonb_build_object('id',s.id::text,'seed',s.seed,'options',s.options,'engine_hash',s.engine_hash,'status',s.status,'result',s.result);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_engine_settle_v5(p_uid uuid,p_id bigint,p_engine_hash text,p_submission jsonb,p_result jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.arcade_sessions_v5; pol public.arcade_policy_v5;
begin
 perform pg_advisory_xact_lock(hashtext('arcade-v5:'||p_uid::text));
 select * into pol from public.arcade_policy_v5 where singleton for share;
 select * into s from public.arcade_sessions_v5 where id=p_id and user_id=p_uid for update;
 if not found then raise exception 'session not found';end if;
 if s.status='settled' then
  if s.submission is distinct from p_submission and s.submission<>'{"expired":true}'::jsonb then raise exception 'submission conflict';end if;
  return jsonb_build_object('ok',true,'status','settled','result',s.result);
 end if;
 if p_submission is null or jsonb_typeof(p_submission)<>'object' or (select count(*) from jsonb_object_keys(p_submission))<>1 then raise exception 'invalid submission';end if;
 if p_submission<>'{"forfeit":true}'::jsonb and (not(p_submission?'actions') or jsonb_typeof(p_submission->'actions')<>'array' or jsonb_array_length(p_submission->'actions')>20000) then raise exception 'invalid submission';end if;
 if s.expires_at<=now() or p_submission='{"forfeit":true}'::jsonb then return public._arcade_close_v5(s,p_submission,null);end if;
 if pol.enabled is not true or pol.engine_hash is distinct from p_engine_hash or s.engine_hash is distinct from p_engine_hash then raise exception 'verifier unavailable';end if;
 if p_result is null or jsonb_typeof(p_result)<>'object' or p_result->>'result' not in ('win','lose','draw')
 or p_result->>'reason' not in ('ko','hp','cards','draw') or (p_result->>'skills')::int not between 0 and 20000 or (p_result->>'turns')::int not between 1 and 400
 or (p_result->>'damage')::bigint<0 then raise exception 'invalid server verdict';end if;
 return public._arcade_close_v5(s,p_submission,p_result);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_record_v5() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'login required';end if;
 return(select jsonb_build_object('wins',count(*) filter(where result='win'),'losses',count(*) filter(where result='lose'),'draws',count(*) filter(where result='draw')) from public.arcade_records_v5 where user_id=auth.uid());
end $$;$vr_statement$;
  execute $vr_statement$-- The old raw report remains private legacy history, never an authoritative source.
revoke all on public.matches from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$grant select on public.matches to authenticated;$vr_statement$;
  execute $vr_statement$-- Column grants can survive table-level REVOKE in older installations.
do $$declare c record;begin for c in select attname from pg_attribute where attrelid='public.matches'::regclass and attnum>0 and not attisdropped loop execute format('revoke insert(%I),update(%I),references(%I) on public.matches from public,anon,authenticated',c.attname,c.attname,c.attname);end loop;end $$;$vr_statement$;
  execute $vr_statement$drop policy if exists matches_own_insert on public.matches;$vr_statement$;
  execute $vr_statement$create or replace view public.rankings_weekly
with (security_invoker = false) as
select
  row_number() over (order by sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end) desc,
                              count(*) filter (where m.result = 'win') desc,
                              min(m.created_at)) as rank,
  p.nickname,
  sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end)::int as score,
  (count(*) filter (where m.result = 'win'))::int as wins,
  (count(*) filter (where m.result = 'draw'))::int as draws,
  (count(*) filter (where m.result not in ('win','draw')))::int as losses,
  (m.user_id = auth.uid()) as is_me
from public.arcade_records_v5 m
join public.profiles p on p.id = m.user_id
where m.created_at >= (date_trunc('week', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')
group by m.user_id, p.nickname;$vr_statement$;
  execute $vr_statement$create or replace view public.rankings_all
with (security_invoker = false) as
select
  row_number() over (order by sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end) desc,
                              count(*) filter (where m.result = 'win') desc,
                              min(m.created_at)) as rank,
  p.nickname,
  sum(case m.result when 'win' then 3 when 'draw' then 1 else 0 end)::int as score,
  (count(*) filter (where m.result = 'win'))::int as wins,
  (count(*) filter (where m.result = 'draw'))::int as draws,
  (count(*) filter (where m.result not in ('win','draw')))::int as losses,
  (m.user_id = auth.uid()) as is_me
from public.arcade_records_v5 m
join public.profiles p on p.id = m.user_id
group by m.user_id, p.nickname;$vr_statement$;
  execute $vr_statement$revoke all on public.rankings_weekly, public.rankings_all from anon, authenticated;$vr_statement$;
  execute $vr_statement$grant select on public.rankings_weekly, public.rankings_all to anon, authenticated;$vr_statement$;
  execute $vr_statement$-- Replace only progress suppliers; existing verified phase2/3 events still count.
do $$begin if to_regprocedure('public._phase5_old_mission_prog(uuid,text,boolean)') is null then alter function public._clear_mission_prog_v2(uuid,text,boolean) rename to _phase5_old_mission_prog;end if;
if to_regprocedure('public._phase5_old_ach_prog(uuid,text)') is null then alter function public._ach_prog(uuid,text) rename to _phase5_old_ach_prog;end if;end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_mission_prog_v2(u uuid,k text,w boolean) returns int language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select public._phase5_old_mission_prog(u,k,w)+coalesce((select case k when 'skill' then sum(skills) else count(*) end from public.arcade_records_v5
 where user_id=u and verified and case when w then week=public._weekly_week() else day=public._gem_day() end
 and case k when 'arcade' then true when 'win' then result='win' when 'skill' then true else false end),0)::int
$$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_missions_json_v2(u uuid,w boolean) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare defs jsonb:=case when w then public._weekly_defs() else public._daily_defs() end; period_ date:=case when w then public._weekly_week() else public._gem_day() end;
 claimed_ jsonb; missions jsonb:='[]'; m jsonb; n int; done_ int:=0; a public.daily_attend; res jsonb;
begin
 if w then select claimed into claimed_ from public.weekly_progress where user_id=u and week=period_;
 else select claimed into claimed_ from public.daily_progress where user_id=u and day=period_; end if;
 claimed_:=coalesce(claimed_,'[]');
 for m in select * from jsonb_array_elements(defs) loop
  n:=public._clear_mission_prog_v2(u,m->>'key',w); if n>=(m->>'goal')::int then done_:=done_+1; end if;
  missions:=missions||jsonb_build_array(m||jsonb_build_object('prog',least(n,(m->>'goal')::int),'held',m->>'key'='arcade' and not public._arcade_enabled_v5(),'claimed',claimed_ ? (m->>'key')));
 end loop;
 res:=jsonb_build_object('ok',true,'reward_held',false,'missions',missions,'next_reset',((period_+case when w then 7 else 1 end)::timestamp at time zone 'Asia/Seoul'),
 'all',jsonb_build_object('reward',case when w then public._weekly_all_reward() else public._daily_all_reward() end,'done',done_,'goal',jsonb_array_length(defs),'claimed',claimed_ ? 'all','held',not public._arcade_enabled_v5()));
 if w then return res||jsonb_build_object('week',period_); end if;
 select * into a from public.daily_attend where user_id=u;
 return res||jsonb_build_object('day',period_,'attend',jsonb_build_object('rewards',public._attend_defs(),'step',case when coalesce(a.step,0)>=7 and a.last_day<period_ then 0 else coalesce(a.step,0) end,'today',a.last_day=period_,'total',coalesce(a.total,0)));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._daily_json(p_uid uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_missions_json_v2(p_uid,false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._weekly_json(p_uid uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_missions_json_v2(p_uid,true) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_mission_claim_v2(k text,w boolean) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); period_ date:=case when w then public._weekly_week() else public._gem_day() end; m jsonb; claimed_ jsonb; res jsonb;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if k in ('arcade','all') and not public._arcade_enabled_v5() then raise exception 'reward verification pending';end if;
 if k='all' then
  if exists(select 1 from jsonb_array_elements(case when w then public._weekly_defs() else public._daily_defs() end) x where public._clear_mission_prog_v2(u,x->>'key',w)<(x->>'goal')::int) then raise exception 'not done';end if;
  m:=jsonb_build_object('reward',case when w then public._weekly_all_reward() else public._daily_all_reward() end);
 else
 select x into m from jsonb_array_elements(case when w then public._weekly_defs() else public._daily_defs() end) x where x->>'key'=k;
 if m is null then raise exception 'invalid mission'; end if;
 if public._clear_mission_prog_v2(u,k,w)<(m->>'goal')::int then raise exception 'not done'; end if;
 end if;
 if w then
  insert into public.weekly_progress(user_id,week) values(u,period_) on conflict do nothing;
  select claimed into claimed_ from public.weekly_progress where user_id=u and week=period_ for update;
 else
  insert into public.daily_progress(user_id,day) values(u,period_) on conflict do nothing;
  select claimed into claimed_ from public.daily_progress where user_id=u and day=period_ for update;
 end if;
 if claimed_ ? k then raise exception 'already claimed'; end if;
 if w then update public.weekly_progress set claimed=claimed||to_jsonb(k) where user_id=u and week=period_;
 else update public.daily_progress set claimed=claimed||to_jsonb(k) where user_id=u and day=period_; end if;
 res:=public._daily_grant(u,m->'reward',case when w then 'weekly' else 'daily' end,(case when w then 'weekly:' else 'daily:' end)||period_||':'||k);
 return public._clear_missions_json_v2(u,w)||res||jsonb_build_object('got',m->'reward');
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.daily_claim(p_key text) returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_mission_claim_v2(p_key,false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public.weekly_claim(p_key text) returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_mission_claim_v2(p_key,true) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._ach_prog(p_uid uuid,p_id text) returns int language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if p_id='arcade_wins' then return(select count(*)::int from public.arcade_records_v5 where user_id=p_uid and verified and result='win');end if;
 if p_id='skill_uses' then return public._phase5_old_ach_prog(p_uid,p_id)+(select coalesce(sum(skills),0)::int from public.arcade_records_v5 where user_id=p_uid and verified);end if;
 return public._phase5_old_ach_prog(p_uid,p_id);
end $$;$vr_statement$;
  execute $vr_statement$do $$declare src text;begin
 src:=pg_get_functiondef('public._ach_json(uuid)'::regprocedure);
 execute replace(src,'''pvp_tier'')','''pvp_tier'',''arcade_wins'')');
end $$;$vr_statement$;
  execute $vr_statement$-- Explicit ACLs even when the project's default privileges are broad.
revoke all on function public._arcade_enabled_v5(),public._arcade_options_v5(jsonb),public._arcade_close_v5(public.arcade_sessions_v5,jsonb,jsonb),public._phase5_old_mission_prog(uuid,text,boolean),public._phase5_old_ach_prog(uuid,text),public._clear_mission_prog_v2(uuid,text,boolean),public._clear_missions_json_v2(uuid,boolean),public._clear_mission_claim_v2(text,boolean),public._ach_prog(uuid,text) from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$revoke all on function public.arcade_start_v5(uuid,jsonb,text),public.arcade_record_v5(),public.arcade_engine_session_v5(uuid,bigint),public.arcade_engine_settle_v5(uuid,bigint,text,jsonb,jsonb) from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$grant execute on function public.arcade_start_v5(uuid,jsonb,text),public.arcade_record_v5() to authenticated;$vr_statement$;
  execute $vr_statement$do $$declare f record;begin if exists(select 1 from pg_roles where rolname='service_role') then
 revoke all on public.arcade_policy_v5,public.arcade_sessions_v5,public.arcade_records_v5 from service_role;
 revoke all on sequence public.arcade_sessions_v5_id_seq from service_role;
 for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname like '%arcade%v5' or p.proname like '_phase5_%') loop execute format('revoke all on function %s from service_role',f.sig);end loop;
 grant execute on function public.arcade_engine_session_v5(uuid,bigint),public.arcade_engine_settle_v5(uuid,bigint,text,jsonb,jsonb) to service_role;
 end if;end $$;$vr_statement$;
  execute $vr_statement$-- 설치본의 단일 트랜잭션에 포함
select 'phase5 arcade verification installed — staging only' as result;$vr_statement$;
  execute $vr_statement$-- ===== SOURCE: security_phase6_story_tower.sql =====
-- 보안 6단계: 시련의 탑 소탕만 서버가 같은 전투를 다시 계산한다.
-- 스토리·수동 탑·특강은 기존 plausibility-v3 그대로다. 이 파일은 그 승패를 다시 증명하지 않는다.
-- 기존 스테이징 업그레이드 전용. 전체 파일 1회 실행(재실행 안전). 운영 금지.
-- 진행·잔액·이미 받은 보상은 지우거나 다시 주지 않는다.
-- 설치본의 단일 트랜잭션에 포함
-- Phase6 cluster guard is enforced by installer outer guard.

create table if not exists public.battle_replay_policy_v6 (
 singleton boolean primary key default true check (singleton),
 enabled boolean not null default false,
 engine_hash text not null check (engine_hash ~ '^[a-f0-9]{64}$'));$vr_statement$;
  execute $vr_statement$-- Starts off. Re-running this file updates the engine hash only and does not turn enforcement on.
insert into public.battle_replay_policy_v6(singleton, enabled, engine_hash)
 values (true, false, 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066')
 on conflict (singleton) do update set engine_hash = excluded.engine_hash;$vr_statement$;
  execute $vr_statement$alter table public.battle_replay_policy_v6 enable row level security;$vr_statement$;
  execute $vr_statement$revoke all on public.battle_replay_policy_v6 from public, anon, authenticated;$vr_statement$;
  execute $vr_statement$do $$ begin
 if to_regprocedure('public._phase6_old_finish_v2(uuid,jsonb)') is null then
  alter function public.battle_session_finish_v2(uuid, jsonb) rename to _phase6_old_finish_v2;
 end if;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_session_finish_v2(p_session uuid, p_report jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare m text;
begin
 select mode into m from public.battle_sessions_v2 where id = p_session and user_id = auth.uid();
 if m = 'tower_sweep' and coalesce((select enabled from public.battle_replay_policy_v6 where singleton), false) then
  raise exception 'sweep replay required';
 end if;
 return public._phase6_old_finish_v2(p_session, p_report);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_sweep_session_v6(p_uid uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.battle_sessions_v2;
begin
 if p_uid is null or p_id is null then raise exception 'battle session not found'; end if;
 select * into s from public.battle_sessions_v2 where id = p_id and user_id = p_uid;
 if not found or s.mode <> 'tower_sweep' then raise exception 'battle session not found'; end if;
 return jsonb_build_object('ok', true, 'id', s.id, 'mode', s.mode, 'target', s.target, 'seed', s.seed,
  'snapshot', s.snapshot, 'status', s.status, 'expires_at', s.expires_at, 'submission', s.submission, 'settlement', s.settlement);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_sweep_settle_v6(p_uid uuid, p_id uuid, p_engine_hash text, p_result jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.battle_sessions_v2; pol public.battle_replay_policy_v6; tp public.tower_progress;
 tw text; fl int; win_ boolean; reason_ text; tr int; mt int; first_ boolean; baseline int;
 rw jsonb; cur jsonb; pay jsonb := '{}'::jsonb; res jsonb;
begin
 if p_uid is null or p_id is null then raise exception 'battle session not found'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:' || p_uid::text));
 perform pg_advisory_xact_lock(hashtext('gem:' || p_uid::text));
 select * into pol from public.battle_replay_policy_v6 where singleton;
 select * into s from public.battle_sessions_v2 where id = p_id and user_id = p_uid for update;
 if not found or s.mode <> 'tower_sweep' then raise exception 'battle session not found'; end if;
 if s.status = 'settled' then
  if p_result is null or s.submission is distinct from p_result then raise exception 'submission conflict'; end if;
  return s.settlement;
 end if;
 if s.status <> 'issued' then raise exception 'battle session closed'; end if;
 if s.expires_at <= clock_timestamp() then
  update public.battle_sessions_v2 set status = 'expired', finished_at = clock_timestamp() where id = s.id and status = 'issued';
  return jsonb_build_object('ok', false, 'session', s.id, 'status', 'expired', 'reward_held', true, 'validation', 'replay-v6');
 end if;
 if pol.enabled is not true or pol.engine_hash is distinct from p_engine_hash or p_engine_hash !~ '^[a-f0-9]{64}$' then
  raise exception 'verifier unavailable';
 end if;
 -- The replay is the proof of the floor. min_seconds is a wall-clock stand-in for
 -- client-reported wins. A sweep opens one session per floor and settles it as soon
 -- as the replay returns; the client paces from the sweep start, so a later floor's
 -- session can be younger than 1 second and the check rejects a normal sweep.
 -- Volume stays limited per request by the daily session issuance cap and the tower
 -- daily floor cap, not by a minimum combat duration.
 if not public._clear_enabled_v2('tower') then raise exception 'reward verification pending'; end if;
 if jsonb_typeof(p_result) is distinct from 'object'
  or (select count(*) from jsonb_object_keys(p_result)) <> 4
  or not (p_result ?& array['win','reason','turns','my_turns'])
  or jsonb_typeof(p_result->'win') is distinct from 'boolean'
  or p_result->>'turns' !~ '^[0-9]{1,2}$' or p_result->>'my_turns' !~ '^[0-9]{1,2}$' then raise exception 'invalid replay'; end if;
 win_ := (p_result->>'win')::boolean;
 reason_ := p_result->>'reason';
 tr := (p_result->>'turns')::int;
 mt := (p_result->>'my_turns')::int;
 if tr < 1 or tr > 40 or mt <> ceil(tr / 2.0)::int then raise exception 'invalid replay'; end if;
 if win_ and reason_ <> 'wipe' or not win_ and reason_ not in ('wipe', 'timeout') then raise exception 'invalid replay'; end if;
 tw := split_part(s.target, ':', 1);
 fl := split_part(s.target, ':', 2)::int;
 if fl % 10 = 0 or fl < 1 then raise exception 'boss floor or invalid floor'; end if;
 tp := public._tower_row(p_uid, tw);
 perform public._tower_gate(p_uid, tw, tp);
 if fl > 1 and not public._clear_access_v2(p_uid, 'tower', tw || ':' || (fl - 1)::text) then raise exception 'floor locked'; end if;
 if not win_ then
  res := jsonb_build_object('ok', true, 'session', s.id, 'status', 'settled', 'win', false, 'cleared', false,
   'reward_held', false, 'validation', 'replay-v6', 'reason', reason_, 'turns', tr, 'reward', '{}'::jsonb, 'currency', '{}'::jsonb);
  update public.battle_sessions_v2 set status = 'settled', submission = p_result, settlement = res, finished_at = clock_timestamp() where id = s.id;
  return res;
 end if;
 baseline := coalesce((select (tower_paid->>tw)::int from public.battle_legacy_access_v2 where user_id = p_uid), 0);
 first_ := fl > baseline and not exists(select 1 from public.battle_clear_receipts_v2 where user_id = p_uid and mode = 'tower' and target = s.target);
 rw := case when first_ then public._tower_reward(tw, fl) else '{}'::jsonb end;
 cur := case when first_ then public._tower_currency(tw, fl) else '{}'::jsonb end;
 if first_ then pay := public._clear_grant_v2(p_uid, rw || cur, 'tower_v2', 'tower:' || s.target); end if;
 insert into public.battle_clear_receipts_v2(user_id, mode, target, session_id) values (p_uid, 'tower', s.target, s.id) on conflict do nothing;
 update public.tower_progress set battle = null, clears = clears + 1, day_floors = day_floors + 1, best_floor = greatest(best_floor, fl),
  paid_floor = case when first_ then greatest(paid_floor, fl) else paid_floor end,
  rewards = (select jsonb_object_agg(k, coalesce((rewards->>k)::int, 0) + coalesce((rw->>k)::int, 0) + coalesce((cur->>k)::int, 0)) from unnest(array['tickets','gold','blood','shard','soul']) k),
  updated_at = now()
  where user_id = p_uid and tower = tw;
 insert into public.battle_events_v2(session_id, user_id, mode, win, skills, day, week)
  values (s.id, p_uid, 'tower', true, 0, public._gem_day(), public._weekly_week())
  on conflict (session_id) do update set win = true, skills = 0;
 res := jsonb_build_object('tower', tw, 'floor', fl, 'best_floor', greatest(tp.best_floor, fl), 'first', first_, 'paid', first_,
  'reward', rw, 'currency', cur, 'tickets', pay->'tickets', 'today', tp.day_floors + 1, 'daily', public._tower_daily(tw),
  'ok', true, 'session', s.id, 'status', 'settled', 'win', true, 'cleared', true, 'reward_held', false,
  'validation', 'replay-v6', 'reason', reason_, 'turns', tr);
 update public.battle_sessions_v2 set status = 'settled', submission = p_result, settlement = res, finished_at = clock_timestamp() where id = s.id;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$revoke all on function public._phase6_old_finish_v2(uuid, jsonb), public.battle_session_finish_v2(uuid, jsonb),
 public.battle_sweep_session_v6(uuid, uuid), public.battle_sweep_settle_v6(uuid, uuid, text, jsonb) from public, anon, authenticated;$vr_statement$;
  execute $vr_statement$grant execute on function public.battle_session_finish_v2(uuid, jsonb) to authenticated;$vr_statement$;
  execute $vr_statement$do $$ begin
 if exists (select 1 from pg_roles where rolname = 'service_role') then
  revoke all on function public._phase6_old_finish_v2(uuid, jsonb), public.battle_session_finish_v2(uuid, jsonb),
   public.battle_sweep_session_v6(uuid, uuid), public.battle_sweep_settle_v6(uuid, uuid, text, jsonb) from service_role;
  revoke all on public.battle_replay_policy_v6 from service_role;
  grant execute on function public.battle_sweep_session_v6(uuid, uuid), public.battle_sweep_settle_v6(uuid, uuid, text, jsonb) to service_role;
 end if;
end $$;$vr_statement$;
  execute $vr_statement$notify pgrst, 'reload schema';$vr_statement$;
  execute $vr_statement$-- 설치본의 단일 트랜잭션에 포함
select 'phase6 tower sweep replay installed — staging only, story and manual tower remain plausibility-v3' as result;$vr_statement$;
  execute $vr_statement$-- 공개 게임 설정만 명시적으로 조회 허용 (사용자 자료 아님).
grant select on public.story_card_pool, public.story_phase_config, public.story_premium_ur,
  public.pvp_card_meta, public.pvp_reward_table, public.pvp_tier_table, public.pvp_streak_table,
  public.dispatch_card_meta, public.dispatch_zones to anon, authenticated;$vr_statement$;
  execute $vr_statement$-- 설치 완료 (원본 SQL의 사용자 테이블은 처음부터 비어 있어야 함).
set local check_function_bodies = on;$vr_statement$;
  execute $vr_statement$do $staging_verify$
declare f record;
begin
  for f in
    select pg_get_functiondef(p.oid) ddl from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop execute f.ddl; end loop;
  if exists (select 1 from auth.users) then raise exception 'STOP: 설치 중 사용자 자료 발견'; end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' and not c.relrowsecurity
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')) then
    raise exception 'STOP: RLS 없는 테이블 발견';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef and left(p.proname,1)='_'
      and pg_get_function_result(p.oid) <> 'trigger'
      and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))) then
    raise exception 'STOP: 외부 호출 가능한 내부 서버 함수 발견';
  end if;
end $staging_verify$;$vr_statement$;

  grant usage on schema public to public, anon, authenticated;
  insert into vr_staging_install.parts(part_no, bundle_hash, part_hash, project_ref, db_id)
  values (15, 'b1a1a170293f68e7d9c3025e12dfceb78674c22a3f87572f23d0101d9e1a6bfd', '38d79d80a1ac1d989814493f501d4241d1a09a51a3ca2aab83f10fc4e2c528eb', 'cuyqchmdcnsgzkwyclji', '7703759698107299042');
end $vr_install_part$;
commit;
select '15_install.sql: 완료 또는 이미 완료 (15/15)' as result;
