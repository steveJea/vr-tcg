-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 손작성 되돌림: 06_raid_hitcap30k_weak_rollback_production.sql. guildbattle 해시를 05 직후(dcfa5aa1)로, _raid_numbers_v4 를 11/28·#797 값(hit_cap 6000, tick_cap 없음)으로 되돌림. 여러 번 실행해도 안전.
-- 먼저 이 SQL을 실행한 뒤, 같은 폴더 functions/guildbattle-verify-v4/dashboard_single_file.min_age18_dcfa5aa1.ts 를
-- guildbattle-verify-v4 에 붙여 재배포하세요(해시를 맞추려면 둘 다 필요). 곧 오픈 잠금이 켜진 상태에서만.
-- 확인: 05_min_age18_hash_check_production.sql 의 guildbattle 칸이 다시 맞는지, 아래 값 hit_cap=6000 · _raid_attempt_cap_v4(1)=1200000.
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: raid hit cap 30k/weak rollback is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
create or replace function public._raid_numbers_v4() returns jsonb language sql immutable as $$ select '{
  "attempts_per_day": 3, "sweep_pct": 90, "min_secs": 3, "open_minutes": 20,
  "hp_per_member": {"normal": 500000, "hard": 1250000, "abyss": 3000000}, "hp_min_members": 5, "hp_growth": 1.35,
  "diff_level": {"normal": 1, "hard": 3, "abyss": 5}, "diff_mult": {"normal": 1, "hard": 1.6, "abyss": 2.5},
  "hit_cap": 6000, "hit_cap_growth": 1.1, "attempt_hits": 200,
  "attempt": {"loyalty": 5, "gold_base": 200, "gold_per_damage": 200, "gold_max": 2000, "exp": 5},
  "stage": {"loyalty": 20, "gold": 2000, "gem": 30, "gem_every3": 150, "tickets_every5": 1, "exp_per_stage": 30},
  "last_hit": {"loyalty": 10},
  "rank": [{"from": 1, "to": 1, "reward": {"gem": 1000, "loyalty": 100}}, {"from": 2, "to": 3, "reward": {"gem": 500, "loyalty": 70}}, {"from": 4, "to": 10, "reward": {"gem": 200, "loyalty": 40}}],
  "member": {"gem": 100, "loyalty": 20},
  "join_hours": 24
}'::jsonb $$;
do $hash$
begin
  update public.guildbattle_policy_v4 set engine_hash = 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea'
    where singleton and engine_hash in ('9d4498b01571341aefd769d4a6e360d52814c68ab172e8135db9b22248db135e', 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea');
  if not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = 'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea') then
    raise exception 'STOP: guildbattle 엔진 해시가 06 적용 값(또는 이미 되돌린 05 값)이 아닙니다. 06을 실행한 뒤에만 이 되돌림을 쓰세요.';
  end if;
  if (public._raid_numbers_v4()->>'hit_cap')::int is distinct from 6000
     or (public._raid_numbers_v4()->>'tick_cap') is not null
     or public._raid_attempt_cap_v4(1) is distinct from 1200000 then
    raise exception 'STOP: 토벌 상한 되돌림 값이 예상과 다릅니다.';
  end if;
end $hash$;
commit;
