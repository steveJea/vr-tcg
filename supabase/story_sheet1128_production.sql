-- 전투정리2 시트 11/28 반영 (초기 마나 · 출전 금지 · 필수 · 클리어 보상 카드)
-- Production only: battle_story_defs_v2 에서 달라진 키만 바꿈 (페이즈 190개, 클리어 보상 카드 5개). 삭제 없음. 여러 번 실행해도 안전.
-- 생성: node tools/build_story_catalog_patch.mjs <기준 루트> story_sheet1128 (직접 고치지 말 것)
-- 실섭은 이 SQL 과 같은 클라이언트(js/story-data*.js)를 함께 올릴 때만 실행 (형님 OK 후).
do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: story_sheet1128 is production only';
  end if;
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 1 and variant = '';  -- 1-1
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 2 and variant = '';  -- 1-2
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 3 and variant = '';  -- 1-3
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 4 and variant = '';  -- 1-4
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 5 and variant = '';  -- 1-5
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 1 and variant = '10111';  -- 1-1 (10111)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 2 and variant = '10111';  -- 1-2 (10111)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 3 and variant = '10111';  -- 1-3 (10111)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 4 and variant = '10111';  -- 1-4 (10111)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 5 and variant = '10111';  -- 1-5 (10111)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 1 and variant = '10224';  -- 1-1 (10224)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 2 and variant = '10224';  -- 1-2 (10224)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 3 and variant = '10224';  -- 1-3 (10224)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 4 and variant = '10224';  -- 1-4 (10224)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 5 and variant = '10224';  -- 1-5 (10224)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 1 and variant = '10265';  -- 1-1 (10265)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 2 and variant = '10265';  -- 1-2 (10265)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 3 and variant = '10265';  -- 1-3 (10265)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 4 and variant = '10265';  -- 1-4 (10265)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 1 and phase = 5 and variant = '10265';  -- 1-5 (10265)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 1 and variant = '';  -- 2-1
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 2 and variant = '';  -- 2-2
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 3 and variant = '';  -- 2-3
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 4 and variant = '';  -- 2-4
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 5 and variant = '';  -- 2-5
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 6 and variant = '';  -- 2-6
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 7 and variant = '';  -- 2-7
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 8 and variant = '';  -- 2-8
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 9 and variant = '';  -- 2-9
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 10 and variant = '';  -- 2-10
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 1 and variant = '10081';  -- 2-1 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 2 and variant = '10081';  -- 2-2 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 3 and variant = '10081';  -- 2-3 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 4 and variant = '10081';  -- 2-4 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 5 and variant = '10081';  -- 2-5 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 6 and variant = '10081';  -- 2-6 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 7 and variant = '10081';  -- 2-7 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 8 and variant = '10081';  -- 2-8 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 9 and variant = '10081';  -- 2-9 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":120}'::jsonb where chapter = 2 and phase = 10 and variant = '10081';  -- 2-10 (10081)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 1 and variant = '10298';  -- 2-1 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 2 and variant = '10298';  -- 2-2 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 3 and variant = '10298';  -- 2-3 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 4 and variant = '10298';  -- 2-4 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 5 and variant = '10298';  -- 2-5 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 6 and variant = '10298';  -- 2-6 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 7 and variant = '10298';  -- 2-7 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 8 and variant = '10298';  -- 2-8 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 9 and variant = '10298';  -- 2-9 (10298)
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":110}'::jsonb where chapter = 2 and phase = 10 and variant = '10298';  -- 2-10 (10298)
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 3 and phase = 1 and variant = '';  -- 3-1
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":120}'::jsonb) #- '{party,maxMor}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 2 and variant = '';  -- 3-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 3 and phase = 3 and variant = '';  -- 3-3
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":120}'::jsonb) #- '{party,exclude}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 4 and variant = '';  -- 3-4
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":120}'::jsonb) #- '{party,exclude}', '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 5 and variant = '';  -- 3-5
  update public.battle_story_defs_v2 set definition = ((definition) || '{"mana":120}'::jsonb) #- '{party,exclude}' where chapter = 3 and phase = 6 and variant = '';  -- 3-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 3 and phase = 7 and variant = '';  -- 3-7
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 8 and variant = '';  -- 3-8
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 9 and variant = '';  -- 3-9
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":120}'::jsonb) #- '{party,exclude}', '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 3 and phase = 10 and variant = '';  -- 3-10
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 4 and phase = 1 and variant = '';  -- 4-1
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 2 and variant = '';  -- 4-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 3 and variant = '';  -- 4-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 4 and variant = '';  -- 4-4
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 5 and variant = '';  -- 4-5
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 6 and variant = '';  -- 4-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 4 and phase = 7 and variant = '';  -- 4-7
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 4 and phase = 8 and variant = '';  -- 4-8
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 4 and phase = 9 and variant = '';  -- 4-9
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":120}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 4 and phase = 10 and variant = '';  -- 4-10
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 5 and phase = 1 and variant = '';  -- 5-1
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 5 and phase = 2 and variant = '';  -- 5-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 5 and phase = 3 and variant = '';  -- 5-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 4 and variant = '';  -- 5-4
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 5 and variant = '';  -- 5-5
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 6 and variant = '';  -- 5-6
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":130}'::jsonb) #- '{party,banClass}', '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 7 and variant = '';  -- 5-7
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":130}'::jsonb) #- '{party,banClass}', '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 8 and variant = '';  -- 5-8
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 5 and phase = 9 and variant = '';  -- 5-9
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 5 and phase = 10 and variant = '';  -- 5-10
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,solo}', 'true'::jsonb, true) where chapter = 6 and phase = 1 and variant = '';  -- 6-1
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 2 and variant = '';  -- 6-2
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 3 and variant = '';  -- 6-3
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":130}'::jsonb) #- '{party,exclude}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 4 and variant = '';  -- 6-4
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 5 and variant = '';  -- 6-5
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,exclude}', '["10111"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 6 and variant = '';  -- 6-6
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,exclude}', '["10111"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 7 and variant = '';  -- 6-7
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,exclude}', '["10111"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 8 and variant = '';  -- 6-8
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,exclude}', '["10111"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 9 and variant = '';  -- 6-9
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":130}'::jsonb, '{party,exclude}', '["10111"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 6 and phase = 10 and variant = '';  -- 6-10
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 1 and variant = '';  -- 7-1
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 2 and variant = '';  -- 7-2
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 3 and variant = '';  -- 7-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 4 and variant = '';  -- 7-4
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,exclude}', '{party,maxGrade}', '"NORMAL"'::jsonb, true) where chapter = 7 and phase = 5 and variant = '';  -- 7-5
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true), '{party,noMale}', 'true'::jsonb, true) where chapter = 7 and phase = 6 and variant = '';  -- 7-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"SUPER RARE"'::jsonb, true) where chapter = 7 and phase = 7 and variant = '';  -- 7-7
  update public.battle_story_defs_v2 set definition = jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,exclude}', '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 8 and variant = '';  -- 7-8
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,exclude}', '["10267"]'::jsonb, true), '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 7 and phase = 9 and variant = '';  -- 7-9
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"SUPER RARE"'::jsonb, true) where chapter = 7 and phase = 10 and variant = '';  -- 7-10
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 1 and variant = '';  -- 8-1
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 2 and variant = '';  -- 8-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 3 and variant = '';  -- 8-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 4 and variant = '';  -- 8-4
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 5 and variant = '';  -- 8-5
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 6 and variant = '';  -- 8-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 7 and variant = '';  -- 8-7
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 8 and variant = '';  -- 8-8
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 9 and variant = '';  -- 8-9
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 10 and variant = '';  -- 8-10
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,exclude}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 11 and variant = '';  -- 8-11
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 12 and variant = '';  -- 8-12
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 13 and variant = '';  -- 8-13
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 14 and variant = '';  -- 8-14
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 8 and phase = 15 and variant = '';  -- 8-15
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 1 and variant = '';  -- 9-1
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 2 and variant = '';  -- 9-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true) where chapter = 9 and phase = 3 and variant = '';  -- 9-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true) where chapter = 9 and phase = 4 and variant = '';  -- 9-4
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 5 and variant = '';  -- 9-5
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 6 and variant = '';  -- 9-6
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 7 and variant = '';  -- 9-7
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 8 and variant = '';  -- 9-8
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 9 and variant = '';  -- 9-9
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 10 and variant = '';  -- 9-10
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 11 and variant = '';  -- 9-11
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 12 and variant = '';  -- 9-12
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 13 and variant = '';  -- 9-13
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 14 and variant = '';  -- 9-14
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 15 and variant = '';  -- 9-15
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 16 and variant = '';  -- 9-16
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 17 and variant = '';  -- 9-17
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 9 and phase = 18 and variant = '';  -- 9-18
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 1 and variant = '';  -- 10-1
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 2 and variant = '';  -- 10-2
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 3 and variant = '';  -- 10-3
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true), '{party,noMale}', 'true'::jsonb, true) where chapter = 10 and phase = 4 and variant = '';  -- 10-4
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 5 and variant = '';  -- 10-5
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 6 and variant = '';  -- 10-6
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 7 and variant = '';  -- 10-7
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 8 and variant = '';  -- 10-8
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 9 and variant = '';  -- 10-9
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 10 and variant = '';  -- 10-10
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 11 and variant = '';  -- 10-11
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 12 and variant = '';  -- 10-12
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 13 and variant = '';  -- 10-13
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 14 and variant = '';  -- 10-14
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 15 and variant = '';  -- 10-15
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 10 and phase = 16 and variant = '';  -- 10-16
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true), '{party,noMale}', 'true'::jsonb, true) where chapter = 10 and phase = 17 and variant = '';  -- 10-17
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 1 and variant = '';  -- 11-1
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 2 and variant = '';  -- 11-2
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 3 and variant = '';  -- 11-3
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 4 and variant = '';  -- 11-4
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 5 and variant = '';  -- 11-5
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 6 and variant = '';  -- 11-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 7 and variant = '';  -- 11-7
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 8 and variant = '';  -- 11-8
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 9 and variant = '';  -- 11-9
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 10 and variant = '';  -- 11-10
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 11 and variant = '';  -- 11-11
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 12 and variant = '';  -- 11-12
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 13 and variant = '';  -- 11-13
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 14 and variant = '';  -- 11-14
  update public.battle_story_defs_v2 set definition = jsonb_set((((definition) || '{"mana":150}'::jsonb) #- '{party,noMale}') #- '{party,maxGrade}', '{party,solo}', 'true'::jsonb, true) where chapter = 11 and phase = 15 and variant = '';  -- 11-15
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,solo}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 11 and phase = 16 and variant = '';  -- 11-16
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 1 and variant = '';  -- 12-1
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 2 and variant = '';  -- 12-2
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 3 and variant = '';  -- 12-3
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 4 and variant = '';  -- 12-4
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 5 and variant = '';  -- 12-5
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 6 and variant = '';  -- 12-6
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true) where chapter = 12 and phase = 7 and variant = '';  -- 12-7
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,noMale}', 'true'::jsonb, true) where chapter = 12 and phase = 8 and variant = '';  -- 12-8
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 9 and variant = '';  -- 12-9
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 10 and variant = '';  -- 12-10
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(((definition) || '{"mana":150}'::jsonb) #- '{party,costBelow}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 11 and variant = '';  -- 12-11
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 12 and variant = '';  -- 12-12
  update public.battle_story_defs_v2 set definition = jsonb_set((definition) || '{"mana":150}'::jsonb, '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 12 and phase = 13 and variant = '';  -- 12-13
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 14 and variant = '';  -- 12-14
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 15 and variant = '';  -- 12-15
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 16 and variant = '';  -- 12-16
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 17 and variant = '';  -- 12-17
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 18 and variant = '';  -- 12-18
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 19 and variant = '';  -- 12-19
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 20 and variant = '';  -- 12-20
  update public.battle_story_defs_v2 set definition = (definition) || '{"mana":150}'::jsonb where chapter = 12 and phase = 21 and variant = '';  -- 12-21
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set((definition) #- '{party,solo}', '{party,noMale}', 'true'::jsonb, true), '{party,maxGrade}', '"HIGH RARE"'::jsonb, true) where chapter = 20 and phase = 11 and variant = '';  -- 20-11
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(jsonb_set(jsonb_set(definition, '{party,forced}', '["10297"]'::jsonb, true), '{party,mustLive}', '["10297"]'::jsonb, true), '{party,levels}', '{"10297":50}'::jsonb, true), '{party,battleLevels}', '{"10297":1}'::jsonb, true) where chapter = 21 and phase = 8 and variant = '';  -- 21-8
  update public.battle_story_defs_v2 set definition = jsonb_set(jsonb_set(definition, '{party,forced}', '["10297","10045"]'::jsonb, true), '{party,mustLive}', '["10297"]'::jsonb, true) where chapter = 21 and phase = 9 and variant = '';  -- 21-9
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='story_phase_config' and column_name='reward_card') then
    update public.story_phase_config set reward_card = '10247' where chapter = 2 and phase = 10 and exists (select 1 from public.story_card_pool where id = '10247');  -- 2-10 클리어 보상 카드
    update public.story_phase_config set reward_card = '10100' where chapter = 3 and phase = 10 and exists (select 1 from public.story_card_pool where id = '10100');  -- 3-10 클리어 보상 카드
    update public.story_phase_config set reward_card = '10442' where chapter = 4 and phase = 10 and exists (select 1 from public.story_card_pool where id = '10442');  -- 4-10 클리어 보상 카드
    update public.story_phase_config set reward_card = '10110' where chapter = 5 and phase = 10 and exists (select 1 from public.story_card_pool where id = '10110');  -- 5-10 클리어 보상 카드
    update public.story_phase_config set reward_card = '10267' where chapter = 6 and phase = 10 and exists (select 1 from public.story_card_pool where id = '10267');  -- 6-10 클리어 보상 카드
  else
    raise notice 'story_phase_config.reward_card 없음 (story_ch1_reward.sql 먼저); skip reward cards';
  end if;
end $$;
