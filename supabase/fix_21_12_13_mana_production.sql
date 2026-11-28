-- Production only: 21-12·21-13 초기 마나 120→68 (시트 전투정리2, 형님 2026-11-27 승인). 마나 재충전 없음.
-- 생존전(21-12 survive 10 · 21-13 survive 8) · 출전금지 · 필수캐 · 적 구성은 그대로.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 스테이징 금지. 11/28 실섭 반영용. system_identifier 7692130048193495360.
-- fix_20_22_ban_turns_production.sql 과는 별도 파일 (같이 합치지 않음).
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 21-12/13 mana update is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;

  update public.battle_story_defs_v2
     set definition = jsonb_set(definition, '{mana}', '68'::jsonb)
   where chapter = 21 and phase in (12, 13) and variant = ''
     and (definition->>'mana') is distinct from '68';

  if not found then
    raise notice 'battle_story_defs_v2 21-12/13 already at mana 68 or rows not found';
  end if;
end $$;
