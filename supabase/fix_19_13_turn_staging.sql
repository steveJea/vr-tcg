-- Staging only: 19-13 턴 제한(rules.maxTurns=20, 플레이어 10턴) 제거.
-- 패배 조건은 김신현(10062) 사망(mustLive)만 남김. 부활·보스전·마나 60은 그대로.
-- 엔진 코드 변경이 아니므로 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 19-13 turn-limit clear is staging only; production forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = definition #- '{rules,maxTurns}'
     where chapter = 19 and phase = 13 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 19-13 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
