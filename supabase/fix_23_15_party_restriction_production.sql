-- Production only: 23-15 출전 규칙을 시트대로 다시 맞춤 (남성 금지 + SR 이상 금지, 마나 180).
-- #740 과 같은 값. 카탈로그가 예전 규칙(여성 금지 + UR 이상)으로 남아 있으면,
-- 새 클라가 고른 여성 N/R/HR 추가 출전이 시작 시 'party restriction' 으로 거절됨.
-- 필수캐(정연아 10362)·mustLive·적 구성·턴 제한은 그대로. 마나 재충전 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 23-15 party restriction fix is production only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2 d
     set definition = jsonb_set(
           jsonb_set(coalesce(d.definition, '{}'::jsonb), '{mana}', '180'::jsonb),
           '{party}',
           (
             coalesce(d.definition->'party', '{}'::jsonb)
             #- '{noMale}'
             #- '{noFemale}'
             #- '{maxGrade}'
             #- '{exclude}'
             #- '{solo}'
           ) || '{"noMale": true, "maxGrade": "HIGH RARE"}'::jsonb
         )
   where d.chapter = 23 and d.phase = 15 and d.variant = '';

  if not found then
    raise notice 'battle_story_defs_v2 23-15 row not found; skip catalog update';
  end if;
end $$;
