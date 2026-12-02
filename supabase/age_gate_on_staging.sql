-- 만 19세 본인인증 게이트 켜기 (staging cuyqchmdcnsgzkwyclji ONLY). 형님이 SQL Editor 에서 직접 실행.
-- 켜기: 미인증 계정은 게임·결제가 막히고 본인인증 창이 뜹니다 (테섭 테스트 계정 전체에 해당). 확인 후 바로 끄세요.
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';
  end if;
  if to_regclass('public.app_flags') is null then
    raise exception 'STOP: run age_19plus_staging.sql first';
  end if;
end $guard$;

update public.app_flags set enabled = true, updated_at = now() where key = 'age_verification_required';

select key, enabled from public.app_flags where key = 'age_verification_required';
