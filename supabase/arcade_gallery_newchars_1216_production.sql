-- PRODUCTION ONLY (run with the next production release, not before). Run in the production SQL Editor as one script. Safe to run more than once.
-- 아케이드 전용 신규 캐릭터 43명(10556~10598, data/arcade_cards.csv)도 아케이드 MVP 가 되면 도감(갤러리)에 등록되게 함.
-- 원인: _arcade_gallery_v5 는 reward_card_catalog(도감 카드 목록)에 있는 카드만 등록하는데, 신규 43명은 아케이드 전용이라
--   그 목록에 없어서 MVP 가 되어도 조용히 건너뛰었음. 모든 아케이드 모드(10턴·40턴·턴 무제한)에서 같음.
-- 1) arcade_gallery_cards: 아케이드 전용 도감 카드 목록 (story_card_pool 과 따로 → 소환·파견 등에는 영향 없음).
-- 2) arcade_gallery_v5.card_id 외래키: reward_card_catalog 대신 _arcade_gallery_card_ok() 로 확인 (도감 목록 또는 아케이드 전용 목록).
-- 3) _arcade_gallery_v5: 도감 목록에 없으면 아케이드 전용 목록에서 찾음.
-- 4) _arcade_close_v5 에 도감 등록 호출이 없으면(예전 설치본으로 덮인 경우) 다시 붙임.
-- 5) 지난 기록 채우기: 이미 검증된 아케이드 승리에서 MVP 였던 신규 캐릭터(예: 경규리 10580)를 한 번씩 등록.
-- 수집률(%)·도감 보상·'인재 수집' 업적은 기존 도감 목록(reward_card_catalog)만 셈 → 기존 진행률 그대로.
-- No engine_hash change, no Edge Function redeploy. system_identifier 7692130048193495360.
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: production only (7692130048193495360)';
  end if;
  if to_regclass('public.arcade_gallery_v5') is null or to_regprocedure('public._arcade_gallery_v5(bigint,uuid,jsonb)') is null then
    raise exception 'STOP: run arcade_mvp_gallery_production.sql first';
  end if;
end $guard$;

create table if not exists public.arcade_gallery_cards (
  card_id text primary key,
  grade text,
  name text);
alter table public.arcade_gallery_cards enable row level security;
revoke all on public.arcade_gallery_cards from public, anon, authenticated;
insert into public.arcade_gallery_cards (card_id, grade, name) values
  ('10556','HIGH RARE','김태기'),
  ('10557','HIGH RARE','변성철'),
  ('10558','SUPER RARE','김정대'),
  ('10559','HIGH RARE','강경수'),
  ('10560','HIGH RARE','강준식'),
  ('10561','HIGH RARE','강현후'),
  ('10562','SUPER RARE','강형우'),
  ('10563','SUPER RARE','경규성'),
  ('10564','SUPER RARE','국성민'),
  ('10565','ULTRA RARE','김도현'),
  ('10566','SUPER RARE','김철'),
  ('10567','ULTRA RARE','임철영'),
  ('10568','ULTRA RARE','유택근'),
  ('10569','SUPER RARE','김법중'),
  ('10570','SUPER RARE','조재필'),
  ('10571','HIGH RARE','박세훈'),
  ('10572','HIGH RARE','장호'),
  ('10573','SUPER RARE','장준영'),
  ('10574','HIGH RARE','남용한'),
  ('10575','SUPER RARE','이찬주'),
  ('10576','ULTRA RARE','김솔지'),
  ('10577','SUPER RARE','한세진'),
  ('10578','ULTRA RARE','장은비'),
  ('10579','SUPER RARE','장지형'),
  ('10580','HIGH RARE','경규리'),
  ('10581','HIGH RARE','김승은'),
  ('10582','SUPER RARE','김영경'),
  ('10583','HIGH RARE','박하나'),
  ('10584','HIGH RARE','김한선'),
  ('10585','HIGH RARE','이지연'),
  ('10586','HIGH RARE','박인혜'),
  ('10587','HIGH RARE','오효정'),
  ('10588','SUPER RARE','김현지'),
  ('10589','HIGH RARE','김혜리'),
  ('10590','HIGH RARE','김혜원'),
  ('10591','SUPER RARE','김혜진'),
  ('10592','ULTRA RARE','김희원'),
  ('10593','HIGH RARE','박소영'),
  ('10594','SUPER RARE','이미애'),
  ('10595','HIGH RARE','이미진'),
  ('10596','RARE','공지현'),
  ('10597','NORMAL','연수민'),
  ('10598','NORMAL','유혜린')
on conflict (card_id) do update set grade = excluded.grade, name = excluded.name;

