-- =====================================================================
-- 2026-11-23 설정 '문의하기' + 관리자 2중 보안(구글 로그인 + 관리자 명단)
-- 여러 번 실행해도 안전. PRODUCTION ONLY (htarwisgkkphutxxnuak). 형님 OK 후 다음 실섭 배포 때만. system_identifier 7692130048193495360.
--
-- [관리자 2중 보안] 관리자 RPC 전부가 쓰는 public._is_admin() 하나를 바꿉니다
--   (admin_check · _admin_guard · 점검 · 쪽지 · 거래 · 우편 · 결제 관리 Edge Function 도 모두 이걸 거칩니다)
--   ① 관리자 명단(admin_allowlist)에 있는 구글 계정 이메일이어야 하고
--   ② 지금 세션이 구글 로그인이어야 합니다:
--      - 로그인 방식(JWT amr)이 oauth(소셜 로그인)이고
--      - 그 계정의 구글 연결(auth.identities provider='google') 이메일이 명단에 있고
--      - 카카오·X·네이버도 연결된 계정이면, 이번 세션 시작 무렵 로그인 기록이 구글 쪽이어야 합니다
--        (아니면 거부 → 구글로 다시 로그인하면 통과)
--   명단: stevejean77@gmail.com, notcold78@gmail.com, mbbs.art@gmail.com (형님 지정 2026-11-23)
--
-- [비상시 끄기] 구글 확인만 끄고 명단 확인은 유지:
--   update public.admin_settings set enabled = false, updated_at = now() where key = 'admin_require_google';
--   다시 켜기: ... set enabled = true ...
--   (끄면 예전처럼 '로그인 이메일 = 명단 이메일 + 이메일 인증 완료' 로만 판단)
-- 명단 추가/삭제:
--   insert into public.admin_allowlist (email, note) values ('someone@gmail.com', '메모') on conflict do nothing;
--   delete from public.admin_allowlist where email = 'someone@gmail.com';
--
-- 주의: supabase/admin.sql 을 나중에 다시 실행하면 _is_admin() 이 옛 규칙으로 돌아갑니다.
--       그럴 땐 이 파일도 다시 한 번 실행하세요.
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is production htarwisgkkphutxxnuak only; staging cuyqchmdcnsgzkwyclji forbidden';
  end if;
  if to_regclass('public.admin_log') is null or to_regprocedure('public._admin_guard()') is null then
    raise exception 'STOP: 먼저 supabase/admin.sql 이 있어야 합니다';
  end if;
end $guard$;

-- 1) 관리자 명단 · 설정 표 (클라이언트에서 직접 읽기/쓰기 불가)
create table if not exists public.admin_allowlist (
  email      text primary key check (email = lower(btrim(email)) and char_length(email) between 3 and 120),
  note       text check (char_length(note) <= 100),
  created_at timestamptz not null default now()
);
alter table public.admin_allowlist enable row level security;
revoke all on public.admin_allowlist from public, anon, authenticated;
insert into public.admin_allowlist (email, note) values
  ('stevejean77@gmail.com', '형님'),
  ('notcold78@gmail.com', '형님 지정 2026-11-23'),
  ('mbbs.art@gmail.com', '형님 지정 2026-11-23')
on conflict (email) do nothing;

create table if not exists public.admin_settings (
  key        text primary key check (char_length(key) between 1 and 40),
  enabled    boolean not null,
  updated_at timestamptz not null default now()
);
alter table public.admin_settings enable row level security;
revoke all on public.admin_settings from public, anon, authenticated;
insert into public.admin_settings (key, enabled) values ('admin_require_google', true)
on conflict (key) do nothing;

-- 2) 관리자 판정 (내부용, 직접 호출 불가). 행이 없으면 구글 확인 ON 으로 간주 (안전한 쪽)
create or replace function public._admin_require_google() returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select enabled from public.admin_settings where key = 'admin_require_google'), true)
$$;
revoke all on function public._admin_require_google() from public, anon, authenticated;

-- 이번 세션이 구글 로그인인지 (자세한 판단 근거는 맨 위 설명)
create or replace function public._admin_google_session() returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
declare
  uid uuid := auth.uid();
  j jsonb := coalesce(auth.jwt(), '{}'::jsonb);
  ts timestamptz;
  g_last timestamptz;
  has_other boolean;
