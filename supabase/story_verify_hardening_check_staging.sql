-- 확인용 (읽기 전용, SELECT 1개): ok = true 면 정상. STAGING ONLY (system_identifier 7703759698107299042).
-- v6_hash / v7_hash 는 참고용(Edge Function 의 엔진 해시와 같아야 정상 플레이가 통과합니다).
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select enabled from public.battle_replay_policy_v6 where singleton)
  and (select enabled from public.battle_replay_policy_v7 where singleton)
  and position('story-verify-hardening-v1' in pg_get_functiondef('public.battle_session_finish_v2(uuid,jsonb)'::regprocedure)) > 0
) as ok,
(select engine_hash from public.battle_replay_policy_v6 where singleton) as v6_hash,
(select engine_hash from public.battle_replay_policy_v7 where singleton) as v7_hash;
