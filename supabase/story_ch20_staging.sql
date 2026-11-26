-- =====================================================================
-- 스토리 챕터 20 「조금만 기다려줘」 (13 페이즈, 주인공 이혜경) + 19-7 초기 마나 200 · 19-8~19-12 초기 마나 150 (11/26 시트)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 20-2·20-7 은 전투 없는 스토리 페이즈 (enemy_count=0, story_complete_scene).
-- 20-13 은 진영 HP 보스전 (type=boss, 보스 불량배-E). 불량배-D 는 쓰러지면 2턴 후 부활.
-- 클리어 보상 = 시트대로 스탯 포인트 1 (CH18·19 는 3). 마나 재충전 · 20-8 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 · 엔진 변경 없음 → 엔진 해시 그대로, Edge Function 재배포 불필요.
-- 생성: python3 tools/build_ch20_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story ch20 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  (20,1,'normal',1,null,5),
  (20,2,'normal',1,null,0),
  (20,3,'normal',1,null,5),
  (20,4,'normal',1,null,5),
  (20,5,'normal',1,null,5),
  (20,6,'normal',1,null,1),
  (20,7,'normal',1,null,0),
  (20,8,'normal',1,null,5),
  (20,9,'normal',1,null,5),
  (20,10,'normal',1,null,5),
  (20,11,'normal',1,null,5),
  (20,12,'normal',1,null,1),
  (20,13,'boss',1,null,6)
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값). 19-7~19-12 는 초기 마나만 바뀜
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch20 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
(19,7,'','{"no":7,"type":"normal","enemies":{"ids":["10152","10152","10152","10152","10152"],"boost":{"10152":{"HP":637,"ATK":125,"DEF":125,"storyLv":60,"power":41109}},"levels":{"10152":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"noFemale":true,"maxGrade":"SUPER RARE"},"bossId":"10152","mana":200,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(19,8,'','{"no":8,"type":"normal","enemies":{"ids":["10534"],"boost":{"10534":{"HP":1176,"ATK":235,"DEF":235,"storyLv":60,"power":118679}},"levels":{"10534":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"exclude":["10115"]},"bossId":"10534","mana":150,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(19,9,'','{"no":9,"type":"normal","enemies":{"ids":["10542","10539","10539","10539","10539"],"boost":{"10539":{"HP":499,"ATK":122,"DEF":69,"storyLv":60,"power":32713},"10542":{"HP":665,"ATK":111,"DEF":111,"storyLv":60,"power":43116}},"levels":{"10539":1,"10542":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"noFemale":true},"bossId":"10542","mana":150,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(19,10,'','{"no":10,"type":"normal","enemies":{"ids":["10542","10540","10540","10540","10540"],"boost":{"10540":{"HP":490,"ATK":111,"DEF":83,"storyLv":60,"power":32452},"10542":{"HP":665,"ATK":111,"DEF":111,"storyLv":60,"power":43116}},"levels":{"10540":1,"10542":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"noFemale":true},"bossId":"10542","mana":150,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(19,11,'','{"no":11,"type":"normal","enemies":{"ids":["10542","10541","10541","10541","10541"],"boost":{"10541":{"HP":554,"ATK":86,"DEF":122,"storyLv":60,"power":37546},"10542":{"HP":665,"ATK":111,"DEF":111,"storyLv":60,"power":43116}},"levels":{"10541":1,"10542":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"noFemale":true},"bossId":"10542","mana":150,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(19,12,'','{"no":12,"type":"normal","enemies":{"ids":["10543","10018","10019","10299","10074"],"boost":{"10018":{"HP":251,"ATK":46,"DEF":31,"storyLv":60,"power":9153},"10019":{"HP":240,"ATK":44,"DEF":33,"storyLv":60,"power":9100},"10074":{"HP":48,"ATK":8,"DEF":10,"storyLv":60,"power":523},"10299":{"HP":554,"ATK":97,"DEF":69,"storyLv":60,"power":28335},"10543":{"HP":1277,"ATK":185,"DEF":181,"storyLv":60,"power":98477}},"levels":{"10018":1,"10019":1,"10074":1,"10299":1,"10543":1}},"party":{"forced":["10118"],"mustLive":["10118"],"levels":{"10118":50},"battleLevels":{"10118":1},"noFemale":true},"bossId":"10543","mana":150,"rules":{"maxTurns":20},"hero":"10118","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,1,'','{"no":1,"type":"normal","enemies":{"ids":["10146","10143","10143","10144","10144"],"boost":{"10143":{"HP":74,"ATK":16,"DEF":12,"storyLv":50,"power":1000},"10144":{"HP":74,"ATK":18,"DEF":13,"storyLv":50,"power":1050},"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434}},"levels":{"10143":1,"10144":1,"10146":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true},"bossId":"10146","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,2,'','{"no":2,"type":"normal","hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none","party":{"forced":["10317"]}}'::jsonb),
(20,3,'','{"no":3,"type":"normal","enemies":{"ids":["10154","10153","10153","10153","10153"],"boost":{"10153":{"HP":89,"ATK":15,"DEF":10,"storyLv":50,"power":1115},"10154":{"HP":104,"ATK":16,"DEF":12,"storyLv":50,"power":1280}},"levels":{"10153":1,"10154":1}},"party":{"forced":["10108"],"mustLive":["10108"],"levels":{"10108":50},"battleLevels":{"10108":1},"noMale":true},"bossId":"10154","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,4,'','{"no":4,"type":"normal","enemies":{"ids":["10148","10148","10148","10148","10148"],"boost":{"10148":{"HP":178,"ATK":30,"DEF":20,"storyLv":50,"power":5579}},"levels":{"10148":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true},"bossId":"10148","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,5,'','{"no":5,"type":"normal","enemies":{"ids":["10148","10148","10148","10148","10148"],"boost":{"10148":{"HP":178,"ATK":30,"DEF":20,"storyLv":50,"power":5579}},"levels":{"10148":1}},"party":{"forced":["10108"],"mustLive":["10108"],"levels":{"10108":50},"battleLevels":{"10108":1},"noMale":true},"bossId":"10148","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,6,'','{"no":6,"type":"normal","enemies":{"ids":["10108"],"boost":{"10108":{"HP":1036,"ATK":104,"DEF":195,"storyLv":50,"power":120695}},"levels":{"10108":1}},"party":{"forced":["10053"],"mustLive":["10053"],"levels":{"10053":50},"battleLevels":{"10053":1},"solo":true},"bossId":"10108","mana":60,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,7,'','{"no":7,"type":"normal","hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none","party":{"forced":["10317"]}}'::jsonb),
(20,8,'','{"no":8,"type":"normal","enemies":{"ids":["10149","10149","10149","10149","10149"],"boost":{"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645}},"levels":{"10149":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true,"exclude":["10108"]},"bossId":"10149","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,9,'','{"no":9,"type":"normal","enemies":{"ids":["10370","10149","10149","10149","10149"],"boost":{"10149":{"HP":218,"ATK":40,"DEF":30,"storyLv":50,"power":7645},"10370":{"HP":281,"ATK":51,"DEF":30,"storyLv":50,"power":8691}},"levels":{"10149":1,"10370":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true,"exclude":["10108"]},"bossId":"10370","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,10,'','{"no":10,"type":"normal","enemies":{"ids":["10368","10150","10150","10150","10150"],"boost":{"10150":{"HP":297,"ATK":59,"DEF":50,"storyLv":50,"power":11010},"10368":{"HP":281,"ATK":57,"DEF":30,"storyLv":50,"power":8775}},"levels":{"10150":1,"10368":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true,"exclude":["10108"]},"bossId":"10368","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,11,'','{"no":11,"type":"normal","enemies":{"ids":["10369","10368","10370","10151","10151"],"boost":{"10151":{"HP":494,"ATK":74,"DEF":74,"storyLv":50,"power":26808},"10368":{"HP":281,"ATK":57,"DEF":30,"storyLv":50,"power":8775},"10369":{"HP":1184,"ATK":104,"DEF":148,"storyLv":50,"power":90301},"10370":{"HP":281,"ATK":51,"DEF":30,"storyLv":50,"power":8691}},"levels":{"10151":1,"10368":1,"10369":1,"10370":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true,"exclude":["10108"]},"bossId":"10369","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,12,'','{"no":12,"type":"normal","enemies":{"ids":["10312"],"boost":{"10312":{"HP":2070,"ATK":224,"DEF":259,"storyLv":50,"power":232875}},"levels":{"10312":1}},"party":{"forced":["10317"],"mustLive":["10317"],"levels":{"10317":50},"battleLevels":{"10317":1},"noMale":true,"exclude":["10312","10108"]},"bossId":"10312","mana":120,"rules":{"maxTurns":20},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(20,13,'','{"no":13,"type":"boss","enemies":{"ids":["10147","10146","10146","10146","10146","10146"],"boost":{"10146":{"HP":104,"ATK":21,"DEF":16,"storyLv":50,"power":1434},"10147":{"HP":119,"ATK":22,"DEF":18,"storyLv":50,"power":1599}},"levels":{"10146":1,"10147":1}},"party":{"forced":["10317","10045"],"mustLive":["10317"],"levels":{"10045":50,"10317":50},"battleLevels":{"10045":1,"10317":1},"maxGrade":"SUPER RARE","exclude":["10108"]},"bossId":"10147","mana":200,"rules":{"maxTurns":20,"revive":[{"id":"10146","delay":2}]},"hero":"10317","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
