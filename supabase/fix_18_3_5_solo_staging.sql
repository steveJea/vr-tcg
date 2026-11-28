-- Staging only: 18-3·18-4·18-5 출전 조건을 시트(어비스게이트 스토리 · 전투정리2 257~259행) 현재값으로 맞춤.
--   세 페이즈 모두 출전금지 = '추가 편성 불가' 하나뿐 → party.solo = true (필수 카드만 단독 출전).
--   예전 조건(18-3·18-4 임예리·장초롱·민지은 금지 + UR 이상 금지, 18-5 남성 금지 + UR 이상 금지)은 제거.
--   필수 카드·레벨·mustLive(18-5 는 6턴 생존전이라 비어 있음)·적·마나는 그대로.
-- 기존 클라이언트(story.js party.solo)와 서버 검사(pp->>'solo')가 이미 쓰는 필드라 엔진 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
declare n int;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 18-3~18-5 solo update is staging only; production forbidden';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = jsonb_set(definition #- '{party,maxGrade}' #- '{party,exclude}' #- '{party,noMale}',
                                  '{party,solo}', 'true'::jsonb)
     where chapter = 18 and phase in (3, 4, 5) and variant = '';
    get diagnostics n = row_count;
    if n <> 3 then
      raise notice 'battle_story_defs_v2 18-3~18-5: % rows updated (expected 3)', n;
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
