-- =====================================================================
-- 테섭(staging) 전용 · 형님 계정(stevejean77@gmail.com) 카드 일러스트 + 필살기(스킬) 일러스트 전부 수집 처리
--
-- 게임에서 "수집됨"을 판단하는 곳
--  · 인재 갤러리(js/gallery.js)는 public.gallery 표만 읽습니다.
--    - 카드 일러스트: 그 계정에 gallery 행이 있는 카드 = 수집됨 (data/cards.csv 의 카드 457장 기준).
--    - 스킬(필살기) 일러스트: 카드 상세의 스킬 n번은 VIP 왕관 등급이 n 이상일 때 열립니다.
--      왕관 등급 = min(4, gallery.mvp_count). 화면은 카드마다 스킬을 최대 4개까지 보여 주므로
--      mvp_count 가 4 이상이면 그 카드의 스킬 일러스트가 전부 열립니다.
--
-- 하는 일 (이 계정 하나만 바꿉니다. 이메일은 아래 auth.users 조회로만 찾습니다)
--  1) 서버 카드 목록 public.reward_card_catalog (data/cards.csv 457장과 같은 목록) 의 모든 카드를
--     gallery 에 등록합니다. 이미 있는 카드는 그대로 둡니다.
--     새 행: count 0 (보유로만 등록된 표시, gallery_owned.sql 과 같은 방식), mvp_count 4.
--  2) 이미 있던 행 중 mvp_count 가 4 보다 작으면 4 로 올립니다. 4 이상이면 그대로 둡니다(낮추지 않음).
--
-- 하지 않는 일
--  · 실제 카드(story_progress.data.owned)·재화·소환권은 주지 않습니다.
--  · 획득 기록(verified_game_events, battle_acquisitions_v2, arcade_gallery_v5)은 만들지 않습니다.
--    갤러리 수집률 보상(25·50·75·100%)은 이 획득 기록으로 계산하므로(_gallery_have) 이 SQL 로는 받을 수 있게 되지 않습니다.
--  · 업적 「인재 수집」(gallery_n)은 gallery 행 수를 세므로 전부 달성 상태가 되고,
--    업적 「MVP」(mvp_n)는 mvp_count 합계를 세므로 진행도가 올라갑니다. 보상은 업적 화면에서 직접 받아야 지급됩니다.
--
-- 여러 번 실행해도 결과는 같습니다. 계정이 없거나 2개 이상이면 아무것도 바꾸지 않고 멈춥니다.
-- 주의: 실행 뒤 게임을 새로고침하거나 다시 로그인해 주세요. 갤러리는 열 때마다 서버에서 다시 읽으므로
--       브라우저 저장 데이터(localStorage)를 지울 필요는 없습니다.
-- 되돌리기: 실행 전 gallery 값은 public.staging_owner_illust_collect_backup_20261213 표에 남습니다.
-- =====================================================================

begin;

-- 실행 전 값 백업 (service_role 외에는 접근 불가. 이미 있으면 처음 값 유지)
create table if not exists public.staging_owner_illust_collect_backup_20261213 (
  user_id uuid not null,
  card_id text not null,
  email text not null,
  existed boolean not null,          -- false = 실행 전에는 없던 행 (새로 등록됨)
  cnt int,
  mvp_count int,
  first_at timestamptz,
  last_at timestamptz,
  saved_at timestamptz not null default clock_timestamp(),
  primary key (user_id, card_id)
);
alter table public.staging_owner_illust_collect_backup_20261213 enable row level security;
revoke all on public.staging_owner_illust_collect_backup_20261213 from public, anon, authenticated;

do $collect$
declare
  v_email text := 'stevejean77@gmail.com';
  v_uid uuid;
  v_n int;
  v_total int;
