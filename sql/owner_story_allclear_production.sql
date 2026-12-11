-- =====================================================================
-- 운영(실서버) 전용 · 형님 계정(stevejean77@gmail.com) 스토리 전체 클리어 처리
-- 목적: 스토리 다시보기(클리어한 챕터에서만 보이는 「📖 스토리 다시보기」 버튼)로
--       모든 챕터(챕터 0 ~ 챕터 24)를 녹화할 수 있게 합니다.
--
-- 하는 일 (이 계정 하나만 바꿉니다. 이메일은 아래 auth.users 조회로만 찾습니다)
--  1) story_progress.data.cleared : 챕터 0~24 의 모든 페이즈를 클리어 목록에 넣습니다.
--     · 페이즈 목록 = 서버 story_phase_config + 게임 화면(main, js/story-data*.js)의 페이즈 목록.
--       둘을 합쳐서 넣고, 이미 들어 있는 값은 그대로 둡니다(지우지 않음).
--     · 화면의 「스토리 다시보기」 버튼은 이 cleared 값만 봅니다.
--  2) battle_legacy_access_v2.cleared : 같은 페이즈를 '입장 가능' 기록에도 넣습니다.
--     · 서버는 전투 시작 때 이 기록(또는 실제 전투 클리어 영수증)으로 잠금을 판단합니다.
--       이걸 안 넣으면 화면에는 열린 것처럼 보여도 전투 시작이 'phase locked' 로 막힐 수 있습니다.
--     · 이 표는 입장 가능 여부만 뜻하고, 별·보상·미션과는 관계가 없습니다
--       (supabase/fix_scene_access_production.sql 의 장면 페이즈 보정과 같은 방식).
--  3) 챕터 2 루트(data.routes."2")가 비어 있으면 '10081'(이명진 루트)로 넣습니다.
--     루트가 없으면 챕터 2 지도 대신 루트 선택 화면이 떠서 다시보기 버튼이 안 보입니다.
--     이미 고른 루트는 바꾸지 않습니다.
--
-- 하지 않는 일
--  · 별(data.stars)은 바꾸지 않습니다. 별을 올리면 별 보상 상자를 받을 수 있게 되므로 그대로 둡니다.
--  · 실제 전투 클리어 영수증(battle_clear_receipts_v2)은 만들지 않습니다.
--    챕터 클리어 소환권·심연석, 스페셜 소환권, 업적은 영수증 기준이라 이 SQL 로는 지급되지 않습니다.
--    나중에 그 페이즈를 직접 깨면 첫 클리어로 처리되어 보상은 그때 정상적으로 받습니다.
--  · 보유 인재·골드·소환권·레벨·행동력 등 다른 값은 바꾸지 않습니다.
--
-- 여러 번 실행해도 결과는 같습니다. 계정이 없거나 2개 이상이면 아무것도 바꾸지 않고 멈춥니다.
-- 주의: 실행 전에 이 계정의 게임 탭을 모두 닫고, 실행 뒤 게임을 새로 열어 주세요(새로고침 또는 다시 로그인).
--       열어 둔 탭에서 전투를 끝내면 서버가 그 결과를 저장하면서, 그 사이 다른 기기에서 바뀐 내용과
--       섞일 수 있으니 탭을 닫고 실행하는 것이 안전합니다.
-- 되돌리기: 실행 전 값은 public.owner_story_allclear_backup_20261211 표에 남습니다.
-- =====================================================================

begin;

-- 실행 전 값 백업 (service_role 외에는 접근 불가. 이미 있으면 처음 값 유지)
create table if not exists public.owner_story_allclear_backup_20261211 (
  user_id uuid primary key,
  email text not null,
  story_data jsonb,
  legacy_cleared jsonb,
  saved_at timestamptz not null default clock_timestamp()
);
alter table public.owner_story_allclear_backup_20261211 enable row level security;
revoke all on public.owner_story_allclear_backup_20261211 from public, anon, authenticated;

