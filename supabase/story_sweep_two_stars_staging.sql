-- 일반 스토리 소탕: 해당 페이즈 최고 성급 2성 이상일 때만 허용 (테섭용, 여러 번 실행해도 안전)
-- 기존 story_sweep(sigil_grow_staging.sql 판: 검증 클리어·조직 의뢰 기록·증표 재료 포함)은 _sweep2_prev_story_sweep 으로 한 번만 옮겨 두고,
-- story_sweep 은 성급 확인 뒤 기존 함수를 그대로 호출한다. 기존 레벨 조건·행동력·보상 계산은 바뀌지 않는다.
-- 성급 = max(battle_clear_receipts_v2.stars, story_progress.data.stars[챕터][페이즈]). 둘 다 없으면 0 → 소탕 불가.
begin;

do $pre$
begin
  if to_regprocedure('public.story_sweep(integer,integer,integer)') is null then raise exception 'STOP: story_sweep 없음'; end if;
  if to_regclass('public.battle_clear_receipts_v2') is null then raise exception 'STOP: battle_clear_receipts_v2 없음 (security_phase2_clears.sql 먼저)'; end if;
end $pre$;

do $preserve$
declare src text;
begin
  if to_regprocedure('public._sweep2_prev_story_sweep(integer,integer,integer)') is null then
    src := pg_get_functiondef('public.story_sweep(integer,integer,integer)'::regprocedure);
    if position('_sweep2_prev_story_sweep' in src) > 0 then raise exception 'STOP: unexpected'; end if;
    execute replace(src, 'FUNCTION public.story_sweep(', 'FUNCTION public._sweep2_prev_story_sweep(');
  end if;
end $preserve$;
revoke all on function public._sweep2_prev_story_sweep(integer,integer,integer) from public, anon, authenticated;

create or replace function public.story_sweep(p_chapter int, p_phase int, p_runs int default 1) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare u uuid := auth.uid(); best int;
begin
  if u is null then raise exception 'login required'; end if;
  select greatest(
    coalesce((select max(v.stars) from public.battle_clear_receipts_v2 v where v.user_id = u and v.mode = 'story' and v.target = p_chapter::text || ':' || p_phase::text), 0),
    coalesce((select case when s.data->'stars'->(p_chapter::text)->>p_phase::text ~ '^[0-9]+$' then (s.data->'stars'->(p_chapter::text)->>p_phase::text)::int else 0 end
              from public.story_progress s where s.user_id = u), 0)
  ) into best;
  if coalesce(best, 0) < 2 then raise exception 'sweep needs 2 stars'; end if;
  return public._sweep2_prev_story_sweep(p_chapter, p_phase, p_runs);
end $$;
revoke all on function public.story_sweep(int, int, int) from public, anon;
grant execute on function public.story_sweep(int, int, int) to authenticated;

commit;
select 'story_sweep_two_stars ok' as result;
