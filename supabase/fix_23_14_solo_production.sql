-- Production only: CH23-14 출전금지를 추가편성 불가(solo)로 맞춤. 선공(아군)·마나·필수캐·적·턴 제한은 그대로.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 23-14 solo update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2 d
     set definition = jsonb_set(
           d.definition,
           '{party}',
           (
             coalesce(d.definition->'party', '{}'::jsonb)
             #- '{noMale}'
             #- '{noFemale}'
             #- '{maxGrade}'
             #- '{exclude}'
             #- '{solo}'
           ) || '{"solo": true}'::jsonb
         )
   where d.chapter = 23 and d.phase = 14 and d.variant = '';

  if not found then
    raise notice 'battle_story_defs_v2 23-14 row not found; skip catalog update';
  end if;
end $$;
