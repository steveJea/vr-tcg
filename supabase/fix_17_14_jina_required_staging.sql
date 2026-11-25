-- Staging only: 17-14 「뜻밖의 조우」 최종 정리 (시트 어비스게이트 스토리 · 전투정리2 17-14 현재값).
--   필수 인재 = 윤진아 10290 (Lv45, 전투 Lv1, 단독 출전/추가 편성 불가). 이영하 10307 은 17-14 에 나오지 않음.
--   보스 = 소민섭 10200 (진영 HP 보스전, type=boss). 적 선공. 마나 200.
--   난입: 윤진아가 필드에 나왔다가 쓰러지면 이지영 10311 (Lv50, 전투 Lv1) 난입. 이지영 사망 = 패배 (mustLive 10311).
--   awaken.pauseOnEntrance 는 제거 (클라이언트도 쓰지 않음. 남아 있으면 서버 재계산과 어긋남).
-- fix_17_14_boss_staging.sql 을 돌렸든 안 돌렸든 이 파일 하나로 같은 결과. 여러 번 실행해도 안전.
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 17-14 jina required update is staging only; production forbidden';
  end if;

  update public.story_phase_config
     set type = 'boss'
   where chapter = 17 and phase = 14;
  if not found then
    raise notice 'story_phase_config 17-14 row not found; skip';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = coalesce(definition, '{}'::jsonb)
             || jsonb_build_object(
                  'type', 'boss',
                  'party', jsonb_build_object(
                    'forced', jsonb_build_array('10290'),
                    'mustLive', jsonb_build_array('10311'),
                    'levels', jsonb_build_object('10290', 45),
                    'battleLevels', jsonb_build_object('10290', 1),
                    'solo', true),
                  'awaken', jsonb_build_object(
                    'on', '10290', 'id', '10311', 'label', '난입',
                    'storyLevel', 50, 'battleLevel', 1))
     where chapter = 17 and phase = 14 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 17-14 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
