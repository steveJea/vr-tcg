-- =====================================================================
-- 02. 운영 엔진 해시 5종 갱신 + 스토리/탑 전투 검증 강화 (2026-12-19 22:00 이관)
-- PRODUCTION ONLY (htarwisgkkphutxxnuak · system_identifier 7692130048193495360). 테섭 DB에서는 STOP.
-- 생성: node tools/build_release_20261219.mjs (직접 고치지 마세요)
--
-- [중요] 반드시 운영 Supabase Edge Function 5종을 먼저 배포한 직후 실행하세요!
--   1) pvp-verify-v3
--   2) guildbattle-verify-v4
--   3) arcade-verify-v5
--   4) story-tower-verify-v6
--   5) story-direct-verify-v7
--   (각 운영 번들: supabase/production/20261219/functions/<이름>/dashboard_single_file.ts)
--
-- 단일 트랜잭션 · 멱등적(여러 번 실행해도 안전).
-- =====================================================================
begin;

do $prod_guard_02$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 02_functions_and_hashes_production.sql is PRODUCTION (htarwisgkkphutxxnuak) ONLY; staging forbidden';
  end if;
end $prod_guard_02$;

-- ---------------------------------------------------------------------
-- [1. 전투 검증 엔진 해시 5종 최신 운영 번들 기준 갱신]
-- ---------------------------------------------------------------------
do $engine_hashes_1219$
begin
  update public.pvp_policy_v3
     set engine_hash = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8'
   where singleton;
  update public.guildbattle_policy_v4
     set engine_hash = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872'
   where singleton;
  update public.arcade_policy_v5
     set engine_hash = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92'
   where singleton;
  update public.battle_replay_policy_v6
     set engine_hash = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0'
   where singleton;
  update public.battle_replay_policy_v7
     set engine_hash = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496'
   where singleton;

  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496') then
    raise exception 'STOP: policy singleton row missing; engine_hash update failed';
  end if;
end $engine_hashes_1219$;

-- ---------------------------------------------------------------------
-- [2. 스토리·시련의 탑 전투 검증 강화 (서버 재계산 스위치 ON · 위조 승리 차단)]
-- 원본: supabase/story_verify_hardening_staging.sql
-- ---------------------------------------------------------------------
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only; staging forbidden';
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
