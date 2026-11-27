-- Production only: CH20-22 출전금지를 시트(어비스게이트 스토리 · 전투정리2, 2026-11-27) 현재값으로 맞춤.
-- 22-14 턴 제한을 rules.maxTurns=40 으로 올린다 (전체 40턴 / 각자 20턴). 김신현 19-13 과 같은 엔진 기본 상한(RULES.MAX_TURNS=40).
-- 필수캐·mustLive·마나·적 구성·부활·21-12/13 생존전(survive)은 건드리지 않음.
-- 기존 클라이언트(story.js party.solo · noMale · maxGrade · exclude)와 카탈로그 필드를 그대로 씀.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: CH20-22 ban/turn update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2 d
     set definition = jsonb_set(
           case when v.set_max_turns is not null
                then jsonb_set(coalesce(d.definition, '{}'::jsonb), '{rules,maxTurns}', to_jsonb(v.set_max_turns))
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
    (20, 1, '{"solo": true}'::jsonb, null),
    (20, 3, '{"solo": true}'::jsonb, null),
    (20, 4, '{"solo": true}'::jsonb, null),
    (20, 5, '{"solo": true}'::jsonb, null),
    (20, 6, '{"solo": true}'::jsonb, null),
    (20, 8, '{"solo": true}'::jsonb, null),
    (20, 9, '{"solo": true}'::jsonb, null),
    (20, 10, '{"solo": true}'::jsonb, null),
    (20, 11, '{"solo": true}'::jsonb, null),
    (20, 12, '{"noMale": true, "exclude": ["10312", "10108"]}'::jsonb, null),
    (20, 13, '{"maxGrade": "SUPER RARE", "exclude": ["10108"]}'::jsonb, null),
    (21, 1, '{"solo": true}'::jsonb, null),
    (21, 2, '{"solo": true}'::jsonb, null),
    (21, 3, '{"solo": true}'::jsonb, null),
    (21, 4, '{"solo": true}'::jsonb, null),
    (21, 5, '{"solo": true}'::jsonb, null),
    (21, 6, '{"maxGrade": "HIGH RARE"}'::jsonb, null),
    (21, 7, '{"maxGrade": "RARE"}'::jsonb, null),
    (21, 8, '{"maxGrade": "RARE"}'::jsonb, null),
    (21, 9, '{"maxGrade": "RARE"}'::jsonb, null),
    (21, 10, '{"solo": true}'::jsonb, null),
    (21, 11, '{"solo": true}'::jsonb, null),
    (21, 12, '{"maxGrade": "NORMAL"}'::jsonb, null),
    (21, 13, '{"maxGrade": "NORMAL"}'::jsonb, null),
    (21, 14, '{"maxGrade": "RARE", "exclude": ["10297"], "noMale": true}'::jsonb, null),
    (22, 1, '{"solo": true}'::jsonb, null),
    (22, 2, '{"solo": true}'::jsonb, null),
    (22, 3, '{"solo": true}'::jsonb, null),
    (22, 4, '{"solo": true}'::jsonb, null),
    (22, 5, '{"solo": true}'::jsonb, null),
    (22, 7, '{"solo": true}'::jsonb, null),
    (22, 8, '{"solo": true}'::jsonb, null),
    (22, 10, '{"solo": true}'::jsonb, null),
    (22, 11, '{"solo": true}'::jsonb, null),
    (22, 12, '{"maxGrade": "HIGH RARE", "noMale": true, "exclude": ["10290", "10097"]}'::jsonb, null),
    (22, 13, '{"solo": true}'::jsonb, null),
    (22, 14, '{"solo": true}'::jsonb, 40)
    ) as v(chapter, phase, party_patch, set_max_turns)
   where d.chapter = v.chapter and d.phase = v.phase and d.variant = '';

  if not found then
    raise notice 'battle_story_defs_v2 CH20-22 rows not found; skip catalog update';
  end if;
end $$;
