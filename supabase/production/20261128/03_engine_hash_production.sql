-- =====================================================================
-- 2026-11-28 실섭 배포 (#677~#746, 테섭 e06e2c19 기준) ③ 최종 엔진 해시
-- 포함 엔진 변경: #683 11/21 스킬 · #686 김지수/임유리 나이 · #701 스킬 레벨 확률 +1%p · #725 신규 카드 12장 · #726 민유연/정연아 스킬.
-- #747(11/27 스킬 시트 30장) 해시는 들어 있지 않음 (다음 주 배포).
-- skill_lv_pstep_hash_production.sql 은 이 파일이 대신함 (돌리지 마세요).
-- 반드시 먼저 Edge Function 5개를 supabase/production/20261128/functions/ 의 파일로 재배포한 뒤 실행.
-- 해시(앞 8자): pvp 3a138362 · guild 0ddd7f34 · arcade 2eb1ba9c · v6 a1a8e166 · v7 95c51573
-- 검증 스위치(enabled)는 건드리지 않음. 여러 번 실행해도 안전. PRODUCTION ONLY (htarwisgkkphutxxnuak).
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: engine hash 20261128 is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;
do $hash$
begin
  update public.pvp_policy_v3
    set engine_hash = '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62'
    where singleton
      and engine_hash in ('5e6ec74db1ddae269734a9e26fa794dcc663d720ff9501ff9546f3970807950d', 'd7c2028bc7ce6eb917348aaf6aa351fbbaca821970620ff866c4b6169e5e16e9', '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62');

  update public.guildbattle_policy_v4
    set engine_hash = '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7'
    where singleton
      and engine_hash in ('ef3c3c5879627ec0d156608e48d0e1e0e9bed4527879e9190ec39b7b99e6e03a', 'fa3d0389502e95ea98297ca83dd5ae8e8c84acda88460c052b19fb5db894927d', '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7');

  update public.arcade_policy_v5
    set engine_hash = '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3'
    where singleton
      and engine_hash in ('d2624efb090ffc55d062b84b9fb7619d205f5a531761cb7a9f991e4cec813f8f', '562200333502e52bbb30d5f80f598b220abdcf6fb4d67381bc1bca87252ad2f6', '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3');

  update public.battle_replay_policy_v6
    set engine_hash = 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336'
    where singleton
      and engine_hash in ('6ec3f7fe99fe0c32c2bae9a578d60496609540cb8f9f35d9f65e76c879c54f41', 'd4a86c6003d869e6daed3cd45c5c8aa2232bf8986aa4dea61fc800d1b7b749a1', 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336');

  update public.battle_replay_policy_v7
    set engine_hash = '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557'
    where singleton
      and engine_hash in ('69f253990447d4373e37d99c6eda34f01f2f63ee43c7b6649cb901be02528dfb', 'e8b48fb81e81873cbb4ce6ecd2c8e478006c3b697b930ae198aea71d98351589', '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557');

  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '2eb1ba9c916e3736acc6e86284624ab27243861de0184e3d5b294b0c7d5f34f3')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = 'a1a8e16628fa406fa6a2de226d7fc8a481fa4205ba5b1719a7a3aac28c9cd336')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '95c51573ffdd56167bcf8a0abc231ae3be87bd735f6e9febc1f976ea1cede557')
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. 현재 값을 확인하고 딩순이에게 알려 주세요.';
  end if;
end $hash$;
commit;