create or replace function public._arcade_gallery_card_ok() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if exists (select 1 from public.reward_card_catalog c where c.card_id = new.card_id)
     or exists (select 1 from public.arcade_gallery_cards a where a.card_id = new.card_id) then
    return new;
  end if;
  raise exception 'arcade gallery: unknown card %', new.card_id using errcode = 'foreign_key_violation';
end $$;
revoke all on function public._arcade_gallery_card_ok() from public, anon, authenticated;

do $fk$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.arcade_gallery_v5'::regclass and contype = 'f'
             and confrelid = 'public.reward_card_catalog'::regclass loop
    execute format('alter table public.arcade_gallery_v5 drop constraint %I', c);
  end loop;
end $fk$;
drop trigger if exists arcade_gallery_card_ok_v5 on public.arcade_gallery_v5;
create trigger arcade_gallery_card_ok_v5 before insert or update of card_id on public.arcade_gallery_v5
  for each row execute function public._arcade_gallery_card_ok();

create or replace function public._arcade_gallery_v5(p_sid bigint, p_uid uuid, r jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare cid text; got text; new_ boolean; mvp_ int;
begin
  if r is null or r->>'result' is distinct from 'win' or nullif(r->>'mvp_id', '') is null then return '{}'::jsonb; end if;
  select c.card_id into cid from public.reward_card_catalog c where c.card_id = r->>'mvp_id';
  if cid is null then select a.card_id into cid from public.arcade_gallery_cards a where a.card_id = r->>'mvp_id'; end if;
  if cid is null then return '{}'::jsonb; end if;
  insert into public.arcade_gallery_v5(session_id, user_id, card_id) values (p_sid, p_uid, cid)
    on conflict (session_id) do nothing returning card_id into got;
  if got is null then return '{}'::jsonb; end if;
  insert into public.gallery as g (user_id, card_id, count, mvp_count, first_at, last_at)
    values (p_uid, cid, 1, 1, now(), now())
  on conflict (user_id, card_id) do update set count = g.count + 1, mvp_count = g.mvp_count + 1, last_at = now()
  returning (xmax = 0), g.mvp_count into new_, mvp_;
  return jsonb_build_object('gallery', jsonb_build_object('card_id', cid, 'new', new_, 'mvp_count', mvp_));
end $$;
revoke all on function public._arcade_gallery_v5(bigint, uuid, jsonb) from public, anon, authenticated;

do $patch$
declare f oid := to_regprocedure('public._arcade_close_v5(public.arcade_sessions_v5,jsonb,jsonb)'); def_ text;
  old_ text := $q$receipt:=r||jsonb_build_object('session_id',s.id::text,'verified',verified_);$q$;
  new_ text := $q$receipt:=r||jsonb_build_object('session_id',s.id::text,'verified',verified_);
 if verified_ then receipt:=receipt||public._arcade_gallery_v5(s.id,s.user_id,r); end if;$q$;
begin
  if f is null then raise exception 'STOP: _arcade_close_v5 missing'; end if;
  def_ := pg_get_functiondef(f);
  if position('_arcade_gallery_v5' in def_) > 0 then return; end if;
  if position(old_ in def_) = 0 then raise exception 'STOP: _arcade_close_v5 body changed, not patched'; end if;
  execute replace(def_, old_, new_);
end $patch$;
revoke all on function public._arcade_close_v5(public.arcade_sessions_v5, jsonb, jsonb) from public, anon, authenticated;

-- Backfill: verified arcade wins whose MVP is a catalog card or an arcade-only card (each session once; reruns add nothing).
with ins as (
  insert into public.arcade_gallery_v5(session_id, user_id, card_id, created_at)
  select r.session_id, r.user_id, r.mvp_id, r.created_at
  from public.arcade_records_v5 r
  where r.verified and r.result = 'win' and exists (select 1 from auth.users u where u.id = r.user_id)
    and (exists (select 1 from public.reward_card_catalog c where c.card_id = r.mvp_id)
         or exists (select 1 from public.arcade_gallery_cards a where a.card_id = r.mvp_id))
  on conflict (session_id) do nothing
  returning user_id, card_id, created_at),
agg as (select user_id, card_id, count(*)::int n, min(created_at) f, max(created_at) l from ins group by 1, 2)
insert into public.gallery as g (user_id, card_id, count, mvp_count, first_at, last_at)
select user_id, card_id, n, n, f, l from agg
on conflict (user_id, card_id) do update set count = g.count + excluded.count, mvp_count = g.mvp_count + excluded.mvp_count,
  last_at = greatest(g.last_at, excluded.last_at);
