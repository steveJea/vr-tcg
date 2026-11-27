-- =====================================================================
-- 스토리 챕터 23 「MY WILL」 (16 페이즈, 주인공 정연아)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 23-1 은 전투 없는 스토리 페이즈 (enemy_count=0).
-- 23-15 는 진영 HP 보스전 (type=boss, 보스 남다윤). 23-16 김준기 전투가 마지막 페이즈.
-- 클리어 보상 = 시트대로 스탯 포인트 1. 마나 재충전 · 23-9 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 (어린 정연아 10555 · 영혼A 10551 · 윤정호 10548) 반영 (2026-11-26, 대역 없음). 이 파일의 내용은 new_cards_1126_staging.sql 에도 들어 있음.
-- 엔진 해시 갱신은 new_cards_1126_staging.sql (이 파일에는 없음).
-- 생성: python3 tools/build_ch23_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story ch23 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  (23,1,'normal',1,null,0),
  (23,2,'normal',1,null,2),
  (23,3,'normal',1,null,2),
  (23,4,'normal',1,null,1),
  (23,5,'normal',1,null,1),
  (23,6,'normal',1,null,2),
  (23,7,'normal',1,null,4),
  (23,8,'normal',1,null,5),
  (23,9,'normal',1,null,5),
  (23,10,'normal',1,null,5),
  (23,11,'normal',1,null,5),
  (23,12,'normal',1,null,5),
  (23,13,'normal',1,null,5),
  (23,14,'normal',1,null,1),
  (23,15,'boss',1,null,6),
  (23,16,'normal',1,null,5)
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch23 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
(23,1,'','{"no":1,"type":"normal","hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none","party":{"forced":["10362"]}}'::jsonb),
(23,2,'','{"no":2,"type":"normal","enemies":{"ids":["10551","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10551":1}},"party":{"forced":["10555"],"mustLive":["10555"],"levels":{"10555":50},"battleLevels":{"10555":1},"solo":true},"bossId":"10551","mana":200,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,3,'','{"no":3,"type":"normal","enemies":{"ids":["10551","10552"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228},"10552":{"HP":297,"ATK":59,"DEF":20,"storyLv":50,"power":10688}},"levels":{"10551":1,"10552":1}},"party":{"forced":["10555"],"mustLive":["10555"],"levels":{"10555":50},"battleLevels":{"10555":1},"solo":true},"bossId":"10551","mana":200,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,4,'','{"no":4,"type":"normal","enemies":{"ids":["10091"],"boost":{"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245}},"levels":{"10091":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"solo":true},"bossId":"10091","mana":200,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,5,'','{"no":5,"type":"normal","enemies":{"ids":["10548"],"boost":{"10548":{"HP":240,"ATK":32,"DEF":38,"storyLv":50,"power":7725}},"levels":{"10548":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"solo":true},"bossId":"10548","mana":200,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,6,'','{"no":6,"type":"normal","enemies":{"ids":["10091","10548"],"boost":{"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10548":{"HP":240,"ATK":32,"DEF":38,"storyLv":50,"power":7725}},"levels":{"10091":1,"10548":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,7,'','{"no":7,"type":"normal","enemies":{"ids":["10091","10090","10133","10141"],"boost":{"10090":{"HP":259,"ATK":50,"DEF":40,"storyLv":50,"power":9543},"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10133":{"HP":259,"ATK":55,"DEF":38,"storyLv":50,"power":11209},"10141":{"HP":218,"ATK":55,"DEF":42,"storyLv":50,"power":10326}},"levels":{"10090":1,"10091":1,"10133":1,"10141":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,8,'','{"no":8,"type":"normal","enemies":{"ids":["10091","10090","10133","10141","10548"],"boost":{"10090":{"HP":259,"ATK":50,"DEF":40,"storyLv":50,"power":9543},"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10133":{"HP":259,"ATK":55,"DEF":38,"storyLv":50,"power":11209},"10141":{"HP":218,"ATK":55,"DEF":42,"storyLv":50,"power":10326},"10548":{"HP":240,"ATK":32,"DEF":38,"storyLv":50,"power":7725}},"levels":{"10090":1,"10091":1,"10133":1,"10141":1,"10548":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,9,'','{"no":9,"type":"normal","enemies":{"ids":["10155","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10155":{"HP":119,"ATK":18,"DEF":13,"storyLv":50,"power":1448}},"levels":{"10153":1,"10155":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noMale":true,"maxGrade":"SUPER RARE"},"bossId":"10155","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,10,'','{"no":10,"type":"normal","enemies":{"ids":["10155","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10155":{"HP":119,"ATK":18,"DEF":13,"storyLv":50,"power":1448}},"levels":{"10153":1,"10155":1}},"party":{"forced":["10362","10207","10208"],"mustLive":["10362"],"levels":{"10207":50,"10208":50,"10362":50},"battleLevels":{"10207":1,"10208":1,"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10155","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,11,'','{"no":11,"type":"normal","enemies":{"ids":["10155","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10155":{"HP":119,"ATK":18,"DEF":13,"storyLv":50,"power":1448}},"levels":{"10153":1,"10155":1}},"party":{"forced":["10362","10207","10208"],"mustLive":["10362"],"levels":{"10207":50,"10208":50,"10362":50},"battleLevels":{"10207":1,"10208":1,"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10155","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,12,'','{"no":12,"type":"normal","enemies":{"ids":["10155","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10155":{"HP":119,"ATK":18,"DEF":13,"storyLv":50,"power":1448}},"levels":{"10153":1,"10155":1}},"party":{"forced":["10362","10207","10208"],"mustLive":["10362"],"levels":{"10207":50,"10208":50,"10362":50},"battleLevels":{"10207":1,"10208":1,"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10155","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,13,'','{"no":13,"type":"normal","enemies":{"ids":["10091","10090","10133","10141","10548"],"boost":{"10090":{"HP":259,"ATK":50,"DEF":40,"storyLv":50,"power":9543},"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10133":{"HP":259,"ATK":55,"DEF":38,"storyLv":50,"power":11209},"10141":{"HP":218,"ATK":55,"DEF":42,"storyLv":50,"power":10326},"10548":{"HP":240,"ATK":32,"DEF":38,"storyLv":50,"power":7725}},"levels":{"10090":1,"10091":1,"10133":1,"10141":1,"10548":1}},"party":{"forced":["10362","10207","10208"],"mustLive":["10362"],"levels":{"10207":50,"10208":50,"10362":50},"battleLevels":{"10207":1,"10208":1,"10362":1},"noFemale":true,"maxGrade":"HIGH RARE"},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,14,'','{"no":14,"type":"normal","enemies":{"ids":["10091"],"boost":{"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245}},"levels":{"10091":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1}},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,15,'','{"no":15,"type":"boss","enemies":{"ids":["10091","10207","10208","10133","10090","10141"],"boost":{"10090":{"HP":259,"ATK":50,"DEF":40,"storyLv":50,"power":9543},"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10133":{"HP":259,"ATK":55,"DEF":38,"storyLv":50,"power":11209},"10141":{"HP":218,"ATK":55,"DEF":42,"storyLv":50,"power":10326},"10207":{"HP":445,"ATK":99,"DEF":74,"storyLv":50,"power":28939},"10208":{"HP":576,"ATK":119,"DEF":62,"storyLv":50,"power":35285}},"levels":{"10090":1,"10091":1,"10133":1,"10141":1,"10207":1,"10208":1}},"party":{"forced":["10362"],"mustLive":["10362"],"levels":{"10362":50},"battleLevels":{"10362":1},"noFemale":true,"maxGrade":"SUPER RARE"},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(23,16,'','{"no":16,"type":"normal","enemies":{"ids":["10091","10207","10208","10133","10090"],"boost":{"10090":{"HP":259,"ATK":50,"DEF":40,"storyLv":50,"power":9543},"10091":{"HP":297,"ATK":50,"DEF":50,"storyLv":50,"power":10245},"10133":{"HP":259,"ATK":55,"DEF":38,"storyLv":50,"power":11209},"10207":{"HP":445,"ATK":99,"DEF":74,"storyLv":50,"power":28939},"10208":{"HP":576,"ATK":119,"DEF":62,"storyLv":50,"power":35285}},"levels":{"10090":1,"10091":1,"10133":1,"10207":1,"10208":1}},"party":{"forced":["10070"],"mustLive":["10070"],"levels":{"10070":50},"battleLevels":{"10070":1},"noFemale":true},"bossId":"10091","mana":150,"rules":{"maxTurns":20},"hero":"10362","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
