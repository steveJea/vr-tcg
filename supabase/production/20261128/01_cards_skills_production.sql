-- =====================================================================
-- 2026-11-28 실섭 배포 (#677~#746, 테섭 e06e2c19 기준) ① 카드·스킬 데이터
--  · 신규 카드 12장 전투 메타 (NPC 10장 + 플레이어 카드 [각성] 임나리 10546 · 윤정호 10548, 뽑기 미공개 gacha=false) — #725
--  · 스킬 레벨업 해금 메타: 11/21 새 액티브 4개(10462·10264·10389·10451, #683) · 10546 스킬 4개 · 정연아 10362 (#726)
-- 엔진 해시는 여기서 바꾸지 않음 (마지막 03_engine_hash_production.sql 에서 한 번에 맞춤).
-- 값은 테섭 e06e2c19 staging_install.sql 과 11/20 운영본(51598b76)의 차이를 그대로 옮긴 것 (직접 고치지 말 것).
-- 여러 번 실행해도 안전. 삭제 없음. PRODUCTION ONLY (htarwisgkkphutxxnuak).
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7692130048193495360' then
    raise exception 'STOP: cards/skills 20261128 is production htarwisgkkphutxxnuak only; staging forbidden';
  end if;
end $guard$;

insert into public.battle_card_meta_v2 (id, definition)
select id, definition from jsonb_populate_recordset(null::public.battle_card_meta_v2, $j$[{"id":"10546","definition":{"MOR":50,"cost":62,"class":"ABYSS","grade":"MYTHIC RARE","gender":"FEMALE"}},
{"id":"10548","definition":{"MOR":14,"cost":16,"class":"WIND","grade":"RARE","gender":"MALE"}},
{"id":"10544","definition":{"MOR":30,"cost":19,"class":"FIRE","grade":"RARE","gender":"MALE"}},
{"id":"10545","definition":{"MOR":20,"cost":19,"class":"FIRE","grade":"RARE","gender":"MALE"}},
{"id":"10547","definition":{"MOR":60,"cost":39,"class":"ICE","grade":"SUPER RARE","gender":"FEMALE"}},
{"id":"10549","definition":{"MOR":99,"cost":34,"class":"WIND","grade":"HIGH RARE","gender":"FEMALE"}},
{"id":"10550","definition":{"MOR":75,"cost":40,"class":"ICE","grade":"SUPER RARE","gender":"MALE"}},
{"id":"10551","definition":{"MOR":50,"cost":20,"class":"DARK","grade":"RARE","gender":"MALE"}},
{"id":"10552","definition":{"MOR":50,"cost":21,"class":"DARK","grade":"RARE","gender":"FEMALE"}},
{"id":"10553","definition":{"MOR":90,"cost":37,"class":"ICE","grade":"SUPER RARE","gender":"FEMALE"}},
{"id":"10554","definition":{"MOR":90,"cost":35,"class":"WIND","grade":"HIGH RARE","gender":"FEMALE"}},
{"id":"10555","definition":{"MOR":80,"cost":31,"class":"DARK","grade":"HIGH RARE","gender":"FEMALE"}}]$j$::jsonb)
on conflict (id) do update set definition = excluded.definition;

insert into public.dispatch_card_meta (el, id, cls, grade)
select el, id, cls, grade from jsonb_populate_recordset(null::public.dispatch_card_meta, $j$[{"el":"-","id":"10546","cls":"-","grade":5},
{"el":"-","id":"10548","cls":"-","grade":1}]$j$::jsonb)
on conflict (id) do update set el = excluded.el, cls = excluded.cls, grade = excluded.grade;

insert into public.pvp_card_meta (id, cost, grade)
select id, cost, grade from jsonb_populate_recordset(null::public.pvp_card_meta, $j$[{"id":"10546","cost":62,"grade":"MYTHIC RARE"},
{"id":"10548","cost":16,"grade":"RARE"}]$j$::jsonb)
on conflict (id) do update set cost = excluded.cost, grade = excluded.grade;

insert into public.story_card_pool (id, name, gacha, grade)
select id, name, gacha, grade from jsonb_populate_recordset(null::public.story_card_pool, $j$[{"id":"10546","name":"[각성] 임나리","gacha":false,"grade":"MYTHIC RARE"},
{"id":"10548","name":"윤정호","gacha":false,"grade":"RARE"}]$j$::jsonb)
on conflict (id) do update set name = excluded.name, gacha = excluded.gacha, grade = excluded.grade;

insert into public.reward_card_catalog (card_id)
select card_id from jsonb_populate_recordset(null::public.reward_card_catalog, $j$[{"card_id":"10546"},
{"card_id":"10548"}]$j$::jsonb)
on conflict (card_id) do nothing;

insert into public.story_skill_meta (idx, unlock, card_id)
select idx, unlock, card_id from jsonb_populate_recordset(null::public.story_skill_meta, $j$[{"idx":1,"unlock":2,"card_id":"10462"},
{"idx":1,"unlock":2,"card_id":"10264"},
{"idx":1,"unlock":2,"card_id":"10389"},
{"idx":1,"unlock":2,"card_id":"10451"},
{"idx":1,"unlock":2,"card_id":"10546"},
{"idx":2,"unlock":5,"card_id":"10546"},
{"idx":3,"unlock":7,"card_id":"10546"},
{"idx":4,"unlock":10,"card_id":"10546"},
{"idx":1,"unlock":2,"card_id":"10362"}]$j$::jsonb)
on conflict (card_id, idx) do update set unlock = excluded.unlock;
commit;
