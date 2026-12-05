-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.sigil_gen_defs) = 59
  and (select count(*) from public.sigil_gen_defs where gid in ('gs01', 'gs02', 'gs03', 'gs04', 'gs05', 'gs06', 'gs07', 'gs08', 'gs09', 'gs10', 'gs11', 'gs12', 'gs13', 'gs14', 'gs15', 'gs16', 'gs17', 'gs18', 'gs19', 'gs20', 'gs21', 'gs22', 'gs23', 'gs24', 'gs25', 'gs26', 'gs27', 'gs28', 'gs29', 'gs30', 'gs31', 'gs32', 'gs33', 'gs34', 'gs35', 'gs36', 'gs37', 'gs38', 'gs39', 'gs40', 'gs41', 'gs42', 'gs43', 'gs44', 'gs45', 'gs46', 'gs47', 'gs48', 'gs49', 'gs50', 'gs51', 'gs52', 'gs53', 'gs54', 'gs55', 'gs56', 'gs57', 'gs58', 'gs59')) = 59
  and not exists (select 1 from public.player_gsigils where gid in ('g01', 'g02', 'g03', 'g04', 'g05', 'g06', 'g07', 'g08', 'g09'))
  and (select count(*) from public.sigil_gacha_pool) = 99
  and (select sum(pct) from public.sigil_gacha_cat) = 100
  and not exists (select 1 from public.sigil_gacha_cat where cat = 'mr_gen')
) as ok;
