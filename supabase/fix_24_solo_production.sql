-- Production only: CH24 전 페이즈 추가편성 금지 (party.solo). 필수 출전만 나감.
-- 24-2·9·10·11 에 solo를 더함. 이미 solo 인 1·3~8·12~14 는 그대로.
-- 기존 금지(24-2 남성 금지, 24-9/10 UR 이상, 24-11 SR 이상)·마나·턴·선공·필수캐는 그대로.
-- 여러 번 실행해도 안전. 스테이징 금지. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 24 solo update is production only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2 d
     set definition = jsonb_set(
           coalesce(d.definition, '{}'::jsonb),
           '{party}',
           coalesce(d.definition->'party', '{}'::jsonb) || '{"solo": true}'::jsonb
         )
   where d.chapter = 24 and d.variant = '';

  if not found then
    raise notice 'battle_story_defs_v2 CH24 rows not found; skip catalog update';
  end if;
end $$;
