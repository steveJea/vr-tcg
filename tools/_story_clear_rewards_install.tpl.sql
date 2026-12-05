-- @@LABEL@@ (system_identifier @@IDENT@@). Run in the SQL Editor as one script.
-- 스토리 클리어 스탯 포인트 폐지 + 이미 지급분 회수(백업 후) + 전투정리2 클리어 보상 반영
--   · 챕터 클리어 일반 소환권 10 + 심연석(_gem_chapter_reward, 현재 50)은 그대로
--   · 시트 골드 1000 / 피 500 는 기존 첫 클리어 _story_drops 위에 추가
--   · 시트 일반 소환권은 없음(챕터 클리어와 겹치지 않게)
--   · 엔진 해시 파일 변경 없음, Edge Function 재배포 없음
-- idempotent. 여러 번 실행해도 백업을 덮어쓰지 않고, 스탯은 0으로 유지됩니다.
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '@@IDENT@@' then
    raise exception 'STOP: this file is for @@ENV@@ only (@@FORBID@@)';
  end if;
end
$guard$;

-- 1) 백업 (첫 실행만). authenticated 는 접근 불가.
create table if not exists public.story_stat_backup_20261129 (
  user_id uuid primary key,
  backed_up_at timestamptz not null default now(),
  points int,
  owned_stats jsonb not null default '[]'::jsonb,
  data jsonb not null
);
revoke all on table public.story_stat_backup_20261129 from public, anon, authenticated;

insert into public.story_stat_backup_20261129 (user_id, points, owned_stats, data)
select s.user_id,
       coalesce((s.data->>'points')::int, 0),
       coalesce((
         select jsonb_agg(jsonb_build_object(
           'uid', o->>'uid', 'id', o->>'id',
           'boost', coalesce(o->'boost', '{}'::jsonb),
           'cpts', coalesce((o->>'cpts')::int, 0),
           'spentCard', coalesce((o->>'spentCard')::int, 0)
         ))
         from jsonb_array_elements(case when jsonb_typeof(s.data->'owned') = 'array' then s.data->'owned' else '[]'::jsonb end) o
       ), '[]'::jsonb),
       s.data
  from public.story_progress s
 where not exists (select 1 from public.story_stat_backup_20261129 b where b.user_id = s.user_id);

-- 2) 모든 계정의 보유·분배 스탯 회수 (points / boost / cpts / spentCard). 진행도·인재·레벨은 그대로.
update public.story_progress s
   set data = jsonb_set(
         jsonb_set(
           jsonb_set(s.data, '{points}', '0'::jsonb),
           '{statV}', '4'::jsonb),
         '{owned}',
         coalesce((
           select jsonb_agg(
             (x.o - 'boost' - 'cpts' - 'spentCard')
             || jsonb_build_object('boost', '{}'::jsonb, 'cpts', 0, 'spentCard', 0)
             order by x.i
           )
           from jsonb_array_elements(case when jsonb_typeof(s.data->'owned') = 'array' then s.data->'owned' else '[]'::jsonb end) with ordinality as x(o, i)
         ), '[]'::jsonb)
       );

-- 3) 스탯 분배 RPC 는 더 이상 반영하지 않음 (옛 클라이언트가 눌러도 저장 내용 유지)
create or replace function public.story_allocate(p_alloc jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d jsonb;
begin
  -- story stat points retired
  if uid is null then raise exception 'login required'; end if;
  d := public._story_lock(uid);
  return public._story_save(uid, d);
end $$;
revoke all on function public.story_allocate(jsonb) from public, anon;
grant execute on function public.story_allocate(jsonb) to authenticated;

-- 4) 페이즈 보상 컬럼 + 시트 값. points(스탯)는 전부 0.
alter table public.story_phase_config add column if not exists reward_cards text[];
alter table public.story_phase_config add column if not exists clear_gold int;
alter table public.story_phase_config add column if not exists clear_blood int;
update public.story_phase_config set points = 0 where coalesce(points, 0) is distinct from 0;
update public.story_phase_config set clear_gold = 0 where clear_gold is null;
update public.story_phase_config set clear_blood = 0 where clear_blood is null;
alter table public.story_phase_config alter column clear_gold set default 0;
alter table public.story_phase_config alter column clear_blood set default 0;

update public.story_phase_config c
   set reward_cards = v.reward_cards,
       reward_card  = v.reward_card,
       clear_gold   = v.clear_gold,
       clear_blood  = v.clear_blood,
       points       = 0
  from (values
@@VALUES@@
  ) as v(chapter, phase, reward_cards, reward_card, clear_gold, clear_blood)
 where c.chapter = v.chapter and c.phase = v.phase;

-- 값이 시트에 없는 페이즈는 카드/보너스 골드·피를 비움 (points 는 이미 0)
update public.story_phase_config c
   set reward_cards = '{}'::text[],
       reward_card  = null,
       clear_gold   = 0,
       clear_blood  = 0
 where not exists (
   select 1 from (values
@@VALUES@@
   ) as v(chapter, phase, reward_cards, reward_card, clear_gold, clear_blood)
   where v.chapter = c.chapter and v.phase = c.phase
 );

@@FUNCS@@

-- 스페셜 소환권 10: 19-24 마지막 페이즈 (이미 있으면 그대로)
update public.battle_story_defs_v2
   set definition = definition || '{"specialTickets":10}'::jsonb
 where (chapter, phase) in ((19,13),(20,13),(21,14),(22,14),(23,16),(24,14))
   and coalesce((definition->>'specialTickets')::int, 0) is distinct from 10;

-- 시트 일반 소환권은 페이즈 정의에 넣지 않음. 남아 있으면 제거.
update public.battle_story_defs_v2
   set definition = definition - 'tickets'
 where definition ? 'tickets';

do $settle$
begin
  execute $fn$
@@SETTLE@@
$fn$;
end
$settle$;

notify pgrst, 'reload schema';

-- 복구 안내 (형님만, 필요할 때 따로 실행. 이 스크립트는 복구하지 않음)
--   백업 테이블 public.story_stat_backup_20261129 는 첫 실행 때 한 번만 INSERT 됩니다. 재실행해도 덮어쓰지 않습니다.
--   스탯만 되돌리기 예:
--     update public.story_progress s
--        set data = jsonb_set(jsonb_set(s.data, '{points}', to_jsonb(b.points)), '{owned}',
--              (select jsonb_agg(coalesce(o, '{}'::jsonb) || coalesce(x.st, '{}'::jsonb))
--                 from jsonb_array_elements(coalesce(s.data->'owned','[]'::jsonb)) with ordinality o(o, i)
--                 left join jsonb_array_elements(b.owned_stats) x(st) on x.st->>'uid' = o.o->>'uid'))
--       from public.story_stat_backup_20261129 b
--      where s.user_id = b.user_id;
--   전체 data 스냅샷으로 되돌리기(그 사이 진행도·인재도 백업 시점으로 돌아감):
--     update public.story_progress s set data = b.data
--       from public.story_stat_backup_20261129 b where s.user_id = b.user_id;
