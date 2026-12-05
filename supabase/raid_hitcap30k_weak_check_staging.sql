-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e'
  and (public._raid_numbers_v4()->>'hit_cap')::int = 30000
  and (public._raid_numbers_v4()->>'tick_cap')::int = 6000
  and (public._raid_numbers_v4()->>'hit_cap_growth')::numeric = 1.1
  and public._raid_attempt_cap_v4(1) = 6000000
) as ok;
