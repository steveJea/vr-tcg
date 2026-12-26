-- stevejean77 계정: 갤러리에 나오는 카드 전부 '보유'로 등록 (실섭 htarwisgkkphutxxnuak · 테섭 cuyqchmdcnsgzkwyclji 공용)
-- Supabase SQL Editor 에 전체 붙여넣고 한 번에 실행. 여러 번 실행해도 안전 (두 번째부터는 새로 넣는 행 0).
--
-- 갤러리 보유 판정 (js/gallery.js):
--   · 갤러리 목록 = data/cards.csv 457장 + 아케이드 전용 신규 캐릭터 data/arcade_cards.csv 43장(10556~10598) = 500장.
--     아케이드 히든 장서아(10334)·장서현(10335)과 그 밖의 NPC 전용 카드(data/npc_cards.csv)는 갤러리 목록에 없음 → 제외.
--   · 기존 도감 카드(cards.csv = 서버 reward_card_catalog): 화면은 서버 gallery_rewards.ids 기준으로 공개.
--     ids = reward_card_catalog 카드 중 verified_game_events(card_acquired) ∪ battle_acquisitions_v2 ∪ arcade_gallery_v5.
--     → gallery 행만 넣으면 ? 로 잠긴 채 남으므로, 서버 수집 기록이 없는 카드는 arcade_gallery_v5 에 기록.
--     (verified_game_events 는 '소환 횟수' 업적 gacha_n 이 행 수를 세므로 쓰지 않음. 가짜 소환 기록도 만들지 않음.)
--   · 아케이드 전용 카드(10556~10598): 화면은 gallery 테이블 행이 있으면 공개.
--
-- 하는 일:
--   1) public.gallery: 대상 500장 중 행이 없는 카드만 추가 (count 0, mvp_count 0, 보유 자동 등록과 같은 모양:
--      last_at = first_at - 1분). 이미 있는 행은 count·mvp_count(왕관)·first_at·last_at 전부 그대로 (DO NOTHING).
--   2) public.arcade_gallery_v5: 기존 도감 카드 중 서버 수집 기록이 아직 없는 카드만 1행씩 추가.
--      arcade_gallery_v5 는 session_id 가 기본키(아케이드 한 판 = 한 장)라서, 카드마다 관리자 등록용 아케이드 판 기록
--      (arcade_sessions_v5, status 'settled', engine_hash 'admin_gallery_grant', 2020-01-01 로 날짜 기록)을 하나씩 만들고 연결.
--      결과 기록(arcade_records_v5)은 만들지 않으므로 아케이드 승패·업적·미션에는 영향 없음.
--   3) 보유 카드(story_progress)·재화·소환 기록은 건드리지 않음.
-- 계정 찾기: auth.users 에서 lower(email) = 'stevejean77@gmail.com' 이 정확히 1명이면 그 계정.
--   0명이면 이메일 앞부분 또는 profiles.nickname 이 'stevejean77' 인 계정을 찾고, 그래도 0명 또는 2명 이상이면 오류로 멈춤(아무것도 바꾸지 않음).

begin;

drop table if exists pg_temp._gg_result;
create temp table _gg_result (
  user_id uuid, email text, matched_by text,
  gallery_total int, catalog_total int, arcade_only_total int,
  gallery_rows_added int, server_records_added int,
  gallery_rows_before int
) on commit preserve rows;

do $grant$
declare
  v_uid uuid;
  v_email text;
  v_by text;
  v_n int;
  v_gal_before int;
  v_gal_added int := 0;
  v_srv_added int := 0;
  v_catalog_n int;
  v_arcade_n int;
