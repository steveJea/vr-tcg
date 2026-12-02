-- 만 19세 본인인증 게이트 끄기 (staging cuyqchmdcnsgzkwyclji ONLY). 형님이 SQL Editor 에서 직접 실행.
-- 끄기: 게이트를 다시 끕니다 (아무도 막지 않음).
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';
  end if;
  if to_regclass('public.app_flags') is null then
    raise exception 'STOP: run age_19plus_staging.sql first';
  end if;
end $guard$;

update public.app_flags set enabled = false, updated_at = now() where key = 'age_verification_required';

select key, enabled from public.app_flags where key = 'age_verification_required';
