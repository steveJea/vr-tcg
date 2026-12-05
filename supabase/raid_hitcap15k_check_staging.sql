-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb'
  and (public._raid_numbers_v4()->>'hit_cap')::int = 15000
  and (public._raid_numbers_v4()->>'tick_cap')::int = 6000
  and (public._raid_numbers_v4()->>'hit_cap_growth')::numeric = 1.1
  and public._raid_attempt_cap_v4(1) = 3000000
) as ok;
