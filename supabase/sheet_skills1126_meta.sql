-- 2026-11-26 스킬 탭 300행: 정연아 10362 새 액티브 '내가 그렇게 만만하니?' 해금 Lv2 (스킬 레벨업). 민유연 10115 '이젠 안녕' 은 패시브라 레벨업 대상 아님.
-- staging installer 에 포함. 기존 staging DB 에는 sheet_skills1126_staging.sql 로 같이 반영 (이 파일만 따로 실행할 필요 없음).
-- 생성: python3 tools/build_sheet1126_skills_sql.py (직접 고치지 말 것)
insert into public.story_skill_meta (card_id, idx, unlock) values
  ('10362',1,2)
on conflict (card_id, idx) do update set unlock = excluded.unlock;
