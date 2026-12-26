-- story_progress.data 용량 상한 200KB -> 2MB 완화
-- 대량 소환·카드 보유 계정에서 "violates check constraint story_progress_data_check" 오류 방지
-- 테섭(cuyqchmdcnsgzkwyclji) 및 실섭(htarwisgkkphutxxnuak) 공통 실행 가능

alter table public.story_progress
  drop constraint if exists story_progress_data_check;

alter table public.story_progress
  add constraint story_progress_data_check
  check (pg_column_size(data) < 2000000);

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.story_progress'::regclass
  and conname = 'story_progress_data_check';
