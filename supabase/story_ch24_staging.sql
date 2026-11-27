-- =====================================================================
-- 스토리 챕터 24 「체크메이트」 (14 페이즈, 주인공 임나리)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 대사 전용 페이즈 없음 (14개 모두 전투).
-- 24-14 는 진영 HP 보스전 (type=boss, 보스 임유리 ×6, 쓰러지면 2턴 후 부활). [각성] 임나리가 쓰러지면 김성진(스토리Lv 100, 배틀Lv 1) 난입 (17-14 와 같은 awaken).
-- 클리어 보상 = 시트대로 스탯 포인트 1. 마나 재충전 · 24-6 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 ([각성] 임나리 10546 · 폭도A 10544 · 폭도B 10545) 반영 (2026-11-26, 대역 없음). 이 파일의 내용은 new_cards_1126_staging.sql 에도 들어 있음.
-- 엔진 해시 갱신은 new_cards_1126_staging.sql (이 파일에는 없음).
-- 생성: python3 tools/build_ch24_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: story ch24 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  (24,1,'normal',1,null,5),
  (24,2,'normal',1,null,3),
  (24,3,'normal',1,null,1),
  (24,4,'normal',1,null,3),
  (24,5,'normal',1,null,5),
  (24,6,'normal',1,null,5),
  (24,7,'normal',1,null,5),
  (24,8,'normal',1,null,5),
  (24,9,'normal',1,null,1),
  (24,10,'normal',1,null,1),
  (24,11,'normal',1,null,1),
  (24,12,'normal',1,null,1),
  (24,13,'normal',1,null,5),
  (24,14,'boss',1,null,6)
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch24 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
(24,1,'','{"no":1,"type":"normal","enemies":{"ids":["10544","10544","10544","10544","10544"],"boost":{"10544":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":9048}},"levels":{"10544":1}},"party":{"forced":["10323","10338","10336","10418"],"mustLive":["10323"],"levels":{"10323":60,"10336":60,"10338":60,"10418":60},"battleLevels":{"10323":1,"10336":1,"10338":1,"10418":1},"solo":true},"bossId":"10544","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,2,'','{"no":2,"type":"normal","enemies":{"ids":["10110","10111","10112"],"boost":{"10110":{"HP":582,"ATK":97,"DEF":125,"storyLv":60,"power":47773},"10111":{"HP":327,"ATK":33,"DEF":65,"storyLv":60,"power":15346},"10112":{"HP":1109,"ATK":228,"DEF":134,"storyLv":60,"power":101144}},"levels":{"10110":1,"10111":1,"10112":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"noMale":true,"solo":true},"bossId":"10110","mana":150,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,3,'','{"no":3,"type":"normal","enemies":{"ids":["10111"],"boost":{"10111":{"HP":297,"ATK":30,"DEF":59,"storyLv":50,"power":13938}},"levels":{"10111":1}},"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"levels":{"10256":60,"10325":60,"10462":60},"battleLevels":{"10256":1,"10325":1,"10462":1},"solo":true},"bossId":"10111","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,4,'','{"no":4,"type":"normal","enemies":{"ids":["10418","10338","10336"],"boost":{"10336":{"HP":506,"ATK":116,"DEF":96,"storyLv":50,"power":41656},"10338":{"HP":531,"ATK":119,"DEF":104,"storyLv":50,"power":42328},"10418":{"HP":1036,"ATK":133,"DEF":133,"storyLv":50,"power":109119}},"levels":{"10336":1,"10338":1,"10418":1}},"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"levels":{"10256":60,"10325":60,"10462":60},"battleLevels":{"10256":1,"10325":1,"10462":1},"solo":true},"bossId":"10418","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,5,'','{"no":5,"type":"normal","enemies":{"ids":["10545","10544","10544","10544","10544"],"boost":{"10544":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":9048},"10545":{"HP":238,"ATK":59,"DEF":40,"storyLv":50,"power":9119}},"levels":{"10544":1,"10545":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"solo":true},"bossId":"10545","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,6,'','{"no":6,"type":"normal","enemies":{"ids":["10545","10544","10544","10544","10544"],"boost":{"10544":{"HP":238,"ATK":50,"DEF":50,"storyLv":50,"power":9048},"10545":{"HP":238,"ATK":59,"DEF":40,"storyLv":50,"power":9119}},"levels":{"10544":1,"10545":1}},"party":{"forced":["10325","10256","10462"],"mustLive":["10325"],"levels":{"10256":60,"10325":60,"10462":60},"battleLevels":{"10256":1,"10325":1,"10462":1},"solo":true},"bossId":"10545","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,7,'','{"no":7,"type":"normal","enemies":{"ids":["10002","10196","10197","10198","10199"],"boost":{"10002":{"HP":67,"ATK":22,"DEF":16,"storyLv":50,"power":1196},"10196":{"HP":119,"ATK":15,"DEF":15,"storyLv":50,"power":1601},"10197":{"HP":119,"ATK":15,"DEF":15,"storyLv":50,"power":1601},"10198":{"HP":119,"ATK":15,"DEF":15,"storyLv":50,"power":1601},"10199":{"HP":218,"ATK":30,"DEF":30,"storyLv":50,"power":7576}},"levels":{"10002":1,"10196":1,"10197":1,"10198":1,"10199":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"solo":true},"bossId":"10002","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,8,'','{"no":8,"type":"normal","enemies":{"ids":["10506","10507","10462","10256","10072"],"boost":{"10072":{"HP":494,"ATK":52,"DEF":109,"storyLv":50,"power":26205},"10256":{"HP":218,"ATK":40,"DEF":59,"storyLv":50,"power":10660},"10462":{"HP":198,"ATK":30,"DEF":30,"storyLv":50,"power":6249},"10506":{"HP":445,"ATK":82,"DEF":104,"storyLv":50,"power":32142},"10507":{"HP":519,"ATK":104,"DEF":84,"storyLv":50,"power":34891}},"levels":{"10072":1,"10256":1,"10462":1,"10506":1,"10507":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"solo":true},"bossId":"10506","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,9,'','{"no":9,"type":"normal","enemies":{"ids":["10325"],"boost":{"10325":{"HP":1898,"ATK":242,"DEF":242,"storyLv":50,"power":223053}},"levels":{"10325":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"maxGrade":"SUPER RARE","solo":true},"bossId":"10325","mana":150,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,10,'','{"no":10,"type":"normal","enemies":{"ids":["10323"],"boost":{"10323":{"HP":2001,"ATK":259,"DEF":224,"storyLv":50,"power":281972}},"levels":{"10323":1}},"party":{"forced":["10325"],"mustLive":["10325"],"levels":{"10325":60},"battleLevels":{"10325":1},"maxGrade":"SUPER RARE","solo":true},"bossId":"10323","mana":150,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,11,'','{"no":11,"type":"normal","enemies":{"ids":["10325"],"boost":{"10325":{"HP":1898,"ATK":242,"DEF":242,"storyLv":50,"power":223053}},"levels":{"10325":1}},"party":{"forced":["10323"],"mustLive":["10323"],"levels":{"10323":60},"battleLevels":{"10323":1},"maxGrade":"HIGH RARE","solo":true},"bossId":"10325","mana":150,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,12,'','{"no":12,"type":"normal","enemies":{"ids":["10323"],"boost":{"10323":{"HP":2001,"ATK":259,"DEF":224,"storyLv":50,"power":281972}},"levels":{"10323":1}},"party":{"forced":["10060"],"mustLive":["10060"],"levels":{"10060":60},"battleLevels":{"10060":1},"solo":true},"bossId":"10323","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,13,'','{"no":13,"type":"normal","enemies":{"ids":["10545","10545","10545","10545","10545"],"boost":{"10545":{"HP":238,"ATK":59,"DEF":40,"storyLv":50,"power":9119}},"levels":{"10545":1}},"party":{"forced":["10546"],"mustLive":["10546"],"levels":{"10546":100},"battleLevels":{"10546":1},"solo":true},"bossId":"10545","mana":200,"rules":{"maxTurns":20},"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb),
(24,14,'','{"no":14,"type":"boss","enemies":{"ids":["10325","10325","10325","10325","10325","10325"],"boost":{"10325":{"HP":1898,"ATK":242,"DEF":242,"storyLv":50,"power":223053}},"levels":{"10325":1}},"party":{"forced":["10546","10312"],"mustLive":[],"levels":{"10312":100,"10546":100},"battleLevels":{"10312":1,"10546":1},"solo":true},"bossId":"10325","mana":200,"rules":{"maxTurns":20,"revive":[{"id":"10325","delay":2}]},"awaken":{"on":"10546","id":"10060","storyLevel":100,"battleLevel":1},"specialTickets":10,"hero":"10323","tutorial":false,"single":true,"loan":[],"loanLevel":{},"variantKind":"none"}'::jsonb)
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
