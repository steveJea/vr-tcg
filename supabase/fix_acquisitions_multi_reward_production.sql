-- PRODUCTION ONLY — 형님만 실행. 에이전트는 이 파일을 실행하지 않음. (system_identifier 7692130048193495360). Run in the SQL Editor as one script.
-- 스토리 클리어 보상이 카드 2장인 페이즈(9-18: 10413+10414, 17-15: 10341+10117)에서
-- 결과 저장이 'server settlement failed' 로 실패하던 문제.
--   battle_direct_settle_v7 가 보상 카드마다 battle_acquisitions_v2 에 한 줄씩 넣는데,
--   이 표의 기본키가 session_id 만이라 두 번째 카드에서 막히고 전체가 취소됨.
-- 고침: 기본키를 (session_id, card_id) 로 바꿈. 함수·엔진 해시·Edge 재배포 없음.
-- 반드시 story_clear_rewards_20261129_production.sql 다음. 여러 번 실행해도 안전.
do $guard$
declare pk text; cols text[];
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production only (staging forbidden)';
  end if;
  if to_regclass('public.battle_acquisitions_v2') is null then raise exception 'STOP: battle_acquisitions_v2 not found'; end if;
  select c.conname, array_agg(a.attname::text order by a.attname) into pk, cols
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
   where c.conrelid = 'public.battle_acquisitions_v2'::regclass and c.contype = 'p'
   group by c.conname;
  if pk is null then
    alter table public.battle_acquisitions_v2 add primary key (session_id, card_id);
  elsif cols = array['session_id'] then
    execute format('alter table public.battle_acquisitions_v2 drop constraint %I', pk);
    alter table public.battle_acquisitions_v2 add primary key (session_id, card_id);
  elsif cols <> array['card_id','session_id'] then
    raise exception 'STOP: unexpected primary key on battle_acquisitions_v2: %', cols;
  end if;
end $guard$;
notify pgrst, 'reload schema';
