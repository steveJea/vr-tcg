-- PRODUCTION ONLY — 형님만 실행. 에이전트는 이 파일을 실행하지 않음. (system_identifier 7692130048193495360). Run in the SQL Editor as one script.
-- 스토리 클리어 스탯 포인트 폐지 + 이미 지급분 회수(백업 후) + 전투정리2 클리어 보상 반영
--   · 챕터 클리어 일반 소환권 10 + 심연석(_gem_chapter_reward, 현재 50)은 그대로
--   · 시트 골드 1000 / 피 500 는 기존 첫 클리어 _story_drops 위에 추가
--   · 시트 일반 소환권은 없음(챕터 클리어와 겹치지 않게)
--   · 엔진 해시 파일 변경 없음, Edge Function 재배포 없음
-- idempotent. 여러 번 실행해도 백업을 덮어쓰지 않고, 스탯은 0으로 유지됩니다.
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production only (staging forbidden)';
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
    (0,1,'{10256}'::text[],'10256',0,0),
    (0,2,'{10462}'::text[],'10462',0,0),
    (0,3,'{10207}'::text[],'10207',0,0),
    (0,4,'{10208}'::text[],'10208',0,0),
    (0,5,'{10392}'::text[],'10392',0,0),
    (1,1,'{10248}'::text[],'10248',0,0),
    (1,2,'{10093}'::text[],'10093',0,0),
    (1,3,'{10298}'::text[],'10298',0,0),
    (1,4,'{10081}'::text[],'10081',0,0),
    (1,5,'{10308}'::text[],'10308',0,0),
    (2,1,'{}'::text[],null,1000,500),
    (2,2,'{}'::text[],null,1000,500),
    (2,3,'{}'::text[],null,1000,500),
    (2,4,'{}'::text[],null,1000,500),
    (2,5,'{}'::text[],null,1000,500),
    (2,6,'{}'::text[],null,1000,500),
    (2,7,'{}'::text[],null,1000,500),
    (2,8,'{}'::text[],null,1000,500),
    (2,9,'{}'::text[],null,1000,500),
    (2,10,'{10384}'::text[],'10384',0,0),
    (3,1,'{}'::text[],null,1000,500),
    (3,2,'{}'::text[],null,1000,500),
    (3,3,'{}'::text[],null,1000,500),
    (3,4,'{}'::text[],null,1000,500),
    (3,5,'{}'::text[],null,1000,500),
    (3,6,'{}'::text[],null,1000,500),
    (3,7,'{}'::text[],null,1000,500),
    (3,8,'{}'::text[],null,1000,500),
    (3,9,'{}'::text[],null,1000,500),
    (3,10,'{10300}'::text[],'10300',0,0),
    (4,1,'{}'::text[],null,1000,500),
    (4,2,'{}'::text[],null,1000,500),
    (4,3,'{}'::text[],null,1000,500),
    (4,4,'{}'::text[],null,1000,500),
    (4,5,'{}'::text[],null,1000,500),
    (4,6,'{}'::text[],null,1000,500),
    (4,7,'{}'::text[],null,1000,500),
    (4,8,'{}'::text[],null,1000,500),
    (4,9,'{}'::text[],null,1000,500),
    (4,10,'{10442}'::text[],'10442',0,0),
    (5,1,'{}'::text[],null,1000,500),
    (5,2,'{}'::text[],null,1000,500),
    (5,3,'{}'::text[],null,1000,500),
    (5,4,'{}'::text[],null,1000,500),
    (5,5,'{}'::text[],null,1000,500),
    (5,6,'{}'::text[],null,1000,500),
    (5,7,'{}'::text[],null,1000,500),
    (5,8,'{}'::text[],null,1000,500),
    (5,9,'{}'::text[],null,1000,500),
    (5,10,'{10110}'::text[],'10110',0,0),
    (6,1,'{}'::text[],null,1000,500),
    (6,2,'{}'::text[],null,1000,500),
    (6,3,'{}'::text[],null,1000,500),
    (6,4,'{}'::text[],null,1000,500),
    (6,5,'{}'::text[],null,1000,500),
    (6,6,'{}'::text[],null,1000,500),
    (6,7,'{}'::text[],null,1000,500),
    (6,8,'{}'::text[],null,1000,500),
    (6,9,'{}'::text[],null,1000,500),
    (6,10,'{10267}'::text[],'10267',0,0),
    (7,1,'{}'::text[],null,1000,500),
    (7,2,'{}'::text[],null,1000,500),
    (7,3,'{}'::text[],null,1000,500),
    (7,4,'{}'::text[],null,1000,500),
    (7,5,'{}'::text[],null,1000,500),
    (7,6,'{}'::text[],null,1000,500),
    (7,7,'{}'::text[],null,1000,500),
    (7,8,'{}'::text[],null,1000,500),
    (7,9,'{}'::text[],null,1000,500),
    (7,10,'{10231}'::text[],'10231',0,0),
    (8,1,'{}'::text[],null,1000,500),
    (8,2,'{}'::text[],null,1000,500),
    (8,3,'{}'::text[],null,1000,500),
    (8,4,'{}'::text[],null,1000,500),
    (8,5,'{}'::text[],null,1000,500),
    (8,6,'{}'::text[],null,1000,500),
    (8,7,'{}'::text[],null,1000,500),
    (8,8,'{}'::text[],null,1000,500),
    (8,9,'{}'::text[],null,1000,500),
    (8,10,'{}'::text[],null,1000,500),
    (8,11,'{}'::text[],null,1000,500),
    (8,12,'{}'::text[],null,1000,500),
    (8,13,'{}'::text[],null,1000,500),
    (8,14,'{}'::text[],null,1000,500),
    (8,15,'{10415}'::text[],'10415',0,0),
    (9,1,'{}'::text[],null,1000,500),
    (9,2,'{}'::text[],null,1000,500),
    (9,3,'{}'::text[],null,1000,500),
    (9,4,'{}'::text[],null,1000,500),
    (9,5,'{}'::text[],null,1000,500),
    (9,6,'{}'::text[],null,1000,500),
    (9,7,'{}'::text[],null,1000,500),
    (9,8,'{}'::text[],null,1000,500),
    (9,9,'{}'::text[],null,1000,500),
    (9,10,'{}'::text[],null,1000,500),
    (9,11,'{}'::text[],null,1000,500),
    (9,12,'{}'::text[],null,1000,500),
    (9,13,'{}'::text[],null,1000,500),
    (9,14,'{}'::text[],null,1000,500),
    (9,15,'{}'::text[],null,1000,500),
    (9,16,'{}'::text[],null,1000,500),
    (9,17,'{}'::text[],null,1000,500),
    (9,18,'{10413,10414}'::text[],'10413',0,0),
    (10,1,'{}'::text[],null,1000,500),
    (10,2,'{}'::text[],null,1000,500),
    (10,3,'{}'::text[],null,1000,500),
    (10,4,'{}'::text[],null,1000,500),
    (10,5,'{}'::text[],null,1000,500),
    (10,6,'{}'::text[],null,1000,500),
    (10,7,'{}'::text[],null,1000,500),
    (10,8,'{}'::text[],null,1000,500),
    (10,9,'{}'::text[],null,1000,500),
    (10,10,'{}'::text[],null,1000,500),
    (10,11,'{}'::text[],null,1000,500),
    (10,12,'{}'::text[],null,1000,500),
    (10,13,'{}'::text[],null,1000,500),
    (10,14,'{}'::text[],null,1000,500),
    (10,15,'{}'::text[],null,1000,500),
    (10,16,'{}'::text[],null,1000,500),
    (10,17,'{10394}'::text[],'10394',0,0),
    (11,1,'{}'::text[],null,1000,500),
    (11,2,'{}'::text[],null,1000,500),
    (11,3,'{}'::text[],null,1000,500),
    (11,4,'{}'::text[],null,1000,500),
    (11,5,'{}'::text[],null,1000,500),
    (11,6,'{}'::text[],null,1000,500),
    (11,7,'{}'::text[],null,1000,500),
    (11,8,'{}'::text[],null,1000,500),
    (11,9,'{}'::text[],null,1000,500),
    (11,10,'{}'::text[],null,1000,500),
    (11,11,'{}'::text[],null,1000,500),
    (11,12,'{}'::text[],null,1000,500),
    (11,13,'{}'::text[],null,1000,500),
    (11,14,'{}'::text[],null,1000,500),
    (11,15,'{}'::text[],null,1000,500),
    (11,16,'{10072}'::text[],'10072',0,0),
    (12,1,'{}'::text[],null,1000,500),
    (12,2,'{}'::text[],null,1000,500),
    (12,3,'{}'::text[],null,1000,500),
    (12,4,'{}'::text[],null,1000,500),
    (12,5,'{}'::text[],null,1000,500),
    (12,6,'{}'::text[],null,1000,500),
    (12,7,'{}'::text[],null,1000,500),
    (12,8,'{}'::text[],null,1000,500),
    (12,9,'{}'::text[],null,1000,500),
    (12,10,'{}'::text[],null,1000,500),
    (12,11,'{}'::text[],null,1000,500),
    (12,12,'{}'::text[],null,1000,500),
    (12,13,'{}'::text[],null,1000,500),
    (12,14,'{}'::text[],null,1000,500),
    (12,15,'{}'::text[],null,1000,500),
    (12,16,'{}'::text[],null,1000,500),
    (12,17,'{}'::text[],null,1000,500),
    (12,18,'{}'::text[],null,1000,500),
    (12,19,'{}'::text[],null,1000,500),
    (12,20,'{}'::text[],null,1000,500),
    (12,21,'{10229}'::text[],'10229',0,0),
    (13,1,'{}'::text[],null,1000,500),
    (13,2,'{}'::text[],null,1000,500),
    (13,3,'{}'::text[],null,1000,500),
    (13,4,'{}'::text[],null,1000,500),
    (13,5,'{}'::text[],null,1000,500),
    (13,6,'{}'::text[],null,1000,500),
    (13,7,'{}'::text[],null,1000,500),
    (13,8,'{}'::text[],null,1000,500),
    (13,9,'{}'::text[],null,1000,500),
    (13,10,'{}'::text[],null,1000,500),
    (13,11,'{}'::text[],null,1000,500),
    (13,12,'{}'::text[],null,1000,500),
    (13,13,'{}'::text[],null,1000,500),
    (13,14,'{}'::text[],null,1000,500),
    (13,15,'{10317}'::text[],'10317',0,0),
    (14,1,'{}'::text[],null,1000,500),
    (14,2,'{}'::text[],null,1000,500),
    (14,3,'{}'::text[],null,1000,500),
    (14,4,'{}'::text[],null,1000,500),
    (14,5,'{}'::text[],null,1000,500),
    (14,6,'{}'::text[],null,1000,500),
    (14,7,'{}'::text[],null,1000,500),
    (14,8,'{}'::text[],null,1000,500),
    (14,9,'{}'::text[],null,1000,500),
    (14,10,'{}'::text[],null,1000,500),
    (14,11,'{}'::text[],null,1000,500),
    (14,12,'{}'::text[],null,1000,500),
    (14,13,'{}'::text[],null,1000,500),
    (14,14,'{}'::text[],null,1000,500),
    (14,15,'{}'::text[],null,1000,500),
    (14,16,'{}'::text[],null,1000,500),
    (14,17,'{}'::text[],null,1000,500),
    (14,18,'{10290}'::text[],'10290',0,0),
    (15,1,'{}'::text[],null,1000,500),
    (15,2,'{}'::text[],null,1000,500),
    (15,3,'{}'::text[],null,1000,500),
    (15,4,'{}'::text[],null,1000,500),
    (15,5,'{}'::text[],null,1000,500),
    (15,6,'{}'::text[],null,1000,500),
    (15,7,'{}'::text[],null,1000,500),
    (15,8,'{}'::text[],null,1000,500),
    (15,9,'{}'::text[],null,1000,500),
    (15,10,'{}'::text[],null,1000,500),
    (15,11,'{}'::text[],null,1000,500),
    (15,12,'{}'::text[],null,1000,500),
    (15,13,'{}'::text[],null,1000,500),
    (15,14,'{}'::text[],null,1000,500),
    (15,15,'{}'::text[],null,1000,500),
    (15,16,'{10406}'::text[],'10406',0,0),
    (16,1,'{}'::text[],null,1000,500),
    (16,2,'{}'::text[],null,1000,500),
    (16,3,'{}'::text[],null,1000,500),
    (16,4,'{}'::text[],null,1000,500),
    (16,5,'{}'::text[],null,1000,500),
    (16,6,'{}'::text[],null,1000,500),
    (16,7,'{}'::text[],null,1000,500),
    (16,8,'{}'::text[],null,1000,500),
    (16,9,'{}'::text[],null,1000,500),
    (16,10,'{}'::text[],null,1000,500),
    (16,11,'{}'::text[],null,1000,500),
    (16,12,'{10307}'::text[],'10307',0,0),
    (17,1,'{}'::text[],null,1000,500),
    (17,2,'{}'::text[],null,1000,500),
    (17,3,'{}'::text[],null,1000,500),
    (17,4,'{}'::text[],null,1000,500),
    (17,5,'{}'::text[],null,1000,500),
    (17,6,'{}'::text[],null,1000,500),
    (17,7,'{}'::text[],null,1000,500),
    (17,8,'{}'::text[],null,1000,500),
    (17,9,'{}'::text[],null,1000,500),
    (17,10,'{}'::text[],null,1000,500),
    (17,11,'{}'::text[],null,1000,500),
    (17,12,'{}'::text[],null,1000,500),
    (17,13,'{}'::text[],null,1000,500),
    (17,14,'{}'::text[],null,1000,500),
    (17,15,'{10341,10117}'::text[],'10341',0,0),
    (18,1,'{}'::text[],null,1000,500),
    (18,2,'{}'::text[],null,1000,500),
    (18,3,'{}'::text[],null,1000,500),
    (18,4,'{}'::text[],null,1000,500),
    (18,5,'{}'::text[],null,1000,500),
    (18,6,'{}'::text[],null,1000,500),
    (18,7,'{}'::text[],null,1000,500),
    (18,8,'{}'::text[],null,1000,500),
    (18,9,'{}'::text[],null,1000,500),
    (18,10,'{}'::text[],null,1000,500),
    (18,11,'{}'::text[],null,1000,500),
    (18,12,'{}'::text[],null,1000,500),
    (18,13,'{}'::text[],null,1000,500),
    (18,14,'{}'::text[],null,1000,500),
    (18,15,'{}'::text[],null,1000,500),
    (18,16,'{10118}'::text[],'10118',0,0),
    (19,1,'{}'::text[],null,1000,500),
    (19,2,'{}'::text[],null,1000,500),
    (19,3,'{}'::text[],null,1000,500),
    (19,4,'{}'::text[],null,1000,500),
    (19,5,'{}'::text[],null,1000,500),
    (19,6,'{}'::text[],null,1000,500),
    (19,7,'{}'::text[],null,1000,500),
    (19,8,'{}'::text[],null,1000,500),
    (19,9,'{}'::text[],null,1000,500),
    (19,10,'{}'::text[],null,1000,500),
    (19,11,'{}'::text[],null,1000,500),
    (19,12,'{}'::text[],null,1000,500),
    (19,13,'{}'::text[],null,0,0),
    (20,1,'{}'::text[],null,1000,500),
    (20,2,'{}'::text[],null,1000,500),
    (20,3,'{}'::text[],null,1000,500),
    (20,4,'{}'::text[],null,1000,500),
    (20,5,'{}'::text[],null,1000,500),
    (20,6,'{}'::text[],null,1000,500),
    (20,7,'{}'::text[],null,1000,500),
    (20,8,'{}'::text[],null,1000,500),
    (20,9,'{}'::text[],null,1000,500),
    (20,10,'{}'::text[],null,1000,500),
    (20,11,'{}'::text[],null,1000,500),
    (20,12,'{}'::text[],null,1000,500),
    (20,13,'{}'::text[],null,0,0),
    (21,1,'{}'::text[],null,1000,500),
    (21,2,'{}'::text[],null,1000,500),
    (21,3,'{}'::text[],null,1000,500),
    (21,4,'{}'::text[],null,1000,500),
    (21,5,'{}'::text[],null,1000,500),
    (21,6,'{}'::text[],null,1000,500),
    (21,7,'{}'::text[],null,1000,500),
    (21,8,'{}'::text[],null,1000,500),
    (21,9,'{}'::text[],null,1000,500),
    (21,10,'{}'::text[],null,1000,500),
    (21,11,'{}'::text[],null,1000,500),
    (21,12,'{}'::text[],null,1000,500),
    (21,13,'{}'::text[],null,1000,500),
    (21,14,'{}'::text[],null,0,0),
    (22,1,'{}'::text[],null,1000,500),
    (22,2,'{}'::text[],null,1000,500),
    (22,3,'{}'::text[],null,1000,500),
    (22,4,'{}'::text[],null,1000,500),
    (22,5,'{}'::text[],null,1000,500),
    (22,6,'{}'::text[],null,1000,500),
    (22,7,'{}'::text[],null,1000,500),
    (22,8,'{}'::text[],null,1000,500),
    (22,9,'{}'::text[],null,1000,500),
    (22,10,'{}'::text[],null,1000,500),
    (22,11,'{}'::text[],null,1000,500),
    (22,12,'{}'::text[],null,1000,500),
    (22,13,'{}'::text[],null,1000,500),
    (22,14,'{}'::text[],null,0,0),
    (23,1,'{}'::text[],null,1000,500),
    (23,2,'{}'::text[],null,1000,500),
    (23,3,'{}'::text[],null,1000,500),
    (23,4,'{}'::text[],null,1000,500),
    (23,5,'{}'::text[],null,1000,500),
    (23,6,'{}'::text[],null,1000,500),
    (23,7,'{}'::text[],null,1000,500),
    (23,8,'{}'::text[],null,1000,500),
    (23,9,'{}'::text[],null,1000,500),
    (23,10,'{}'::text[],null,1000,500),
    (23,11,'{}'::text[],null,1000,500),
    (23,12,'{}'::text[],null,1000,500),
    (23,13,'{}'::text[],null,1000,500),
    (23,14,'{}'::text[],null,1000,500),
    (23,15,'{}'::text[],null,1000,500),
    (23,16,'{}'::text[],null,0,0),
    (24,1,'{}'::text[],null,1000,500),
    (24,2,'{}'::text[],null,1000,500),
    (24,3,'{}'::text[],null,1000,500),
    (24,4,'{}'::text[],null,1000,500),
    (24,5,'{}'::text[],null,1000,500),
    (24,6,'{}'::text[],null,1000,500),
    (24,7,'{}'::text[],null,1000,500),
    (24,8,'{}'::text[],null,1000,500),
    (24,9,'{}'::text[],null,1000,500),
    (24,10,'{}'::text[],null,1000,500),
    (24,11,'{}'::text[],null,1000,500),
    (24,12,'{}'::text[],null,1000,500),
    (24,13,'{}'::text[],null,1000,500),
    (24,14,'{}'::text[],null,0,0)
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
    (0,1,'{10256}'::text[],'10256',0,0),
    (0,2,'{10462}'::text[],'10462',0,0),
    (0,3,'{10207}'::text[],'10207',0,0),
    (0,4,'{10208}'::text[],'10208',0,0),
    (0,5,'{10392}'::text[],'10392',0,0),
    (1,1,'{10248}'::text[],'10248',0,0),
    (1,2,'{10093}'::text[],'10093',0,0),
    (1,3,'{10298}'::text[],'10298',0,0),
    (1,4,'{10081}'::text[],'10081',0,0),
    (1,5,'{10308}'::text[],'10308',0,0),
    (2,1,'{}'::text[],null,1000,500),
    (2,2,'{}'::text[],null,1000,500),
    (2,3,'{}'::text[],null,1000,500),
    (2,4,'{}'::text[],null,1000,500),
    (2,5,'{}'::text[],null,1000,500),
    (2,6,'{}'::text[],null,1000,500),
    (2,7,'{}'::text[],null,1000,500),
    (2,8,'{}'::text[],null,1000,500),
    (2,9,'{}'::text[],null,1000,500),
    (2,10,'{10384}'::text[],'10384',0,0),
    (3,1,'{}'::text[],null,1000,500),
    (3,2,'{}'::text[],null,1000,500),
    (3,3,'{}'::text[],null,1000,500),
    (3,4,'{}'::text[],null,1000,500),
    (3,5,'{}'::text[],null,1000,500),
    (3,6,'{}'::text[],null,1000,500),
    (3,7,'{}'::text[],null,1000,500),
    (3,8,'{}'::text[],null,1000,500),
    (3,9,'{}'::text[],null,1000,500),
    (3,10,'{10300}'::text[],'10300',0,0),
    (4,1,'{}'::text[],null,1000,500),
    (4,2,'{}'::text[],null,1000,500),
    (4,3,'{}'::text[],null,1000,500),
    (4,4,'{}'::text[],null,1000,500),
    (4,5,'{}'::text[],null,1000,500),
    (4,6,'{}'::text[],null,1000,500),
    (4,7,'{}'::text[],null,1000,500),
    (4,8,'{}'::text[],null,1000,500),
    (4,9,'{}'::text[],null,1000,500),
    (4,10,'{10442}'::text[],'10442',0,0),
    (5,1,'{}'::text[],null,1000,500),
    (5,2,'{}'::text[],null,1000,500),
    (5,3,'{}'::text[],null,1000,500),
    (5,4,'{}'::text[],null,1000,500),
    (5,5,'{}'::text[],null,1000,500),
    (5,6,'{}'::text[],null,1000,500),
    (5,7,'{}'::text[],null,1000,500),
    (5,8,'{}'::text[],null,1000,500),
    (5,9,'{}'::text[],null,1000,500),
    (5,10,'{10110}'::text[],'10110',0,0),
    (6,1,'{}'::text[],null,1000,500),
    (6,2,'{}'::text[],null,1000,500),
    (6,3,'{}'::text[],null,1000,500),
    (6,4,'{}'::text[],null,1000,500),
    (6,5,'{}'::text[],null,1000,500),
    (6,6,'{}'::text[],null,1000,500),
    (6,7,'{}'::text[],null,1000,500),
    (6,8,'{}'::text[],null,1000,500),
    (6,9,'{}'::text[],null,1000,500),
    (6,10,'{10267}'::text[],'10267',0,0),
    (7,1,'{}'::text[],null,1000,500),
    (7,2,'{}'::text[],null,1000,500),
    (7,3,'{}'::text[],null,1000,500),
    (7,4,'{}'::text[],null,1000,500),
    (7,5,'{}'::text[],null,1000,500),
    (7,6,'{}'::text[],null,1000,500),
    (7,7,'{}'::text[],null,1000,500),
    (7,8,'{}'::text[],null,1000,500),
    (7,9,'{}'::text[],null,1000,500),
    (7,10,'{10231}'::text[],'10231',0,0),
    (8,1,'{}'::text[],null,1000,500),
    (8,2,'{}'::text[],null,1000,500),
    (8,3,'{}'::text[],null,1000,500),
    (8,4,'{}'::text[],null,1000,500),
    (8,5,'{}'::text[],null,1000,500),
    (8,6,'{}'::text[],null,1000,500),
    (8,7,'{}'::text[],null,1000,500),
    (8,8,'{}'::text[],null,1000,500),
    (8,9,'{}'::text[],null,1000,500),
    (8,10,'{}'::text[],null,1000,500),
    (8,11,'{}'::text[],null,1000,500),
    (8,12,'{}'::text[],null,1000,500),
    (8,13,'{}'::text[],null,1000,500),
    (8,14,'{}'::text[],null,1000,500),
    (8,15,'{10415}'::text[],'10415',0,0),
    (9,1,'{}'::text[],null,1000,500),
    (9,2,'{}'::text[],null,1000,500),
    (9,3,'{}'::text[],null,1000,500),
    (9,4,'{}'::text[],null,1000,500),
    (9,5,'{}'::text[],null,1000,500),
    (9,6,'{}'::text[],null,1000,500),
    (9,7,'{}'::text[],null,1000,500),
    (9,8,'{}'::text[],null,1000,500),
    (9,9,'{}'::text[],null,1000,500),
    (9,10,'{}'::text[],null,1000,500),
    (9,11,'{}'::text[],null,1000,500),
    (9,12,'{}'::text[],null,1000,500),
    (9,13,'{}'::text[],null,1000,500),
    (9,14,'{}'::text[],null,1000,500),
    (9,15,'{}'::text[],null,1000,500),
    (9,16,'{}'::text[],null,1000,500),
    (9,17,'{}'::text[],null,1000,500),
    (9,18,'{10413,10414}'::text[],'10413',0,0),
    (10,1,'{}'::text[],null,1000,500),
    (10,2,'{}'::text[],null,1000,500),
    (10,3,'{}'::text[],null,1000,500),
    (10,4,'{}'::text[],null,1000,500),
    (10,5,'{}'::text[],null,1000,500),
    (10,6,'{}'::text[],null,1000,500),
    (10,7,'{}'::text[],null,1000,500),
    (10,8,'{}'::text[],null,1000,500),
    (10,9,'{}'::text[],null,1000,500),
    (10,10,'{}'::text[],null,1000,500),
    (10,11,'{}'::text[],null,1000,500),
    (10,12,'{}'::text[],null,1000,500),
    (10,13,'{}'::text[],null,1000,500),
    (10,14,'{}'::text[],null,1000,500),
    (10,15,'{}'::text[],null,1000,500),
    (10,16,'{}'::text[],null,1000,500),
    (10,17,'{10394}'::text[],'10394',0,0),
    (11,1,'{}'::text[],null,1000,500),
    (11,2,'{}'::text[],null,1000,500),
    (11,3,'{}'::text[],null,1000,500),
    (11,4,'{}'::text[],null,1000,500),
    (11,5,'{}'::text[],null,1000,500),
    (11,6,'{}'::text[],null,1000,500),
    (11,7,'{}'::text[],null,1000,500),
    (11,8,'{}'::text[],null,1000,500),
    (11,9,'{}'::text[],null,1000,500),
    (11,10,'{}'::text[],null,1000,500),
    (11,11,'{}'::text[],null,1000,500),
    (11,12,'{}'::text[],null,1000,500),
    (11,13,'{}'::text[],null,1000,500),
    (11,14,'{}'::text[],null,1000,500),
    (11,15,'{}'::text[],null,1000,500),
    (11,16,'{10072}'::text[],'10072',0,0),
    (12,1,'{}'::text[],null,1000,500),
    (12,2,'{}'::text[],null,1000,500),
    (12,3,'{}'::text[],null,1000,500),
    (12,4,'{}'::text[],null,1000,500),
    (12,5,'{}'::text[],null,1000,500),
    (12,6,'{}'::text[],null,1000,500),
    (12,7,'{}'::text[],null,1000,500),
    (12,8,'{}'::text[],null,1000,500),
    (12,9,'{}'::text[],null,1000,500),
    (12,10,'{}'::text[],null,1000,500),
    (12,11,'{}'::text[],null,1000,500),
    (12,12,'{}'::text[],null,1000,500),
    (12,13,'{}'::text[],null,1000,500),
    (12,14,'{}'::text[],null,1000,500),
    (12,15,'{}'::text[],null,1000,500),
    (12,16,'{}'::text[],null,1000,500),
    (12,17,'{}'::text[],null,1000,500),
    (12,18,'{}'::text[],null,1000,500),
    (12,19,'{}'::text[],null,1000,500),
    (12,20,'{}'::text[],null,1000,500),
    (12,21,'{10229}'::text[],'10229',0,0),
    (13,1,'{}'::text[],null,1000,500),
    (13,2,'{}'::text[],null,1000,500),
    (13,3,'{}'::text[],null,1000,500),
    (13,4,'{}'::text[],null,1000,500),
    (13,5,'{}'::text[],null,1000,500),
    (13,6,'{}'::text[],null,1000,500),
    (13,7,'{}'::text[],null,1000,500),
    (13,8,'{}'::text[],null,1000,500),
    (13,9,'{}'::text[],null,1000,500),
    (13,10,'{}'::text[],null,1000,500),
    (13,11,'{}'::text[],null,1000,500),
    (13,12,'{}'::text[],null,1000,500),
    (13,13,'{}'::text[],null,1000,500),
    (13,14,'{}'::text[],null,1000,500),
    (13,15,'{10317}'::text[],'10317',0,0),
    (14,1,'{}'::text[],null,1000,500),
    (14,2,'{}'::text[],null,1000,500),
    (14,3,'{}'::text[],null,1000,500),
    (14,4,'{}'::text[],null,1000,500),
    (14,5,'{}'::text[],null,1000,500),
    (14,6,'{}'::text[],null,1000,500),
    (14,7,'{}'::text[],null,1000,500),
    (14,8,'{}'::text[],null,1000,500),
    (14,9,'{}'::text[],null,1000,500),
    (14,10,'{}'::text[],null,1000,500),
    (14,11,'{}'::text[],null,1000,500),
    (14,12,'{}'::text[],null,1000,500),
    (14,13,'{}'::text[],null,1000,500),
    (14,14,'{}'::text[],null,1000,500),
    (14,15,'{}'::text[],null,1000,500),
    (14,16,'{}'::text[],null,1000,500),
    (14,17,'{}'::text[],null,1000,500),
    (14,18,'{10290}'::text[],'10290',0,0),
    (15,1,'{}'::text[],null,1000,500),
    (15,2,'{}'::text[],null,1000,500),
    (15,3,'{}'::text[],null,1000,500),
    (15,4,'{}'::text[],null,1000,500),
    (15,5,'{}'::text[],null,1000,500),
    (15,6,'{}'::text[],null,1000,500),
    (15,7,'{}'::text[],null,1000,500),
    (15,8,'{}'::text[],null,1000,500),
    (15,9,'{}'::text[],null,1000,500),
    (15,10,'{}'::text[],null,1000,500),
    (15,11,'{}'::text[],null,1000,500),
    (15,12,'{}'::text[],null,1000,500),
    (15,13,'{}'::text[],null,1000,500),
    (15,14,'{}'::text[],null,1000,500),
    (15,15,'{}'::text[],null,1000,500),
    (15,16,'{10406}'::text[],'10406',0,0),
    (16,1,'{}'::text[],null,1000,500),
    (16,2,'{}'::text[],null,1000,500),
    (16,3,'{}'::text[],null,1000,500),
    (16,4,'{}'::text[],null,1000,500),
    (16,5,'{}'::text[],null,1000,500),
    (16,6,'{}'::text[],null,1000,500),
    (16,7,'{}'::text[],null,1000,500),
    (16,8,'{}'::text[],null,1000,500),
    (16,9,'{}'::text[],null,1000,500),
    (16,10,'{}'::text[],null,1000,500),
    (16,11,'{}'::text[],null,1000,500),
    (16,12,'{10307}'::text[],'10307',0,0),
    (17,1,'{}'::text[],null,1000,500),
    (17,2,'{}'::text[],null,1000,500),
    (17,3,'{}'::text[],null,1000,500),
    (17,4,'{}'::text[],null,1000,500),
    (17,5,'{}'::text[],null,1000,500),
    (17,6,'{}'::text[],null,1000,500),
    (17,7,'{}'::text[],null,1000,500),
    (17,8,'{}'::text[],null,1000,500),
    (17,9,'{}'::text[],null,1000,500),
    (17,10,'{}'::text[],null,1000,500),
    (17,11,'{}'::text[],null,1000,500),
    (17,12,'{}'::text[],null,1000,500),
    (17,13,'{}'::text[],null,1000,500),
    (17,14,'{}'::text[],null,1000,500),
    (17,15,'{10341,10117}'::text[],'10341',0,0),
    (18,1,'{}'::text[],null,1000,500),
    (18,2,'{}'::text[],null,1000,500),
    (18,3,'{}'::text[],null,1000,500),
    (18,4,'{}'::text[],null,1000,500),
    (18,5,'{}'::text[],null,1000,500),
    (18,6,'{}'::text[],null,1000,500),
    (18,7,'{}'::text[],null,1000,500),
    (18,8,'{}'::text[],null,1000,500),
    (18,9,'{}'::text[],null,1000,500),
    (18,10,'{}'::text[],null,1000,500),
    (18,11,'{}'::text[],null,1000,500),
    (18,12,'{}'::text[],null,1000,500),
    (18,13,'{}'::text[],null,1000,500),
    (18,14,'{}'::text[],null,1000,500),
    (18,15,'{}'::text[],null,1000,500),
    (18,16,'{10118}'::text[],'10118',0,0),
    (19,1,'{}'::text[],null,1000,500),
    (19,2,'{}'::text[],null,1000,500),
    (19,3,'{}'::text[],null,1000,500),
    (19,4,'{}'::text[],null,1000,500),
    (19,5,'{}'::text[],null,1000,500),
    (19,6,'{}'::text[],null,1000,500),
    (19,7,'{}'::text[],null,1000,500),
    (19,8,'{}'::text[],null,1000,500),
    (19,9,'{}'::text[],null,1000,500),
    (19,10,'{}'::text[],null,1000,500),
    (19,11,'{}'::text[],null,1000,500),
    (19,12,'{}'::text[],null,1000,500),
    (19,13,'{}'::text[],null,0,0),
    (20,1,'{}'::text[],null,1000,500),
    (20,2,'{}'::text[],null,1000,500),
    (20,3,'{}'::text[],null,1000,500),
    (20,4,'{}'::text[],null,1000,500),
    (20,5,'{}'::text[],null,1000,500),
    (20,6,'{}'::text[],null,1000,500),
    (20,7,'{}'::text[],null,1000,500),
    (20,8,'{}'::text[],null,1000,500),
    (20,9,'{}'::text[],null,1000,500),
    (20,10,'{}'::text[],null,1000,500),
    (20,11,'{}'::text[],null,1000,500),
    (20,12,'{}'::text[],null,1000,500),
    (20,13,'{}'::text[],null,0,0),
    (21,1,'{}'::text[],null,1000,500),
    (21,2,'{}'::text[],null,1000,500),
    (21,3,'{}'::text[],null,1000,500),
    (21,4,'{}'::text[],null,1000,500),
    (21,5,'{}'::text[],null,1000,500),
    (21,6,'{}'::text[],null,1000,500),
    (21,7,'{}'::text[],null,1000,500),
    (21,8,'{}'::text[],null,1000,500),
    (21,9,'{}'::text[],null,1000,500),
    (21,10,'{}'::text[],null,1000,500),
    (21,11,'{}'::text[],null,1000,500),
    (21,12,'{}'::text[],null,1000,500),
    (21,13,'{}'::text[],null,1000,500),
    (21,14,'{}'::text[],null,0,0),
    (22,1,'{}'::text[],null,1000,500),
    (22,2,'{}'::text[],null,1000,500),
    (22,3,'{}'::text[],null,1000,500),
    (22,4,'{}'::text[],null,1000,500),
    (22,5,'{}'::text[],null,1000,500),
    (22,6,'{}'::text[],null,1000,500),
    (22,7,'{}'::text[],null,1000,500),
    (22,8,'{}'::text[],null,1000,500),
    (22,9,'{}'::text[],null,1000,500),
    (22,10,'{}'::text[],null,1000,500),
    (22,11,'{}'::text[],null,1000,500),
    (22,12,'{}'::text[],null,1000,500),
    (22,13,'{}'::text[],null,1000,500),
    (22,14,'{}'::text[],null,0,0),
    (23,1,'{}'::text[],null,1000,500),
    (23,2,'{}'::text[],null,1000,500),
    (23,3,'{}'::text[],null,1000,500),
    (23,4,'{}'::text[],null,1000,500),
    (23,5,'{}'::text[],null,1000,500),
    (23,6,'{}'::text[],null,1000,500),
    (23,7,'{}'::text[],null,1000,500),
    (23,8,'{}'::text[],null,1000,500),
    (23,9,'{}'::text[],null,1000,500),
    (23,10,'{}'::text[],null,1000,500),
    (23,11,'{}'::text[],null,1000,500),
    (23,12,'{}'::text[],null,1000,500),
    (23,13,'{}'::text[],null,1000,500),
    (23,14,'{}'::text[],null,1000,500),
    (23,15,'{}'::text[],null,1000,500),
    (23,16,'{}'::text[],null,0,0),
    (24,1,'{}'::text[],null,1000,500),
    (24,2,'{}'::text[],null,1000,500),
    (24,3,'{}'::text[],null,1000,500),
    (24,4,'{}'::text[],null,1000,500),
    (24,5,'{}'::text[],null,1000,500),
    (24,6,'{}'::text[],null,1000,500),
    (24,7,'{}'::text[],null,1000,500),
    (24,8,'{}'::text[],null,1000,500),
    (24,9,'{}'::text[],null,1000,500),
    (24,10,'{}'::text[],null,1000,500),
    (24,11,'{}'::text[],null,1000,500),
    (24,12,'{}'::text[],null,1000,500),
    (24,13,'{}'::text[],null,1000,500),
    (24,14,'{}'::text[],null,0,0)
   ) as v(chapter, phase, reward_cards, reward_card, clear_gold, clear_blood)
   where v.chapter = c.chapter and v.phase = c.phase
 );

