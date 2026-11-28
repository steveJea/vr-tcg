-- =====================================================================
-- 2026-11-25 쿠폰: 관리자가 코드를 발급하고, 유저가 코드를 넣으면 보상이 우편함으로 옵니다.
-- 여러 번 실행해도 안전. STAGING ONLY (cuyqchmdcnsgzkwyclji). system_identifier 7703759698107299042.
--
-- [구조]
--  * coupons            : 쿠폰 (코드·우편 제목/본문·보상·총 사용 한도·만료·메모·사용 중지). 클라이언트 직접 접근 불가
--  * coupon_redemptions : 누가 어떤 쿠폰을 썼는지 (쿠폰당 계정 1번 = unique)
--  * coupon_attempts    : 입력 기록 (틀린 코드 연속 입력 막기: 10분 5회 · 하루 30회 실패하면 잠시 막힘)
--  * 보상 지급 = 기존 우편(player_mail kind='msg', reason='coupon')에 한 통 넣기 → 유저가 우편함에서 '받기'
--    (받기는 기존 mail_msg_claim 이 처리. pass_key 'coupon:<id>' 로 같은 쿠폰 우편 중복 불가)
--  * 보상 종류: 기존 우편 첨부 검사(_mail_clean_payload: 심연석·소환권·UR 확정권·재화·장비·행동력)
--    + 스페셜 소환권 · 무료 드링크(drink_bound) · 인재 1장(card) — 모두 기존 mail_msg_claim 이 지급하는 항목
--  * 코드: 대소문자 구분 없음, 공백·하이픈 무시 (저장은 대문자). 자동 발급은 헷갈리는 글자(0 O 1 I L) 빼고 12자
--  * 관리자 RPC 는 전부 _admin_guard() (관리자 2중 보안: 명단 + 구글 세션)
--  * 게스트(익명) 계정은 쿠폰 사용 불가 (계정 여러 개 만들어 반복 수령 방지)
-- 선행: admin.sql, mail_v2.sql, ur_ticket_mail_staging.sql, seasonpass_mail_staging.sql, shop_v2_staging.sql
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: this file is staging cuyqchmdcnsgzkwyclji only; production htarwisgkkphutxxnuak forbidden';
  end if;
  if to_regprocedure('public._admin_guard()') is null or to_regclass('public.admin_log') is null then
    raise exception 'STOP: public._admin_guard() / admin_log 가 필요합니다 (supabase/admin.sql)';
  end if;
  if to_regclass('public.player_mail') is null or to_regprocedure('public._mail_clean_payload(jsonb)') is null or to_regprocedure('public.mail_msg_claim(bigint)') is null then
    raise exception 'STOP: 우편(player_mail · _mail_clean_payload · mail_msg_claim)이 필요합니다 (mail_v2.sql)';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_mail' and column_name = 'pass_key') then
    raise exception 'STOP: player_mail.pass_key 가 필요합니다 (seasonpass_mail_staging.sql / shop_v2_staging.sql)';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'admin_log' and column_name = 'meta') then
    raise exception 'STOP: admin_log.meta 가 필요합니다 (mail_v2.sql)';
  end if;
end $guard$;

-- 1) 표 (RLS 켬 + 클라이언트 권한 전부 회수 → RPC 로만)
create table if not exists public.coupons (
  id             bigint generated always as identity primary key,
  code           text not null unique check (char_length(code) between 4 and 30 and code ~ '^[0-9A-Z가-힣_]+$'),
  title          text not null check (char_length(title) between 1 and 60),
  body           text check (char_length(body) <= 500),
  payload        jsonb not null check (payload <> '{}'::jsonb),
  max_uses       int check (max_uses is null or max_uses between 1 and 1000000),
  used_count     int not null default 0 check (used_count >= 0),
  expires_at     timestamptz,
  memo           text check (char_length(memo) <= 200),
  active         boolean not null default true,
  created_by     text,
  created_at     timestamptz not null default now(),
  deactivated_at timestamptz
);
alter table public.coupons enable row level security;
revoke all on public.coupons from public, anon, authenticated;

