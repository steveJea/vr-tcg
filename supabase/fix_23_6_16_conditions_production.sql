-- Production only: CH23-6~16 출전금지·초기 마나를 시트(어비스게이트 스토리 · 전투정리2, 2026-11-27) 현재값으로 맞춤.
-- 23-7 마나 60 · 23-15 마나 180. 마나 재충전 없음. 필수캐·mustLive·적 구성·턴 제한(20)·보상은 그대로.
-- 23-14 는 시트에도 출전금지가 없어 손대지 않음. 23-1~5 도 그대로.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 23-6..16 condition update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2 d
     set definition = jsonb_set(
           case when v.mana is not null
                then jsonb_set(coalesce(d.definition, '{}'::jsonb), '{mana}', to_jsonb(v.mana))
                else d.definition
           end,
           '{party}',
           (
             coalesce(d.definition->'party', '{}'::jsonb)
             #- '{noMale}'
             #- '{noFemale}'
             #- '{maxGrade}'
             #- '{exclude}'
             #- '{solo}'
           ) || v.party_patch
         )
    from (values
    (23, 6, '{"solo": true}'::jsonb, null),
    (23, 7, '{"noFemale": true, "maxGrade": "NORMAL"}'::jsonb, 60),
    (23, 8, '{"noFemale": true, "maxGrade": "RARE"}'::jsonb, null),
    (23, 9, '{"solo": true}'::jsonb, null),
    (23, 10, '{"solo": true}'::jsonb, null),
    (23, 11, '{"solo": true}'::jsonb, null),
    (23, 12, '{"solo": true}'::jsonb, null),
    (23, 13, '{"solo": true}'::jsonb, null),
    (23, 15, '{"noMale": true, "maxGrade": "HIGH RARE"}'::jsonb, 180),
    (23, 16, '{"solo": true}'::jsonb, null)
    ) as v(chapter, phase, party_patch, mana)
   where d.chapter = v.chapter and d.phase = v.phase and d.variant = '';

  if not found then
    raise notice 'battle_story_defs_v2 23-6..16 rows not found; skip catalog update';
  end if;
end $$;
