-- 읽기만 함. staging 전용. new_cards_1126_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_newcards1126_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select count(*) from public.battle_card_meta_v2 where id between '10544' and '10555') = 12
  and (select count(*) from public.story_card_pool where id in ('10546', '10548') and gacha = false) = 2
  and (select count(*) from public.story_skill_meta where card_id in ('10546', '10548')) = 4
  and (select count(*) from public.pvp_card_meta where id in ('10546', '10548')) = 2
  and (select count(*) from public.reward_card_catalog where card_id in ('10546', '10548')) = 2
  and (select count(*) from public.battle_story_defs_v2 where chapter in (21, 22, 23, 24) and variant = '') = 58
  and (select definition->'party'->'forced'->>0 from public.battle_story_defs_v2 where chapter = 21 and phase = 1 and variant = '') = '10550'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = '10547'
  and (select definition->'party'->'forced'->>0 from public.battle_story_defs_v2 where chapter = 23 and phase = 2 and variant = '') = '10555'
  and (select definition->'awaken'->>'on' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10546'
  and not exists (select 1 from public.battle_story_defs_v2 where chapter in (21, 22, 23, 24) and variant = '' and definition::text ~ '"10082"')
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '6904ceb0f07b76222a05fc6b360af47f13859b42a78590b2435db69927fa0904'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = 'e17c4b000c0ce0cafb6e0818725f6d3c8da56d60bc5846cc5008c82cc9975e07'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = 'd9254657d45c6e0d8ee4a42340186bb044cf4ef024668cf3d4945ced2d63377b'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = '69a2cfd23e3ce2f7d3e2ae84e941fca0849828b385dcc8e50046e0d4a7c16f46'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '7b81f7597a78316812bdf5605760c5040ea5738fbcafd4aec8f058ecc00f2804'
) as ok;
