-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/age_gate_on_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 만 19세 본인인증 게이트 켜기 (운영 htarwisgkkphutxxnuak ONLY). 실행 순서의 맨 마지막. 형님이 SQL Editor 에서 직접 실행.
-- 켜기: 로그인한 미인증 계정은 게임·결제가 막히고 본인인증 창이 뜹니다 (운영 전 계정). 문제가 생기면 30_age_gate_off_production.sql 로 바로 끄세요.
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production htarwisgkkphutxxnuak only';
  end if;
  if to_regclass('public.app_flags') is null then
    raise exception 'STOP: run age_19plus_production.sql first';
  end if;
  -- 켜기 전 필수: 본인인증 SQL(10) 설치 + 심의용 계정 3개 부여(11). 없으면 켜지 않는다.
  if to_regprocedure('public.identity_verify_finish(uuid, text, boolean, text, text)') is null then
    raise exception 'STOP: run 10_identity_verify_production.sql first';
  end if;
  if to_regclass('public.review_age_grants') is null then
    raise exception 'STOP: run 11_review_accounts_age_verified_production.sql first (심의용 계정 3개)';
  end if;
  if (select count(*) from public.review_age_grants g join public.profiles p on p.id = g.user_id where p.age_verified) < 3 then
    raise exception 'STOP: run 11_review_accounts_age_verified_production.sql first (심의용 계정 3개가 아직 인증 표시 안 됨)';
  end if;
end $guard$;

update public.app_flags set enabled = true, updated_at = now() where key = 'age_verification_required';

select key, enabled from public.app_flags where key = 'age_verification_required';
