#!/usr/bin/env python3
"""2026-11-26 형님 신규 카드 10544~10555 (캐릭터 시트 기초stat 545~556행 · 스킬 301~316행) staging SQL 생성
- NPC 10장 (data/npc_cards.csv) + 플레이어 카드 2장 (시트 NPC 칸 빈칸: [각성] 임나리 10546 · 윤정호 10548, data/cards.csv, gacha=false)
- CH21~24 대역(STANDIN) 전부 교체 → battle_story_defs_v2 다시 넣음
- 스킬 16개 (data/skills.json · js/skills.js) 가 엔진에 들어가 엔진 해시 5개 갱신
입력: supabase/security_phase2_clears.sql 생성 블록 (node tools/build_phase2_catalog.mjs 먼저), data/*.csv, data/skills.json, js/*-engine-version.js
출력: supabase/card_newcards_1126.sql (설치본용) · supabase/new_cards_1126_staging.sql · supabase/new_cards_1126_check_staging.sql
사용: python3 tools/build_newcards1126_sql.py [--check]"""
import csv, json, re, sys
G = '7703759698107299042'
NEW = [str(i) for i in range(10544, 10556)]
PLAYER = ['10546', '10548']
CH = (21, 22, 23, 24)
blk = open('supabase/security_phase2_clears.sql', encoding='utf8').read()
blk = blk[blk.index('-- BEGIN GENERATED PHASE2 STORY'):blk.index('-- END GENERATED PHASE2 STORY')]
rows = [l.rstrip(',') for l in blk.split('\n') if re.match(r"^\((21|22|23|24),\d+,'',", l)]
meta = [l for l in blk.split('\n') if l.startswith('insert into public.battle_card_meta_v2') and any(f"values ('{i}'," in l for i in NEW)]
assert len(meta) == len(NEW), len(meta)
cards = {r['id']: r for f in ('data/cards.csv', 'data/npc_cards.csv') for r in csv.DictReader(open(f, encoding='utf-8-sig'))}
assert all(i in cards for i in NEW)
SK = json.load(open('data/skills.json', encoding='utf8'))
STORY = {}
for c in CH:
    s = open(f'js/story-data-ch{c}.js', encoding='utf8').read(); STORY[c] = json.loads(s[s.index('push(') + 5:s.rindex(')')])['phases']
assert len(rows) == sum(len(STORY[c]) for c in CH), len(rows)

def h(f): return re.search(r'[0-9a-f]{64}', open(f).read()).group(0)
NEWH = {
    'pvp_policy_v3': h('js/pvp-engine-version.js'),
    'guildbattle_policy_v4': h('js/guildbattle-engine-version.js'),
    'arcade_policy_v5': h('js/arcade-engine-version.js'),
    'battle_replay_policy_v6': h('js/sweep-engine-version.js'),
    'battle_replay_policy_v7': re.search(r"DIRECT_V7 = '([0-9a-f]{64})'", open('js/battle-session.js').read()).group(1),
}
# 직전 해시 SQL = skill_lv_pstep_hash_staging.sql (PR #693, 11/24) 의 새 값
prev = open('supabase/skill_lv_pstep_hash_staging.sql', encoding='utf8').read()
OLD = {t: re.search(rf"update public\.{t} set engine_hash = '([0-9a-f]{{64}})'", prev).group(1) for t in NEWH}
upd = '\n'.join(f"  update public.{t} set engine_hash = '{v}' where singleton and engine_hash in ('{OLD[t]}', '{v}');" for t, v in NEWH.items())
need = '\n     or '.join(f"not exists (select 1 from public.{t} where singleton and engine_hash = '{v}')" for t, v in NEWH.items())

q = lambda s: s.replace("'", "''")
pool = ',\n'.join(f"  ('{i}','{cards[i]['grade']}','{q(cards[i]['name'])}',false)" for i in PLAYER)
skmeta = ',\n'.join(f"  ('{i}',{n},{s['unlock']})" for i in PLAYER for n, s in enumerate(SK.get(i, []), 1) if s['mode'] == 'active')
pvp = ',\n'.join(f"  ('{i}','{cards[i]['grade']}',{cards[i]['cost']})" for i in PLAYER)
names = ' · '.join(f"{cards[i]['name']} {i}" for i in NEW)

def player_rows(catalog):
    s = f"""insert into public.story_card_pool (id, grade, name, gacha) values
{pool}
on conflict (id) do update set grade = excluded.grade, name = excluded.name;

insert into public.story_skill_meta (card_id, idx, unlock) values
{skmeta}
on conflict (card_id, idx) do update set unlock = excluded.unlock;

insert into public.pvp_card_meta (id, grade, cost) values
{pvp}
on conflict (id) do update set grade = excluded.grade, cost = excluded.cost;
"""
    if catalog:
        s += "-- 도감 카탈로그 (security_phase1_rewards.sql 목록과 같게)\ninsert into public.reward_card_catalog (card_id) values " + ', '.join(f"('{i}')" for i in PLAYER) + " on conflict do nothing;\n"
    return s