create table if not exists public.coupon_redemptions (
  id         bigint generated always as identity primary key,
  coupon_id  bigint not null references public.coupons(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  mail_id    bigint,
  created_at timestamptz not null default now(),
  unique (coupon_id, user_id)
);
create index if not exists coupon_redemptions_user on public.coupon_redemptions (user_id);
alter table public.coupon_redemptions enable row level security;
revoke all on public.coupon_redemptions from public, anon, authenticated;

create table if not exists public.coupon_attempts (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ok      boolean not null,
  reason  text,
  at      timestamptz not null default now()
);
create index if not exists coupon_attempts_user_at on public.coupon_attempts (user_id, at desc);
alter table public.coupon_attempts enable row level security;
revoke all on public.coupon_attempts from public, anon, authenticated;

-- 2) 코드 정리: 대문자 + 공백·하이픈 제거 (내부)
create or replace function public._coupon_norm(p text) returns text
language sql immutable set search_path = pg_catalog as $$
  select upper(regexp_replace(coalesce(p, ''), '[[:space:]-]+', '', 'g'))
$$;

-- 자동 코드 12자 (gen_random_uuid 의 무작위 바이트 사용, 헷갈리는 글자 제외) (내부)
create or replace function public._coupon_gen_code() returns text
language plpgsql volatile set search_path = pg_catalog, public as $$
declare a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := uuid_send(gen_random_uuid()); s text := ''; i int;
begin
  -- uuid v4 의 버전·변형 바이트(6, 8) 는 빼고 무작위 바이트 12개 사용
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14] loop
    s := s || substr(a, 1 + get_byte(b, i) % char_length(a), 1);
  end loop;
  return s;
end $$;

-- 보상 검사 (내부): 기존 우편 검사 + 스페셜 소환권 · 무료 드링크 · 인재 1장
create or replace function public._coupon_clean_payload(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare r jsonb; v int; c text;
begin
  p := coalesce(p, '{}'::jsonb);
  if jsonb_typeof(p) <> 'object' then raise exception 'invalid payload'; end if;
  r := public._mail_clean_payload(p - 'special_tickets' - 'drink_bound' - 'card');
  v := coalesce((p->>'special_tickets')::int, 0);
  if v < 0 or v > 1000 then raise exception 'special_tickets must be 0..1000'; end if;
  if v > 0 then r := r || jsonb_build_object('special_tickets', v); end if;
  v := coalesce((p->>'drink_bound')::int, 0);
  if v < 0 or v > 1000 then raise exception 'drink_bound must be 0..1000'; end if;
  if v > 0 then r := r || jsonb_build_object('drink_bound', v); end if;
  c := nullif(btrim(coalesce(p->>'card', '')), '');
  if c is not null then
    if not exists (select 1 from public.story_card_pool where id = c) then raise exception 'invalid card'; end if;
    r := r || jsonb_build_object('card', c);
  end if;
  if r = '{}'::jsonb then raise exception 'empty reward'; end if;
  return r;
end $$;

revoke all on function public._coupon_norm(text), public._coupon_gen_code(), public._coupon_clean_payload(jsonb) from public, anon, authenticated;

-- 3) 관리자: 발급
create or replace function public.admin_coupon_create(
  p_code text, p_title text, p_body text, p_payload jsonb,
  p_max_uses int default null, p_expires_at timestamptz default null, p_memo text default null)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public, auth as $$
