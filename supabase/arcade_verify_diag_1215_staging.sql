-- 읽기 전용 진단(아무것도 바꾸지 않음). 스테이징 SQL Editor에서 그대로 실행.
-- 형님 계정의 최근 아케이드 세션 10건: 시드·옵션(등급 제한 여부)·엔진 해시·상태·제출 기록.
-- 422(검증 실패)는 제출 기록이 저장되기 전에 거절되므로 submission 은 비어 있는 게 정상이에요.
-- 이유는 Edge Function 로그의 reject 줄에 남습니다(이번 수정을 배포한 뒤부터).
select s.id, s.created_at at time zone 'Asia/Seoul' as created_kst, s.status,
       s.seed, s.options, s.engine_hash,
       (s.engine_hash = p.engine_hash) as hash_is_current,
       s.submission is not null as has_submission,
       jsonb_array_length(coalesce(s.submission->'actions','[]'::jsonb)) as action_count,
       s.result->>'result' as result, s.result->>'reason' as reason
from public.arcade_sessions_v5 s
cross join public.arcade_policy_v5 p
order by s.id desc
limit 10;
