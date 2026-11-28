-- =====================================================================
-- 2026-11-26 신규 플레이어 카드 2장: [각성] 임나리 10546 (MYTHIC RARE, 스킬 4개) · 윤정호 10548 (RARE, 스킬 없음)
-- 캐릭터 시트 NPC 칸이 비어 있어 플레이어 카드 (우승찬 10533 과 같음). 뽑기 풀에는 넣지 않음 (gacha = false).
-- 카드 목록 · 스킬 해금 레벨 · PVP 덱 검증. staging_install.sql 에 포함 (reward_card_catalog 보다 먼저). 여러 번 실행해도 안전. 삭제 없음.
-- 생성: python3 tools/build_newcards1126_sql.py (직접 고치지 말 것)
-- =====================================================================
insert into public.story_card_pool (id, grade, name, gacha) values
  ('10546','MYTHIC RARE','[각성] 임나리',false),
  ('10548','RARE','윤정호',false)
on conflict (id) do update set grade = excluded.grade, name = excluded.name;

insert into public.story_skill_meta (card_id, idx, unlock) values
  ('10546',1,2),
  ('10546',2,5),
  ('10546',3,7),
  ('10546',4,10)
on conflict (card_id, idx) do update set unlock = excluded.unlock;

insert into public.pvp_card_meta (id, grade, cost) values
  ('10546','MYTHIC RARE',62),
  ('10548','RARE',16)
on conflict (id) do update set grade = excluded.grade, cost = excluded.cost;
