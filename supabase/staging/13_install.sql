-- ⚠ 테스트 전용 13/15. 운영 실행 금지. 파일 전체를 번호 순서대로 실행.
-- 대상 프로젝트: cuyqchmdcnsgzkwyclji; 운영 htarwisgkkphutxxnuak 금지.
-- 완료한 파일은 다시 실행해도 건너뜀. 중간 오류는 해당 파일만 되돌아감.
-- 실제 project_ref는 SQL Editor가 보장해서 제공하지 않음: DB 고유번호를 대조.
-- 지정 테스트 DB의 식별번호와 일치할 때만 허용. guard 삭제/SET 우회 금지.
-- docs/STAGING.md 및 supabase/staging/README.md 먼저 확인.

begin;
do $vr_project_guard$
declare
  confirmed_ref text := 'cuyqchmdcnsgzkwyclji';
  expected_db_id text := '7703759698107299042';
  actual_db_id text;
begin
  if confirmed_ref is distinct from 'cuyqchmdcnsgzkwyclji' or confirmed_ref = 'htarwisgkkphutxxnuak' then
    raise exception 'STOP: 지정한 테스트 프로젝트만 허용합니다. 운영 DB 금지.';
  end if;
  if expected_db_id !~ '^[0-9]{16,20}$' then
    raise exception 'STOP: 테스트 DB의 실제 고유번호가 아직 등록되지 않았습니다. 안내 문서를 확인하세요.';
  end if;
  select system_identifier::text into actual_db_id from pg_catalog.pg_control_system();
  if actual_db_id is distinct from expected_db_id then
    raise exception 'STOP: 현재 접속한 DB가 지정된 테스트 DB와 다릅니다. 실행 금지.';
  end if;
exception when insufficient_privilege or undefined_function then
  raise exception 'STOP: DB 식별 조회 권한/기능이 없어 안전하게 중단합니다. guard를 삭제하지 마세요.';
end $vr_project_guard$;

-- 설치 기록은 API에서 접근할 수 없는 별도 스키마에 저장.
select pg_advisory_xact_lock(20261107, 490);
create schema if not exists vr_staging_install;
revoke all on schema vr_staging_install from public, anon, authenticated;
create table if not exists vr_staging_install.parts (
  part_no integer primary key, bundle_hash text not null, part_hash text not null,
  project_ref text not null, db_id text not null, applied_at timestamptz not null default now()
);
alter table vr_staging_install.parts enable row level security;
revoke all on vr_staging_install.parts from public, anon, authenticated;
set local check_function_bodies = off;

