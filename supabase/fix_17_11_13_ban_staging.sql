-- Staging only: 17-11·17-13 출전금지를 시트(어비스게이트 스토리 · 전투정리2) 현재값으로 맞춤.
-- 17-11: 출전금지 칸이 비어 있으므로 maxGrade HIGH RARE(HR 초과/SR 이상)를 제거.
-- 17-13: 출전금지가 남성만 있으므로 maxGrade SUPER RARE(SR 초과/UR 이상)를 제거하고 noMale 을 넣음.
-- 기존 클라이언트(story.js party.noMale · party.maxGrade)와 카탈로그 필드를 그대로 씀.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 17-11/13 ban update is staging only; production forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = definition #- '{party,maxGrade}'
     where chapter = 17 and phase = 11 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 17-11 row not found; skip catalog update';
    end if;

    update public.battle_story_defs_v2
       set definition = jsonb_set(definition #- '{party,maxGrade}', '{party,noMale}', 'true'::jsonb)
     where chapter = 17 and phase = 13 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 17-13 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
