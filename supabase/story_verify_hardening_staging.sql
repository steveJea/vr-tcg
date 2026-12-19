-- =====================================================================
-- 스토리·시련의 탑 전투 검증 강화 (테섭 전용). 여러 번 실행해도 안전. 지우는 것 없음.
--  1) 서버 재계산 스위치 2개(battle_replay_policy_v6 소탕, battle_replay_policy_v7 스토리·탑 직접 도전)를 켠다.
--  2) 옛 마무리 함수(battle_session_finish_v2)는 스토리·탑 승리와 소탕을 더 이상 지급하지 않는다.
--     서버가 다시 계산해서 확인한 결과만 지급. 확인이 안 되면 지급 없이 거절한다.
--     패배(명시적 win:false)만 옛 경로로 마무리할 수 있다.
-- 주의: 이제 스위치를 꺼도 옛 방식으로 돌아가지 않고, 승리 지급이 멈춘다.
-- 엔진 해시(Edge Function)와 DB 해시가 다르면 'verifier unavailable' 로 거절된다. 해시 SQL 을 먼저 맞춰 주세요.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). system_identifier 7703759698107299042.
-- 선행: security_phase6_story_tower.sql, security_phase7_direct_replay.sql
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: this file is staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
  if to_regprocedure('public._phase7_prev_finish_v2(uuid,jsonb)') is null
     or to_regprocedure('public._phase7_replayable(text,text,jsonb)') is null
     or to_regclass('public.battle_replay_policy_v6') is null
     or to_regclass('public.battle_replay_policy_v7') is null then
    raise exception 'STOP: security_phase6_story_tower.sql 와 security_phase7_direct_replay.sql 이 먼저 필요합니다';
  end if;
  if not exists (select 1 from public.battle_replay_policy_v6 where singleton)
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton) then
    raise exception 'STOP: 스위치 행이 없습니다 (phase6/phase7 SQL 을 먼저 실행)';
  end if;
end $guard$;

update public.battle_replay_policy_v6 set enabled = true where singleton and enabled is distinct from true;
update public.battle_replay_policy_v7 set enabled = true where singleton and enabled is distinct from true;

create or replace function public.battle_session_finish_v2(p_session uuid, p_report jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare m text; stage_ jsonb;
begin
 -- story-verify-hardening-v1
 select mode, snapshot->'stage' into m, stage_
  from public.battle_sessions_v2 where id = p_session and user_id = auth.uid();
 if m = 'tower_sweep' then
  raise exception 'sweep replay required';
 end if;
 if m in ('story', 'tower')
  and (not coalesce(jsonb_typeof(p_report->'win') = 'boolean' and p_report->>'win' = 'false', false)
       or coalesce(stage_->>'loseClears', 'false') = 'true') then
  raise exception 'direct replay required';
 end if;
 return public._phase7_prev_finish_v2(p_session, p_report);
end $$;

notify pgrst, 'reload schema';
commit;
select 'story verify hardening installed — staging only, switches on, forged wins denied' as result;