begin
  if uid is null or coalesce(j->>'is_anonymous', 'false') = 'true' then return false; end if;
  -- 로그인 방식: oauth 여야 함 (비밀번호·OTP·익명 등은 거부). 시각 = 이 세션이 로그인한 시각
  select max(to_timestamp((e->>'timestamp')::double precision)) into ts
    from jsonb_array_elements(case when jsonb_typeof(j->'amr') = 'array' then j->'amr' else '[]'::jsonb end) e
   where e->>'method' = 'oauth' and coalesce(e->>'timestamp', '') ~ '^[0-9]+(\.[0-9]+)?$';
  if ts is null then return false; end if;
  -- 명단에 있는 구글 계정이 이 유저에 연결되어 있어야 함
  select max(i.last_sign_in_at) into g_last
    from auth.identities i
   where i.user_id = uid and i.provider = 'google'
     and lower(coalesce(i.identity_data->>'email', '')) in (select email from public.admin_allowlist)
     and coalesce(i.identity_data->>'email_verified', 'true') <> 'false';
  if not exists (select 1 from auth.identities i
                  where i.user_id = uid and i.provider = 'google'
                    and lower(coalesce(i.identity_data->>'email', '')) in (select email from public.admin_allowlist)
                    and coalesce(i.identity_data->>'email_verified', 'true') <> 'false') then
    return false;
  end if;
  select exists (select 1 from auth.identities i where i.user_id = uid and i.provider <> 'google') into has_other;
  if not has_other then return true; end if;   -- 구글만 연결된 계정: oauth 로그인 = 구글 로그인
  -- 다른 소셜도 연결된 계정: 세션 시작 무렵(5분 전 이후) 구글 로그인 기록이 있고, 다른 소셜 로그인 기록은 없어야 함
  return g_last is not null and g_last >= ts - interval '5 minutes'
     and not exists (select 1 from auth.identities i
                      where i.user_id = uid and i.provider <> 'google'
                        and i.last_sign_in_at is not null and i.last_sign_in_at >= ts - interval '5 minutes');
end $$;
revoke all on function public._admin_google_session() from public, anon, authenticated;

-- 명단에 있는 계정인지 (구글 여부와 별개. 안내 문구용)
create or replace function public._admin_allowlisted() returns boolean
language sql stable security definer set search_path = pg_catalog, public, auth as $$
  select auth.uid() is not null and (
    exists (select 1 from auth.users u
             where u.id = auth.uid() and u.email_confirmed_at is not null
               and lower(u.email) = lower(coalesce(auth.jwt()->>'email', ''))
               and lower(u.email) in (select email from public.admin_allowlist))
    or exists (select 1 from auth.identities i
                where i.user_id = auth.uid() and i.provider = 'google'
                  and lower(coalesce(i.identity_data->>'email', '')) in (select email from public.admin_allowlist)))
$$;
revoke all on function public._admin_allowlisted() from public, anon, authenticated;

create or replace function public._is_admin() returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if auth.uid() is null then return false; end if;
  if public._admin_require_google() then
    return public._admin_google_session();
  end if;
  -- 구글 확인 OFF (비상용): 예전 규칙 + 명단
  return exists (select 1 from auth.users u
                  where u.id = auth.uid() and u.email_confirmed_at is not null
                    and lower(u.email) = lower(coalesce(auth.jwt()->>'email', ''))
                    and lower(u.email) in (select email from public.admin_allowlist));
end $$;
revoke all on function public._is_admin() from public, anon, authenticated;

create or replace function public._admin_guard() returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  if not public._is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;
revoke all on function public._admin_guard() from public, anon, authenticated;

-- admin_check: 관리자면 { admin:true, email }. 명단엔 있는데 구글 로그인이 아니면 { admin:false, need_google:true }
create or replace function public.admin_check() returns jsonb language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  if public._is_admin() then
    return jsonb_build_object('admin', true, 'email', auth.jwt()->>'email', 'google_required', public._admin_require_google());
  end if;
  if public._admin_require_google() and public._admin_allowlisted() then
    return jsonb_build_object('admin', false, 'need_google', true);
  end if;
  return jsonb_build_object('admin', false);
end $$;
revoke all on function public.admin_check() from public, anon;
grant execute on function public.admin_check() to authenticated;