do $allclear$
declare
  v_email text := 'stevejean77@gmail.com';
  v_uid uuid;
  v_n int;
  v_data jsonb;
  v_cleared jsonb;
  v_legacy jsonb;
  v_ch text;
  v_all jsonb;
  r record;
  -- 게임 화면(main) 기준 챕터별 페이즈 목록 (챕터 0 ~ 24)
  v_client jsonb := '{
    "0":[1,2,3,4,5],
    "1":[1,2,3,4,5],
    "2":[1,2,3,4,5,6,7,8,9,10],
    "3":[1,2,3,4,5,6,7,8,9,10],
    "4":[1,2,3,4,5,6,7,8,9,10],
    "5":[1,2,3,4,5,6,7,8,9,10],
    "6":[1,2,3,4,5,6,7,8,9,10],
    "7":[1,2,3,4,5,6,7,8,9,10],
    "8":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
    "9":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18],
    "10":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17],
    "11":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    "12":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21],
    "13":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
    "14":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18],
    "15":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    "16":[1,2,3,4,5,6,7,8,9,10,11,12],
    "17":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
    "18":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    "19":[1,2,3,4,5,6,7,8,9,10,11,12,13],
    "20":[1,2,3,4,5,6,7,8,9,10,11,12,13],
    "21":[1,2,3,4,5,6,7,8,9,10,11,12,13,14],
    "22":[1,2,3,4,5,6,7,8,9,10,11,12,13,14],
    "23":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    "24":[1,2,3,4,5,6,7,8,9,10,11,12,13,14]
  }'::jsonb;
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: 실서버(production) DB 에서만 실행해 주세요';
  end if;
  if to_regclass('public.story_progress') is null or to_regclass('public.story_phase_config') is null
     or to_regclass('public.battle_legacy_access_v2') is null then
    raise exception 'STOP: story_progress / story_phase_config / battle_legacy_access_v2 표가 없어요';
  end if;

  select count(*) into v_n from auth.users where lower(email) = lower(v_email);
  if v_n <> 1 then
    raise exception 'STOP: % 계정이 %개예요. 아무것도 바꾸지 않았어요', v_email, v_n;
  end if;
  select id into v_uid from auth.users where lower(email) = lower(v_email);

  -- 챕터별 전체 페이즈 = 화면 목록 ∪ 서버 설정
  select jsonb_object_agg(ch, phases) into v_all
    from (
      select ch, jsonb_agg(distinct ph order by ph) as phases
        from (
          select e.key as ch, (x.value)::int as ph
            from jsonb_each(v_client) e
            cross join lateral jsonb_array_elements_text(e.value) x
          union
          select c.chapter::text, c.phase
            from public.story_phase_config c
           where c.chapter between 0 and 24
        ) u
       group by ch
    ) g;

  -- 행 잠금 (없으면 생성)
  insert into public.story_progress (user_id, data) values (v_uid, '{}'::jsonb) on conflict (user_id) do nothing;
  select data into v_data from public.story_progress where user_id = v_uid for update;
  v_data := coalesce(v_data, '{}'::jsonb);
  insert into public.battle_legacy_access_v2 (user_id) values (v_uid) on conflict (user_id) do nothing;
  select cleared into v_legacy from public.battle_legacy_access_v2 where user_id = v_uid for update;
  v_legacy := coalesce(v_legacy, '{}'::jsonb);

  insert into public.owner_story_allclear_backup_20261211 (user_id, email, story_data, legacy_cleared)
  values (v_uid, v_email, v_data, v_legacy)
  on conflict (user_id) do nothing;

  -- 1) story_progress.data.cleared
  v_cleared := case when jsonb_typeof(v_data->'cleared') = 'object' then v_data->'cleared' else '{}'::jsonb end;
  for r in select key as ch, value as phases from jsonb_each(v_all) loop
    v_cleared := jsonb_set(v_cleared, array[r.ch], (
      select coalesce(jsonb_agg(v order by v), '[]'::jsonb)
        from (
          select distinct (x.value)::int as v
            from jsonb_array_elements_text(
                   case when jsonb_typeof(v_cleared->r.ch) = 'array' then v_cleared->r.ch else '[]'::jsonb end) x
           where x.value ~ '^[0-9]+$'
          union
          select (y.value)::int from jsonb_array_elements_text(r.phases) y
        ) s
    ));
  end loop;
  v_data := jsonb_set(v_data, '{cleared}', v_cleared);

  -- 3) 챕터 2 루트가 없으면 기본 루트
  if jsonb_typeof(v_data->'routes') is distinct from 'object' then
    v_data := jsonb_set(v_data, '{routes}', '{}'::jsonb);
  end if;
  if coalesce(v_data->'routes'->>'2', '') = '' then
    v_data := jsonb_set(v_data, '{routes,2}', '"10081"'::jsonb);
  end if;

  v_data := jsonb_set(v_data, '{updatedAt}', to_jsonb((extract(epoch from clock_timestamp()) * 1000)::bigint));
  update public.story_progress set data = v_data, updated_at = now() where user_id = v_uid;

  -- 2) battle_legacy_access_v2.cleared (입장 가능 기록)
  for r in select key as ch, value as phases from jsonb_each(v_all) loop
    v_ch := r.ch;
    v_legacy := jsonb_set(v_legacy, array[v_ch], (
      select coalesce(jsonb_agg(v order by v), '[]'::jsonb)
        from (
          select distinct (x.value)::int as v
            from jsonb_array_elements_text(
                   case when jsonb_typeof(v_legacy->v_ch) = 'array' then v_legacy->v_ch else '[]'::jsonb end) x
           where x.value ~ '^[0-9]+$'
          union
          select (y.value)::int from jsonb_array_elements_text(r.phases) y
        ) s
    ));
  end loop;
  update public.battle_legacy_access_v2 set cleared = v_legacy where user_id = v_uid;
