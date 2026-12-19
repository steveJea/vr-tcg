-- STAGING ONLY. Supabase 스테이징 SQL Editor 에서 한 번에 실행. 여러 번 실행해도 안전.
-- 도감 등급별 탭 분자 불일치 수정용: gallery_rewards() 응답에 서버가 수집으로 세는 카드 id 목록(ids)을 추가.
-- 셈 기준은 _gallery_have() 와 같음: reward_card_catalog 카드 중
--   verified_game_events(card_acquired) ∪ battle_acquisitions_v2 (+ _gallery_have 가 arcade_gallery_v5 를 세면 그것도 포함).
-- 기존 have/total/pct/milestones 는 그대로. 화면(js/gallery.js)은 ids 가 오면 등급별 탭·카드 공개를 ids 기준으로 맞춤.
-- ids 가 아직 없어도 화면은 서버 have 에 맞춰 동작(등급별 탭은 숫자 없이 등급 이름만).
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: staging only (7703759698107299042)';
  end if;
  if to_regprocedure('public._gallery_rewards_json(uuid)') is null or to_regprocedure('public._gallery_have(uuid)') is null then
    raise exception 'STOP: gallery_rewards not installed';
  end if;
end $guard$;

create or replace function public._gallery_ids(p_uid uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare use_arcade boolean := position('arcade_gallery_v5' in pg_get_functiondef('public._gallery_have(uuid)'::regprocedure)) > 0
                              and to_regclass('public.arcade_gallery_v5') is not null;
        ids jsonb;
begin
  if use_arcade then
    execute $q$select coalesce(jsonb_agg(c.card_id order by c.card_id), '[]'::jsonb) from public.reward_card_catalog c
      where c.card_id in (select card_id from public.verified_game_events where user_id = $1 and event_kind = 'card_acquired'
                          union select card_id from public.battle_acquisitions_v2 where user_id = $1
                          union select card_id from public.arcade_gallery_v5 where user_id = $1)$q$ into ids using p_uid;
  else
    select coalesce(jsonb_agg(c.card_id order by c.card_id), '[]'::jsonb) into ids
    from public.reward_card_catalog c
    where c.card_id in (select card_id from public.verified_game_events where user_id = p_uid and event_kind = 'card_acquired'
                        union select card_id from public.battle_acquisitions_v2 where user_id = p_uid);
  end if;
  return ids;
end $$;
revoke all on function public._gallery_ids(uuid) from public, anon, authenticated;

create or replace function public._gallery_rewards_json(p_uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare have int := _gallery_have(p_uid); tot int := _gallery_total(); pct int;
begin
  pct := case when tot <= 0 then 0 else least(100, (have * 100) / tot) end;
  return jsonb_build_object('ok', true, 'have', have, 'total', tot, 'pct', pct,
    'ids', public._gallery_ids(p_uid),
    'milestones', (select jsonb_agg(m || jsonb_build_object(
        'ready', pct >= (m->>'pct')::int,
        'claimed', exists (select 1 from gallery_claims c where c.user_id = p_uid and c.pct = (m->>'pct')::int))
      order by (m->>'pct')::int)
      from jsonb_array_elements(_gallery_reward_defs()) m));
end $$;
revoke all on function public._gallery_rewards_json(uuid) from public, anon, authenticated;

-- 확인용: select public.gallery_rewards();  (로그인한 사용자로) → ids 길이 = have