-- ----- helpers & grant functions -----
create or replace function public._story_add_clear_bonus(p_uid uuid, p_chapter int, p_phase int, p_first boolean, p_drops jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare cfg public.story_phase_config; g int; b int; drops jsonb;
begin
  drops := coalesce(p_drops, '{}'::jsonb);
  if not coalesce(p_first, false) then return drops; end if;
  select * into cfg from public.story_phase_config where chapter = p_chapter and phase = p_phase;
  if not found then return drops; end if;
  g := greatest(0, coalesce(cfg.clear_gold, 0));
  b := greatest(0, coalesce(cfg.clear_blood, 0));
  if g = 0 and b = 0 then return drops; end if;
  perform public._wallet_add(p_uid, jsonb_strip_nulls(jsonb_build_object(
    'gold', case when g > 0 then to_jsonb(g) else null end,
    'blood', case when b > 0 then to_jsonb(b) else null end
  )), 'story_first_clear_bonus');
  return drops || jsonb_build_object(
    'gold', coalesce((drops->>'gold')::int, 0) + g,
    'blood', coalesce((drops->>'blood')::int, 0) + b
  );
end $$;
revoke all on function public._story_add_clear_bonus(uuid, int, int, boolean, jsonb) from public, anon, authenticated;

create or replace function public._story_complete_phase_e0(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d jsonb; cfg story_phase_config; b jsonb; cl jsonb; first boolean; rid text; ruid text; owned jsonb; ne jsonb;
        st jsonb; idx int; k int; ksum int := 0; bk int; bsum int := 0; gain int; g text; before int; res jsonb := '[]'::jsonb; seen int[] := '{}'; key text;
        rids text[] := '{}'; ruids text[] := '{}'; cid text;
begin
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  if cfg is null then raise exception 'invalid phase'; end if;
  d := _story_lock(uid);
  b := d->'battle';
  if b is null or (b->>'chapter')::int <> p_chapter or (b->>'phase')::int <> p_phase then raise exception 'battle not started'; end if;
  if extract(epoch from clock_timestamp()) - (b->>'at')::bigint < _story_min_battle_secs() then raise exception 'too fast'; end if;
  d := d - 'battle';
  cl := coalesce(d->'cleared'->(p_chapter::text), '[]'::jsonb);
  first := not cl @> to_jsonb(p_phase);
  owned := _story_owned(d);
  if first then
    if d->'cleared' is null or jsonb_typeof(d->'cleared') <> 'object' then d := jsonb_set(d, '{cleared}', '{}'::jsonb); end if;
    d := jsonb_set(d, array['cleared', p_chapter::text], cl || to_jsonb(p_phase));
    -- story-clear stat points retired: do not add cfg.points
    rids := coalesce(cfg.reward_cards, '{}'::text[]);
    if coalesce(array_length(rids, 1), 0) = 0 and cfg.reward_card is not null then
      rids := array[cfg.reward_card];
    end if;
    if coalesce(array_length(rids, 1), 0) > 0 then
      foreach cid in array rids loop
        continue when cid is null or cid = '';
        ne := _story_new_card(cid); ruids := ruids || (ne->>'uid'); owned := owned || jsonb_build_array(ne);
        if rid is null then rid := cid; ruid := ne->>'uid'; end if;
      end loop;
    elsif cfg.reward_grade is not null then
      select p.id into rid from story_card_pool p
        where p.grade = cfg.reward_grade and p.gacha and not exists (select 1 from jsonb_array_elements(owned) o where o->>'id' = p.id)
        order by random() limit 1;
      if rid is not null then ne := _story_new_card(rid); ruid := ne->>'uid'; ruids := ruids || ruid; rids := array[rid]; owned := owned || jsonb_build_array(ne); end if;
    end if;
  end if;
  if jsonb_typeof(p_stats) = 'array' and jsonb_array_length(p_stats) <= 30 then
    for st in select * from jsonb_array_elements(p_stats) loop
      continue when jsonb_typeof(st) <> 'object';
      key := coalesce(st->>'uid', st->>'id');
      continue when key is null or key = any(ruids) or (key = any(coalesce(rids, '{}'::text[])) and st->>'uid' is null);
      idx := _story_find(owned, key);
      continue when idx is null or idx = any(seen) or (owned->idx->>'uid') = any(ruids);
      seen := seen || idx;
      k := least(greatest(0, coalesce((st->>'kills')::int, 0)), greatest(0, cfg.enemy_count - ksum));
      ksum := ksum + k;
      bk := least(greatest(0, coalesce((st->>'blocks')::int, 0)), 3, greatest(0, cfg.enemy_count * 2 - bsum));
      bsum := bsum + bk;
      gain := (60 + 20 * k + 10 * bk) * (case when cfg.type = 'boss' then 2 else 1 end);
      select grade into g from story_card_pool where id = owned->idx->>'id';
      before := coalesce((owned->idx->>'level')::int, 1);
      owned := jsonb_set(owned, array[idx::text], _story_gain(owned->idx, gain, coalesce(g, 'NORMAL')));
      res := res || jsonb_build_object('uid', owned->idx->>'uid', 'id', owned->idx->>'id', 'kills', k, 'blocks', bk, 'exp', gain, 'from', before, 'level', (owned->idx->>'level')::int);
    end loop;
  end if;
  d := jsonb_set(d, '{owned}', owned);
  d := _story_save(uid, d);
  return jsonb_build_object('data', d, 'first', first, 'points', 0, 'reward_id', rid, 'reward_ids', to_jsonb(coalesce(rids, '{}'::text[])), 'reward_uid', ruid, 'exp', res);
end $$;
revoke all on function public._story_complete_phase_e0(int, int, jsonb) from public, anon, authenticated;

create or replace function public.story_complete_phase(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b jsonb; spent int; r jsonb; cfg story_phase_config; xp int; up jsonb; drops jsonb := null;
begin
  if uid is null then raise exception 'login required'; end if;
  select data->'battle' into b from story_progress where user_id = uid;
  spent := coalesce((b->>'stamina')::int, 0);
  r := _story_complete_phase_e0(p_chapter, p_phase, p_stats);
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  xp := spent * _player_xp_per_stamina() + case when coalesce((r->>'first')::boolean, false) then _player_first_bonus(cfg.type) else 0 end;
  perform _player_sync(uid);
  up := _player_add_xp(uid, xp, true);
  if to_regprocedure('public._guild_event(uuid,text,integer)') is not null then
    perform _guild_event(uid, 'phase', 1); perform _guild_event(uid, 'stamina', spent);
    if cfg.type = 'boss' then perform _guild_event(uid, 'boss', 1); end if;
  end if;
  if to_regprocedure('public._story_drops(uuid,integer,integer,boolean)') is not null then
    execute 'select public._story_drops($1, $2, $3, $4)' into drops using uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false);
  end if;
  drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false), drops);
  return r || jsonb_build_object('player', _player_json(uid) || jsonb_build_object('gained_xp', xp, 'levelups', up->'levelups', 'levelup_gold', up->'gold'),
                                'drops', drops, 'points', 0);
