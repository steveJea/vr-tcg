-- Production only: 23-3 적 구성을 영혼A 2마리에서 영혼A(10551) 1마리 + 영혼B(10552) 1마리로 맞춤.
-- 영혼B 스탯은 같은 스토리 레벨 50 기준(CH22-2와 동일). 보스/필수캐(어린 정연아 10555)·마나 200은 그대로.
-- 대사 화자 변경은 클라이언트 story-data 만 해당 (카탈로그에 대사 없음).
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 23-3 enemy update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2
     set definition = jsonb_set(
           jsonb_set(
             jsonb_set(definition, '{enemies,ids}', '["10551", "10552"]'::jsonb),
             '{enemies,boost,10552}',
             '{"HP": 297, "ATK": 59, "DEF": 20, "storyLv": 50, "power": 10688}'::jsonb
           ),
           '{enemies,levels,10552}',
           '1'::jsonb
         )
   where chapter = 23 and phase = 3 and variant = ''
     and (
       definition#> '{enemies,ids}' is distinct from '["10551", "10552"]'::jsonb
       or definition#> '{enemies,boost,10552}' is distinct from '{"HP": 297, "ATK": 59, "DEF": 20, "storyLv": 50, "power": 10688}'::jsonb
       or definition#>> '{enemies,levels,10552}' is distinct from '1'
     );

  if not found then
    raise notice 'battle_story_defs_v2 23-3 already 영혼A+영혼B or row not found';
  end if;
end $$;
