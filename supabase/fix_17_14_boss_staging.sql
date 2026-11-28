-- Staging only: 17-14 「뜻밖의 조우」를 시트(전투정리2: boss=소민섭 · 승리 boss 격퇴)대로 진영 HP 보스전으로 바꿈.
-- 소민섭 10200 = 진영 칸 불사 보스. 적 선공 · 이영하 필수 소환 · 이영하가 쓰러지면 이지영(10311) 난입 · 이지영 필수 생존은 그대로.
-- (11/25 대체됨) 지금은 fix_17_14_jina_required_staging.sql 하나만 돌리면 됨. 이 파일은 type=boss · label 만 (pauseOnEntrance 제거).
-- 엔진 코드 변경이 아니므로 phase7 해시 회전·함수 재배포 없음.
-- 여러 번 실행해도 안전. 운영 금지. system_identifier 7703759698107299042.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 17-14 boss conversion is staging only; production forbidden';
  end if;

  update public.story_phase_config
     set type = 'boss'
   where chapter = 17 and phase = 14;
  if not found then
    raise notice 'story_phase_config 17-14 row not found; skip';
  end if;

  if to_regclass('public.battle_story_defs_v2') is not null then
    update public.battle_story_defs_v2
       set definition = case
             when definition ? 'awaken'
               then jsonb_set(coalesce(definition, '{}'::jsonb) || jsonb_build_object('type', 'boss'), '{awaken,label}', '"난입"'::jsonb) #- '{awaken,pauseOnEntrance}'
             else coalesce(definition, '{}'::jsonb) || jsonb_build_object('type', 'boss')
           end
     where chapter = 17 and phase = 14 and variant = '';
    if not found then
      raise notice 'battle_story_defs_v2 17-14 row not found; skip catalog update';
    end if;
  else
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
  end if;
end $$;
