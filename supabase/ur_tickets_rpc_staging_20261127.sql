-- 스테이징 전용 (2026-11-27): 소환 화면 rpc/story_ur_tickets 404 해결
-- 원인: 테섭 DB에 UR 확정권 함수 2개(story_ur_tickets / story_ur_ticket_draw)와 story_gacha.ur_tickets 컬럼이 없음.
--       (운영 DB에는 20261111b 로 이미 설치돼 있음 → 운영용 SQL 없음)
-- 예전 supabase/ur_ticket_mail_staging.sql 은 우편 함수(_mail_clean_payload, mail_msg_claim 등)를 11/11 버전으로 되돌리므로
-- 다시 돌리지 말고 이 파일만 실행. 우편 함수는 건드리지 않음. 다시 실행해도 안전. 유저 데이터는 바꾸지 않음 (컬럼 추가 + 함수 2개).
-- 운영 금지: system_identifier 7703759698107299042 가 아니면 멈춤.
do $ur_rpc_staging$
begin
  if (select system_identifier::text from pg_control_system()) <> '7703759698107299042' then raise exception 'STOP: staging only'; end if;
  if to_regclass('public.story_gacha') is null or to_regclass('public.story_gacha_log') is null or to_regclass('public.story_premium_ur') is null or to_regclass('public.story_card_pool') is null then raise exception 'STOP: story_gacha / story_gacha_log / story_premium_ur / story_card_pool 이 먼저 있어야 함'; end if;
  if to_regprocedure('public._story_lock(uuid)') is null or to_regprocedure('public._story_save(uuid,jsonb)') is null or to_regprocedure('public._story_owned(jsonb)') is null or not exists (select 1 from pg_proc where pronamespace='public'::regnamespace and proname='_story_new_card') then raise exception 'STOP: _story_lock/_story_save/_story_owned/_story_new_card 함수가 먼저 있어야 함'; end if;
  -- 1. UR 확정권 보유 수 (소환권과 같은 행)
  execute $u0$
alter table public.story_gacha add column if not exists ur_tickets int not null default 0 check (ur_tickets >= 0)
$u0$;
  -- 2. UR 확정권 보유 수 조회
  execute $u1$
create or replace function public.story_ur_tickets() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login required'; end if;
  return jsonb_build_object('ur_tickets', coalesce((select ur_tickets from story_gacha where user_id = uid), 0));
end $$
$u1$;
  -- 3. UR 확정권 사용: 고급 소환 UR 목록(story_premium_ur) 중 1명 무작위 (운영 20261111b 와 같은 본문)
  execute $u2$
create or replace function public.story_ur_ticket_draw() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int; t int; cid text; d jsonb; e jsonb;
begin
  if uid is null then raise exception 'login required'; end if;
  insert into story_gacha (user_id, last_draw) values (uid, (now() at time zone 'Asia/Seoul')::date - 1) on conflict (user_id) do nothing;
  select ur_tickets, tickets into n, t from story_gacha where user_id = uid for update;
  if coalesce(n, 0) < 1 then return jsonb_build_object('ok', false, 'reason', 'ur_tickets', 'ur_tickets', coalesce(n, 0)); end if;
  select p.id into cid from story_card_pool p join story_premium_ur w on w.id = p.id where p.grade = 'ULTRA RARE' order by random() limit 1;
  if cid is null then raise exception 'empty UR pool'; end if;
  d := _story_lock(uid);
  e := _story_new_card(cid);
  d := _story_save(uid, jsonb_set(d, '{owned}', _story_owned(d) || jsonb_build_array(e)));
  insert into story_gacha_log (user_id, card_id, grade, kind) values (uid, cid, 'ULTRA RARE', 'ur_ticket');
  update story_gacha set ur_tickets = ur_tickets - 1, updated_at = now() where user_id = uid;
  return jsonb_build_object('ok', true, 'cards', jsonb_build_array(jsonb_build_object('card_id', cid, 'uid', e->>'uid', 'grade', 'ULTRA RARE')), 'ur_tickets', n - 1, 'tickets', t);
end $$
$u2$;
  -- 4. 권한: 로그인 유저만
  execute $u3$
revoke all on function public.story_ur_tickets(), public.story_ur_ticket_draw() from public, anon
$u3$;
  execute $u4$
grant execute on function public.story_ur_tickets(), public.story_ur_ticket_draw() to authenticated
$u4$;
  if has_function_privilege('anon','public.story_ur_tickets()','execute') or not has_function_privilege('authenticated','public.story_ur_tickets()','execute')
     or has_function_privilege('anon','public.story_ur_ticket_draw()','execute') or not has_function_privilege('authenticated','public.story_ur_ticket_draw()','execute') then raise exception 'STOP: 권한 확인 실패'; end if;
  raise notice 'UR 확정권 함수 설치 완료 (스테이징)';
end $ur_rpc_staging$;
notify pgrst, 'reload schema';
-- 확인: select to_regprocedure('public.story_ur_tickets()') is not null as ur_ok, to_regprocedure('public.story_ur_ticket_draw()') is not null as draw_ok;
