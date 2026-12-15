-- 스토리 5-10 보스 순서 정리 12/15 (보스 10360 을 enemies.ids 맨 앞으로)
-- Production only: battle_story_defs_v2 에서 달라진 키만 바꿈 (페이즈 1개, 클리어 보상 카드 0개). 삭제 없음. 여러 번 실행해도 안전.
-- 생성: node tools/build_story_catalog_patch.mjs <기준 루트> story_5_10_boss_first_1215 (직접 고치지 말 것)
-- 실섭은 이 SQL 과 같은 클라이언트(js/story-data*.js)를 함께 올릴 때만 실행 (형님 OK 후).
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: story_5_10_boss_first_1215 is production only';
  end if;
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;
  update public.battle_story_defs_v2 set definition = (definition) || '{"enemies":{"ids":["10360","10357","10168","10143","10147"],"boost":{"10357":{"HP":240,"ATK":40,"DEF":30,"power":7800},"10360":{"HP":360,"ATK":62,"DEF":44,"power":4883}},"storyLevels":{"10143":25,"10147":25,"10168":25}}}'::jsonb where chapter = 5 and phase = 10 and variant = '';  -- 5-10
end $$;