begin
  -- STAGING ONLY (cuyqchmdcnsgzkwyclji · DB 고유번호 7703759698107299042). 실서버 DB 에서는 STOP.
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: 테섭(staging) DB 에서만 실행해 주세요';
  end if;
  if to_regclass('public.gallery') is null or to_regclass('public.reward_card_catalog') is null then
    raise exception 'STOP: gallery / reward_card_catalog 표가 없어요';
  end if;

  select count(*) into v_n from auth.users where lower(email) = lower(v_email);
  if v_n <> 1 then
    raise exception 'STOP: % 계정이 %개예요. 아무것도 바꾸지 않았어요', v_email, v_n;
  end if;
  select id into v_uid from auth.users where lower(email) = lower(v_email);

  select count(*) into v_total from public.reward_card_catalog;
  if v_total < 400 then
    raise exception 'STOP: 카드 목록(reward_card_catalog)이 %장뿐이에요. 확인이 필요해요', v_total;
  end if;

  -- 계정 단위 잠금 (같은 계정의 갤러리 등록과 겹치지 않게)
  perform pg_advisory_xact_lock(hashtext('staging-illust-collect:' || v_uid::text));

  -- 백업: 목록의 모든 카드에 대해 실행 전 상태 (없던 카드는 existed = false)
  insert into public.staging_owner_illust_collect_backup_20261213
    (user_id, card_id, email, existed, cnt, mvp_count, first_at, last_at)
  select v_uid, c.card_id, v_email, g.card_id is not null, g.count, g.mvp_count, g.first_at, g.last_at
    from public.reward_card_catalog c
    left join public.gallery g on g.user_id = v_uid and g.card_id = c.card_id
  on conflict (user_id, card_id) do nothing;

  -- 1) 없는 카드 등록 (count 0, mvp_count 4)
  insert into public.gallery (user_id, card_id, count, mvp_count, first_at, last_at)
  select v_uid, c.card_id, 0, 4, now(), now() - interval '1 minute'
    from public.reward_card_catalog c
  on conflict (user_id, card_id) do nothing;

  -- 2) 왕관 등급 4 (스킬 일러스트 전부 개방). 이미 4 이상이면 그대로
  update public.gallery g
     set mvp_count = 4
   where g.user_id = v_uid
     and g.mvp_count < 4
     and exists (select 1 from public.reward_card_catalog c where c.card_id = g.card_id);
end $collect$;

commit;

-- 결과 확인 (읽기만 함). 기대: cards_collected = cards_total, cards_skill_art_full = cards_total
with u as (
  select id, email from auth.users where lower(email) = 'stevejean77@gmail.com'
), cat as (
  select card_id from public.reward_card_catalog
)
select u.email,
       (select count(*) from cat) as cards_total,                       -- 전체 카드 수 (기대 457)
       (select count(*) from cat c join public.gallery g on g.user_id = u.id and g.card_id = c.card_id) as cards_collected,  -- 갤러리에 수집된 카드 수
       (select count(*) from cat c join public.gallery g on g.user_id = u.id and g.card_id = c.card_id
         where g.mvp_count >= 4) as cards_skill_art_full,              -- 왕관 4 = 그 카드의 스킬(필살기) 일러스트 전부 열린 카드 수
       (select coalesce(min(g.mvp_count), 0) from cat c join public.gallery g on g.user_id = u.id and g.card_id = c.card_id) as min_mvp_count,
       (select count(*) from public.gallery g where g.user_id = u.id
         and not exists (select 1 from cat c where c.card_id = g.card_id)) as gallery_rows_outside_catalog,
       case when to_regclass('public.story_skill_meta') is not null then
         (select count(*) from public.story_skill_meta m join cat c on c.card_id = m.card_id where m.idx <= 4)
       end as skill_slots_total_meta,                                  -- 참고: 서버 스킬 목록(story_skill_meta)의 스킬 칸 수 (1~4번만)
       case when to_regclass('public.story_skill_meta') is not null then
         (select count(*) from public.story_skill_meta m join cat c on c.card_id = m.card_id
            join public.gallery g on g.user_id = u.id and g.card_id = m.card_id
           where m.idx <= 4 and g.mvp_count >= m.idx)
       end as skill_slots_unlocked_meta,                               -- 그중 열린 스킬 칸 수
       case when to_regprocedure('public._gallery_have(uuid)') is not null then public._gallery_have(u.id) end as reward_have,  -- 수집률 보상 계산에 쓰이는 수 (이 SQL 로 안 바뀜)
       (select count(*) from public.staging_owner_illust_collect_backup_20261213 b where b.user_id = u.id and not b.existed) as backup_new_rows,
       (select count(*) from public.staging_owner_illust_collect_backup_20261213 b where b.user_id = u.id and b.existed) as backup_existing_rows
  from u;
