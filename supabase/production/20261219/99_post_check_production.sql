-- =====================================================================
-- 99. 운영 DB 배포 후 최종 사후 검증 (읽기 전용 단일 SELECT · 2026-12-19)
-- PRODUCTION ONLY (htarwisgkkphutxxnuak · system_identifier 7692130048193495360)
-- 모든 항목이 true (특히 ok = true) 면 DB 이관이 정상 완료된 것입니다.
-- =====================================================================
with checks as (
  select
    ((select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360') as is_production,
    (exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8')
     and exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872')
     and exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92')
     and exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0' and enabled = true)
     and exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496' and enabled = true)) as hashes_and_switches_ok,
    (coalesce((select prosrc like '%story-verify-hardening-v1%' from pg_catalog.pg_proc where oid = to_regprocedure('public.battle_session_finish_v2(uuid,jsonb)')), false)) as story_hardening_ok,
    ((select count(*) from public.sigil_defs) >= 40
     and (select count(*) from public.sigil_gen_defs) = 59
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='player_sigils' and column_name='off')
     and to_regprocedure('public.ssum_status()') is not null
     and to_regprocedure('public.sigil_levelup(text,text)') is not null
     and to_regprocedure('public.sigil_off(text,boolean)') is not null) as sigil_all_ok,
    ((select count(*) from public.soulstone_rates) = 7
     and to_regprocedure('public.soulstone_status()') is not null
     and to_regprocedure('public.soulstone_buy(text,integer)') is not null
     and to_regprocedure('public.soul_combine(text)') is not null) as soulstone_ok,
    (to_regprocedure('public._trade_check_grade_gap(integer[],integer[])') is not null
     and to_regprocedure('public._trade_gear_rank(integer)') is not null
     and to_regprocedure('public.trade_direct_accept(bigint)') is not null) as trade_1214c_ok,
    ((select count(*) from public.story_skill_meta where (card_id, idx, unlock) in (('10062',1,2),('10256',1,2),('10047',1,3))) = 3) as skill_meta_ok,
    (coalesce((select definition->'enemies'->'ids'->>0 = '10360' from public.battle_story_defs_v2 where stage_key = '5:10'), false)) as story_5_10_ok,
    ((select count(*) from public.arcade_gallery_cards where card_id between '10556' and '10598') = 43) as arcade_43_gallery_ok,
    (coalesce((select prosrc like '%debug 91b: story guest card level%' from pg_catalog.pg_proc where oid = to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)')), false)) as debug91b_story_level_ok,
    (to_regprocedure('public._gallery_ids(uuid)') is not null
     and coalesce((select prosrc like '%''ids''%' from pg_catalog.pg_proc where oid = to_regprocedure('public._gallery_rewards_json(uuid)')), false)) as gallery_ids_ok
)
select
  *,
  (is_production and hashes_and_switches_ok and story_hardening_ok and sigil_all_ok and soulstone_ok
   and trade_1214c_ok and skill_meta_ok and story_5_10_ok and arcade_43_gallery_ok
   and debug91b_story_level_ok and gallery_ids_ok) as ok
from checks;