end $$;
revoke all on function public.story_complete_phase(int, int, jsonb) from public, anon;
grant execute on function public.story_complete_phase(int, int, jsonb) to authenticated;

create or replace function public._phase2_old_story_complete_phase(p_chapter int, p_phase int, p_stats jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b jsonb; spent int; r jsonb; cfg story_phase_config; xp int; up jsonb; drops jsonb := null;
begin
  if uid is null then raise exception 'login required'; end if;
  select data->'battle' into b from story_progress where user_id = uid;
  spent := coalesce((b->>'stamina')::int, 0);
  r := _story_complete_phase_e0(p_chapter, p_phase, p_stats);
  select * into cfg from story_phase_config where chapter = p_chapter and phase = p_phase;
  xp := spent * _player_xp_per_stamina() + case when coalesce((r->>'first')::boolean, false) then _player_first_bonus(cfg.type) else 0 end;
  perform _player_sync(uid);
  up := _player_add_xp(uid, xp, true);
  if to_regprocedure('public._guild_event(uuid,text,integer)') is not null then
    perform _guild_event(uid, 'phase', 1); perform _guild_event(uid, 'stamina', spent);
    if cfg.type = 'boss' then perform _guild_event(uid, 'boss', 1); end if;
  end if;
  if to_regprocedure('public._story_drops(uuid,integer,integer,boolean)') is not null then
    execute 'select public._story_drops($1, $2, $3, $4)' into drops using uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false);
  end if;
  drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, coalesce((r->>'first')::boolean, false), drops);
  return r || jsonb_build_object('player', _player_json(uid) || jsonb_build_object('gained_xp', xp, 'levelups', up->'levelups', 'levelup_gold', up->'gold'),
                                'drops', drops, 'points', 0);
