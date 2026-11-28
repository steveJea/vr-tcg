-- =====================================================================
-- 스토리 챕터 21 「TESS」 (14 페이즈, 주인공 금어진)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 대사 전용 페이즈 없음 (14개 모두 전투).
-- 21-12 10턴 · 21-13 8턴 생존. 21-14 는 진영 HP 보스전 (type=boss, 보스 불량배-I). 불량배-E 는 쓰러지면 2턴 후 부활.
-- 클리어 보상 = 시트대로 스탯 포인트 1. 마나 재충전 · 21-7 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 (젊은 금어진 10550 · 영혼A 10551 · [염원] 이로하 10549) 반영 (2026-11-26, 대역 없음). 이 파일의 내용은 new_cards_1126_staging.sql 에도 들어 있음.
-- 엔진 해시 갱신은 new_cards_1126_staging.sql (이 파일에는 없음).
-- 생성: python3 tools/build_ch21_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story ch21 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  (21,1,'normal',1,null,5),
  (21,2,'normal',1,null,5),
  (21,3,'normal',1,null,5),
  (21,4,'normal',1,null,5),
  (21,5,'normal',1,null,5),
  (21,6,'normal',1,null,5),
  (21,7,'normal',1,null,5),
  (21,8,'normal',1,null,5),
  (21,9,'normal',1,null,5),
  (21,10,'normal',1,null,1),
  (21,11,'normal',1,null,5),
  (21,12,'normal',1,null,3),
  (21,13,'normal',1,null,5),
  (21,14,'boss',1,null,6)
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch21 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
(21,1,'','{"no":1,"type":"normal","enemies":{"ids":["10144","10143","10143","10143","10143"],"boost":{"10143":{"HP":74,"ATK":16,"DEF":12,"storyLv":50,"power":1000},"10144":{"HP":74,"ATK":18,"DEF":13,"storyLv":50,"power":1050}},"levels":{"10143":1,"10144":1}},"party":{"forced":["10550"],"mustLive":["10550"],"levels":{"10550":50},"battleLevels":{"10550":1},"solo":true},"bossId":"10144","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,2,'','{"no":2,"type":"normal","enemies":{"ids":["10146","10145","10145","10145","10145"],"boost":{"10145":{"HP":89,"ATK":19,"DEF":15,"storyLv":50,"power":1207},"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434}},"levels":{"10145":1,"10146":1}},"party":{"forced":["10550"],"mustLive":["10550"],"levels":{"10550":50},"battleLevels":{"10550":1},"solo":true},"bossId":"10146","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,3,'','{"no":3,"type":"normal","enemies":{"ids":["10149","10148","10148","10148","10148"],"boost":{"10148":{"HP":178,"ATK":30,"DEF":20,"storyLv":50,"power":5579},"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645}},"levels":{"10148":1,"10149":1}},"party":{"forced":["10550"],"mustLive":["10550"],"levels":{"10550":50},"battleLevels":{"10550":1},"solo":true},"bossId":"10149","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,4,'','{"no":4,"type":"normal","enemies":{"ids":["10551","10551","10551","10551","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10551":1}},"party":{"forced":["10045"],"mustLive":["10045"],"levels":{"10045":50},"battleLevels":{"10045":1},"solo":true},"bossId":"10551","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,5,'','{"no":5,"type":"normal","enemies":{"ids":["10149","10146","10146","10146","10146"],"boost":{"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434},"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645}},"levels":{"10146":1,"10149":1}},"party":{"forced":["10045"],"mustLive":["10045"],"levels":{"10045":50},"battleLevels":{"10045":1},"solo":true},"bossId":"10149","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,6,'','{"no":6,"type":"normal","enemies":{"ids":["10551","10551","10551","10551","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10551":1}},"party":{"forced":["10297"],"mustLive":["10297"],"levels":{"10297":50},"battleLevels":{"10297":1},"maxGrade":"HIGH RARE"},"bossId":"10551","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,7,'','{"no":7,"type":"normal","enemies":{"ids":["10154","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10154":{"HP":104,"ATK":16,"DEF":12,"storyLv":50,"power":1280}},"levels":{"10153":1,"10154":1}},"party":{"forced":["10297"],"mustLive":["10297"],"levels":{"10297":50},"battleLevels":{"10297":1},"maxGrade":"RARE"},"bossId":"10154","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,8,'','{"no":8,"type":"normal","enemies":{"ids":["10551","10551","10551","10551","10551"],"boost":{"10551":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":10228}},"levels":{"10551":1}},"party":{"forced":["10045","10297"],"mustLive":["10045"],"levels":{"10045":50,"10297":50},"battleLevels":{"10045":1,"10297":1},"maxGrade":"RARE"},"bossId":"10551","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,9,'','{"no":9,"type":"normal","enemies":{"ids":["10520","10149","10149","10149","10149"],"boost":{"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645},"10520":{"HP":240,"ATK":44,"DEF":46,"storyLv":50,"power":8701}},"levels":{"10149":1,"10520":1}},"party":{"forced":["10045","10297"],"mustLive":["10045"],"levels":{"10045":50,"10297":50},"battleLevels":{"10045":1,"10297":1},"maxGrade":"RARE"},"bossId":"10520","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,10,'','{"no":10,"type":"normal","enemies":{"ids":["10297"],"boost":{"10297":{"HP":218,"ATK":32,"DEF":44,"storyLv":50,"power":11041}},"levels":{"10297":1}},"party":{"forced":["10053","10520"],"mustLive":["10053"],"levels":{"10053":50,"10520":50},"battleLevels":{"10053":1,"10520":1},"solo":true},"bossId":"10297","mana":80,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,11,'','{"no":11,"type":"normal","enemies":{"ids":["10150","10147","10147","10147","10147"],"boost":{"10147":{"HP":119,"ATK":22,"DEF":18,"storyLv":50,"power":1599},"10150":{"HP":297,"ATK":59,"DEF":50,"storyLv":50,"power":11010}},"levels":{"10147":1,"10150":1}},"party":{"forced":["10045"],"mustLive":["10045"],"levels":{"10045":50},"battleLevels":{"10045":1},"solo":true},"bossId":"10150","mana":120,"rules":{"maxTurns":20},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,12,'','{"no":12,"type":"normal","enemies":{"ids":["10549","10549","10549"],"boost":{"10549":{"HP":548,"ATK":74,"DEF":111,"storyLv":50,"power":44858}},"levels":{"10549":1}},"party":{"forced":["10045"],"mustLive":["10045"],"levels":{"10045":50},"battleLevels":{"10045":1},"maxGrade":"NORMAL"},"bossId":"10549","mana":68,"rules":{"survive":10},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,13,'','{"no":13,"type":"normal","enemies":{"ids":["10549","10549","10549","10549","10549"],"boost":{"10549":{"HP":548,"ATK":74,"DEF":111,"storyLv":50,"power":44858}},"levels":{"10549":1}},"party":{"forced":["10045"],"mustLive":["10045"],"levels":{"10045":50},"battleLevels":{"10045":1},"maxGrade":"NORMAL"},"bossId":"10549","mana":68,"rules":{"survive":8},"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(21,14,'','{"no":14,"type":"boss","enemies":{"ids":["10151","10147","10147","10147","10147","10147"],"boost":{"10147":{"HP":119,"ATK":22,"DEF":18,"storyLv":50,"power":1599},"10151":{"HP":494,"ATK":74,"DEF":74,"storyLv":50,"power":26808}},"levels":{"10147":1,"10151":1}},"party":{"forced":["10045","10317"],"mustLive":["10045"],"levels":{"10045":50,"10317":50},"battleLevels":{"10045":1,"10317":1},"maxGrade":"RARE","exclude":["10297"],"noMale":true},"bossId":"10151","mana":120,"rules":{"maxTurns":20,"revive":[{"id":"10147","delay":2}]},"specialTickets":10,"hero":"10045","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
