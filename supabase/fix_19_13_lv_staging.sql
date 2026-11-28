-- Staging only: 19-13 김신현(10062) party.levels 70→100, party.battleLevels 1→10.
-- 턴 제한 없음·패배(mustLive)·부활·보스전·마나 60은 그대로. 엔진 코드 변경 아님 (해시·함수 재배포 없음).
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 19-13 kimsinhyeon level update is staging only; production forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = jsonb_set(
             jsonb_set(definition, '{party,levels,10062}', '100'::jsonb),
             '{party,battleLevels,10062}', '10'::jsonb)
     where chapter = 19 and phase = 13 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 19-13 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
