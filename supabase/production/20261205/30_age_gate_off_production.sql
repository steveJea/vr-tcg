-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/age_gate_off_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 만 19세 본인인증 게이트 끄기 (운영 htarwisgkkphutxxnuak ONLY). 문제 생기면 바로 실행. 형님이 SQL Editor 에서 직접 실행.
-- 끄기: 게이트를 다시 끕니다 (아무도 막지 않음). 인증 기록·심의용 계정 부여는 그대로 둡니다(다시 켜면 그대로 통과).
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.app_flags') is null then
    raise exception 'STOP: run age_19plus_production.sql first';
  end if;
end $guard$;

update public.app_flags set enabled = false, updated_at = now() where key = 'age_verification_required';

select key, enabled from public.app_flags where key = 'age_verification_required';