-- 3) 문의 표. 본인도 표를 직접 읽지 못함 (RPC 로만). 관리자 메모는 본인에게 안 보임
create table if not exists public.support_inquiries (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  category    text not null check (category in ('결제관련', '게임관련', '제휴관련', '기타')),
  name        text not null check (char_length(name) between 1 and 30),
  phone       text not null check (char_length(phone) between 8 and 20),
  email       text not null check (char_length(email) between 5 and 120),
  body        text not null check (char_length(body) between 10 and 2000),
  status      text not null default '접수' check (status in ('접수', '처리중', '완료')),
  admin_memo  text check (char_length(admin_memo) <= 2000),
  handled_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists support_inquiries_user_idx on public.support_inquiries (user_id, created_at desc);
create index if not exists support_inquiries_created_idx on public.support_inquiries (created_at desc);
alter table public.support_inquiries enable row level security;
revoke all on public.support_inquiries from public, anon, authenticated;

-- 4) 문의 보내기 (로그인 필수, 1시간 5건 · 하루 20건)
create or replace function public.support_inquiry_submit(p_category text, p_name text, p_phone text, p_email text, p_body text)
returns jsonb language plpgsql volatile security definer set search_path = pg_catalog, public, auth as $$
declare
  uid uuid := auth.uid();
  c text := btrim(coalesce(p_category, ''));
  n text := btrim(coalesce(p_name, ''));
  ph text := btrim(coalesce(p_phone, ''));
  em text := lower(btrim(coalesce(p_email, '')));
  b text := btrim(coalesce(p_body, ''));
  digits int;
  new_id bigint;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' then raise exception 'login required' using errcode = '42501'; end if;
  if c not in ('결제관련', '게임관련', '제휴관련', '기타') then raise exception 'bad category'; end if;
  if char_length(n) < 1 or char_length(n) > 30 then raise exception 'bad name'; end if;
  digits := char_length(regexp_replace(ph, '[^0-9]', '', 'g'));
  if ph !~ '^[0-9+() -]{8,20}$' or digits < 8 or digits > 15 then raise exception 'bad phone'; end if;
  if char_length(em) > 120 or em !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'bad email'; end if;
  if char_length(b) < 10 or char_length(b) > 2000 then raise exception 'bad body'; end if;
  perform pg_advisory_xact_lock(hashtext('support_inquiry:' || uid::text));
  if (select count(*) from public.support_inquiries where user_id = uid and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate limit hour';
  end if;
  if (select count(*) from public.support_inquiries where user_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate limit day';
  end if;
  insert into public.support_inquiries (user_id, category, name, phone, email, body)
  values (uid, c, n, ph, em, b) returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id);
end $$;
revoke all on function public.support_inquiry_submit(text, text, text, text, text) from public, anon;
grant execute on function public.support_inquiry_submit(text, text, text, text, text) to authenticated;

-- 5) 내 문의 목록 (본인 것만, 관리자 메모 제외)
create or replace function public.support_inquiry_mine(p_limit int default 20)
returns table (id bigint, category text, body text, status text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '42501'; end if;
  return query select s.id, s.category, s.body, s.status, s.created_at, s.updated_at
    from public.support_inquiries s where s.user_id = auth.uid()
   order by s.created_at desc limit greatest(1, least(coalesce(p_limit, 20), 50));
end $$;
revoke all on function public.support_inquiry_mine(int) from public, anon;
grant execute on function public.support_inquiry_mine(int) to authenticated;

-- 6) 관리자: 문의 목록 (최신순, 분류·상태 필터)
create or replace function public.admin_inquiry_list(p_category text default null, p_status text default null, p_limit int default 200, p_offset int default 0)
returns table (id bigint, user_id uuid, account_email text, nickname text, category text, name text, phone text, email text, body text,
               status text, admin_memo text, handled_by text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public._admin_guard();
  return query
  select s.id, s.user_id, u.email::text, p.nickname::text, s.category, s.name, s.phone, s.email, s.body,
         s.status, s.admin_memo, s.handled_by, s.created_at, s.updated_at
    from public.support_inquiries s
    left join auth.users u on u.id = s.user_id
    left join public.profiles p on p.id = s.user_id
   where (coalesce(p_category, '') = '' or s.category = p_category)
     and (coalesce(p_status, '') = '' or s.status = p_status)
   order by s.created_at desc
   limit greatest(1, least(coalesce(p_limit, 200), 500)) offset greatest(0, coalesce(p_offset, 0));
end $$;
revoke all on function public.admin_inquiry_list(text, text, int, int) from public, anon;
grant execute on function public.admin_inquiry_list(text, text, int, int) to authenticated;

-- 7) 관리자: 상태 · 메모 바꾸기 (admin_log 에 기록)
create or replace function public.admin_inquiry_update(p_id bigint, p_status text, p_memo text)
returns jsonb language plpgsql volatile security definer set search_path = pg_catalog, public, auth as $$
declare old_status text; uid uuid;
begin
  perform public._admin_guard();
  if p_status not in ('접수', '처리중', '완료') then raise exception 'bad status'; end if;
  if char_length(coalesce(p_memo, '')) > 2000 then raise exception 'memo too long'; end if;
  select status, user_id into old_status, uid from public.support_inquiries where id = p_id for update;
  if not found then raise exception 'no such inquiry'; end if;
  update public.support_inquiries
     set status = p_status, admin_memo = nullif(btrim(coalesce(p_memo, '')), ''),
         handled_by = auth.jwt()->>'email', updated_at = now()
   where id = p_id;
  insert into public.admin_log (admin_id, admin_email, action, target_user, amount, reason)
  values (auth.uid(), coalesce(auth.jwt()->>'email', ''), 'inquiry_update', uid, null,
          left('문의 #' || p_id || ' ' || old_status || '→' || p_status, 200));
  return jsonb_build_object('ok', true, 'id', p_id, 'status', p_status);
end $$;
revoke all on function public.admin_inquiry_update(bigint, text, text) from public, anon;
grant execute on function public.admin_inquiry_update(bigint, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