do $vr_install_part$
begin
  if exists (select 1 from vr_staging_install.parts where bundle_hash <> '2f5099593bba008e680e907a753b32e4e0d2c180d29aaf69e6195390e88b2c15' or project_ref <> 'cuyqchmdcnsgzkwyclji' or db_id <> '7703759698107299042') then
    raise exception 'STOP: 다른 버전/DB의 설치 기록입니다. 파일을 섞지 마세요.';
  end if;
  if exists (select 1 from vr_staging_install.parts where part_no = 13) then
    if not exists (select 1 from vr_staging_install.parts where part_no = 13 and part_hash = '9666c085f2910774c7ba9f8f72b9059f1f8b987d4c5d86ab21517c7b9da43b48') then
      raise exception 'STOP: 완료한 파일과 내용이 다릅니다.';
    end if;
    raise notice '13_install.sql: 이미 완료, 변경 없이 건너뜀';
    return;
  end if;
  if (select count(*) from vr_staging_install.parts where part_no < 13) <> 12 then
    raise exception 'STOP: 앞 번호 파일을 먼저 실행하세요 (13_install.sql).';
  end if;
  -- 설치 도중에는 클라이언트가 미완성 게임 스키마에 접근하지 못함. 마지막에만 개방.
  revoke usage on schema public from public, anon, authenticated;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10135','{"class":"DARK","gender":"FEMALE","MOR":77,"cost":25,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10206','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":11,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10240','{"class":"WIND","gender":"FEMALE","MOR":72,"cost":32,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10238','{"class":"WIND","gender":"FEMALE","MOR":45,"cost":12,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10230','{"class":"WIND","gender":"FEMALE","MOR":78,"cost":22,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10227','{"class":"WIND","gender":"FEMALE","MOR":87,"cost":24,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10387','{"class":"WIND","gender":"FEMALE","MOR":25,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10281','{"class":"WIND","gender":"FEMALE","MOR":80,"cost":41,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10472','{"class":"WIND","gender":"FEMALE","MOR":78,"cost":8,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10455','{"class":"FIRE","gender":"FEMALE","MOR":80,"cost":24,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10423','{"class":"FIRE","gender":"FEMALE","MOR":21,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10456','{"class":"ICE","gender":"FEMALE","MOR":85,"cost":7,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10457','{"class":"WIND","gender":"FEMALE","MOR":83,"cost":33,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10224','{"class":"WIND","gender":"FEMALE","MOR":79,"cost":24,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10382','{"class":"WIND","gender":"FEMALE","MOR":30,"cost":6,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10393','{"class":"ICE","gender":"FEMALE","MOR":89,"cost":33,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10030','{"class":"WIND","gender":"FEMALE","MOR":72,"cost":9,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10391','{"class":"WIND","gender":"FEMALE","MOR":21,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10392','{"class":"WIND","gender":"FEMALE","MOR":88,"cost":42,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10311','{"class":"ABYSS","gender":"FEMALE","MOR":100,"cost":65,"grade":"MYTHIC RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10397','{"class":"ICE","gender":"FEMALE","MOR":88,"cost":21,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10242','{"class":"WIND","gender":"FEMALE","MOR":55,"cost":15,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10356','{"class":"ICE","gender":"FEMALE","MOR":21,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10274','{"class":"WIND","gender":"FEMALE","MOR":21,"cost":6,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10192','{"class":"FIRE","gender":"FEMALE","MOR":78,"cost":15,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10093','{"class":"WIND","gender":"FEMALE","MOR":85,"cost":8,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10312','{"class":"DARK","gender":"FEMALE","MOR":22,"cost":47,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10243','{"class":"ICE","gender":"FEMALE","MOR":40,"cost":14,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10231','{"class":"LIGHT","gender":"FEMALE","MOR":88,"cost":35,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10399','{"class":"WIND","gender":"FEMALE","MOR":90,"cost":43,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10050','{"class":"FIRE","gender":"MALE","MOR":28,"cost":9,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10073','{"class":"LIGHT","gender":"FEMALE","MOR":88,"cost":33,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10229','{"class":"FIRE","gender":"FEMALE","MOR":65,"cost":34,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10012','{"class":"WIND","gender":"FEMALE","MOR":45,"cost":12,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10219','{"class":"DARK","gender":"FEMALE","MOR":55,"cost":8,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10305','{"class":"FIRE","gender":"FEMALE","MOR":66,"cost":9,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10443','{"class":"ICE","gender":"FEMALE","MOR":75,"cost":8,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10024','{"class":"ICE","gender":"FEMALE","MOR":88,"cost":41,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10446','{"class":"FIRE","gender":"FEMALE","MOR":10,"cost":13,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10427','{"class":"FIRE","gender":"FEMALE","MOR":80,"cost":14,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10411','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":9,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10058','{"class":"FIRE","gender":"FEMALE","MOR":75,"cost":54,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10395','{"class":"WIND","gender":"FEMALE","MOR":87,"cost":15,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10213','{"class":"FIRE","gender":"FEMALE","MOR":52,"cost":44,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10175','{"class":"WIND","gender":"FEMALE","MOR":41,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10007','{"class":"WIND","gender":"FEMALE","MOR":44,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10257','{"class":"ICE","gender":"FEMALE","MOR":31,"cost":31,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10291','{"class":"DARK","gender":"FEMALE","MOR":78,"cost":54,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10326','{"class":"DARK","gender":"FEMALE","MOR":1,"cost":55,"grade":"MYTHIC RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10288','{"class":"FIRE","gender":"FEMALE","MOR":6,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10282','{"class":"ICE","gender":"FEMALE","MOR":12,"cost":11,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10405','{"class":"LIGHT","gender":"FEMALE","MOR":89,"cost":18,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10452','{"class":"ICE","gender":"FEMALE","MOR":70,"cost":34,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10370','{"class":"ICE","gender":"MALE","MOR":12,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10368','{"class":"WIND","gender":"MALE","MOR":11,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10369','{"class":"ICE","gender":"MALE","MOR":1,"cost":36,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10358','{"class":"WIND","gender":"MALE","MOR":92,"cost":55,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10351','{"class":"WIND","gender":"MALE","MOR":16,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10449','{"class":"WIND","gender":"MALE","MOR":12,"cost":6,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10422','{"class":"WIND","gender":"MALE","MOR":20,"cost":8,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10421','{"class":"WIND","gender":"MALE","MOR":9,"cost":13,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10396','{"class":"ICE","gender":"MALE","MOR":77,"cost":15,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10435','{"class":"FIRE","gender":"MALE","MOR":55,"cost":50,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10127','{"class":"LIGHT","gender":"FEMALE","MOR":80,"cost":44,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10439','{"class":"WIND","gender":"FEMALE","MOR":75,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10355','{"class":"ICE","gender":"FEMALE","MOR":78,"cost":14,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10367','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":25,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10440','{"class":"WIND","gender":"FEMALE","MOR":8,"cost":51,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10267','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":35,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10509','{"class":"WIND","gender":"FEMALE","MOR":55,"cost":33,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10511','{"class":"FIRE","gender":"FEMALE","MOR":85,"cost":42,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10512','{"class":"WIND","gender":"FEMALE","MOR":80,"cost":27,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10513','{"class":"WIND","gender":"FEMALE","MOR":80,"cost":53,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10520','{"class":"FIRE","gender":"MALE","MOR":12,"cost":18,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10521','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":44,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10522','{"class":"WIND","gender":"FEMALE","MOR":75,"cost":54,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10523','{"class":"DARK","gender":"FEMALE","MOR":80,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10524','{"class":"ICE","gender":"MALE","MOR":65,"cost":53,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10525','{"class":"FIRE","gender":"FEMALE","MOR":55,"cost":49,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10526','{"class":"FIRE","gender":"MALE","MOR":76,"cost":41,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10527','{"class":"ICE","gender":"MALE","MOR":78,"cost":46,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10528','{"class":"FIRE","gender":"MALE","MOR":65,"cost":53,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10529','{"class":"WIND","gender":"FEMALE","MOR":80,"cost":43,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10530','{"class":"WIND","gender":"MALE","MOR":68,"cost":37,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10531','{"class":"WIND","gender":"MALE","MOR":25,"cost":35,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10532','{"class":"ICE","gender":"MALE","MOR":77,"cost":35,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10533','{"class":"ICE","gender":"MALE","MOR":65,"cost":25,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10546','{"class":"ABYSS","gender":"FEMALE","MOR":50,"cost":62,"grade":"MYTHIC RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10548','{"class":"WIND","gender":"MALE","MOR":14,"cost":16,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10301','{"class":"DARK","gender":"FEMALE","MOR":75,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10210','{"class":"WIND","gender":"MALE","MOR":55,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10143','{"class":"FIRE","gender":"MALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10144','{"class":"WIND","gender":"MALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10145','{"class":"ICE","gender":"MALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10146','{"class":"FIRE","gender":"MALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10147','{"class":"WIND","gender":"MALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10148','{"class":"ICE","gender":"MALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10149','{"class":"FIRE","gender":"MALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10150','{"class":"WIND","gender":"MALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10151','{"class":"ICE","gender":"MALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10152','{"class":"FIRE","gender":"MALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10153','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10154','{"class":"ICE","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10155','{"class":"FIRE","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10156','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10157','{"class":"ICE","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10158','{"class":"FIRE","gender":"FEMALE","MOR":10,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10159','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10160','{"class":"ICE","gender":"FEMALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10161','{"class":"FIRE","gender":"FEMALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10162','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10163','{"class":"ICE","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10164','{"class":"FIRE","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10165','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10166','{"class":"DARK","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10167','{"class":"DARK","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10168','{"class":"DARK","gender":"FEMALE","MOR":10,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10082','{"class":"WIND","gender":"MALE","MOR":80,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10302','{"class":"WIND","gender":"FEMALE","MOR":10,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10196','{"class":"WIND","gender":"FEMALE","MOR":70,"cost":12,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10197','{"class":"WIND","gender":"FEMALE","MOR":70,"cost":12,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10198','{"class":"WIND","gender":"FEMALE","MOR":70,"cost":12,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10199','{"class":"WIND","gender":"FEMALE","MOR":70,"cost":16,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10116','{"class":"FIRE","gender":"FEMALE","MOR":80,"cost":35,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10335','{"class":"ABYSS","gender":"FEMALE","MOR":99,"cost":100,"grade":"MYTHIC RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10334','{"class":"VOID","gender":"FEMALE","MOR":100,"cost":185,"grade":"LEGENDARY RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10475','{"class":"DARK","gender":"MALE","MOR":10,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10476','{"class":"WIND","gender":"MALE","MOR":55,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10477','{"class":"WIND","gender":"MALE","MOR":55,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10478','{"class":"WIND","gender":"MALE","MOR":55,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10479','{"class":"ICE","gender":"MALE","MOR":55,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10480','{"class":"ICE","gender":"MALE","MOR":12,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10481','{"class":"ICE","gender":"MALE","MOR":12,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10482','{"class":"FIRE","gender":"MALE","MOR":3,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10483','{"class":"FIRE","gender":"MALE","MOR":7,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10484','{"class":"FIRE","gender":"MALE","MOR":4,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10485','{"class":"FIRE","gender":"FEMALE","MOR":24,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10486','{"class":"FIRE","gender":"FEMALE","MOR":54,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10487','{"class":"WIND","gender":"MALE","MOR":70,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10488','{"class":"ICE","gender":"MALE","MOR":3,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10489','{"class":"FIRE","gender":"MALE","MOR":13,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10490','{"class":"WIND","gender":"FEMALE","MOR":80,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10491','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10492','{"class":"LIGHT","gender":"MALE","MOR":80,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10493','{"class":"LIGHT","gender":"FEMALE","MOR":82,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10494','{"class":"WIND","gender":"MALE","MOR":21,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10495','{"class":"ICE","gender":"MALE","MOR":18,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10496','{"class":"FIRE","gender":"MALE","MOR":6,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10497','{"class":"WIND","gender":"FEMALE","MOR":33,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10498','{"class":"ICE","gender":"FEMALE","MOR":24,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10499','{"class":"FIRE","gender":"FEMALE","MOR":27,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10500','{"class":"DARK","gender":"FEMALE","MOR":0,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10501','{"class":"DARK","gender":"FEMALE","MOR":0,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10502','{"class":"DARK","gender":"FEMALE","MOR":50,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10503','{"class":"DARK","gender":"FEMALE","MOR":99,"cost":55,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10504','{"class":"LIGHT","gender":"FEMALE","MOR":99,"cost":55,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10505','{"class":"ICE","gender":"FEMALE","MOR":42,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10506','{"class":"ICE","gender":"FEMALE","MOR":23,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10507','{"class":"ICE","gender":"FEMALE","MOR":16,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10508','{"class":"FIRE","gender":"MALE","MOR":76,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10510','{"class":"FIRE","gender":"FEMALE","MOR":34,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10514','{"class":"FIRE","gender":"MALE","MOR":20,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10515','{"class":"FIRE","gender":"FEMALE","MOR":77,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10516','{"class":"ICE","gender":"FEMALE","MOR":80,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10517','{"class":"DARK","gender":"MALE","MOR":3,"cost":55,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10518','{"class":"DARK","gender":"MALE","MOR":21,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10519','{"class":"WIND","gender":"MALE","MOR":16,"cost":10,"grade":"NORMAL"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10534','{"class":"FIRE","gender":"MALE","MOR":1,"cost":45,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10535','{"class":"DARK","gender":"FEMALE","MOR":75,"cost":50,"grade":"ULTRA RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10536','{"class":"ICE","gender":"MALE","MOR":70,"cost":30,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10537','{"class":"FIRE","gender":"FEMALE","MOR":82,"cost":35,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10538','{"class":"ICE","gender":"FEMALE","MOR":82,"cost":35,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10539','{"class":"FIRE","gender":"MALE","MOR":40,"cost":28,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10540','{"class":"WIND","gender":"MALE","MOR":40,"cost":28,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10541','{"class":"FIRE","gender":"FEMALE","MOR":55,"cost":31,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10542','{"class":"WIND","gender":"FEMALE","MOR":55,"cost":32,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10543','{"class":"ICE","gender":"MALE","MOR":15,"cost":37,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10544','{"class":"FIRE","gender":"MALE","MOR":30,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10545','{"class":"FIRE","gender":"MALE","MOR":20,"cost":19,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10547','{"class":"ICE","gender":"FEMALE","MOR":60,"cost":39,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10549','{"class":"WIND","gender":"FEMALE","MOR":99,"cost":34,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10550','{"class":"ICE","gender":"MALE","MOR":75,"cost":40,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10551','{"class":"DARK","gender":"MALE","MOR":50,"cost":20,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10552','{"class":"DARK","gender":"FEMALE","MOR":50,"cost":21,"grade":"RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10553','{"class":"ICE","gender":"FEMALE","MOR":90,"cost":37,"grade":"SUPER RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10554','{"class":"WIND","gender":"FEMALE","MOR":90,"cost":35,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$insert into public.battle_card_meta_v2(id,definition) values ('10555','{"class":"DARK","gender":"FEMALE","MOR":80,"cost":31,"grade":"HIGH RARE"}') on conflict(id) do update set definition=excluded.definition;$vr_statement$;
  execute $vr_statement$-- END GENERATED PHASE2 STORY

create or replace function public._clear_enabled_v2(m text) returns boolean language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ select coalesce((select enabled from public.battle_policy_v2 where mode=case when m='tower_sweep' then 'tower' else m end),false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_access_v2(u uuid,m text,t text) returns boolean language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode=m and target=t)
 or case when m='story' then coalesce((select cleared->split_part(t,':',1) @> to_jsonb(split_part(t,':',2)::int) from public.battle_legacy_access_v2 where user_id=u),false)
 when m='tower' then coalesce((select (tower_best->>split_part(t,':',1))::int >= split_part(t,':',2)::int from public.battle_legacy_access_v2 where user_id=u),false)
 else exists(select 1 from public.arcade_tut_claims where user_id=u and stage=t::int) end
$$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_grant_v2(u uuid,rw jsonb,kind text,ref_ text) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare prior public.reward_claims; res jsonb:='{}'; k text; v jsonb; w jsonb; tk int; g jsonb;
begin
 if kind not in ('tutorial_v2','chapter_v2','star_v2','tower_v2') then raise exception 'invalid grant kind'; end if;
 for k,v in select * from jsonb_each(rw) loop
  if k not in ('gold','blood','shard','soul','gem','tickets') or jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]+$' or v::numeric>2147483647 then raise exception 'invalid reward'; end if;
 end loop;
 perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into prior from public.reward_claims where user_id=u and reward_kind=kind and source_or_period=ref_;
 if found then return prior.result; end if;
 insert into public.reward_claims(user_id,reward_kind,source_or_period,reward,rule_version) values(u,kind,ref_,rw,3);
 w:=rw-'gem'-'tickets'; if w<>'{}' then res:=res||jsonb_build_object('wallet',public._wallet_add(u,w,kind)); end if;
 if coalesce((rw->>'gem')::int,0)>0 then
  g:=public._gem_add(u,(rw->>'gem')::int,0,kind,'p2:'||ref_,jsonb_build_object('validation','plausibility-v3'));
  res:=res||jsonb_build_object('gem',g->'gem');
 end if;
 if coalesce((rw->>'tickets')::int,0)>0 then
  insert into public.story_gacha(user_id,last_draw) values(u,public._gem_day()-1) on conflict do nothing;
  update public.story_gacha set tickets=tickets+(rw->>'tickets')::int,updated_at=now() where user_id=u returning tickets into tk;
  res:=res||jsonb_build_object('tickets',tk);
 end if;
 res:=res||jsonb_build_object('gave',rw);
 update public.reward_claims set result=res where user_id=u and reward_kind=kind and source_or_period=ref_;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_session_v2(s public.battle_sessions_v2) returns jsonb language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('ok',true,'session',s.id,'mode',s.mode,'target',s.target,'seed',s.seed,
 'rule_version',3,'validation','plausibility-v3','issued_at',s.issued_at,'expires_at',s.expires_at,
 'status',s.status,'min_seconds',(s.snapshot->>'min_seconds')::numeric,'snapshot',s.snapshot,
 'data',case when s.mode='story' then (select data from public.story_progress where user_id=s.user_id) else null end)
$$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_close_v2(s public.battle_sessions_v2,st text) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare d jsonb;
begin
 if s.status<>'issued' then return; end if;
 if s.mode='story' then
  d:=public._story_lock(s.user_id);
  if d->'battle'->>'session'=s.id::text then perform public._phase2_old_story_abort_phase(); end if;
 end if;
 update public.battle_sessions_v2 set status=st,finished_at=clock_timestamp() where id=s.id and status='issued';
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_session_start_v2(p_mode text,p_target text,p_party jsonb,p_request uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s public.battle_sessions_v2; old public.battle_sessions_v2; cfg jsonb; d jsonb; variant_ text;
 ch int; ph int; fl int; tw text; r public.tower_progress; cards jsonb:='[]'; o jsonb; x text; cid text; ids text[]:='{}';
 forced jsonb; allowed jsonb; pp jsonb; v text; snap jsonb; cost int:=0; mana_ int; seed_ int; min_ numeric; lv int; max_ int;
begin
 if u is null then raise exception 'login required'; end if;
 if p_mode is null or not public._clear_enabled_v2(p_mode) then raise exception 'reward verification pending'; end if;
 if p_target is null or length(p_target)>40 or p_request is null or jsonb_typeof(p_party) is distinct from 'array'
 or jsonb_array_length(p_party)>10 or octet_length(p_party::text)>2048
 or exists(select 1 from jsonb_array_elements(p_party) a where jsonb_typeof(a)<>'string') then raise exception 'invalid battle request'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text));
 perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into s from public.battle_sessions_v2 where user_id=u and request_id=p_request for update;
 if found then
  if s.mode<>p_mode or s.target<>p_target or s.party<>p_party then raise exception 'request conflict'; end if;
  if s.status='issued' and s.expires_at<=clock_timestamp() then perform public._clear_close_v2(s,'expired'); select * into s from public.battle_sessions_v2 where id=s.id; end if;
  return public._clear_session_v2(s);
 end if;
 if (select count(*) from public.battle_sessions_v2 where user_id=u and issued_at >= (public._gem_day()::timestamp at time zone 'Asia/Seoul'))>=500 then raise exception 'session issuance limit'; end if;
 insert into public.battle_legacy_access_v2(user_id) values(u) on conflict do nothing;
 -- Starting a different battle replaces/refunds an unfinished story battle exactly
 -- as before; the old token becomes unusable. Reissued stage keeps the same seed.
 for old in select * from public.battle_sessions_v2 where user_id=u and status='issued' for update loop
  perform public._clear_close_v2(old,case when old.expires_at<=clock_timestamp() then 'expired' else 'aborted' end);
 end loop;
 d:=public._story_lock(u); lv:=(public._player_sync(u)).level;
 if p_mode='tutorial' then
  if p_target!~'^[1-3]$' or p_party<>'[]' then raise exception 'invalid tutorial stage or party'; end if;
  ph:=p_target::int;
  if ph>1 and not public._clear_access_v2(u,'tutorial',(ph-1)::text) then raise exception 'previous tutorial first'; end if;
  select definition into cfg from public.battle_tutorial_defs_v2 where stage=ph;
  min_:=3;
 elsif p_mode='story' then
  if p_target!~'^(0|[1-9][0-9]?):[1-9][0-9]?$' then raise exception 'invalid story target'; end if;
  ch:=split_part(p_target,':',1)::int; ph:=split_part(p_target,':',2)::int;
  select definition into cfg from public.battle_story_defs_v2 where chapter=ch and phase=ph and variant='';
  if cfg is null then raise exception 'invalid phase'; end if;
  variant_:=case cfg->>'variantKind' when 'starter' then d->>'starter' when 'route' then d->'routes'->>ch::text else '' end;
  if coalesce(variant_,'')<>'' then select definition into cfg from public.battle_story_defs_v2 where chapter=ch and phase=ph and variant=variant_; end if;
  if cfg is null then raise exception 'invalid story variant'; end if;
  if exists(select 1 from public.story_phase_config c where (c.chapter<ch or(c.chapter=ch and c.phase<ph)) and (c.chapter<>0 or ch=0)
   and not public._clear_access_v2(u,'story',c.chapter::text||':'||c.phase::text)) then raise exception 'phase locked'; end if;
  if cfg->>'variantKind' in ('starter','route') and coalesce(variant_,'')='' then raise exception 'story variant required'; end if;
  pp:=coalesce(cfg->'party','{}'); forced:=coalesce(pp->'forced','[]');
  allowed:=forced||coalesce(pp->'guests','[]')||coalesce(cfg->'loan','[]')||coalesce(cfg->'reserve','[]');
  min_:=public._story_min_battle_secs();
  max_:=case when coalesce((cfg->>'tutorial')::boolean,false) and not coalesce((cfg->>'pool')::boolean,false) then 5 else 10 end;
  if coalesce((pp->>'solo')::boolean,false) then max_:=greatest(1,jsonb_array_length(forced)); end if;
  max_:=least(max_,coalesce((pp->>'max')::int,max_));
  if jsonb_array_length(p_party) not between 1 and max_ then raise exception 'party size'; end if;
 else
  if p_target!~'^(normal|wind|ice|fire|light|dark):[1-9][0-9]{0,2}$' then raise exception 'invalid tower target'; end if;
  tw:=split_part(p_target,':',1); fl:=split_part(p_target,':',2)::int;
  r:=public._tower_row(u,tw); perform public._tower_gate(u,tw,r);
  if fl>public._tower_max_floor(tw) or (fl>1 and not public._clear_access_v2(u,'tower',tw||':'||(fl-1)::text)) then raise exception 'floor locked'; end if;
  if p_mode='tower_sweep' and (fl%10=0 or fl<>r.best_floor+1) then raise exception 'boss floor or stale sweep'; end if;
  if jsonb_array_length(p_party) not between 1 and 5 then raise exception 'party size'; end if;
  cfg:=jsonb_build_object('tower',tw,'floor',fl); min_:=case when p_mode='tower_sweep' then public._quest_sweep_secs() else public._quest_min_secs() end;
 end if;
 if p_mode<>'tutorial' then
  for x in select jsonb_array_elements_text(p_party) loop
   o:=null;
   if x like 'guest:lend:%' then
    select jsonb_build_object('uid',x,'id',card_id,'guest',true,'level',snap->'level','loan',snap) into o from public.guild_loans
     where borrower=u and id::text=substr(x,12) and expires_at>now();
   elsif x like 'guest:%' then
    cid:=substr(x,7);
    if p_mode<>'story' or not allowed @> to_jsonb(cid) then raise exception 'guest not allowed'; end if;
    o:=jsonb_build_object('uid',x,'id',cid,'guest',true,'level',coalesce((pp->'fixedLevel'->>cid)::int,case when not forced @> to_jsonb(cid) then (cfg->'loanLevel'->>cid)::int end,(pp->'levels'->>cid)::int,lv));
   else o:=public._pvp_snap(u,jsonb_build_array(x),'open')->'cards'->0;
   end if;
   if o is null then raise exception 'card not owned or loan expired'; end if;
   cid:=o->>'id';
   -- story floorLv (js/story.js partyOf): an owned forced/loan card below the sheet level fights at the sheet level
   -- for this battle only (saved level untouched). The v7 replay must see the same level or it reads 'tampered'.
   if p_mode='story' and not coalesce((o->>'guest')::boolean,false) then
    v:=case when forced @> to_jsonb(cid) then case when pp->'fixedLevel' ? cid then null else pp->'levels'->>cid end
     when coalesce(cfg->'loan','[]') @> to_jsonb(cid) and not coalesce(pp->'guests','[]') @> to_jsonb(cid) then coalesce(cfg->'loanLevel'->>cid,pp->'levels'->>cid) end;
    if v ~ '^[0-9]{1,3}$' and coalesce((o->>'level')::int,1) < least(100,greatest(1,v::int)) then o:=jsonb_set(o,'{level}',to_jsonb(least(100,greatest(1,v::int)))); end if;
   end if;
   if p_mode='story' and not forced @> to_jsonb(cid) and not coalesce(pp->'guests','[]') @> to_jsonb(cid) then
    if coalesce((pp->>'solo')::boolean,false) or coalesce((pp->>'noExtra')::boolean,false) or coalesce(pp->'exclude','[]') @> to_jsonb(cid)
      or (pp ? 'only' and not pp->'only' @> to_jsonb(cid)) then raise exception 'party restriction'; end if;
    select definition into snap from public.battle_card_meta_v2 where id=cid;
    if (coalesce((pp->>'noMale')::boolean,false) and snap->>'gender'='MALE')
      or (coalesce((pp->>'noFemale')::boolean,false) and snap->>'gender'='FEMALE')
      or (pp ? 'maxMor' and (snap->>'MOR')::numeric > (pp->>'maxMor')::numeric)
      or (pp ? 'costBelow' and (snap->>'cost')::numeric >= (pp->>'costBelow')::numeric)
      or (pp ? 'onlyClass' and snap->>'class'<>pp->>'onlyClass')
      or coalesce(pp->'banClass','[]') @> to_jsonb(snap->>'class')
      or (pp ? 'maxGrade' and array_position(array['NORMAL','RARE','HIGH RARE','SUPER RARE','ULTRA RARE','MYTHIC RARE','LEGENDARY RARE'],snap->>'grade') > array_position(array['NORMAL','RARE','HIGH RARE','SUPER RARE','ULTRA RARE','MYTHIC RARE','LEGENDARY RARE'],pp->>'maxGrade'))
      then raise exception 'party restriction'; end if;
   end if;
   if cid=any(ids) then raise exception 'duplicate card'; end if;
   ids:=ids||cid; cards:=cards||jsonb_build_array(o);
   if p_mode like 'tower%' and tw<>'normal' and not exists(select 1 from public.battle_card_meta_v2 where id=cid and definition->>'class'=upper(tw)) then raise exception 'tower element'; end if;
  end loop;
  if p_mode='story' then
   for v in select jsonb_array_elements_text(forced) loop if not v=any(ids) then raise exception 'required card missing'; end if; end loop;
   -- Reserve cards are server-defined participants, never arbitrary XP targets.
   for v in select jsonb_array_elements_text(coalesce(cfg->'reserve','[]')) loop
    select o0 into o from jsonb_array_elements(public._story_owned(d)) o0 where o0->>'id'=v order by (o0->>'uid'=d->>'leader') desc nulls last,coalesce((o0->>'ex')::int,0) desc,coalesce((o0->>'level')::int,1) desc limit 1;
    if o is not null and not v=any(ids) then cards:=cards||jsonb_build_array(public._pvp_snap(u,jsonb_build_array(o->>'uid'),'open')->'cards'->0); end if;
   end loop;
   d:=public._phase2_old_story_start_phase(ch,ph); cost:=coalesce((d->'battle'->>'stamina')::int,0);
   if not coalesce((cfg->>'tutorial')::boolean,false) or coalesce((cfg->>'pool')::boolean,false) then
    mana_:=coalesce((cfg->>'mana')::int,80+15*ch+2*lv+case when cfg->>'type'='boss' then 40 else 0 end+coalesce((cfg->>'manaBonus')::int,0));
   end if;
  end if;
 end if;
 insert into public.battle_session_seeds_v2(user_id,mode,target,seed) values(u,p_mode,p_target,1+floor(random()*2147483646)::int) on conflict do nothing;
 select seed into seed_ from public.battle_session_seeds_v2 where user_id=u and mode=p_mode and target=p_target and rule_version=3;
 snap:=jsonb_build_object('stage',cfg,'cards',cards,'player_level',lv,'starter',d->'starter','leader',d->'leader','cost',cost,'mana',mana_,'min_seconds',min_);
 insert into public.battle_sessions_v2(user_id,request_id,mode,target,party,seed,snapshot) values(u,p_request,p_mode,p_target,p_party,seed_,snap) returning * into s;
 if p_mode='story' then perform public._story_save(u,jsonb_set(d,'{battle,session}',to_jsonb(s.id::text))); end if;
 if p_mode like 'tower%' then insert into public.battle_events_v2(session_id,user_id,mode,win,skills,day,week) values(s.id,u,'tower',false,0,public._gem_day(),public._weekly_week()); end if;
 return public._clear_session_v2(s);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_tut_status() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); begin
 if u is null then raise exception 'login required'; end if;
 return jsonb_build_object('ok',true,'reward_held',not public._clear_enabled_v2('tutorial'),
 'claimed',coalesce((select jsonb_agg(stage order by stage) from public.arcade_tut_claims where user_id=u),'[]'),
 'completed',coalesce((select jsonb_agg(target::int order by target::int) from public.battle_clear_receipts_v2 where user_id=u and mode='tutorial'),'[]'),
 'rewards',jsonb_build_object('1',public._arcade_tut_rw(1),'2',public._arcade_tut_rw(2),'3',public._arcade_tut_rw(3)));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.arcade_tut_claim(p_stage int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); rw jsonb:=public._arcade_tut_rw(p_stage); r jsonb; k text; n int;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if rw is null then raise exception 'invalid tutorial stage'; end if;
 k:=rw->>'kind'; n:=(rw->>'n')::int;
 if exists(select 1 from public.arcade_tut_claims where user_id=u and stage=p_stage) then return jsonb_build_object('ok',true,'already',true,'stage',p_stage,'kind',k); end if;
 if not public._clear_enabled_v2('tutorial') then raise exception 'reward verification pending'; end if;
 if not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='tutorial' and target=p_stage::text) then raise exception 'verified tutorial session required'; end if;
 r:=public._clear_grant_v2(u,jsonb_build_object(k,n),'tutorial_v2','arcade_tut:'||p_stage);
 insert into public.arcade_tut_claims(user_id,stage,tickets,kind) values(u,p_stage,n,k);
 return r||jsonb_build_object('ok',true,'kind',k,'stage',p_stage,'gave',n);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._story_ticket_sync(uid uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare ch int; got int[]; added int:=0; chapters jsonb:='[]'; rw jsonb; r jsonb; tk int;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||uid::text));
 insert into public.story_gacha(user_id,last_draw) values(uid,public._gem_day()-1) on conflict do nothing;
 select ticket_chapters into got from public.story_gacha where user_id=uid for update;
 if public._clear_enabled_v2('story') then
 for ch in select chapter from public.story_phase_config c group by chapter having bool_and(exists(
  select 1 from public.battle_clear_receipts_v2 v where v.user_id=uid and v.mode='story' and v.target=c.chapter::text||':'||c.phase::text)) order by chapter loop
  if exists(select 1 from public.reward_claims where user_id=uid and reward_kind='chapter_v2' and source_or_period='chapter:'||ch) then continue; end if;
  rw:=jsonb_build_object('tickets',case when ch=any(got) then 0 else 10 end,'gem',case when exists(
   select 1 from public.gem_ledger where user_id=uid and ref='chapter:'||ch) then 0 else public._gem_chapter_reward() end);
  r:=public._clear_grant_v2(uid,rw,'chapter_v2','chapter:'||ch);
  if not ch=any(got) then got:=got||ch; end if;
  added:=added+(rw->>'tickets')::int; chapters:=chapters||to_jsonb(ch);
 end loop; end if;
 update public.story_gacha set ticket_chapters=got where user_id=uid returning tickets into tk;
 return jsonb_build_object('tickets',tk,'added',added,'chapters',chapters,'reward_held',not public._clear_enabled_v2('story'));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_session_finish_v2(p_session uuid,p_report jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s public.battle_sessions_v2; cfg jsonb; d jsonb; res jsonb:='{}'; x jsonb; o jsonb; stats jsonb:='[]';
 tr int; mt int; skills_ int; cap_ int; win_ boolean; clear_ boolean; reason_ text; ch int; ph int; stars_ int:=0; mana_ int; maxmana int;
 kills_ int; blocks_ int; ksum int:=0; bsum int:=0; seen text[]:='{}'; uid_ text; tw text; fl int; tp public.tower_progress;
 first_ boolean; rw jsonb; cur jsonb; pay jsonb:='{}'; baseline int; key_ text; daily_n int;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into s from public.battle_sessions_v2 where id=p_session and user_id=u for update;
 if not found then raise exception 'battle session not found'; end if;
 if s.status='settled' then if s.submission is distinct from p_report then raise exception 'submission conflict'; end if; return s.settlement; end if;
 if s.status<>'issued' then raise exception 'battle session closed'; end if;
 if s.expires_at<=clock_timestamp() then perform public._clear_close_v2(s,'expired'); return jsonb_build_object('ok',false,'session',s.id,'status','expired','reward_held',true); end if;
 if not public._clear_enabled_v2(s.mode) then raise exception 'reward verification pending'; end if;
 if clock_timestamp()-s.issued_at < make_interval(secs=>(s.snapshot->>'min_seconds')::double precision) then raise exception 'too fast'; end if;
 if jsonb_typeof(p_report) is distinct from 'object' or octet_length(p_report::text)>32768 or exists(select 1 from jsonb_object_keys(p_report) k where k not in ('win','reason','turns','my_turns','mana','skills','cards'))
 or jsonb_typeof(p_report->'win') is distinct from 'boolean' then raise exception 'invalid report'; end if;
 foreach key_ in array array['turns','my_turns','skills'] loop
  if jsonb_typeof(p_report->key_) is distinct from 'number' or p_report->>key_ !~ '^[0-9]{1,4}$' then raise exception 'invalid stats'; end if;
 end loop;
 tr:=(p_report->>'turns')::int; mt:=(p_report->>'my_turns')::int; skills_:=(p_report->>'skills')::int;
 cfg:=s.snapshot->'stage'; win_:=(p_report->>'win')::boolean; reason_:=coalesce(p_report->>'reason','');
 cap_:=case when s.mode='tutorial' then 400 else coalesce((cfg->'rules'->>'maxTurns')::int,40) end;
 if (mt=0 and skills_>0) or tr>cap_ or mt>ceil(tr/2.0)::int or mt<greatest(0,floor(tr/2.0)::int-1) or mt>tr or skills_>least(2000,(mt+1)*greatest(1,jsonb_array_length(s.snapshot->'cards'))*5+20)
 or (win_ and reason_='giveup') or length(reason_)>40 then raise exception 'implausible turns or skills'; end if;
 -- Field-entry passives can legitimately win story/manual tower before turn 1.
 if s.mode in ('tower_sweep','tutorial') and win_ and tr<1 then raise exception 'implausible zero-turn win'; end if;
 if reason_ not in ('ko','wipe','survive','timeout','giveup','mustlive','mustsummon','hp','cards','draw','mustkill')
 or (win_ and reason_ in ('timeout','giveup','mustlive','mustsummon','draw'))
 or (reason_='mustkill' and (not win_ or jsonb_typeof(cfg->'rules'->'mustKill') is distinct from 'array' or cfg->'rules'->'mustKill'='[]'::jsonb))
 or (reason_='survive' and (not win_ or cfg->'rules'->>'survive' is null or tr<2*(cfg->'rules'->>'survive')::int)) then raise exception 'implausible end reason'; end if;
 if (select count(*) from public.battle_events_v2 where user_id=u and day=public._gem_day() and session_id<>s.id)>=500 then raise exception 'completion rate limit'; end if;
 clear_:=win_ or (s.mode='story' and coalesce((cfg->>'loseClears')::boolean,false) and reason_ not in ('giveup',''));
 if s.mode='story' then
  ch:=split_part(s.target,':',1)::int; ph:=split_part(s.target,':',2)::int;
  d:=public._story_lock(u);
  if d->'battle'->>'session' is distinct from s.id::text then raise exception 'battle not started'; end if;
  if clear_ then
   if jsonb_typeof(p_report->'cards') is distinct from 'array' or jsonb_array_length(p_report->'cards')>30 then raise exception 'invalid card stats'; end if;
   select enemy_count into cap_ from public.story_phase_config where chapter=ch and phase=ph;
   for x in select * from jsonb_array_elements(p_report->'cards') loop
    uid_:=x->>'uid';
    if uid_ is null or uid_=any(seen) then raise exception 'duplicate or missing participant'; end if;
    seen:=seen||uid_; select c into o from jsonb_array_elements(s.snapshot->'cards') c where c->>'uid'=uid_ and not coalesce((c->>'guest')::boolean,false);
    if o is null then raise exception 'unselected XP participant'; end if;
    if jsonb_typeof(x->'kills') is distinct from 'number' or x->>'kills' !~ '^[0-9]{1,3}$' or jsonb_typeof(x->'blocks') is distinct from 'number' or x->>'blocks' !~ '^[0-9]{1,3}$' then raise exception 'invalid card stats'; end if;
    kills_:=(x->>'kills')::int; blocks_:=(x->>'blocks')::int;
    if kills_>200 or blocks_>200 then raise exception 'implausible card stats'; end if;
    kills_:=least(kills_,greatest(0,cap_-ksum)); ksum:=ksum+kills_;
    blocks_:=least(blocks_,3,greatest(0,cap_*2-bsum)); bsum:=bsum+blocks_;
    stats:=stats||jsonb_build_object('uid',uid_,'kills',kills_,'blocks',blocks_);
   end loop;
   maxmana:=(s.snapshot->>'mana')::int;
   if maxmana is not null then
    if jsonb_typeof(p_report->'mana') is distinct from 'number' or p_report->>'mana' !~ '^[0-9]{1,5}$' then raise exception 'invalid mana'; end if;
    mana_:=(p_report->>'mana')::int; if mana_>maxmana then raise exception 'implausible mana'; end if;
    stars_:=1+case when mt<=coalesce((cfg->>'starTurns')::int,10) then 1 else 0 end+case when mana_>=ceil(maxmana*coalesce((cfg->>'starMana')::numeric,0.3)) then 1 else 0 end;
   end if;
   if coalesce((cfg->>'loseClears')::boolean,false) then stars_:=3; end if;
   res:=public._phase2_old_story_complete_phase(ch,ph,stats);
   insert into public.battle_clear_receipts_v2(user_id,mode,target,session_id,stars) values(u,'story',s.target,s.id,stars_)
    on conflict(user_id,mode,target) do update set stars=greatest(battle_clear_receipts_v2.stars,excluded.stars);
   d:=res->'data';
   if stars_>0 then
    if jsonb_typeof(d->'stars') is distinct from 'object' then d:=jsonb_set(d,'{stars}','{}'); end if;
    if jsonb_typeof(d->'stars'->ch::text) is distinct from 'object' then d:=jsonb_set(d,array['stars',ch::text],'{}'); end if;
    d:=jsonb_set(d,array['stars',ch::text,ph::text],to_jsonb(greatest(stars_,coalesce((d->'stars'->ch::text->>ph::text)::int,0))));
    d:=public._story_save(u,d); res:=res||jsonb_build_object('data',d);
   end if;
   if res->>'reward_id' is not null then
    insert into public.battle_acquisitions_v2(session_id,user_id,card_id) values(s.id,u,res->>'reward_id');
    insert into public.gallery(user_id,card_id,count,mvp_count) values(u,res->>'reward_id',0,0) on conflict do nothing;
   end if;
   res:=res||jsonb_build_object('stars',stars_,'chapter_reward',public._story_ticket_sync(u));
  else
   res:=public._phase2_old_story_abort_phase(); res:=jsonb_build_object('player',res,'win',false);
  end if;
 elsif s.mode='tutorial' then
  if clear_ then
   insert into public.battle_clear_receipts_v2(user_id,mode,target,session_id) values(u,'tutorial',s.target,s.id) on conflict do nothing;
   res:=public.arcade_tut_claim(s.target::int);
  end if;
 else
  tw:=split_part(s.target,':',1); fl:=split_part(s.target,':',2)::int; tp:=public._tower_row(u,tw);
  if clear_ then
   if tp.day_floors>=public._tower_daily(tw) then raise exception 'daily limit'; end if;
   if fl>1 and not public._clear_access_v2(u,'tower',tw||':'||(fl-1)::text) then raise exception 'floor locked'; end if;
   baseline:=coalesce((select (tower_paid->>tw)::int from public.battle_legacy_access_v2 where user_id=u),0);
   first_:=fl>baseline and not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='tower' and target=s.target);
   rw:=case when first_ then public._tower_reward(tw,fl) else '{}'::jsonb end;
   cur:=case when first_ then public._tower_currency(tw,fl) else '{}'::jsonb end;
   if first_ then pay:=public._clear_grant_v2(u,rw||cur,'tower_v2','tower:'||s.target); end if;
   insert into public.battle_clear_receipts_v2(user_id,mode,target,session_id) values(u,'tower',s.target,s.id) on conflict do nothing;
   update public.tower_progress set battle=null,clears=clears+1,day_floors=day_floors+1,best_floor=greatest(best_floor,fl),
    paid_floor=case when first_ then greatest(paid_floor,fl) else paid_floor end,
    rewards=(select jsonb_object_agg(k,coalesce((rewards->>k)::int,0)+coalesce((rw->>k)::int,0)+coalesce((cur->>k)::int,0)) from unnest(array['tickets','gold','blood','shard','soul']) k),updated_at=now()
    where user_id=u and tower=tw;
   res:=jsonb_build_object('tower',tw,'floor',fl,'best_floor',greatest(tp.best_floor,fl),'first',first_,'paid',first_,'reward',rw,'currency',cur,'tickets',pay->'tickets','today',tp.day_floors+1,'daily',public._tower_daily(tw));
  end if;
 end if;
 if s.mode<>'tutorial' then insert into public.battle_events_v2(session_id,user_id,mode,win,skills,day,week)
  values(s.id,u,case when s.mode='tower_sweep' then 'tower' else s.mode end,win_,skills_,public._gem_day(),public._weekly_week())
 on conflict(session_id) do update set win=excluded.win,skills=excluded.skills; end if;
 res:=res||jsonb_build_object('ok',true,'session',s.id,'status','settled','win',win_,'cleared',clear_,'reward_held',false,'validation','plausibility-v3');
 update public.battle_sessions_v2 set status='settled',submission=p_report,settlement=res,finished_at=clock_timestamp() where id=s.id;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_session_status_v2(p_session uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare s public.battle_sessions_v2; begin
 if auth.uid() is null then raise exception 'login required'; end if;
 select * into s from public.battle_sessions_v2 where id=p_session and user_id=auth.uid();
 if not found then raise exception 'battle session not found'; end if;
 return public._clear_session_v2(s)||jsonb_build_object('settlement',s.settlement);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.battle_session_abort_v2(p_session uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s public.battle_sessions_v2; begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into s from public.battle_sessions_v2 where id=p_session and user_id=u for update;
 if not found then raise exception 'battle session not found'; end if;
 perform public._clear_close_v2(s,'aborted');
 select * into s from public.battle_sessions_v2 where id=p_session;
 return public._clear_session_v2(s)||jsonb_build_object('player',case when s.mode='story' then public._player_json(u) else null end);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_mission_prog_v2(u uuid,k text,w boolean) returns int language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select coalesce(case k when 'skill' then sum(skills) else count(*) end,0)::int from public.battle_events_v2
 where user_id=u and (case when w then week=public._weekly_week() else day=public._gem_day() end)
 and case k when 'win' then win when 'story' then mode='story' and win when 'tower' then mode='tower' when 'skill' then true else false end
$$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_missions_json_v2(u uuid,w boolean) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare defs jsonb:=case when w then public._weekly_defs() else public._daily_defs() end; period_ date:=case when w then public._weekly_week() else public._gem_day() end;
 claimed_ jsonb; missions jsonb:='[]'; m jsonb; n int; done_ int:=0; a public.daily_attend; res jsonb;
begin
 if w then select claimed into claimed_ from public.weekly_progress where user_id=u and week=period_;
 else select claimed into claimed_ from public.daily_progress where user_id=u and day=period_; end if;
 claimed_:=coalesce(claimed_,'[]');
 for m in select * from jsonb_array_elements(defs) loop
  n:=public._clear_mission_prog_v2(u,m->>'key',w); if n>=(m->>'goal')::int then done_:=done_+1; end if;
  missions:=missions||jsonb_build_array(m||jsonb_build_object('prog',least(n,(m->>'goal')::int),'held',m->>'key'='arcade','claimed',claimed_ ? (m->>'key')));
 end loop;
 res:=jsonb_build_object('ok',true,'reward_held',false,'missions',missions,'next_reset',((period_+case when w then 7 else 1 end)::timestamp at time zone 'Asia/Seoul'),
 'all',jsonb_build_object('reward',case when w then public._weekly_all_reward() else public._daily_all_reward() end,'done',done_,'goal',jsonb_array_length(defs),'claimed',claimed_ ? 'all','held',true));
 if w then return res||jsonb_build_object('week',period_); end if;
 select * into a from public.daily_attend where user_id=u;
 return res||jsonb_build_object('day',period_,'attend',jsonb_build_object('rewards',public._attend_defs(),'step',case when coalesce(a.step,0)>=7 and a.last_day<period_ then 0 else coalesce(a.step,0) end,'today',a.last_day=period_,'total',coalesce(a.total,0)));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._daily_json(p_uid uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_missions_json_v2(p_uid,false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._weekly_json(p_uid uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_missions_json_v2(p_uid,true) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_mission_claim_v2(k text,w boolean) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); period_ date:=case when w then public._weekly_week() else public._gem_day() end; m jsonb; claimed_ jsonb; res jsonb;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if k in ('arcade','all') then raise exception 'reward verification pending'; end if;
 select x into m from jsonb_array_elements(case when w then public._weekly_defs() else public._daily_defs() end) x where x->>'key'=k;
 if m is null then raise exception 'invalid mission'; end if;
 if public._clear_mission_prog_v2(u,k,w)<(m->>'goal')::int then raise exception 'not done'; end if;
 if w then
  insert into public.weekly_progress(user_id,week) values(u,period_) on conflict do nothing;
  select claimed into claimed_ from public.weekly_progress where user_id=u and week=period_ for update;
 else
  insert into public.daily_progress(user_id,day) values(u,period_) on conflict do nothing;
  select claimed into claimed_ from public.daily_progress where user_id=u and day=period_ for update;
 end if;
 if claimed_ ? k then raise exception 'already claimed'; end if;
 if w then update public.weekly_progress set claimed=claimed||to_jsonb(k) where user_id=u and week=period_;
 else update public.daily_progress set claimed=claimed||to_jsonb(k) where user_id=u and day=period_; end if;
 res:=public._daily_grant(u,m->'reward',case when w then 'weekly' else 'daily' end,(case when w then 'weekly:' else 'daily:' end)||period_||':'||k);
 return public._clear_missions_json_v2(u,w)||res||jsonb_build_object('got',m->'reward');
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.daily_claim(p_key text) returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_mission_claim_v2(p_key,false) $$;$vr_statement$;
  execute $vr_statement$create or replace function public.weekly_claim(p_key text) returns jsonb language sql security definer set search_path=pg_catalog,public,pg_temp as $$ select public._clear_mission_claim_v2(p_key,true) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._star_chapter(d jsonb,p_chapter int) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare mx int; tot int; got jsonb:=coalesce(d->'starClaims'->p_chapter::text,'[]'); ms jsonb:='[]'; m jsonb; need_ int;
begin
 select 3*count(*) into mx from public.story_phase_config where chapter=p_chapter and (p_chapter>=1 or phase=4);
 select coalesce(sum(v.stars),0)::int into tot from public.battle_clear_receipts_v2 v join public.story_phase_config c
  on v.target=c.chapter::text||':'||c.phase::text where v.user_id=auth.uid() and v.mode='story' and c.chapter=p_chapter and (p_chapter>=1 or c.phase=4);
 for m in select * from jsonb_array_elements(public._star_milestones()) loop
  need_:=coalesce((m->>'need')::int,mx);
  if mx=0 or need_>mx or (m->>'key'<>'all' and need_>=mx) then continue; end if;
  ms:=ms||jsonb_build_array(m||jsonb_build_object('need',need_,'claimed',got @> to_jsonb(m->>'key'),'ready',tot>=need_ and public._clear_enabled_v2('story'),'held',not public._clear_enabled_v2('story')));
 end loop;
 return jsonb_build_object('chapter',p_chapter,'total',tot,'max',mx,'milestones',ms);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.story_star_claim(p_chapter int,p_key text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); d jsonb; m jsonb; st jsonb; res jsonb;
begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if not public._clear_enabled_v2('story') then raise exception 'reward verification pending'; end if;
 d:=public._story_lock(u); st:=public._star_chapter(d,p_chapter);
 select x into m from jsonb_array_elements(st->'milestones') x where x->>'key'=p_key;
 if m is null then raise exception 'invalid milestone'; end if;
 if (m->>'claimed')::boolean then raise exception 'already claimed'; end if;
 if not (m->>'ready')::boolean then raise exception 'not enough stars'; end if;
 res:=public._clear_grant_v2(u,jsonb_build_object('tickets',(m->>'tickets')::int,'gold',(m->>'gold')::int),'star_v2','star:'||p_chapter||':'||p_key);
 if jsonb_typeof(d->'starClaims') is distinct from 'object' then d:=jsonb_set(d,'{starClaims}','{}'); end if;
 d:=public._story_save(u,jsonb_set(d,array['starClaims',p_chapter::text],coalesce(d->'starClaims'->p_chapter::text,'[]')||to_jsonb(p_key)));
 return res||jsonb_build_object('ok',true,'status',public._star_chapter(d,p_chapter));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._gallery_have(p_uid uuid) returns int language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select count(*)::int from public.reward_card_catalog c where c.card_id in(
 select card_id from public.verified_game_events where user_id=p_uid and event_kind='card_acquired'
 union select card_id from public.battle_acquisitions_v2 where user_id=p_uid)
$$;$vr_statement$;
  execute $vr_statement$create or replace function public._ach_prog(p_uid uuid,p_id text) returns int language plpgsql stable security definer set search_path=pg_catalog,public,pg_temp as $$
declare n int; begin
 case p_id when 'story_ch' then select count(*)::int into n from public.reward_claims where user_id=p_uid and reward_kind='chapter_v2';
 when 'story_stars' then select sum(stars)::int into n from public.battle_clear_receipts_v2 where user_id=p_uid and mode='story';
 when 'skill_uses' then select sum(skills)::int into n from public.battle_events_v2 where user_id=p_uid;
 when 'tower_normal' then select max(split_part(target,':',2)::int) into n from public.battle_clear_receipts_v2 where user_id=p_uid and mode='tower' and target like 'normal:%';
 when 'tower_elem' then select max(split_part(target,':',2)::int) into n from public.battle_clear_receipts_v2 where user_id=p_uid and mode='tower' and split_part(target,':',1) in ('wind','ice','fire');
 when 'tower_light' then select max(split_part(target,':',2)::int) into n from public.battle_clear_receipts_v2 where user_id=p_uid and mode='tower' and split_part(target,':',1) in ('light','dark');
 else return public._phase2_old_ach_prog(p_uid,p_id); end case;
 return coalesce(n,0);
end $$;$vr_statement$;
  execute $vr_statement$do $$ declare src text; begin
 src:=pg_get_functiondef('public._ach_json(uuid)'::regprocedure);
 execute replace(src,'''gifts_sent'')','''gifts_sent'',''story_ch'',''story_stars'',''tower_normal'',''tower_elem'',''tower_light'',''skill_uses'')');
end $$;$vr_statement$;
  execute $vr_statement$-- Show held legacy floors so honest players can select and replay them for settlement.
create or replace function public.tower_status() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); lv int; out_ jsonb:='{}'; tw text; r public.tower_progress; today_ date:=public._tower_today(); paid_ int; pending_ jsonb;
begin
 if u is null then raise exception 'login required'; end if;
 select level into lv from public.player_state where user_id=u;
 foreach tw in array array['normal','wind','ice','fire','light','dark'] loop
  select * into r from public.tower_progress where user_id=u and tower=tw;
  select coalesce((tower_paid->>tw)::int,0) into paid_ from public.battle_legacy_access_v2 where user_id=u;
  select coalesce(jsonb_agg(f order by f),'[]') into pending_ from generate_series(coalesce(paid_,0)+1,coalesce(r.best_floor,0)) f
   where not exists(select 1 from public.battle_clear_receipts_v2 v where v.user_id=u and v.mode='tower' and v.target=tw||':'||f::text);
  out_:=out_||jsonb_build_object(tw,jsonb_build_object('best_floor',coalesce(r.best_floor,0),'paid_floor',coalesce(r.paid_floor,0),'max_floor',public._tower_max_floor(tw),
   'clears',coalesce(r.clears,0),'rewards',coalesce(r.rewards,'{}'),'unpaid_floors',pending_,'reward_held',not public._clear_enabled_v2('tower'),
   'today',case when r.day=today_ then r.day_floors else 0 end,'daily',public._tower_daily(tw),
   'open_today',public._tower_dow()=any(public._tower_days(tw)),'days',to_jsonb(public._tower_days(tw)),
   'min_level',public._tower_min_level(tw),'unlocked',coalesce(lv,1)>=public._tower_min_level(tw)));
 end loop;
 return jsonb_build_object('ok',true,'level',coalesce(lv,1),'dow',public._tower_dow(),'day',today_,'towers',out_);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.story_sweep(p_chapter int,p_phase int,p_runs int default 1) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 if not public._clear_enabled_v2('story') then raise exception 'reward verification pending'; end if;
 if not exists(select 1 from public.battle_clear_receipts_v2 where user_id=u and mode='story' and target=p_chapter::text||':'||p_phase::text) then raise exception 'verified clear required for sweep'; end if;
 return public._phase2_old_story_sweep(p_chapter,p_phase,p_runs);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.story_abort_phase() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s public.battle_sessions_v2; begin
 if u is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtext('battle-v2:'||u::text)); perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into s from public.battle_sessions_v2 where user_id=u and mode='story' and status='issued' for update;
 if found then perform public._clear_close_v2(s,'aborted'); end if;
 return public._player_json(u);
end $$;$vr_statement$;
  execute $vr_statement$do $acl$
declare f record; t text; c record;
begin
 for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' and
 (left(p.proname,1)='_' or p.proname=any(array['story_start_phase','story_complete_phase','story_set_stars','tower_start','tower_complete','tower_sweep_start','tower_sweep_complete','quest_start','quest_complete','quest_sweep_start','quest_sweep_complete','battle_session_start_v2','battle_session_finish_v2','battle_session_status_v2','battle_session_abort_v2','story_star_claim','arcade_tut_claim','story_sweep','daily_claim','weekly_claim','story_abort_phase'])) loop
 execute format('revoke all on function %s from public,anon,authenticated',f.sig); end loop;
 foreach t in array array['battle_policy_v2','battle_legacy_access_v2','battle_session_seeds_v2','battle_sessions_v2','battle_clear_receipts_v2','battle_events_v2','battle_acquisitions_v2','battle_card_meta_v2','battle_story_defs_v2','battle_tutorial_defs_v2','tower_progress','quest_progress','story_phase_config'] loop
 execute format('alter table public.%I enable row level security',t);
 if t in ('tower_progress','quest_progress','story_phase_config') then execute format('revoke insert,update,delete,truncate,references,trigger on public.%I from public,anon,authenticated',t);
 else execute format('revoke all on public.%I from public,anon,authenticated',t); end if;
 for c in select attname from pg_attribute where attrelid=to_regclass('public.'||t) and attnum>0 and not attisdropped loop
 execute format('revoke insert(%I),update(%I),references(%I) on public.%I from public,anon,authenticated',c.attname,c.attname,c.attname,t);
 if t not in ('tower_progress','quest_progress','story_phase_config') then execute format('revoke select(%I) on public.%I from public,anon,authenticated',c.attname,t); end if;
 end loop; end loop;
end $acl$;$vr_statement$;
  execute $vr_statement$grant execute on function public.battle_session_start_v2(text,text,jsonb,uuid),public.battle_session_finish_v2(uuid,jsonb),public.battle_session_status_v2(uuid),public.battle_session_abort_v2(uuid),public.arcade_tut_claim(int),public.story_star_claim(int,text),public.story_sweep(int,int,int),public.daily_claim(text),public.weekly_claim(text),public.story_abort_phase() to authenticated;$vr_statement$;
  execute $vr_statement$notify pgrst,'reload schema';$vr_statement$;
  execute $vr_statement$-- 설치본의 단일 트랜잭션에 포함


-- ===== SOURCE: security_phase3_pvp.sql =====
-- STAGING ONLY. After security_phase1_rewards.sql and security_phase2_clears.sql.
-- No credentials, backfill certification, resets or deletes. Deploy pvp-verify-v3 too.
-- 설치본의 단일 트랜잭션에 포함
-- Standalone phase3 guard: enforced by installer entry guard instead.

create table if not exists public.pvp_policy_v3(
 singleton boolean primary key default true check(singleton), engine_hash text not null check(length(engine_hash)=64), enabled boolean not null default true);$vr_statement$;
  execute $vr_statement$insert into public.pvp_policy_v3(singleton,engine_hash) values(true,'3a138362f32c65a7737516cca2494aee2b4f8d91b5e73dee21b4b4fcad84bf62')
 on conflict(singleton) do update set engine_hash=excluded.engine_hash;$vr_statement$;
  execute $vr_statement$-- A clean, verified ladder. Legacy rows remain intact, NOT copied as proof.
create table if not exists public.pvp_ratings_v3(
 user_id uuid not null references auth.users(id), league text not null, mode text not null, season date not null,
 rating int not null default 1000, wins int not null default 0, losses int not null default 0,
 def_wins int not null default 0, def_losses int not null default 0, streak int not null default 0,
 games_verified int not null default 0, updated_at timestamptz not null default now(),
 primary key(user_id,league,mode,season));$vr_statement$;
  execute $vr_statement$create table if not exists public.pvp_sessions_v3(
 id bigint primary key references public.pvp_attempts(id), user_id uuid not null references auth.users(id),
 request_id uuid not null, control text not null check(control in('auto','actions')), engine_hash text not null,
 issued_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null,
 status text not null default 'issued' check(status in('issued','settled')),
 submission jsonb, result jsonb, verified boolean not null default false,
 unique(user_id,request_id));$vr_statement$;
  execute $vr_statement$create index if not exists pvp_sessions_v3_pending on public.pvp_sessions_v3(user_id,status);$vr_statement$;
  execute $vr_statement$create table if not exists public.pvp_events_v3(
 session_id bigint primary key references public.pvp_sessions_v3(id), user_id uuid not null references auth.users(id),
 day date not null, week date not null, win boolean not null, skills int not null check(skills between 0 and 4800));$vr_statement$;
  execute $vr_statement$create or replace function public._pvp_lock_v3(l text,m text,s date) returns void language sql security definer
set search_path=pg_catalog,public,pg_temp as $$ select pg_advisory_xact_lock(hashtext('pvp3:'||l||':'||m||':'||s::text)) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._pvp_rating_v3(u uuid,l text,m text,s date) returns public.pvp_ratings_v3 language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$ declare r public.pvp_ratings_v3; p public.pvp_ratings_v3; begin
 select * into p from public.pvp_ratings_v3 where user_id=u and league=l and mode=m and season<s order by season desc limit 1;
 insert into public.pvp_ratings_v3(user_id,league,mode,season,rating,wins,losses,def_wins,def_losses)
  values(u,l,m,s,coalesce(p.rating,1000),coalesce(p.wins,0),coalesce(p.losses,0),coalesce(p.def_wins,0),coalesce(p.def_losses,0))
  on conflict do nothing;
 select * into r from public.pvp_ratings_v3 where user_id=u and league=l and mode=m and season=s; return r;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._pvp_session_json_v3(a public.pvp_attempts,s public.pvp_sessions_v3) returns jsonb language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ select jsonb_build_object('id',a.id::text,'mode',a.mode,'league',a.league,'season',a.season,
 'seed',a.seed,'me',a.my_snap,'opp',a.opp_snap,'opp_name',a.opp_name,'opp_rating',a.opp_rating,'rating',a.my_rating,
 'dw',a.dw,'dl',a.dl,'bot',a.opp_user is null,'control',s.control,'engine_hash',s.engine_hash,'expires_at',s.expires_at,'status',s.status,'result',s.result) $$;$vr_statement$;
  execute $vr_statement$-- Private ledger grants. Do NOT reopen the old _pvp_grant or global battle feeds.
create or replace function public._pvp_grant_v3(u uuid,rw jsonb,kind text,ref_ text,l text,m text,s date) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare prior public.reward_claims; res jsonb:='{}'; k text; v jsonb; tk int; g jsonb;
begin
 if kind not in('pvp_streak_v3','pvp_tier_v3','pvp_rank_v3') then raise exception 'invalid grant kind'; end if;
 for k,v in select * from jsonb_each(rw-'title') loop
  if k not in('gold','blood','shard','soul','gem','tickets') or jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]+$' or v::numeric>2147483647 then raise exception 'invalid reward'; end if;
 end loop;
 if rw ? 'title' and rw->>'title'<>'abyss' then raise exception 'invalid title'; end if;
 perform pg_advisory_xact_lock(hashtext('gem:'||u::text));
 select * into prior from public.reward_claims where user_id=u and reward_kind=kind and source_or_period=ref_;
 if found then return prior.result; end if;
 insert into public.reward_claims(user_id,reward_kind,source_or_period,reward,rule_version) values(u,kind,ref_,rw,4);
 if rw-'gem'-'tickets'-'title'<>'{}' then res:=res||jsonb_build_object('wallet',public._wallet_add(u,rw-'gem'-'tickets'-'title',kind)); end if;
 if coalesce((rw->>'gem')::int,0)>0 then
  g:=public._gem_add(u,(rw->>'gem')::int,0,kind,'p3:'||ref_,jsonb_build_object('validation','server-replay-v3'));
  res:=res||jsonb_build_object('gem',g->'gem');
 end if;
 if coalesce((rw->>'tickets')::int,0)>0 then
  insert into public.story_gacha(user_id,last_draw) values(u,public._gem_day()-1) on conflict do nothing;
  update public.story_gacha set tickets=tickets+(rw->>'tickets')::int,updated_at=now() where user_id=u returning tickets into tk;
  res:=res||jsonb_build_object('tickets',tk);
 end if;
 if rw->>'title'='abyss' then insert into public.pvp_titles(user_id,title,league,mode,season) values(u,'abyss',l,m,s) on conflict do nothing; end if;
 res:=res||jsonb_build_object('gave',rw);
 update public.reward_claims set result=res where user_id=u and reward_kind=kind and source_or_period=ref_;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$-- Restore ONLY verified ranked wins' old guild EXP/loyalty feed (10/win, 100/KST day).
-- Global _guild_feed remains held for other unverified modes. Unique source is the PvP receipt.
create or replace function public._pvp_guild_feed_v3(u uuid,aid bigint) returns int language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$ declare m public.guild_members; used_ int; n int; ref_ text:='pvp3:'||aid; begin
 select * into m from public.guild_members where user_id=u; if not found then return 0; end if;
 perform public._guild_lock(m.guild_id);
 if not exists(select 1 from public.guild_members where user_id=u and guild_id=m.guild_id) then return 0; end if;
 if exists(select 1 from public.guild_exp_log where guild_id=m.guild_id and ref=ref_) then return 0; end if;
 perform public._guild_event(u,'pvp_win',1);
 select coalesce(sum(amount),0)::int into used_ from public.guild_exp_log where user_id=u and day=public._guild_day() and src='pvp';
 n:=least(10,greatest(0,100-used_)); if n=0 then return 0; end if;
 perform public._guild_exp(m.guild_id,u,n,'pvp',ref_);
 perform public._loyalty_add(u,n,'feed:pvp',ref_,jsonb_build_object('guild',m.guild_id,'session',aid)); return n;
end $$;$vr_statement$;
  execute $vr_statement$-- Unsubmitted/replaced sessions are server-defined forfeits, already loss-reserved at start.
-- They NEVER produce verified participation, wins, events, streak money, tier/rank eligibility.
create or replace function public._pvp_forfeit_v3(a public.pvp_attempts,s public.pvp_sessions_v3) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$ declare res jsonb; r int; begin
 if s.status='settled' then return s.result; end if;
 update public.pvp_ratings_v3 set streak=0 where user_id=a.user_id and league=a.league and mode=a.mode and season=a.season returning rating into r;
 res:=jsonb_build_object('ok',true,'verified',false,'forfeit',true,'win',false,'wins',0,'losses',case when a.mode='3v3' then 2 else 1 end,
  'rounds','[]'::jsonb,'rating',r,'delta',-a.dl,'streak',0);
 update public.pvp_sessions_v3 set status='settled',submission='{"forfeit":true}',result=res where id=a.id;
 update public.pvp_attempts set reported_at=clock_timestamp(),win=false,wins=0,losses=case when a.mode='3v3' then 2 else 1 end,verified=false,streak=0 where id=a.id;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$-- Server-owned fresh snapshots, including HR guard checks and cross-deck uniqueness.
create or replace function public._pvp_decks_v3(u uuid,l text,m text) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ declare n int:=public._pvp_ok(l,m); d record; out_ jsonb:='[]'; c jsonb; begin
 for d in select * from public.pvp_decks where user_id=u and league=l and mode=m and slot>=0 and slot<n order by slot loop
  c:=public._pvp_snap_mode(u,d.uids,l,m)->'cards';
  if m='boss' and not exists(select 1 from public.pvp_card_meta where id=c->0->>'id' and grade in('NORMAL','RARE','HIGH RARE')) then raise exception 'guard grade'; end if;
  out_:=out_||jsonb_build_array(c);
 end loop;
 if jsonb_array_length(out_)<>n then raise exception 'deck required'; end if;
 if exists(select x->>'id' from jsonb_array_elements(out_) dk cross join lateral jsonb_array_elements(dk) x group by x->>'id' having count(*)>1) then raise exception 'duplicate card'; end if;
 return out_;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_start_v3(p_league text,p_mode text,p_request uuid,p_control text,p_engine_hash text) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); n int:=public._pvp_ok(p_league,p_mode); season_ date:=public._pvp_season(); me public.pvp_ratings_v3;
 a public.pvp_attempts; s public.pvp_sessions_v3; old_ record; cand record; mine jsonb; osnap jsonb; opp uuid; oname text; orat int; used_ int;
 ex numeric; dw_ int; dl_ int; seed_ bigint;
begin
 if u is null then raise exception 'login required'; end if;
 if p_league is null or p_mode is null or p_request is null or p_control is null or p_control not in('auto','actions') then raise exception 'invalid request'; end if;
 if not exists(select 1 from public.pvp_policy_v3 where enabled and engine_hash=p_engine_hash) then raise exception 'PvP verifier unavailable'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,season_);
 select * into s from public.pvp_sessions_v3 where user_id=u and request_id=p_request;
 if found then
  select * into a from public.pvp_attempts where id=s.id;
  if a.league<>p_league or a.mode<>p_mode or s.control<>p_control or s.engine_hash<>p_engine_hash then raise exception 'request conflict'; end if;
  return public._pvp_session_json_v3(a,s);
 end if;
 -- Explicitly starting another battle closes the prior one as a forfeit. One active per mode.
 for old_ in select a0.id from public.pvp_attempts a0 join public.pvp_sessions_v3 s0 using(id)
  where s0.user_id=u and s0.status='issued' and a0.league=p_league and a0.mode=p_mode loop
  select * into a from public.pvp_attempts where id=old_.id;
  -- Old seasons can no longer change ratings: reservation already final, only close the receipt.
  select * into s from public.pvp_sessions_v3 where id=old_.id;
  perform public._pvp_forfeit_v3(a,s);
 end loop;
 select count(*) into used_ from public.pvp_attempts where user_id=u and league=p_league and mode=p_mode and day=public._pvp_day();
 if used_>=10+public._pvp_extra(u,p_league,p_mode) then raise exception 'no attempts left'; end if;
 if exists(select 1 from public.pvp_attempts where user_id=u and league=p_league and mode=p_mode and created_at>clock_timestamp()-interval '2 seconds') then raise exception 'rate limited'; end if;
 mine:=public._pvp_decks_v3(u,p_league,p_mode);
 me:=public._pvp_rating_v3(u,p_league,p_mode,season_);
 for cand in select x.user_id,coalesce(r.rating,1000) rating from (
  select d.user_id from public.pvp_decks d where d.league=p_league and d.mode=p_mode and d.user_id<>u and d.slot>=0 and d.slot<n
  group by d.user_id having count(*)=n) x left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=season_
  order by abs(coalesce(r.rating,1000)-me.rating)+random()*60 limit 30 loop
  begin osnap:=public._pvp_decks_v3(cand.user_id,p_league,p_mode); opp:=cand.user_id; orat:=cand.rating; exit;
  exception when others then osnap:=null; end;
 end loop;
 if opp is null then
  select jsonb_agg((select jsonb_agg(c||jsonb_build_object('level',greatest(1,round(coalesce((c->>'level')::int,1)*0.9)::int),'boost','{}'::jsonb) order by ci)
   from jsonb_array_elements(dk) with ordinality t(c,ci)) order by di) into osnap from jsonb_array_elements(mine) with ordinality t(dk,di);
  oname:='봇'; orat:=me.rating;
 else select coalesce(nickname,'플레이어') into oname from public.profiles where id=opp; oname:=coalesce(oname,'플레이어'); end if;
 ex:=1/(1+power(10,(orat-me.rating)/400.0)); dw_:=greatest(1,round(32*(1-ex))::int); dl_:=greatest(1,round(32*ex)::int);
 if opp is null then dw_:=greatest(1,dw_/2); dl_:=greatest(1,dl_/2); end if;
 seed_:=floor(random()*2147483647)::bigint;
 insert into public.pvp_attempts(user_id,league,mode,season,day,opp_user,opp_name,seed,my_snap,opp_snap,my_rating,opp_rating,dw,dl)
 values(u,p_league,p_mode,season_,public._pvp_day(),opp,oname,seed_,mine,osnap,me.rating,orat,dw_,dl_) returning * into a;
 insert into public.pvp_sessions_v3(id,user_id,request_id,control,engine_hash,expires_at)
 values(a.id,u,p_request,p_control,p_engine_hash,least(clock_timestamp()+interval '1 hour',((season_+7)::timestamp at time zone 'Asia/Seoul'))) returning * into s;
 -- Preserve disconnect/quit penalty. Only verified replay can reverse this reserved loss.
 update public.pvp_ratings_v3 set rating=rating-dl_,losses=losses+1,updated_at=now() where user_id=u and league=p_league and mode=p_mode and season=season_;
 if opp is not null then
  perform public._pvp_rating_v3(opp,p_league,p_mode,season_);
  update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_;
 end if;
 return public._pvp_session_json_v3(a,s)||jsonb_build_object('left',9+public._pvp_extra(u,p_league,p_mode)-used_);
end $$;$vr_statement$;
  execute $vr_statement$-- Only the trusted Edge runtime can read/replay/settle an attempt for a validated Auth UID.
create or replace function public.pvp_engine_session_v3(p_uid uuid,p_id bigint) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$ declare a public.pvp_attempts; s public.pvp_sessions_v3; begin
 select * into s from public.pvp_sessions_v3 where id=p_id and user_id=p_uid; if not found then raise exception 'session not found'; end if;
 select * into a from public.pvp_attempts where id=s.id;
 return public._pvp_session_json_v3(a,s)||jsonb_build_object('submission',s.submission);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_engine_settle_v3(p_uid uuid,p_id bigint,p_engine_hash text,p_submission jsonb,p_result jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare a public.pvp_attempts; s public.pvp_sessions_v3; need_ int; w int; l int; skills_ int; r public.pvp_ratings_v3; rw jsonb; res jsonb; pay jsonb; round_ jsonb;
begin
 select * into a from public.pvp_attempts where id=p_id and user_id=p_uid; if not found then raise exception 'session not found'; end if;
 perform public._pvp_lock_v3(a.league,a.mode,a.season);
 select * into s from public.pvp_sessions_v3 where id=p_id and user_id=p_uid for update; if not found then raise exception 'session not found'; end if;
 if s.status='settled' then
  if s.submission is distinct from p_submission then raise exception 'submission conflict'; end if; return s.result;
 end if;
 if p_submission='{"forfeit":true}'::jsonb then return public._pvp_forfeit_v3(a,s); end if;
 if clock_timestamp()>=s.expires_at then
  res:=public._pvp_forfeit_v3(a,s);
  -- Preserve the first submitted body even on expiry, so a lost response is retryable.
  update public.pvp_sessions_v3 set submission=p_submission where id=a.id; return res;
 end if;
 if p_engine_hash is distinct from s.engine_hash or not exists(select 1 from public.pvp_policy_v3 where enabled and engine_hash=p_engine_hash) then raise exception 'PvP verifier unavailable'; end if;
 if s.control='auto' and p_submission is distinct from '{"actions":null}'::jsonb then raise exception 'invalid auto submission'; end if;
 if s.control='actions' and (jsonb_typeof(p_submission->'actions') is distinct from 'array' or octet_length(p_submission::text)>524288) then raise exception 'invalid actions'; end if;
 need_:=case when a.mode='3v3' then 2 else 1 end;
 if p_result is null or jsonb_typeof(p_result)<>'object' or p_result->>'wins' !~ '^[0-3]$' or p_result->>'losses' !~ '^[0-3]$' or p_result->>'skills' !~ '^[0-9]{1,4}$' then raise exception 'invalid trusted result'; end if;
 w:=(p_result->>'wins')::int; l:=(p_result->>'losses')::int; skills_:=(p_result->>'skills')::int;
 if w is null or l is null or skills_ is null or skills_>4800 or not ((w=need_ and l<need_) or (l=need_ and w<need_))
 or p_result->'win' is distinct from to_jsonb(w=need_) or jsonb_typeof(p_result->'rounds') is distinct from 'array' or jsonb_array_length(p_result->'rounds')<>w+l then raise exception 'invalid trusted result'; end if;
 for round_ in select * from jsonb_array_elements(p_result->'rounds') loop
  if round_->>'turns' !~ '^[0-9]{1,2}$' or coalesce((round_->>'turns')::int,0) not between 1 and 40 then raise exception 'invalid turns'; end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p_result->'rounds') x where x->'win'='true'::jsonb)<>w then raise exception 'invalid rounds'; end if;
 if w=need_ then
  update public.pvp_ratings_v3 set rating=rating+a.dl+a.dw,wins=wins+1,losses=losses-1,updated_at=now()
   where user_id=p_uid and league=a.league and mode=a.mode and season=a.season;
  if a.opp_user is not null then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2,def_wins=def_wins-1,def_losses=def_losses+1,updated_at=now()
   where user_id=a.opp_user and league=a.league and mode=a.mode and season=a.season; end if;
 end if;
 update public.pvp_ratings_v3 set games_verified=games_verified+1,streak=case when w=need_ then streak+1 else 0 end
  where user_id=p_uid and league=a.league and mode=a.mode and season=a.season returning * into r;
 if w=need_ then select reward into rw from public.pvp_streak_table where n=r.streak; end if;
 if w=need_ then perform public._pvp_guild_feed_v3(p_uid,a.id); end if;
 if rw is not null then pay:=public._pvp_grant_v3(p_uid,rw,'pvp_streak_v3','attempt:'||a.id,a.league,a.mode,a.season); end if;
 insert into public.pvp_events_v3(session_id,user_id,day,week,win,skills) values(a.id,p_uid,public._gem_day(),public._weekly_week(),w=need_,skills_);
 res:=jsonb_build_object('ok',true,'verified',true,'win',w=need_,'wins',w,'losses',l,'rounds',p_result->'rounds','rating',r.rating,
  'delta',case when w=need_ then a.dw else -a.dl end,'streak',r.streak,'streak_reward',rw,'settlement',pay);
 update public.pvp_sessions_v3 set status='settled',submission=p_submission,result=res,verified=true where id=a.id;
 update public.pvp_attempts set reported_at=clock_timestamp(),win=w=need_,wins=w,losses=l,verified=true,actions=p_submission->'actions',streak=r.streak,streak_reward=rw where id=a.id;
 return res;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_status(p_league text,p_mode text) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); n int:=public._pvp_ok(p_league,p_mode); used_ int; r public.pvp_ratings_v3; prev public.pvp_ratings_v3; decks jsonb; pend jsonb; prank jsonb; enabled_ boolean;
begin
 if u is null then raise exception 'login required'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,public._pvp_season());
 r:=public._pvp_rating_v3(u,p_league,p_mode,public._pvp_season());
 select enabled into enabled_ from public.pvp_policy_v3;
 select count(*) into used_ from public.pvp_attempts where user_id=u and league=p_league and mode=p_mode and day=public._pvp_day();
 select coalesce(jsonb_agg(jsonb_build_object('slot',slot,'uids',uids,'cost',cost) order by slot),'[]') into decks from public.pvp_decks where user_id=u and league=p_league and mode=p_mode;
 select * into prev from public.pvp_ratings_v3 where user_id=u and league=p_league and mode=p_mode and season=public._pvp_season()-7;
 if enabled_ and prev.games_verified>=3 and not exists(select 1 from public.pvp_tier_claims where user_id=u and league=p_league and mode=p_mode and season=prev.season) then
  pend:=jsonb_build_object('season',prev.season,'rating',prev.rating,'tier',public._pvp_tier(prev.rating)); end if;
 if enabled_ and prev.games_verified>=1 and not exists(select 1 from public.pvp_reward_claims where user_id=u and league=p_league and mode=p_mode and season=prev.season) then
  prank:=jsonb_build_object('season',prev.season); end if;
 return jsonb_build_object('left',greatest(0,10+public._pvp_extra(u,p_league,p_mode)-used_),'max',10+public._pvp_extra(u,p_league,p_mode),'rating',r.rating,
 'wins',r.wins,'losses',r.losses,'def_wins',r.def_wins,'def_losses',r.def_losses,'streak',r.streak,'games_verified',r.games_verified,'decks',decks,'need',n,
 'season',public._pvp_season(),'season_end',((public._pvp_season()+7)::timestamp at time zone 'Asia/Seoul'),'tier',public._pvp_tier(r.rating),
 'abyss',exists(select 1 from public.pvp_titles where user_id=u and title='abyss'),
 'tiers',(select jsonb_agg(jsonb_build_object('tier',tier,'min',min_rating,'reward',reward) order by ord) from public.pvp_tier_table),
 'streaks',(select jsonb_agg(jsonb_build_object('n',t.n,'reward',reward) order by t.n) from public.pvp_streak_table t),
 'pending',pend,'pending_rank',prank,'reward_held',not enabled_,'ladder','verified-v3',
 'legacy_rating',(select rating from public.pvp_ratings where user_id=u and league=p_league and mode=p_mode and season=public._pvp_season()));
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_claim_tier(p_league text,p_mode text) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare u uuid:=auth.uid(); s date:=public._pvp_season()-7; r public.pvp_ratings_v3; t text; rw jsonb; pay jsonb;
begin
 if u is null then raise exception 'login required'; end if; perform public._pvp_ok(p_league,p_mode);
 if not exists(select 1 from public.pvp_policy_v3 where enabled) then raise exception 'reward verification pending'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,s);
 select * into r from public.pvp_ratings_v3 where user_id=u and league=p_league and mode=p_mode and season=s;
 if r.user_id is null or r.games_verified<3 then raise exception 'not eligible'; end if;
 if exists(select 1 from public.pvp_tier_claims where user_id=u and league=p_league and mode=p_mode and season=s) then raise exception 'already claimed'; end if;
 t:=public._pvp_tier(r.rating); select reward into rw from public.pvp_tier_table where tier=t;
 if rw is null then raise exception 'no reward'; end if;
 insert into public.pvp_tier_claims(user_id,league,mode,season,tier,rating,reward) values(u,p_league,p_mode,s,t,r.rating,rw);
 pay:=public._pvp_grant_v3(u,rw,'pvp_tier_v3',p_league||':'||p_mode||':'||s,p_league,p_mode,s);
 return jsonb_build_object('ok',true,'season',s,'tier',t,'rating',r.rating,'reward',rw,'settlement',pay);
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_claim_reward(p_league text,p_mode text,p_season date) returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$ declare u uuid:=auth.uid(); rk int; rw jsonb; pay jsonb; begin
 if u is null then raise exception 'login required'; end if; perform public._pvp_ok(p_league,p_mode);
 if p_season is null or p_season>=public._pvp_season() then raise exception 'season not ended'; end if;
 if not exists(select 1 from public.pvp_policy_v3 where enabled) then raise exception 'reward verification pending'; end if;
 perform public._pvp_lock_v3(p_league,p_mode,p_season);
 select t.rk into rk from (select user_id,rank() over(order by rating desc,wins desc) rk from public.pvp_ratings_v3
  where league=p_league and mode=p_mode and season=p_season and games_verified>0) t where t.user_id=u;
 if rk is null then raise exception 'not ranked'; end if;
 if exists(select 1 from public.pvp_reward_claims where user_id=u and league=p_league and mode=p_mode and season=p_season) then raise exception 'already claimed'; end if;
 select reward into rw from public.pvp_reward_table where league=p_league and mode=p_mode and rk between rank_from and rank_to order by rank_from limit 1;
 if rw is null then raise exception 'no reward'; end if;
 insert into public.pvp_reward_claims(user_id,league,mode,season,rank,reward) values(u,p_league,p_mode,p_season,rk,rw);
 pay:=public._pvp_grant_v3(u,rw,'pvp_rank_v3',p_league||':'||p_mode||':'||p_season,p_league,p_mode,p_season);
 return jsonb_build_object('ok',true,'season',p_season,'rank',rk,'reward',rw,'settlement',pay);
end $$;$vr_statement$;
  execute $vr_statement$-- Preserve the existing cosmetic/ranker presentation, change the authoritative source only.
do $$ declare sig text; src text; begin
 foreach sig in array array['public.pvp_rankings(text,text,date)','public.pvp_user_info(text,text,integer)'] loop
  src:=pg_get_functiondef(sig::regprocedure);
  src:=regexp_replace(src,'\mpvp_ratings\M','pvp_ratings_v3','g');
  src:=replace(src,'r.wins + r.losses > 0','r.games_verified > 0'); execute src;
 end loop;
end $$;$vr_statement$;
  execute $vr_statement$-- Cosmetic tier unlocks use the same verified proof; existing equipped profile fields stay untouched.
create or replace function public._cosmo_pvp_ord(p_uid uuid) returns int language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ select coalesce(max(t.ord),0) from public.pvp_ratings_v3 r join public.pvp_tier_table t
 on t.tier=public._pvp_tier(r.rating) where r.user_id=p_uid and r.games_verified>0 $$;$vr_statement$;
  execute $vr_statement$-- Add ONLY verified PvP wins/skill uses to already server-derived daily/weekly progress.
do $$ declare sig text; begin
 if to_regprocedure('public._phase3_old_mission_prog(uuid,text,boolean)') is null then
  execute replace(pg_get_functiondef('public._clear_mission_prog_v2(uuid,text,boolean)'::regprocedure),'FUNCTION public._clear_mission_prog_v2(','FUNCTION public._phase3_old_mission_prog(');
 end if;
 if to_regprocedure('public._phase3_old_ach_prog(uuid,text)') is null then
  execute replace(pg_get_functiondef('public._ach_prog(uuid,text)'::regprocedure),'FUNCTION public._ach_prog(','FUNCTION public._phase3_old_ach_prog(');
 end if;
end $$;$vr_statement$;
  execute $vr_statement$create or replace function public._clear_mission_prog_v2(u uuid,k text,w boolean) returns int language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ select public._phase3_old_mission_prog(u,k,w)+coalesce((select case k when 'skill' then sum(skills) when 'win' then count(*) filter(where win) else 0 end
 from public.pvp_events_v3 where user_id=u and (case when w then week=public._weekly_week() else day=public._gem_day() end)),0)::int $$;$vr_statement$;
  execute $vr_statement$create or replace function public._ach_prog(p_uid uuid,p_id text) returns int language plpgsql stable security definer
set search_path=pg_catalog,public,pg_temp as $$ declare n int; begin
 if p_id='pvp_wins' then select sum(wins)::int into n from public.pvp_ratings_v3 where user_id=p_uid;
 elsif p_id='pvp_tier' then select max(t.ord) into n from public.pvp_ratings_v3 r join public.pvp_tier_table t on t.tier=public._pvp_tier(r.rating) where r.user_id=p_uid and r.games_verified>0;
 elsif p_id='skill_uses' then select public._phase3_old_ach_prog(p_uid,p_id)+coalesce(sum(skills),0)::int into n from public.pvp_events_v3 where user_id=p_uid;
 else return public._phase3_old_ach_prog(p_uid,p_id); end if; return coalesce(n,0);
end $$;$vr_statement$;
  execute $vr_statement$do $$ declare src text; begin
 src:=pg_get_functiondef('public._ach_json(uuid)'::regprocedure);
 if position('''pvp_wins''' in src)=0 then
  execute replace(src,'''skill_uses'')','''skill_uses'',''pvp_wins'',''pvp_tier'')');
 end if;
end $$;$vr_statement$;
  execute $vr_statement$-- Retired trusted-result inputs remain unusable even through older privileged wrappers.
create or replace function public.pvp_start(p_league text,p_mode text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin raise exception 'use verified PvP v3'; end $$;$vr_statement$;
  execute $vr_statement$create or replace function public.pvp_report(p_id bigint,p_wins int,p_losses int) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$ begin raise exception 'use verified PvP v3'; end $$;$vr_statement$;
  execute $vr_statement$-- Remove ALL overloads and raw/column writes, including generous Supabase defaults.
do $acl$ declare f record; obj text; col record; sig text; seq text; begin
 for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f'
 and (left(p.proname,1)='_' or p.proname in('pvp_start','pvp_report','pvp_log','pvp_start_v3','pvp_engine_session_v3','pvp_engine_settle_v3',
 'pvp_status','pvp_rankings','pvp_user_info','pvp_claim_tier','pvp_claim_reward')) loop
  execute format('revoke all on function %s from public,anon,authenticated',f.sig);
  if exists(select 1 from pg_roles where rolname='service_role') then execute format('revoke all on function %s from service_role',f.sig); end if;
 end loop;
 foreach sig in array array['pvp_start_v3(text,text,uuid,text,text)','pvp_status(text,text)','pvp_rankings(text,text,date)','pvp_user_info(text,text,integer)',
 'pvp_claim_tier(text,text)','pvp_claim_reward(text,text,date)'] loop execute format('grant execute on function public.%s to authenticated',sig); end loop;
 grant execute on function public.pvp_rankings(text,text,date) to anon;
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.pvp_engine_session_v3(uuid,bigint),public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb) to service_role;
 end if;
 foreach obj in array array['pvp_policy_v3','pvp_ratings_v3','pvp_sessions_v3','pvp_events_v3','pvp_decks','pvp_ratings','pvp_attempts','pvp_titles','pvp_bonus_tries','pvp_tier_claims','pvp_reward_claims'] loop
  execute format('alter table public.%I enable row level security',obj);
  execute format('revoke all on public.%I from public,anon,authenticated',obj);
  for col in select attname from pg_attribute where attrelid=to_regclass('public.'||obj) and attnum>0 and not attisdropped loop
   execute format('revoke insert (%I),update (%I),references (%I) on public.%I from public,anon,authenticated',col.attname,col.attname,col.attname,obj);
  end loop;
 end loop;
end $acl$;$vr_statement$;
  execute $vr_statement$revoke all on sequence public.pvp_attempts_id_seq from public,anon,authenticated;$vr_statement$;
  execute $vr_statement$-- 설치본의 단일 트랜잭션에 포함


-- ===== SOURCE: security_phase4_raid_guildwar.sql =====
-- STAGING ONLY. Existing installs run this entire file ONCE; reruns are safe.
-- Legacy raid/war history is preserved, never copied as verified evidence.
-- 설치본의 단일 트랜잭션에 포함
-- Phase4 cluster guard is enforced by installer outer guard.
set local check_function_bodies=off;$vr_statement$;
  execute $vr_statement$create table if not exists public.guildbattle_policy_v4(singleton boolean primary key default true check(singleton),engine_hash text not null,enabled boolean not null default true);$vr_statement$;
  execute $vr_statement$insert into public.guildbattle_policy_v4(singleton,engine_hash) values(true,'0ddd7f3431ba4c7b639c8dad6c1086b13748405d4ce665e03023f88c320a94e7') on conflict(singleton) do update set engine_hash=excluded.engine_hash;$vr_statement$;
  execute $vr_statement$do $$ begin
 if not exists(select 1 from pvp_policy_v3) then raise exception 'STOP: install phases 1-3 first'; end if;
end $$;$vr_statement$;
  execute $vr_statement$create table if not exists public.guildbattle_test_clock_v4(singleton boolean primary key default true check(singleton),at timestamptz,set_at timestamptz not null default clock_timestamp(),expires_at timestamptz,run int not null default 0,guild_ids bigint[] not null default '{}');$vr_statement$;
  execute $vr_statement$insert into public.guildbattle_test_clock_v4(singleton) values(true) on conflict do nothing;$vr_statement$;
  execute $vr_statement$create or replace function public._guildbattle_now_v4() returns timestamptz language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select coalesce((select at+(clock_timestamp()-set_at) from guildbattle_test_clock_v4 where singleton and expires_at>clock_timestamp()),now()) $$;$vr_statement$;
  execute $vr_statement$create or replace function public._raid_day_v4() returns date language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select (_guildbattle_now_v4() at time zone 'Asia/Seoul')::date $$;$vr_statement$;
  execute $vr_statement$create or replace function public._raid_week_v4() returns date language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$ select date_trunc('week',_raid_day_v4()::timestamp)::date $$;$vr_statement$;

  insert into vr_staging_install.parts(part_no, bundle_hash, part_hash, project_ref, db_id)
  values (13, '2f5099593bba008e680e907a753b32e4e0d2c180d29aaf69e6195390e88b2c15', '9666c085f2910774c7ba9f8f72b9059f1f8b987d4c5d86ab21517c7b9da43b48', 'cuyqchmdcnsgzkwyclji', '7703759698107299042');
end $vr_install_part$;
commit;
select '13_install.sql: 완료 또는 이미 완료 (13/15)' as result;