card = f"""-- =====================================================================
-- 2026-11-26 신규 플레이어 카드 2장: [각성] 임나리 10546 (MYTHIC RARE, 스킬 4개) · 윤정호 10548 (RARE, 스킬 없음)
-- 캐릭터 시트 NPC 칸이 비어 있어 플레이어 카드 (우승찬 10533 과 같음). 뽑기 풀에는 넣지 않음 (gacha = false).
-- 카드 목록 · 스킬 해금 레벨 · PVP 덱 검증. staging_install.sql 에 포함 (reward_card_catalog 보다 먼저). 여러 번 실행해도 안전. 삭제 없음.
-- 생성: python3 tools/build_newcards1126_sql.py (직접 고치지 말 것)
-- =====================================================================
{player_rows(False)}"""

sql = f"""-- =====================================================================
-- 2026-11-26 형님 신규 카드 12장 (캐릭터 시트 기초stat 545~556행 · 스킬 301~316행)
--   {names}
-- · NPC 10장 (스토리 전용) + 플레이어 카드 2장 ([각성] 임나리 10546 · 윤정호 10548, 뽑기 미공개 gacha=false)
-- · CH21~24 대역 카드 전부 교체 → battle_story_defs_v2 (CH21~24) 다시 넣음. story_phase_config 는 그대로.
-- · 신규 스킬 16개가 엔진에 들어가 엔진 해시 5개 갱신.
-- 먼저 Edge Function 5개(pvp-verify-v3, guildbattle-verify-v4, arcade-verify-v5,
-- story-tower-verify-v6, story-direct-verify-v7)를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- 이전 해시는 skill_lv_pstep_hash_staging.sql (11/24) 실행 후 값. story_ch21~24_staging.sql 을 다시 돌릴 필요 없음 (이 파일에 포함).
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- 생성: python3 tools/build_newcards1126_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: new cards 1126 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

{player_rows(True)}
-- battle_card_meta_v2 (신규 12장) / battle_story_defs_v2 (CH21~24, tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip new cards catalog';
    return;
  end if;
  execute $s0${chr(10).join(meta)}$s0$;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
{(','+chr(10)).join(rows)}
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;

do $hash$
begin
{upd}
  if {need}
  then
    raise exception 'STOP: 엔진 해시가 예상과 다릅니다. skill_lv_pstep_hash_staging.sql 을 먼저 돌렸는지, Edge Function 5개를 재배포했는지 확인해 주세요.';
  end if;
end $hash$;
commit;
"""
def d(c, p): return next(x for x in STORY[c] if x['no'] == p)
chk = f"""-- 읽기만 함. staging 전용. new_cards_1126_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_newcards1126_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select count(*) from public.battle_card_meta_v2 where id between '10544' and '10555') = {len(NEW)}
  and (select count(*) from public.story_card_pool where id in ({', '.join(f"'{i}'" for i in PLAYER)}) and gacha = false) = {len(PLAYER)}
  and (select count(*) from public.story_skill_meta where card_id in ({', '.join(f"'{i}'" for i in PLAYER)})) = {skmeta.count('(')}
  and (select count(*) from public.pvp_card_meta where id in ({', '.join(f"'{i}'" for i in PLAYER)})) = {len(PLAYER)}
  and (select count(*) from public.reward_card_catalog where card_id in ({', '.join(f"'{i}'" for i in PLAYER)})) = {len(PLAYER)}
  and (select count(*) from public.battle_story_defs_v2 where chapter in (21, 22, 23, 24) and variant = '') = {len(rows)}
  and (select definition->'party'->'forced'->>0 from public.battle_story_defs_v2 where chapter = 21 and phase = 1 and variant = '') = '{d(21, 1)['party']['forced'][0]}'
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 22 and phase = 14 and variant = '') = '10547'
  and (select definition->'party'->'forced'->>0 from public.battle_story_defs_v2 where chapter = 23 and phase = 2 and variant = '') = '{d(23, 2)['party']['forced'][0]}'
  and (select definition->'awaken'->>'on' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10546'
  and not exists (select 1 from public.battle_story_defs_v2 where chapter in (21, 22, 23, 24) and variant = '' and definition::text ~ '"10082"'){''.join(f"{chr(10)}  and (select engine_hash from public.{t} where singleton) = '{v}'" for t, v in NEWH.items())}
) as ok;
"""
out = {'supabase/card_newcards_1126.sql': card, 'supabase/new_cards_1126_staging.sql': sql, 'supabase/new_cards_1126_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, s in out.items() if open(f, encoding='utf8').read() != s]
    if bad: sys.exit('stale: ' + ', '.join(bad) + ' → python3 tools/build_newcards1126_sql.py')
else:
    for f, s in out.items(): open(f, 'w', encoding='utf8').write(s)
print('new cards 1126 SQL:', len(rows), 'defs,', len(meta), 'card meta,', ', '.join(f'{t} {OLD[t][:8]}→{v[:8]}' for t, v in NEWH.items()))
