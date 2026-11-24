-- Staging only: 17-10 이영하 파트 출전금지(maxGrade HIGH RARE = HR 초과/SR 이상)를 해제.
-- 시트(어비스게이트 스토리 · 전투정리2)에서 17-10 출전금지-1/2/3 이 비어 있음.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 17-10 ban clear is staging only; production forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = definition #- '{party,maxGrade}'
     where chapter = 17 and phase = 10 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 17-10 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