declare v_code text; v_pl jsonb; v_id bigint; v_title text := btrim(coalesce(p_title, '')); i int;
begin
  perform public._admin_guard();
  if v_title = '' or char_length(v_title) > 60 then raise exception 'title 1..60'; end if;
  if char_length(coalesce(p_body, '')) > 500 then raise exception 'body too long'; end if;
  if char_length(coalesce(p_memo, '')) > 200 then raise exception 'memo too long'; end if;
  if p_max_uses is not null and (p_max_uses < 1 or p_max_uses > 1000000) then raise exception 'max_uses must be 1..1000000'; end if;
  if p_expires_at is not null and p_expires_at <= clock_timestamp() then raise exception 'expires_at must be future'; end if;
  v_pl := public._coupon_clean_payload(p_payload);
  v_code := public._coupon_norm(p_code);
  if v_code = '' then
    for i in 1..10 loop
      v_code := public._coupon_gen_code();
      exit when not exists (select 1 from public.coupons where code = v_code);
    end loop;
  end if;
  if char_length(v_code) not between 4 and 30 or v_code !~ '^[0-9A-Z가-힣_]+$' then raise exception 'invalid code'; end if;
  if exists (select 1 from public.coupons where code = v_code) then raise exception 'duplicate code'; end if;
  insert into public.coupons (code, title, body, payload, max_uses, expires_at, memo, created_by)
  values (v_code, v_title, nullif(btrim(coalesce(p_body, '')), ''), v_pl, p_max_uses, p_expires_at, nullif(btrim(coalesce(p_memo, '')), ''), auth.jwt()->>'email')
  returning id into v_id;
  insert into public.admin_log (admin_id, admin_email, action, amount, reason, meta)
  values (auth.uid(), auth.jwt()->>'email', 'coupon_create', p_max_uses, left(v_code || ' · ' || v_title, 200),
          v_pl || jsonb_build_object('coupon_id', v_id, 'code', v_code, 'expires_at', p_expires_at));
  return jsonb_build_object('ok', true, 'id', v_id, 'code', v_code, 'payload', v_pl);
end $$;

-- 관리자: 목록 (+사용 수)
create or replace function public.admin_coupon_list(p_limit int default 100)
returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public._admin_guard();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'code', c.code, 'title', c.title, 'body', c.body, 'payload', c.payload,
      'max_uses', c.max_uses, 'used', c.used_count, 'expires_at', c.expires_at, 'memo', c.memo,
      'active', c.active, 'created_by', c.created_by, 'created_at', c.created_at, 'deactivated_at', c.deactivated_at,
      'status', case when not c.active then 'off'
                     when c.expires_at is not null and c.expires_at <= now() then 'expired'
                     when c.max_uses is not null and c.used_count >= c.max_uses then 'exhausted'
                     else 'on' end
    ) order by c.id desc)
    from (select * from public.coupons order by id desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) c), '[]'::jsonb);
end $$;

-- 관리자: 사용 중지 / 다시 켜기
create or replace function public.admin_coupon_set_active(p_id bigint, p_active boolean)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public, auth as $$
declare c public.coupons;
begin
  perform public._admin_guard();
  if p_active is null then raise exception 'invalid active'; end if;
  update public.coupons set active = p_active, deactivated_at = case when p_active then null else now() end
   where id = p_id returning * into c;
  if c.id is null then raise exception 'no such coupon'; end if;
  insert into public.admin_log (admin_id, admin_email, action, amount, reason, meta)
  values (auth.uid(), auth.jwt()->>'email', 'coupon_active', case when p_active then 1 else 0 end, left(c.code, 200), jsonb_build_object('coupon_id', c.id));
  return jsonb_build_object('ok', true, 'id', c.id, 'active', c.active);
end $$;

