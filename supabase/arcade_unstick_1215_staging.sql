-- 스테이징 전용. 형님(가장 최근에 아케이드를 시작한 계정)의 진행 중 세션을 만료 처리해서 새 시작을 막지 않게 한다.
-- 앱은 다음 아케이드 시작 때 만료된 세션을 알아서 닫아요. 점수·보상은 지급되지 않습니다(포기 처리와 같음).
-- 먼저 위 진단 SQL(arcade_verify_diag_1215_staging.sql)로 상태를 보고, 앱에서 다시 아케이드를 눌러도 막히면 한 번만 실행하세요.
update public.arcade_sessions_v5
set expires_at = now() - interval '1 second'
where status = 'active'
  and user_id = (select user_id from public.arcade_sessions_v5 order by id desc limit 1)
returning id, user_id, status, expires_at;