begin
  if to_regclass('public.gallery') is null or to_regclass('public.reward_card_catalog') is null then
    raise exception 'STOP: gallery / reward_card_catalog 테이블이 없습니다';
  end if;

  -- 대상 카드 목록
  create temp table _gg_base (card_id text primary key) on commit drop;
  insert into _gg_base (card_id) values
  ('10001'), ('10002'), ('10003'), ('10004'), ('10005'), ('10006'), ('10007'), ('10008'), ('10009'), ('10010'), ('10011'), ('10012'), ('10013'), ('10014'), ('10015'), ('10016'),
  ('10017'), ('10018'), ('10019'), ('10020'), ('10021'), ('10022'), ('10023'), ('10024'), ('10025'), ('10026'), ('10027'), ('10028'), ('10029'), ('10030'), ('10031'), ('10032'),
  ('10033'), ('10034'), ('10035'), ('10036'), ('10037'), ('10038'), ('10039'), ('10040'), ('10041'), ('10042'), ('10043'), ('10044'), ('10045'), ('10046'), ('10047'), ('10048'),
  ('10049'), ('10050'), ('10051'), ('10052'), ('10053'), ('10054'), ('10055'), ('10056'), ('10057'), ('10058'), ('10059'), ('10060'), ('10061'), ('10062'), ('10063'), ('10064'),
  ('10065'), ('10066'), ('10067'), ('10068'), ('10069'), ('10070'), ('10071'), ('10072'), ('10073'), ('10074'), ('10075'), ('10076'), ('10077'), ('10078'), ('10079'), ('10080'),
  ('10081'), ('10083'), ('10084'), ('10085'), ('10086'), ('10087'), ('10088'), ('10089'), ('10090'), ('10091'), ('10092'), ('10093'), ('10094'), ('10095'), ('10096'), ('10097'),
  ('10098'), ('10099'), ('10100'), ('10101'), ('10102'), ('10103'), ('10104'), ('10105'), ('10106'), ('10107'), ('10108'), ('10109'), ('10110'), ('10111'), ('10112'), ('10113'),
  ('10114'), ('10115'), ('10117'), ('10118'), ('10119'), ('10120'), ('10121'), ('10122'), ('10123'), ('10124'), ('10125'), ('10126'), ('10127'), ('10128'), ('10129'), ('10130'),
  ('10131'), ('10132'), ('10133'), ('10134'), ('10135'), ('10136'), ('10137'), ('10138'), ('10139'), ('10140'), ('10141'), ('10142'), ('10169'), ('10170'), ('10171'), ('10172'),
  ('10173'), ('10174'), ('10175'), ('10176'), ('10177'), ('10178'), ('10179'), ('10180'), ('10181'), ('10182'), ('10183'), ('10184'), ('10185'), ('10186'), ('10187'), ('10188'),
  ('10189'), ('10190'), ('10191'), ('10192'), ('10193'), ('10194'), ('10195'), ('10200'), ('10201'), ('10202'), ('10203'), ('10204'), ('10205'), ('10206'), ('10207'), ('10208'),
  ('10209'), ('10211'), ('10212'), ('10213'), ('10214'), ('10215'), ('10216'), ('10217'), ('10218'), ('10219'), ('10220'), ('10221'), ('10222'), ('10223'), ('10224'), ('10225'),
  ('10226'), ('10227'), ('10228'), ('10229'), ('10230'), ('10231'), ('10232'), ('10233'), ('10234'), ('10235'), ('10236'), ('10237'), ('10238'), ('10239'), ('10240'), ('10241'),
  ('10242'), ('10243'), ('10244'), ('10245'), ('10246'), ('10247'), ('10248'), ('10249'), ('10250'), ('10251'), ('10252'), ('10253'), ('10254'), ('10255'), ('10256'), ('10257'),
  ('10258'), ('10259'), ('10260'), ('10261'), ('10262'), ('10263'), ('10264'), ('10265'), ('10266'), ('10267'), ('10268'), ('10269'), ('10270'), ('10271'), ('10272'), ('10273'),
  ('10274'), ('10275'), ('10276'), ('10277'), ('10278'), ('10279'), ('10280'), ('10281'), ('10282'), ('10283'), ('10284'), ('10285'), ('10286'), ('10287'), ('10288'), ('10289'),
  ('10290'), ('10291'), ('10292'), ('10293'), ('10294'), ('10295'), ('10296'), ('10297'), ('10298'), ('10299'), ('10300'), ('10303'), ('10304'), ('10305'), ('10306'), ('10307'),
  ('10308'), ('10309'), ('10310'), ('10311'), ('10312'), ('10313'), ('10314'), ('10315'), ('10316'), ('10317'), ('10318'), ('10319'), ('10320'), ('10321'), ('10322'), ('10323'),
  ('10324'), ('10325'), ('10326'), ('10327'), ('10328'), ('10329'), ('10330'), ('10331'), ('10332'), ('10333'), ('10336'), ('10337'), ('10338'), ('10339'), ('10340'), ('10341'),
  ('10342'), ('10343'), ('10344'), ('10345'), ('10346'), ('10347'), ('10348'), ('10349'), ('10350'), ('10351'), ('10352'), ('10353'), ('10354'), ('10355'), ('10356'), ('10357'),
  ('10358'), ('10359'), ('10360'), ('10361'), ('10362'), ('10363'), ('10364'), ('10365'), ('10366'), ('10367'), ('10368'), ('10369'), ('10370'), ('10371'), ('10372'), ('10373'),
  ('10374'), ('10375'), ('10376'), ('10377'), ('10378'), ('10379'), ('10380'), ('10381'), ('10382'), ('10383'), ('10384'), ('10385'), ('10386'), ('10387'), ('10388'), ('10389'),
  ('10390'), ('10391'), ('10392'), ('10393'), ('10394'), ('10395'), ('10396'), ('10397'), ('10398'), ('10399'), ('10400'), ('10401'), ('10402'), ('10403'), ('10404'), ('10405'),
  ('10406'), ('10407'), ('10408'), ('10409'), ('10410'), ('10411'), ('10412'), ('10413'), ('10414'), ('10415'), ('10416'), ('10417'), ('10418'), ('10419'), ('10420'), ('10421'),
  ('10422'), ('10423'), ('10424'), ('10425'), ('10426'), ('10427'), ('10428'), ('10429'), ('10430'), ('10431'), ('10432'), ('10433'), ('10434'), ('10435'), ('10436'), ('10437'),
  ('10438'), ('10439'), ('10440'), ('10441'), ('10442'), ('10443'), ('10444'), ('10445'), ('10446'), ('10447'), ('10448'), ('10449'), ('10450'), ('10451'), ('10452'), ('10453'),
  ('10454'), ('10455'), ('10456'), ('10457'), ('10458'), ('10459'), ('10460'), ('10461'), ('10462'), ('10463'), ('10464'), ('10465'), ('10466'), ('10467'), ('10468'), ('10469'),
  ('10470'), ('10471'), ('10472'), ('10473'), ('10474'), ('10509'), ('10511'), ('10512'), ('10513'), ('10520'), ('10521'), ('10522'), ('10523'), ('10524'), ('10525'), ('10526'),
  ('10527'), ('10528'), ('10529'), ('10530'), ('10531'), ('10532'), ('10533'), ('10546'), ('10548');

  create temp table _gg_arcade (card_id text primary key) on commit drop;
  insert into _gg_arcade (card_id) values
  ('10556'), ('10557'), ('10558'), ('10559'), ('10560'), ('10561'), ('10562'), ('10563'), ('10564'), ('10565'), ('10566'), ('10567'), ('10568'), ('10569'), ('10570'), ('10571'),
  ('10572'), ('10573'), ('10574'), ('10575'), ('10576'), ('10577'), ('10578'), ('10579'), ('10580'), ('10581'), ('10582'), ('10583'), ('10584'), ('10585'), ('10586'), ('10587'),
  ('10588'), ('10589'), ('10590'), ('10591'), ('10592'), ('10593'), ('10594'), ('10595'), ('10596'), ('10597'), ('10598');

  if (select count(*) from _gg_base) <> 457 or (select count(*) from _gg_arcade) <> 43 then
    raise exception 'STOP: 카드 목록 수가 맞지 않습니다 (기존 도감 %, 아케이드 전용 %)',
      (select count(*) from _gg_base), (select count(*) from _gg_arcade);
  end if;

  -- 계정 찾기
  select count(*) into v_n from auth.users u where lower(coalesce(u.email, '')) = 'stevejean77@gmail.com';
  if v_n = 1 then
    select u.id, u.email into v_uid, v_email from auth.users u where lower(coalesce(u.email, '')) = 'stevejean77@gmail.com';
    v_by := 'email stevejean77@gmail.com';
  elsif v_n > 1 then
    raise exception 'STOP: stevejean77@gmail.com 계정이 %개입니다. 아무것도 바꾸지 않았습니다', v_n;
  else
    select count(*) into v_n from auth.users u
     where lower(split_part(coalesce(u.email, ''), '@', 1)) = 'stevejean77'
        or exists (select 1 from public.profiles p where p.id = u.id and lower(trim(p.nickname)) = 'stevejean77');
    if v_n <> 1 then
      raise exception 'STOP: stevejean77 계정을 하나로 찾지 못했습니다 (후보 %개). 아무것도 바꾸지 않았습니다', v_n;
    end if;
    select u.id, u.email into v_uid, v_email from auth.users u
     where lower(split_part(coalesce(u.email, ''), '@', 1)) = 'stevejean77'
        or exists (select 1 from public.profiles p where p.id = u.id and lower(trim(p.nickname)) = 'stevejean77');
    v_by := 'fallback: email 앞부분 또는 nickname stevejean77';
  end if;

  -- 같은 계정이 동시에 바뀌지 않게
  perform pg_advisory_xact_lock(hashtext('grant_all_gallery_cards:' || v_uid::text));

  -- 서버 도감 목록(reward_card_catalog)에 실제로 있는 기존 도감 카드만 서버 수집 기록 대상
  create temp table _gg_catalog on commit drop as
    select b.card_id from _gg_base b join public.reward_card_catalog c on c.card_id = b.card_id;
  select count(*) into v_catalog_n from _gg_catalog;
  if v_catalog_n <> 457 then
    raise exception 'STOP: reward_card_catalog 에 cards.csv 카드가 %/457 장만 있습니다. 아무것도 바꾸지 않았습니다', v_catalog_n;
  end if;

  -- 아케이드 전용 카드: 서버 아케이드 전용 목록이 있으면 그 목록과 대조 (목록에 없으면 갤러리에 안 보이는 카드일 수 있음)
  if to_regclass('public.arcade_gallery_cards') is not null then
    execute 'select count(*) from _gg_arcade a where exists (select 1 from public.arcade_gallery_cards g where g.card_id = a.card_id)' into v_arcade_n;
    if v_arcade_n <> 43 then
      raise exception 'STOP: arcade_gallery_cards 에 아케이드 전용 카드가 %/43 장만 있습니다. 아무것도 바꾸지 않았습니다', v_arcade_n;
    end if;
  end if;

  -- 갤러리 행 대상 = 기존 도감 457 + 아케이드 전용 43 (아케이드 전용이 나중에 도감 목록에 들어가도 중복 없음)
  create temp table _gg_target on commit drop as
    select card_id from _gg_base union select card_id from _gg_arcade;

  select count(*) into v_gal_before from public.gallery g where g.user_id = v_uid and g.card_id in (select card_id from _gg_target);

  -- 1) gallery: 없는 카드만 추가, 있는 행은 그대로
  insert into public.gallery (user_id, card_id, count, mvp_count, first_at, last_at)
  select v_uid, t.card_id, 0, 0, now(), now() - interval '1 minute'
    from _gg_target t
  on conflict (user_id, card_id) do nothing;
  get diagnostics v_gal_added = row_count;

  -- 2) 기존 도감 카드 중 서버 수집 기록이 없는 카드 → arcade_gallery_v5
  create temp table _gg_missing on commit drop as
    select c.card_id from _gg_catalog c
     where c.card_id not in (select e.card_id from public.verified_game_events e where e.user_id = v_uid and e.event_kind = 'card_acquired')
       and c.card_id not in (select b.card_id from public.battle_acquisitions_v2 b where b.user_id = v_uid);

  if to_regclass('public.arcade_gallery_v5') is not null then
    delete from _gg_missing m
     where m.card_id in (select a.card_id from public.arcade_gallery_v5 a where a.user_id = v_uid);
  end if;

  if exists (select 1 from _gg_missing) then
    if to_regclass('public.arcade_gallery_v5') is null or to_regclass('public.arcade_sessions_v5') is null then
      raise exception 'STOP: arcade_gallery_v5 / arcade_sessions_v5 테이블이 없어 서버 수집 기록을 넣을 수 없습니다';
    end if;
    if to_regprocedure('public._gallery_ids(uuid)') is not null
       and position('arcade_gallery_v5' in pg_get_functiondef('public._gallery_ids(uuid)'::regprocedure)) = 0 then
      raise exception 'STOP: 서버 _gallery_ids 가 arcade_gallery_v5 를 세지 않습니다. 아무것도 바꾸지 않았습니다';
    end if;

    create temp table _gg_sess (session_id bigint primary key, card_id text not null) on commit drop;
    with s as (
      insert into public.arcade_sessions_v5 (user_id, request, seed, options, engine_hash, status, created_at, expires_at)
      select v_uid, gen_random_uuid(), 0,
             jsonb_build_object('admin_gallery_grant', 'stevejean77', 'card_id', m.card_id),
             'admin_gallery_grant', 'settled',
             timestamptz '2020-01-01 00:00:00+09', timestamptz '2020-01-01 02:00:00+09'
        from _gg_missing m
      returning id, options->>'card_id' as card_id
    )
    insert into _gg_sess (session_id, card_id) select id, card_id from s;

    insert into public.arcade_gallery_v5 (session_id, user_id, card_id, created_at)
    select s.session_id, v_uid, s.card_id, now() from _gg_sess s;
    get diagnostics v_srv_added = row_count;
  end if;

  insert into _gg_result values (v_uid, v_email, v_by,
    (select count(*) from _gg_target), v_catalog_n, (select count(*) from _gg_arcade),
    v_gal_added, v_srv_added, v_gal_before);
end
$grant$;

commit;

-- 확인용 결과
select r.email                                   as "계정 이메일",
       r.user_id                                 as "계정 id",
       r.matched_by                              as "계정 찾은 방법",
       r.gallery_total                           as "갤러리 대상 카드 수",
       r.catalog_total                           as "기존 도감 카드 수",
       r.arcade_only_total                       as "아케이드 전용 카드 수",
       r.gallery_rows_before                     as "실행 전 gallery 행",
       r.gallery_rows_added                      as "이번에 추가한 gallery 행",
       r.server_records_added                    as "이번에 추가한 서버 수집 기록",
       (select count(*) from public.gallery g
         where g.user_id = r.user_id)            as "gallery 행 전체(대상 외 포함)",
       public._gallery_have(r.user_id)           as "서버 수집 도감 카드 수",
       (select count(*) from public.gallery g
         where g.user_id = r.user_id and g.card_id between '10556' and '10598') as "gallery 아케이드 전용 행",
       (select count(*) from public.gallery g
         where g.user_id = r.user_id and g.card_id in ('10334', '10335')) as "히든 10334·10335 행(추가 안 함)"
  from _gg_result r;
