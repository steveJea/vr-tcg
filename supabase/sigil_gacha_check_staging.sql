-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.sigil_gacha_pool) = 49
  and (select sum(pct) from public.sigil_gacha_cat) = 100
  and (select v from public.sigil_gacha_config where key = 'price_1') = 300
  and (select count(*) from public.sigil_sources where source = 'gacha') = 40
  and (select v from public.sigil_drop_config where key = 'story_boss_on') = 1
  and exists (select 1 from public.pvp_shop where item = 'gsig_pick') and exists (select 1 from public.guild_shop where item = 'gsig_pick')
  and to_regprocedure('public.sgacha_pull(integer,text)') is not null and to_regprocedure('public.sgacha_free()') is not null
) as ok;
