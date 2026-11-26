-- =====================================================================
-- 스토리 챕터 22 「어떻게 널 잊어」 (14 페이즈, 주인공 고세린)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 22-6·22-9 은 전투 없는 스토리 페이즈 (enemy_count=0).
-- 22-14 는 진영 HP 보스전 (type=boss, 보스 [염원] 고세린, [각성] 고세연 단독). 영혼A 는 쓰러지면 2턴 후 부활.
-- 클리어 보상 = 시트대로 스탯 포인트 1. 마나 재충전 · 22-8 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 (어린 고세린 10553 · 어린 고세연 10554 · 영혼A 10551 · 영혼B 10552 · [염원] 고세린 10547) 반영 (2026-11-26, 대역 없음). 이 파일의 내용은 new_cards_1126_staging.sql 에도 들어 있음.
-- 엔진 해시 갱신은 new_cards_1126_staging.sql (이 파일에는 없음).
-- 생성: python3 tools/build_ch22_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story ch22 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  (22,1,'normal',1,null,5),
  (22,2,'normal',1,null,2),
  (22,3,'normal',1,null,5),
  (22,4,'normal',1,null,1),
  (22,5,'normal',1,null,5),
  (22,6,'normal',1,null,0),
  (22,7,'normal',1,null,5),
  (22,8,'normal',1,null,5),
  (22,9,'normal',1,null,0),
  (22,10,'normal',1,null,1),
  (22,11,'normal',1,null,5),
  (22,12,'normal',1,null,5),
  (22,13,'normal',1,null,1),
  (22,14,'boss',1,null,6)
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch22 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
(22,1,'','{"no":1,"type":"normal","enemies":{"ids":["10143","10143","10143","10143","10143"],"boost":{"10143":{"HP":74,"ATK":16,"DEF":12,"storyLv":50,"power":1000}},"levels":{"10143":1}},"party":{"forced":["10553"],"mustLive":["10553"],"levels":{"10553":50},"battleLevels":{"10553":1},"solo":true},"bossId":"10143","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,2,'','{"no":2,"type":"normal","enemies":{"ids":["10552","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228},"10552":{"HP":297,"ATK":59,"DEF":20,"storyLv":50,"power":10688}},"levels":{"10551":1,"10552":1}},"party":{"forced":["10553","10554"],"mustLive":["10553"],"levels":{"10553":50,"10554":50},"battleLevels":{"10553":1,"10554":1},"solo":true},"bossId":"10552","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,3,'','{"no":3,"type":"normal","enemies":{"ids":["10551","10551","10551","10551","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10551":1}},"party":{"forced":["10024","10512"],"mustLive":["10024"],"levels":{"10024":50,"10512":50},"battleLevels":{"10024":1,"10512":1},"solo":true},"bossId":"10551","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,4,'','{"no":4,"type":"normal","enemies":{"ids":["10158"],"boost":{"10158":{"HP":149,"ATK":22,"DEF":22,"storyLv":50,"power":2009}},"levels":{"10158":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"solo":true},"bossId":"10158","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,5,'','{"no":5,"type":"normal","enemies":{"ids":["10147","10146","10146","10146","10146"],"boost":{"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434},"10147":{"HP":119,"ATK":22,"DEF":18,"storyLv":50,"power":1599}},"levels":{"10146":1,"10147":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"noMale":true},"bossId":"10147","mana":150,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,6,'','{"no":6,"type":"normal","hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none","party":{"forced":["10024"]}}'::jsonb),
(22,7,'','{"no":7,"type":"normal","enemies":{"ids":["10123","10148","10148","10148","10148"],"boost":{"10123":{"HP":548,"ATK":67,"DEF":109,"storyLv":50,"power":29793},"10148":{"HP":178,"ATK":30,"DEF":20,"storyLv":50,"power":5579}},"levels":{"10123":1,"10148":1}},"party":{"forced":["10383"],"mustLive":["10383"],"levels":{"10383":50},"battleLevels":{"10383":1},"noMale":true,"maxGrade":"SUPER RARE"},"bossId":"10123","mana":150,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,8,'','{"no":8,"type":"normal","enemies":{"ids":["10149","10149","10149","10149","10149"],"boost":{"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645}},"levels":{"10149":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"noMale":true,"maxGrade":"SUPER RARE"},"bossId":"10149","mana":150,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,9,'','{"no":9,"type":"normal","hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none","party":{"forced":["10024"]}}'::jsonb),
(22,10,'','{"no":10,"type":"normal","enemies":{"ids":["10097"],"boost":{"10097":{"HP":248,"ATK":32,"DEF":59,"storyLv":50,"power":11049}},"levels":{"10097":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"solo":true},"bossId":"10097","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,11,'','{"no":11,"type":"normal","enemies":{"ids":["10025","10143","10143","10143","10143"],"boost":{"10025":{"HP":1036,"ATK":163,"DEF":192,"storyLv":50,"power":91739},"10143":{"HP":74,"ATK":16,"DEF":12,"storyLv":50,"power":1000}},"levels":{"10025":1,"10143":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"noMale":true,"maxGrade":"SUPER RARE","exclude":["10383"]},"bossId":"10025","mana":150,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,12,'','{"no":12,"type":"normal","enemies":{"ids":["10200","10025","10123","10146","10146"],"boost":{"10025":{"HP":1036,"ATK":163,"DEF":192,"storyLv":50,"power":91739},"10123":{"HP":548,"ATK":67,"DEF":109,"storyLv":50,"power":29793},"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434},"10200":{"HP":1140,"ATK":207,"DEF":104,"storyLv":50,"power":98609}},"levels":{"10025":1,"10123":1,"10146":1,"10200":1}},"party":{"forced":["10024"],"mustLive":["10024"],"levels":{"10024":50},"battleLevels":{"10024":1},"noMale":true,"maxGrade":"SUPER RARE","exclude":["10383"]},"bossId":"10200","mana":150,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,13,'','{"no":13,"type":"normal","enemies":{"ids":["10097"],"boost":{"10097":{"HP":248,"ATK":32,"DEF":59,"storyLv":50,"power":11049}},"levels":{"10097":1}},"party":{"forced":["10512"],"mustLive":["10512"],"levels":{"10512":50},"battleLevels":{"10512":1},"solo":true},"bossId":"10097","mana":200,"rules":{"maxTurns":20},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(22,14,'','{"no":14,"type":"boss","enemies":{"ids":["10547","10551","10551","10551","10551","10551"],"boost":{"10547":{"HP":1051,"ATK":133,"DEF":107,"storyLv":50,"power":108211},"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10547":1,"10551":1}},"party":{"forced":["10513"],"mustLive":["10513"],"levels":{"10513":50},"battleLevels":{"10513":1},"solo":true},"bossId":"10547","mana":200,"rules":{"maxTurns":20,"revive":[{"id":"10551","delay":2}]},"hero":"10024","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