end $$;

create or replace function public.story_complete_scene(p_chapter int, p_phase int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  uid uuid := auth.uid(); d jsonb; cfg public.story_phase_config; cl jsonb; first boolean; prev int;
  need int; lv int; tickets jsonb; owned jsonb; ne jsonb; rid text; ruid text; rids text[] := '{}'; cid text;
  drops jsonb := '{}'::jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into cfg from public.story_phase_config where chapter = p_chapter and phase = p_phase;
  if cfg is null or coalesce(cfg.enemy_count, 0) <> 0 then raise exception 'invalid scene phase'; end if;
  need := public._player_unlock_level('chapter_' || p_chapter);
  begin
    lv := coalesce((public._player_json(uid)->>'level')::int, 1);
  exception when others then lv := 1; end;
  if need is not null and lv < need then raise exception 'level required: level %', need; end if;
  d := public._story_lock(uid);
  cl := coalesce(d->'cleared'->(p_chapter::text), '[]'::jsonb);
  if p_phase > 1 then
    prev := p_phase - 1;
    if not cl @> to_jsonb(prev) then raise exception 'previous phase not cleared'; end if;
  end if;
  first := not cl @> to_jsonb(p_phase);
  owned := public._story_owned(d);
  if first then
    if d->'cleared' is null or jsonb_typeof(d->'cleared') <> 'object' then d := jsonb_set(d, '{cleared}', '{}'::jsonb); end if;
    d := jsonb_set(d, array['cleared', p_chapter::text], cl || to_jsonb(p_phase));
    -- story-clear stat points retired: do not add cfg.points
    rids := coalesce(cfg.reward_cards, '{}'::text[]);
    if coalesce(array_length(rids, 1), 0) = 0 and cfg.reward_card is not null then
      rids := array[cfg.reward_card];
    end if;
    if coalesce(array_length(rids, 1), 0) > 0 then
      foreach cid in array rids loop
        continue when cid is null or cid = '';
        ne := public._story_new_card(cid); owned := owned || jsonb_build_array(ne);
        if rid is null then rid := cid; ruid := ne->>'uid'; end if;
        insert into public.gallery(user_id, card_id, count, mvp_count) values (uid, cid, 0, 0) on conflict do nothing;
      end loop;
      d := jsonb_set(d, '{owned}', owned);
    end if;
  end if;
  d := public._story_save(uid, d);
  -- Scene phases have no battle session, so no battle_clear_receipts_v2 row. Record access here so
  -- battle_session_start_v2 (_clear_access_v2) opens the next phase. Access only (no stars).
  insert into public.battle_legacy_access_v2 as a (user_id, cleared)
    values (uid, jsonb_build_object(p_chapter::text, jsonb_build_array(p_phase)))
  on conflict (user_id) do update set cleared = jsonb_set(a.cleared, array[p_chapter::text],
    case when jsonb_typeof(a.cleared->(p_chapter::text)) = 'array' then a.cleared->(p_chapter::text) else '[]'::jsonb end || to_jsonb(p_phase))
  where not coalesce(a.cleared->(p_chapter::text), '[]'::jsonb) @> to_jsonb(p_phase);
  if first then
    drops := public._story_add_clear_bonus(uid, p_chapter, p_phase, true, '{}'::jsonb);
  end if;
  begin tickets := public._story_ticket_sync(uid); exception when others then tickets := null; end;
  return jsonb_build_object('data', d, 'first', first, 'points', 0, 'reward_id', rid, 'reward_ids', to_jsonb(coalesce(rids, '{}'::text[])),
    'reward_uid', ruid, 'chapter_reward', tickets, 'exp', '[]'::jsonb, 'drops', drops);
end $$;
revoke all on function public.story_complete_scene(int, int) from public, anon;
grant execute on function public.story_complete_scene(int, int) to authenticated;

create or replace function public._story_ticket_sync(uid uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare ch int; got int[]; added int:=0; chapters jsonb:='[]'; rw jsonb; r jsonb; tk int;
 rec record; special_added int:=0; special_phases jsonb:='[]'; spt int:=0;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||uid::text));
 insert into public.story_gacha(user_id,last_draw) values(uid,public._gem_day()-1) on conflict do nothing;
 select ticket_chapters into got from public.story_gacha where user_id=uid for update;
 if public._clear_enabled_v2('story') then
 for ch in
  select c.chapter from public.story_phase_config c
  group by c.chapter
  having bool_and(
    case
      when coalesce(c.enemy_count, 0) = 0 then
        public._clear_access_v2(uid, 'story', c.chapter::text||':'||c.phase::text)
        or coalesce((
          select s.data->'cleared'->(c.chapter::text) @> to_jsonb(c.phase)
          from public.story_progress s where s.user_id = uid
        ), false)
      else exists(
        select 1 from public.battle_clear_receipts_v2 v
        where v.user_id=uid and v.mode='story' and v.target=c.chapter::text||':'||c.phase::text)
    end)
  order by c.chapter
 loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='chapter_v2' and source_or_period='chapter:'||ch) then continue; end if;
  rw:=jsonb_build_object('tickets',case when ch=any(got) then 0 else 10 end,'gem',case when exists(
   select 1 from public.gem_ledger where user_id=uid and ref='chapter:'||ch) then 0 else public._gem_chapter_reward() end);
  r:=public._clear_grant_v2(uid,rw,'chapter_v2','chapter:'||ch);
  if not ch=any(got) then got:=got||ch; end if;
  added:=added+(rw->>'tickets')::int; chapters:=chapters||to_jsonb(ch);
 end loop;
 -- 페이즈 정의 specialTickets: 이번 트랜잭션에서 처음 생긴 스토리 영수증만 지급(재클리어·허브 동기화·이미 깬 계정 소급 없음)
 for rec in
  select d.chapter, d.phase, (d.chapter::text||':'||d.phase::text) as target, (d.definition->>'specialTickets')::int as n
    from public.battle_clear_receipts_v2 v
    join public.battle_story_defs_v2 d
      on d.variant='' and v.mode='story' and v.target=d.chapter::text||':'||d.phase::text
   where v.user_id=uid and v.settled_at >= now()
     and (d.definition->>'specialTickets') ~ '^[0-9]+$'
     and (d.definition->>'specialTickets')::int > 0
 loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='story_phase_v2' and source_or_period='story:'||rec.target) then
    continue;
  end if;
  r:=public._clear_grant_v2(uid,jsonb_build_object('special_tickets',rec.n),'story_phase_v2','story:'||rec.target);
  special_added:=special_added+rec.n;
  special_phases:=special_phases||to_jsonb(rec.target);
 end loop;
 end if;
 update public.story_gacha set ticket_chapters=got where user_id=uid returning tickets into tk;
 if to_regclass('public.special_wallet') is not null then
  select tickets into spt from public.special_wallet where user_id=uid;
 end if;
 return jsonb_build_object('tickets',tk,'added',added,'chapters',chapters,
  'special_tickets',coalesce(spt,0),'special_added',special_added,'special_phases',special_phases,
  'reward_held',not public._clear_enabled_v2('story'));