-- 4) 유저: 쿠폰 입력 → 우편 지급. 실패해도 예외 대신 { ok:false, reason } (입력 기록이 남아야 횟수 제한이 됨)
--    reason: login · rate · invalid · inactive · expired · used · exhausted
create or replace function public.coupon_redeem(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public, auth as $$
declare
  uid uuid := auth.uid();
  v_code text := public._coupon_norm(p_code);
  c public.coupons;
  v_mail bigint;
  n10 int; nday int;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' then
    return jsonb_build_object('ok', false, 'reason', 'login');
  end if;
  perform pg_advisory_xact_lock(hashtext('coupon:' || uid::text));
  select count(*) filter (where at > now() - interval '10 minutes'), count(*) into n10, nday
    from public.coupon_attempts where user_id = uid and not ok and at > now() - interval '1 day';
  if n10 >= 5 or nday >= 30 then
    return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', case when nday >= 30 then 'day' else '10min' end);
  end if;
  if char_length(v_code) between 4 and 30 then
    select * into c from public.coupons where code = v_code for update;
  end if;
  if c.id is null then
    insert into public.coupon_attempts (user_id, ok, reason) values (uid, false, 'invalid');
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if exists (select 1 from public.coupon_redemptions where coupon_id = c.id and user_id = uid) then
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  if not c.active then
    return jsonb_build_object('ok', false, 'reason', 'inactive');
  end if;
  if c.expires_at is not null and c.expires_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then
    return jsonb_build_object('ok', false, 'reason', 'exhausted');
  end if;
  insert into public.player_mail (user_id, kind, payload, reason, title, body, created_at, expires_at, pass_key)
  values (uid, 'msg', c.payload, 'coupon', c.title, coalesce(c.body, '쿠폰 ' || c.code || ' 보상이에요.'), now(), now() + interval '30 days', 'coupon:' || c.id)
  on conflict (user_id, pass_key) where pass_key is not null do nothing
  returning id into v_mail;
  if v_mail is null then
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  insert into public.coupon_redemptions (coupon_id, user_id, mail_id) values (c.id, uid, v_mail);
  update public.coupons set used_count = used_count + 1 where id = c.id;
  insert into public.coupon_attempts (user_id, ok, reason) values (uid, true, c.code);
  return jsonb_build_object('ok', true, 'mail_id', v_mail, 'title', c.title, 'payload', c.payload);
end $$;

-- 5) 설치 확인 (읽기 전용)
create or replace function public.coupon_install_ok()
returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'ok',
      to_regclass('public.coupons') is not null
      and to_regclass('public.coupon_redemptions') is not null
      and to_regclass('public.coupon_attempts') is not null
      and (select bool_and(c.relrowsecurity) from pg_class c where c.oid in ('public.coupons'::regclass, 'public.coupon_redemptions'::regclass, 'public.coupon_attempts'::regclass))
      and not has_table_privilege('anon', 'public.coupons', 'select')
      and not has_table_privilege('authenticated', 'public.coupons', 'select')
      and not has_table_privilege('authenticated', 'public.coupon_redemptions', 'select')
      and has_function_privilege('authenticated', 'public.coupon_redeem(text)', 'execute')
      and not has_function_privilege('anon', 'public.coupon_redeem(text)', 'execute')
      and has_function_privilege('authenticated', 'public.admin_coupon_create(text,text,text,jsonb,integer,timestamp with time zone,text)', 'execute')
      and not has_function_privilege('anon', 'public.admin_coupon_create(text,text,text,jsonb,integer,timestamp with time zone,text)', 'execute')
      and not has_function_privilege('authenticated', 'public._coupon_clean_payload(jsonb)', 'execute'),
    'coupons', (select count(*) from public.coupons),
    'redemptions', (select count(*) from public.coupon_redemptions)
  );
$$;

revoke all on function
  public.admin_coupon_create(text, text, text, jsonb, int, timestamptz, text),
  public.admin_coupon_list(int),
  public.admin_coupon_set_active(bigint, boolean),
  public.coupon_redeem(text),
  public.coupon_install_ok()
from public, anon, authenticated;
grant execute on function
  public.admin_coupon_create(text, text, text, jsonb, int, timestamptz, text),
  public.admin_coupon_list(int),
  public.admin_coupon_set_active(bigint, boolean),
  public.coupon_redeem(text),
  public.coupon_install_ok()
to authenticated;

notify pgrst, 'reload schema';
commit;
select public.coupon_install_ok() as result;
