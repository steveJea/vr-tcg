-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/dispatch_uid_fix_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- 운영 ONLY. 운영 SQL Editor에 이 파일 전체를 한 번에 붙여 실행. 데이터는 바꾸지 않고 dispatch_start 함수만 교체.
-- 증상: 파견 [즉시 보내기] 시 토스트에 column reference 'uid' is ambiguous (42702).
-- 원인: 같은 인재(카드 id) 중복 파견 검사에서 임시표 _dsp_pick 의 컬럼 uid 와
--       함수 변수 uid(로그인한 계정)가 한 조회에 겹침. 동작은 그대로, 변수명만 v_uid 로 바꿈.
-- 레벨 5 해금(unlock-policy-v1)도 이 정의에 포함. 여러 번 실행해도 안전.
-- system_identifier 7692130048193495360. 테섭 금지(테섭은 supabase/dispatch_uid_fix_staging.sql). 엔진 해시·프론트 변경 없음.
do $install$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production htarwisgkkphutxxnuak only (staging/unknown DB refused)';
  end if;
  if to_regprocedure('public.dispatch_start(integer,text[],integer)') is null
     or to_regprocedure('public._unlock_require(text)') is null
     or to_regclass('public.dispatch_offers') is null
     or to_regclass('public.dispatch_runs') is null then
    raise exception 'STOP: dispatch_start / _unlock_require / dispatch tables not installed';
  end if;

  execute $ddl$
create or replace function public.dispatch_start(p_slot int, p_uids text[], p_hours int) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare v_uid uuid := auth.uid(); o dispatch_offers; z dispatch_zones; owned jsonb; n int; mx int; bon int := 0; ne int; nc int; over boolean; k text; v numeric; rw jsonb := '{}'::jsonb; f numeric; great boolean := false; cnt int; d dispatch_daily;
begin
 -- unlock-policy-v1
 perform public._unlock_require('dispatch');

  if v_uid is null then raise exception 'login required'; end if;
  if p_hours not in (1, 4, 8, 12) then raise exception 'bad hours'; end if;
  perform pg_advisory_xact_lock(hashtext('dsp:' || v_uid::text));
  select * into o from dispatch_offers where user_id = v_uid and slot = p_slot for update;
  if o.user_id is null or o.day <> _dsp_day() then raise exception 'no offer'; end if;
  if o.taken then raise exception 'taken'; end if;
  select * into z from dispatch_zones where id = o.zone;
  if (select count(*) from dispatch_runs where user_id = v_uid and claimed_at is null) >= _dsp_slots(_dsp_level(v_uid)) then raise exception 'slots full'; end if;
  select * into d from dispatch_daily where user_id = v_uid and day = _dsp_day();
  if coalesce(d.starts, 0) >= _dsp_cap() then raise exception 'daily cap'; end if;
  n := coalesce(array_length(p_uids, 1), 0);
  if n < 1 or n > z.size or (select count(distinct u) from unnest(p_uids) u) <> n then raise exception 'bad cards'; end if;
  owned := _dsp_owned(v_uid);
  create temp table if not exists _dsp_pick (uid text, id text, grade int, el text, cls text) on commit drop; delete from _dsp_pick where true;
  insert into _dsp_pick select u, ox.x->>'id', m.grade, m.el, m.cls from unnest(p_uids) u
    join lateral (select x from jsonb_array_elements(owned) x where x->>'uid' = u limit 1) ox on true
    join dispatch_card_meta m on m.id = ox.x->>'id';
  if (select count(*) from _dsp_pick) <> n then raise exception 'not owned'; end if;
  if (select count(*) from _dsp_pick) <> (select count(distinct id) from _dsp_pick) then raise exception 'duplicate card'; end if;
  if exists (select 1 from dispatch_runs r where r.user_id = v_uid and r.claimed_at is null and r.uids && p_uids) then raise exception 'busy'; end if;
  -- 이미 파견 나간 인재(같은 카드 id, 다른 사본)도 막음
  if exists (
    select 1 from dispatch_runs r, unnest(r.uids) ru
      join lateral (select x->>'id' as id from jsonb_array_elements(owned) x where x->>'uid' = ru limit 1) ox on true
      join _dsp_pick p on p.id = ox.id
    where r.user_id = v_uid and r.claimed_at is null
  ) then raise exception 'busy'; end if;
  if exists (select 1 from _dsp_pick where grade >= 5) then raise exception 'banned grade'; end if;
  select max(grade) into mx from _dsp_pick;
  if mx < z.min_grade then raise exception 'need grade'; end if;
  select count(*) filter (where el = o.el), count(*) filter (where cls = o.cls) into ne, nc from _dsp_pick;
  bon := least(60, 15 * (ne + nc)) + case when mx > z.min_grade then 10 else 0 end;
  great := least(60, 15 * (ne + nc)) >= 60 and random() < 0.10;
  f := _dsp_mult(p_hours) * (1 + bon / 100.0) * case when great then 2 else 1 end;
  for k, v in select key, value::numeric from jsonb_each_text(z.rw) loop
    v := v * f; cnt := floor(v)::int + case when random() < v - floor(v) then 1 else 0 end;
    if cnt > 0 then rw := rw || jsonb_build_object(k, cnt); end if;
  end loop;
  update dispatch_offers set taken = true where user_id = v_uid and slot = p_slot;
  insert into dispatch_daily (user_id, day, starts) values (v_uid, _dsp_day(), 1) on conflict (user_id, day) do update set starts = dispatch_daily.starts + 1;
  insert into dispatch_runs (user_id, zone, el, cls, hours, uids, bonus, great, reward, ends_at)
    values (v_uid, z.id, o.el, o.cls, p_hours, p_uids, bon, great, rw, now() + make_interval(hours => p_hours));
  return _dsp_json(v_uid);
end $fn$;
  $ddl$;

  execute 'revoke all on function public.dispatch_start(int, text[], int) from public, anon';
  execute 'grant execute on function public.dispatch_start(int, text[], int) to authenticated';
end
$install$;
notify pgrst, 'reload schema';
