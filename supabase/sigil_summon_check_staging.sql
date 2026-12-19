-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.sigil_summon_pool) = 94
  and not exists (select 1 from public.sigil_summon_pool where rarity = 'MR')
  and (select sum(pct) from public.sigil_summon_rates where banner = 'prem') = 100
  and (select sum(pct) from public.sigil_summon_rates where banner = 'spec') = 100
  and (select count(*) from public.shop_products where sku in ('sprem_10', 'sprem_25', 'sprem_45', 'sspec_10', 'sspec_25', 'sspec_45') and active) = 6
  and (select count(*) from public.shop_gem_items where sku in ('gem_sprem_ticket', 'gem_sspec_ticket') and active) = 2
  and to_regprocedure('public.ssum_pull(text,integer,text)') is not null
  and to_regprocedure('public.summon_ticket_exchange(text,integer)') is not null
  and to_regprocedure('public._mail_msg_claim_base_sigil_v1(bigint)') is not null
) as ok;
