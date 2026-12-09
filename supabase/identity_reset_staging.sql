-- STAGING ONLY (cuyqchmdcnsgzkwyclji · DB 고유번호 7703759698107299042). 운영 DB 에서는 STOP.
-- 테섭에 묶여 있는 본인인증 기록을 전부 풀어서, 같은 사람이 새 계정에서 다시 인증할 수 있게 함.
--   · 테섭은 형님 혼자 쓰므로 전체를 풀어도 됨. 운영에는 절대 쓰지 않음.
--   · 관리자 허용 계정(review_age_grants, 시험 계정 4개)은 성인인증 완료 상태 그대로 둠.
--   · 그 외 예전에 인증했던 계정은 성인인증이 풀림(게이트가 켜져 있으면 다시 인증 창이 뜸).
begin;
do $reset$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='age_ci_hash') then
    update public.profiles set age_ci_hash = null, age_verification_id = null
     where age_ci_hash is not null or age_verification_id is not null;
  end if;

  if to_regclass('public.identity_verified_users') is not null then
    delete from public.identity_verified_users;
  end if;

  update public.profiles p set age_verified = false, age_verified_at = null
   where p.age_verified
     and (to_regclass('public.review_age_grants') is null
          or not exists (select 1 from public.review_age_grants g where g.user_id = p.id));
end $reset$;
commit;
-- 결과: 남은 성인인증 계정 = 허용 계정만
select u.email, p.age_verified from public.profiles p join auth.users u on u.id = p.id where p.age_verified order by u.email;