end $$;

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
create or replace function public.battle_direct_settle_v7(p_uid uuid, p_id uuid, p_engine_hash text, p_result jsonb, p_client jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.battle_sessions_v2; pol public.battle_replay_policy_v7; tp public.tower_progress;
 cfg jsonb; d jsonb; res jsonb := '{}'::jsonb; x jsonb; o jsonb; stats jsonb := '[]'::jsonb;
 tw text; fl int; win_ boolean; reason_ text; scripted_ text; tr int; mt int; first_ boolean; baseline int; grant_id text;
 rw jsonb; cur jsonb; pay jsonb := '{}'::jsonb; ch int; ph int; stars_ int := 0; mana_ int; maxmana int;
 kills_ int; blocks_ int; ksum int := 0; bsum int := 0; seen text[] := '{}'; uid_ text; cap_ int; clear_ boolean;
begin
 if p_uid is null or p_id is null then raise exception 'battle session not found'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:' || p_uid::text));
 perform pg_advisory_xact_lock(hashtext('gem:' || p_uid::text));
 select * into pol from public.battle_replay_policy_v7 where singleton;
 select * into s from public.battle_sessions_v2 where id = p_id and user_id = p_uid for update;
 if not found or s.mode not in ('story', 'tower') then raise exception 'battle session not found'; end if;
 if s.status = 'settled' then
  if p_result is null or s.submission is distinct from p_result then raise exception 'submission conflict'; end if;
  return s.settlement;
 end if;
 if s.status <> 'issued' then raise exception 'battle session closed'; end if;
 if s.expires_at <= clock_timestamp() then
  update public.battle_sessions_v2 set status = 'expired', finished_at = clock_timestamp() where id = s.id and status = 'issued';
  return jsonb_build_object('ok', false, 'session', s.id, 'status', 'expired', 'reward_held', true, 'validation', 'replay-v7');
 end if;
 if pol.enabled is not true or pol.engine_hash is distinct from p_engine_hash or p_engine_hash !~ '^[a-f0-9]{64}$' then
  raise exception 'verifier unavailable';
 end if;
 if not public._phase7_replayable(s.mode, s.target, s.snapshot->'stage') then raise exception 'unsupported battle'; end if;
 if not public._clear_enabled_v2(case when s.mode = 'tower' then 'tower' else 'story' end) then raise exception 'reward verification pending'; end if;
 if (select count(*) from public.battle_events_v2 where user_id = p_uid and day = public._gem_day() and session_id <> s.id) >= 500 then
  raise exception 'completion rate limit';
 end if;
 if jsonb_typeof(p_result) is distinct from 'object'
  or not (p_result ?& array['win','reason','turns','my_turns','mana','max_mana'])
  or exists (select 1 from jsonb_object_keys(p_result) k where k not in ('win','reason','turns','my_turns','mana','max_mana','scripted'))
  or jsonb_typeof(p_result->'win') is distinct from 'boolean'
  or p_result->>'turns' !~ '^[0-9]{1,2}$' or p_result->>'my_turns' !~ '^[0-9]{1,2}$' then raise exception 'invalid replay'; end if;
 win_ := (p_result->>'win')::boolean;
 reason_ := p_result->>'reason';
 scripted_ := p_result->>'scripted';
 tr := (p_result->>'turns')::int;
 mt := (p_result->>'my_turns')::int;
 cfg := s.snapshot->'stage';
 if tr < 1 or tr > 80 or mt < 1 or mt > tr then raise exception 'invalid replay'; end if;
 if scripted_ is not null and scripted_ <> 'loseClears' then raise exception 'invalid replay'; end if;
 if scripted_ = 'loseClears' and (not coalesce((cfg->>'loseClears')::boolean, false) or win_ or reason_ = 'giveup') then raise exception 'invalid replay'; end if;
 if reason_ = 'giveup' and win_ then raise exception 'invalid replay'; end if;
 if scripted_ is null and reason_ <> 'giveup' then
  if win_ and reason_ = 'survive' and cfg->'rules'->>'survive' is null then raise exception 'invalid replay'; end if;
  if win_ and reason_ not in ('wipe', 'survive', 'ko', 'mustkill') then raise exception 'invalid replay'; end if;
  if not win_ and reason_ not in ('wipe', 'timeout', 'incomplete', 'ko', 'mustlive', 'mustsummon') then raise exception 'invalid replay'; end if;
 end if;
 if jsonb_typeof(p_client) is distinct from 'object'
  or exists (select 1 from jsonb_object_keys(p_client) k where k not in ('mana','cards'))
  or jsonb_typeof(p_client->'cards') is distinct from 'array' then raise exception 'invalid replay'; end if;
 clear_ := coalesce(scripted_ = 'loseClears', false) or (reason_ <> 'giveup' and win_);
 if s.mode = 'story' then
  ch := split_part(s.target, ':', 1)::int;
  ph := split_part(s.target, ':', 2)::int;
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  d := public._story_lock(p_uid);
  if d->'battle'->>'session' is distinct from s.id::text then raise exception 'battle not started'; end if;
  if clear_ then
   if jsonb_array_length(p_client->'cards') > 30 then raise exception 'invalid card stats'; end if;
   select enemy_count into cap_ from public.story_phase_config where chapter = ch and phase = ph;
   for x in select * from jsonb_array_elements(p_client->'cards') loop
    uid_ := x->>'uid';
    if uid_ is null or uid_ = any(seen) then raise exception 'duplicate or missing participant'; end if;
    seen := seen || uid_;
    select c into o from jsonb_array_elements(s.snapshot->'cards') c where c->>'uid' = uid_ and not coalesce((c->>'guest')::boolean, false);
    if o is null then raise exception 'unselected XP participant'; end if;
    if jsonb_typeof(x->'kills') is distinct from 'number' or x->>'kills' !~ '^[0-9]{1,3}$'
     or jsonb_typeof(x->'blocks') is distinct from 'number' or x->>'blocks' !~ '^[0-9]{1,3}$' then raise exception 'invalid card stats'; end if;
    kills_ := (x->>'kills')::int; blocks_ := (x->>'blocks')::int;
    if kills_ > 200 or blocks_ > 200 then raise exception 'implausible card stats'; end if;
    kills_ := least(kills_, greatest(0, cap_ - ksum)); ksum := ksum + kills_;
    blocks_ := least(blocks_, 3, greatest(0, cap_ * 2 - bsum)); bsum := bsum + blocks_;
    stats := stats || jsonb_build_object('uid', uid_, 'kills', kills_, 'blocks', blocks_);
   end loop;
   maxmana := case when jsonb_typeof(p_result->'max_mana') = 'number' then (p_result->>'max_mana')::int else null end;
   mana_ := case when jsonb_typeof(p_result->'mana') = 'number' then (p_result->>'mana')::int else null end;
   if maxmana is not null and maxmana >= 0 and mana_ is not null and mana_ >= 0 and mana_ <= maxmana then
    stars_ := 1 + case when mt <= coalesce((cfg->>'starTurns')::int, 10) then 1 else 0 end
     + case when mana_ >= ceil(maxmana * coalesce((cfg->>'starMana')::numeric, 0.3)) then 1 else 0 end;
   elsif maxmana is not null then
    raise exception 'invalid replay';
   end if;
   if coalesce((cfg->>'loseClears')::boolean, false) then stars_ := 3; end if;
   res := public._phase2_old_story_complete_phase(ch, ph, stats);
   insert into public.battle_clear_receipts_v2(user_id, mode, target, session_id, stars)
    values (p_uid, 'story', s.target, s.id, stars_)
    on conflict (user_id, mode, target) do update set stars = greatest(battle_clear_receipts_v2.stars, excluded.stars);
   d := res->'data';
   if stars_ > 0 then
    if jsonb_typeof(d->'stars') is distinct from 'object' then d := jsonb_set(d, '{stars}', '{}'); end if;
    if jsonb_typeof(d->'stars'->ch::text) is distinct from 'object' then d := jsonb_set(d, array['stars', ch::text], '{}'); end if;
    d := jsonb_set(d, array['stars', ch::text, ph::text], to_jsonb(greatest(stars_, coalesce((d->'stars'->ch::text->>ph::text)::int, 0))));
    d := public._story_save(p_uid, d);
    res := res || jsonb_build_object('data', d);
   end if;
   if jsonb_typeof(res->'reward_ids') = 'array' and jsonb_array_length(res->'reward_ids') > 0 then
    for grant_id in select jsonb_array_elements_text(res->'reward_ids') loop
     if grant_id is not null and grant_id <> '' then
      insert into public.battle_acquisitions_v2(session_id, user_id, card_id) values (s.id, p_uid, grant_id);
      insert into public.gallery(user_id, card_id, count, mvp_count) values (p_uid, grant_id, 0, 0) on conflict do nothing;
     end if;
    end loop;
   elsif res->>'reward_id' is not null then
    insert into public.battle_acquisitions_v2(session_id, user_id, card_id) values (s.id, p_uid, res->>'reward_id');
    insert into public.gallery(user_id, card_id, count, mvp_count) values (p_uid, res->>'reward_id', 0, 0) on conflict do nothing;
   end if;
   res := res || jsonb_build_object('stars', stars_, 'chapter_reward', public._story_ticket_sync(p_uid));
  else
   res := public._phase2_old_story_abort_phase();
   res := jsonb_build_object('player', res, 'win', false, 'data', (select data from public.story_progress where user_id = p_uid));
  end if;
 else
  tw := split_part(s.target, ':', 1);
  fl := split_part(s.target, ':', 2)::int;
  if fl < 1 or fl > 350 then raise exception 'boss floor or invalid floor'; end if;
  tp := public._tower_row(p_uid, tw);
  perform public._tower_gate(p_uid, tw, tp);
  if not clear_ then
   res := jsonb_build_object('ok', true, 'win', false, 'cleared', false, 'tower', tw, 'floor', fl, 'best_floor', tp.best_floor, 'reward', '{}'::jsonb, 'currency', '{}'::jsonb);
  else
   if tp.day_floors >= public._tower_daily(tw) then raise exception 'daily limit'; end if;
   if fl > 1 and not public._clear_access_v2(p_uid, 'tower', tw || ':' || (fl - 1)::text) then raise exception 'floor locked'; end if;
   baseline := coalesce((select (tower_paid->>tw)::int from public.battle_legacy_access_v2 where user_id = p_uid), 0);
   first_ := fl > baseline and not exists(select 1 from public.battle_clear_receipts_v2 where user_id = p_uid and mode = 'tower' and target = s.target);
   rw := case when first_ then public._tower_reward(tw, fl) else '{}'::jsonb end;
   cur := case when first_ then public._tower_currency(tw, fl) else '{}'::jsonb end;
   if first_ then pay := public._clear_grant_v2(p_uid, rw || cur, 'tower_v2', 'tower:' || s.target); end if;
   insert into public.battle_clear_receipts_v2(user_id, mode, target, session_id) values (p_uid, 'tower', s.target, s.id) on conflict do nothing;
   update public.tower_progress set battle = null, clears = clears + 1, day_floors = day_floors + 1, best_floor = greatest(best_floor, fl),
    paid_floor = case when first_ then greatest(paid_floor, fl) else paid_floor end,
    rewards = (select jsonb_object_agg(k, coalesce((rewards->>k)::int, 0) + coalesce((rw->>k)::int, 0) + coalesce((cur->>k)::int, 0)) from unnest(array['tickets','gold','blood','shard','soul']) k),
    updated_at = now()
    where user_id = p_uid and tower = tw;
   res := jsonb_build_object('tower', tw, 'floor', fl, 'best_floor', greatest(tp.best_floor, fl), 'first', first_, 'paid', first_,
    'reward', rw, 'currency', cur, 'tickets', pay->'tickets', 'today', tp.day_floors + 1, 'daily', public._tower_daily(tw));
  end if;
 end if;
 insert into public.battle_events_v2(session_id, user_id, mode, win, skills, day, week)
  values (s.id, p_uid, s.mode, clear_, 0, public._gem_day(), public._weekly_week())
  on conflict (session_id) do update set win = excluded.win, skills = 0;
 res := res || jsonb_build_object('ok', true, 'session', s.id, 'status', 'settled',
  'win', (s.mode = 'tower' and clear_) or (s.mode = 'story' and clear_ and scripted_ is null and win_),
  'cleared', clear_, 'reward_held', false, 'validation', 'replay-v7', 'reason', reason_, 'turns', tr);
 if scripted_ = 'loseClears' then res := res || jsonb_build_object('win', false, 'cleared', true); end if;
 update public.battle_sessions_v2 set status = 'settled', submission = p_result, settlement = res, finished_at = clock_timestamp() where id = s.id;
 return res;
end $$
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

