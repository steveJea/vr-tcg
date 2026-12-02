-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 7692130048193495360). 테섭 DB 에서는 STOP.
-- 생성: node tools/build_release_20261205.mjs ← supabase/ach_player_lv_20261202_staging.sql (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)
-- Run in the SQL Editor as one script. (#783 업적 「모험가의 길」 서버 레벨 지급 운영판)
-- 업적 「모험가의 길」(player_lv) 열기: 서버가 player_state.level 로 진행도를 계산하고, 10·30·50·80Lv 보상을 받을 수 있게 한다.
--   · 레벨은 서버 테이블 player_state.level (클라이언트 쓰기 불가, _player_add_xp 만 갱신) 에서만 읽는다. 클라이언트 값은 안 쓴다.
--   · 보상 수치는 _ach_defs() 의 기존 값 그대로 (골드 5,000/15,000/30,000/50,000 · 심연석 10/30/50/100 · 소환권 0/1/2/3). 새로 만들지 않는다.
--   · 지급은 기존 achievements_claim / achievements_claim_all 그대로: 계정 락 → _ach_claim_one(진행도 확인 + achievement_claims 중복 방지)
--     → _daily_grant(reward_claims 지급 로그 + gem_ledger + 지갑·소환권) 이 한 트랜잭션. 이미 레벨이 넘은 기존 유저는 바로 받을 수 있다.
--   · 훈련소 확장(camp_lv)·훈련 슬롯(camp_slots) 은 이미 서버 진행도 + 보류 해제 상태라 이 파일에서 바꾸지 않는다.
--   · 전투·별·MVP·탑·PvP 업적은 건드리지 않는다.
-- idempotent. 여러 번 실행해도 같은 상태가 된다. 테섭 금지(테섭은 supabase/ach_player_lv_20261202_staging.sql).
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: this file is for production htarwisgkkphutxxnuak only (staging/unknown DB refused)';
  end if;
  if to_regprocedure('public._ach_prog(uuid,text)') is null or to_regprocedure('public._ach_json(uuid)') is null
     or to_regclass('public.player_state') is null then
    raise exception 'STOP: achievements / player_state are not installed';
  end if;
end
$guard$;

-- 1) 진행도 공급자: 기존 함수를 이름만 바꿔 보관하고, player_lv 만 서버 레벨을 돌려준다. 나머지 업적은 그대로 옛 함수가 답한다.
do $mv$
begin
  if to_regprocedure('public._ach_lv_old_prog(uuid,text)') is null then
    alter function public._ach_prog(uuid,text) rename to _ach_lv_old_prog;
  end if;
end
$mv$;

create or replace function public._ach_prog(p_uid uuid, p_id text) returns int
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare v int;
begin
  if p_id = 'player_lv' then
    select level into v from public.player_state where user_id = p_uid;
    return greatest(coalesce(v, 1), 1);
  end if;
  return public._ach_lv_old_prog(p_uid, p_id);
end $$;

revoke all on function public._ach_prog(uuid,text), public._ach_lv_old_prog(uuid,text) from public, anon, authenticated;
do $acl$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function public._ach_prog(uuid,text), public._ach_lv_old_prog(uuid,text) from service_role;
  end if;
end $acl$;

-- 2) 「지급 보류」 표시 해제: _ach_json 안의 「서버가 증명할 수 있는 업적」 목록에 player_lv 를 추가한다 (목록에 없는 업적만 held=true).
do $held$
declare src text;
begin
  src := pg_get_functiondef('public._ach_json(uuid)'::regprocedure);
  if position('''player_lv''' in src) = 0 then
    if (length(src) - length(replace(src, '''gifts_sent''', ''))) / length('''gifts_sent''') <> 1 then
      raise exception 'STOP: unexpected _ach_json definition (held list not found once)';
    end if;
    execute replace(src, '''gifts_sent''', '''gifts_sent'',''player_lv''');
  end if;
end
$held$;
select 'ach player_lv enabled — production' as result;
