-- =====================================================================
-- 00. 운영 DB 배포 전 사전 점검 (읽기 전용 단일 SELECT · 2026-12-19)
-- PRODUCTION ONLY (htarwisgkkphutxxnuak · system_identifier 7692130048193495360)
-- 모든 컬럼이 true (특히 ok = true) 여야 다음 단계로 진행합니다.
-- =====================================================================
select
  ((select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360') as is_production,
  (to_regprocedure('public._guild_quest_log_v5(uuid,text,text,integer,integer)') is not null) as has_guild_quest_log_v5,
  (to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is not null) as has_old_story_sweep,
  (to_regprocedure('public._phase7_prev_finish_v2(uuid,jsonb)') is not null
   and to_regprocedure('public._phase7_replayable(text,text,jsonb)') is not null) as has_phase7_replay,
  (to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)') is not null) as has_battle_session_start_v2,
  (exists (select 1 from public.pvp_policy_v3 where singleton)
   and exists (select 1 from public.guildbattle_policy_v4 where singleton)
   and exists (select 1 from public.arcade_policy_v5 where singleton)
   and exists (select 1 from public.battle_replay_policy_v6 where singleton)
   and exists (select 1 from public.battle_replay_policy_v7 where singleton)) as has_policy_rows,
  (to_regclass('public.sigil_defs') is not null
   and to_regclass('public.player_sigils') is not null
   and to_regclass('public.trade_listings') is not null
   and to_regclass('public.trade_offers') is not null
   and to_regclass('public.gallery') is not null
   and to_regclass('public.arcade_gallery_cards') is not null
   and to_regclass('public.battle_story_defs_v2') is not null
   and to_regclass('public.story_skill_meta') is not null) as has_core_tables,
  (to_regclass('public.review_age_grants') is not null) as has_review_age_grants,
  (
    ((select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360')
    and to_regprocedure('public._guild_quest_log_v5(uuid,text,text,integer,integer)') is not null
    and to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is not null
    and to_regprocedure('public._phase7_prev_finish_v2(uuid,jsonb)') is not null
    and to_regprocedure('public._phase7_replayable(text,text,jsonb)') is not null
    and to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)') is not null
    and exists (select 1 from public.pvp_policy_v3 where singleton)
    and exists (select 1 from public.guildbattle_policy_v4 where singleton)
    and exists (select 1 from public.arcade_policy_v5 where singleton)
    and exists (select 1 from public.battle_replay_policy_v6 where singleton)
    and exists (select 1 from public.battle_replay_policy_v7 where singleton)
    and to_regclass('public.sigil_defs') is not null
    and to_regclass('public.player_sigils') is not null
    and to_regclass('public.trade_listings') is not null
    and to_regclass('public.trade_offers') is not null
    and to_regclass('public.gallery') is not null
    and to_regclass('public.arcade_gallery_cards') is not null
    and to_regclass('public.battle_story_defs_v2') is not null
    and to_regclass('public.story_skill_meta') is not null
  ) as ok;