end $allclear$;

commit;

-- 결과 확인 (읽기만 함): 챕터마다 클리어한 페이즈 수 / 전체 페이즈 수, 다시보기 가능 여부
with u as (
  select id, email from auth.users where lower(email) = 'stevejean77@gmail.com'
), chs as (
  select c.chapter, count(*) as phases_total,
         jsonb_agg(c.phase order by c.phase) as phases
    from public.story_phase_config c
   where c.chapter between 0 and 24
   group by c.chapter
)
select u.email,
       chs.chapter,
       chs.phases_total,
       (select count(*) from jsonb_array_elements_text(chs.phases) p
         where coalesce(s.data->'cleared'->(chs.chapter::text), '[]'::jsonb) @> to_jsonb(p::int)
            or coalesce(s.data->'cleared'->(chs.chapter::text), '[]'::jsonb) @> to_jsonb(p)) as cleared_in_story,
       (select count(*) from jsonb_array_elements_text(chs.phases) p
         where coalesce(l.cleared->(chs.chapter::text), '[]'::jsonb) @> to_jsonb(p::int)) as access_recorded,
       not exists (select 1 from jsonb_array_elements_text(chs.phases) p
         where not (coalesce(s.data->'cleared'->(chs.chapter::text), '[]'::jsonb) @> to_jsonb(p::int)
                 or coalesce(s.data->'cleared'->(chs.chapter::text), '[]'::jsonb) @> to_jsonb(p))) as replay_unlocked,
       s.data->'routes'->>'2' as ch2_route,
       s.data->>'starter' as starter,
       (select count(*) from public.battle_clear_receipts_v2 v
         where v.user_id = u.id and v.mode = 'story'
           and split_part(v.target, ':', 1) = chs.chapter::text) as real_battle_receipts
  from u
  cross join chs
  left join public.story_progress s on s.user_id = u.id
  left join public.battle_legacy_access_v2 l on l.user_id = u.id
 order by chs.chapter;
