-- 전투정리2 후속(11/28b): 11-16 추가편성 금지 · 8-11 안지윤 금지 · 18-5 12턴 생존
-- Staging only: battle_story_defs_v2 에서 달라진 키만 바꿈 (페이즈 3개, 클리어 보상 카드 0개). 삭제 없음. 여러 번 실행해도 안전.
-- 생성: node tools/build_story_catalog_patch.mjs <기준 루트> story_sheet1128b (직접 고치지 말 것)
-- 적용 순서:
--   스테이징: story_sheet1128_staging.sql 을 아직 안 돌렸으면 먼저 돌리고, 이 파일을 그다음. 이미 돌렸으면 이것만.
--   이 파일만 먼저 돌려도 안전하다 (8-11 안지윤 금지는 1128 이전부터 있던 값, 11-16 도 원래 solo, 18-5 만 12턴으로 바뀜).
--   다만 1128 을 이 파일 뒤에 돌리면 8-11 안지윤 금지와 11-16 solo 가 다시 풀리니, 그때는 이 파일을 한 번 더 실행.
--   운영(형님 OK 후): story_sheet1128_production.sql 먼저, 그다음 story_sheet1128b_production.sql. 이 파일이 1128 전체를 대체하지는 않음.
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story_sheet1128b is staging only';
  end if;
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;
  update public.battle_story_defs_v2 set definition = jsonb_set(definition, '{party,exclude}', '["10231"]'::jsonb, true) where chapter = 8 and phase = 11 and variant = '';  -- 8-11
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) #- '{party,noMale}') #- '{party,maxGrade}', '{party,solo}', 'true'::jsonb, true) where chapter = 11 and phase = 16 and variant = '';  -- 11-16
  update public.battle_story_defs_v2 set definition = (definition) || '{"rules":{"survive":12}}'::jsonb where chapter = 18 and phase = 5 and variant = '';  -- 18-5
end $$;
