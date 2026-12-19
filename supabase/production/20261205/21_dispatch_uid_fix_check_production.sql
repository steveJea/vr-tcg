-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/dispatch_uid_fix_check_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 확인용 (읽기 전용, 운영): ok = true 면 파견 uid 모호함 수정이 적용된 상태
-- 아무것도 바꾸지 않습니다.
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7692130048193495360'
  and exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'dispatch_start'
      and pg_catalog.pg_get_function_identity_arguments(p.oid) = 'p_slot integer, p_uids text[], p_hours integer'
      and position('declare v_uid uuid' in p.prosrc) > 0
      and position('-- unlock-policy-v1' in p.prosrc) > 0
      and position($$perform public._unlock_require('dispatch')$$ in p.prosrc) > 0
      and position('join _dsp_pick p on p.id = ox.id' in p.prosrc) > 0
      and position('where r.user_id = v_uid and r.claimed_at is null' in p.prosrc) > 0
      and position('where r.user_id = uid and r.claimed_at is null' in p.prosrc) = 0
      and position('declare uid uuid' in p.prosrc) = 0
  )
) as ok;
