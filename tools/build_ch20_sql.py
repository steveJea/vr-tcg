#!/usr/bin/env python3
"""CH20 「조금만 기다려줘」 staging SQL 생성 (+ 19-7 초기 마나 200 · 19-8~12 150, 11/26 시트)
입력: supabase/security_phase2_clears.sql 의 생성 블록 (node tools/build_phase2_catalog.mjs 먼저), js/story-data-ch20.js
출력: supabase/story_ch20_staging.sql · supabase/story_ch20_check_staging.sql
사용: python3 tools/build_ch20_sql.py [--check]
신규 카드·엔진 변경 없음 → 엔진 해시 그대로 (Edge Function 재배포 불필요)."""
import json, re, sys
G = '7703759698107299042'
PTS = 1   # 시트 클리어 보상 '스탯 +1' (CH18·19 는 +3). 20-8 프리미엄 소환권 10매는 형님 결정으로 안 넣음
blk = open('supabase/security_phase2_clears.sql', encoding='utf8').read()
blk = blk[blk.index('-- BEGIN GENERATED PHASE2 STORY'):blk.index('-- END GENERATED PHASE2 STORY')]
rows = [l.rstrip(',;') for l in blk.split('\n') if re.match(r"^\(20,\d+,'',|^\(19,(7|8|9|10|11|12),'',", l)]
for i, r in enumerate(rows):
    if r.endswith("'::jsonb)") is False: raise SystemExit(f'bad row {i}: {r[-40:]}')
s = open('js/story-data-ch20.js', encoding='utf8').read(); ch = json.loads(s[s.index('push(') + 5:s.rindex(')')])
P = ch['phases']
assert len(rows) == len(P) + 6, (len(rows), len(P))
cfg = ',\n  '.join(f"(20,{p['no']},'{p['type']}',{PTS},null,{0 if p.get('scene') else len(p['enemies']['ids'])})" for p in P)
scenes = [p['no'] for p in P if p.get('scene')]
sql = f"""-- =====================================================================
-- 스토리 챕터 20 「조금만 기다려줘」 (13 페이즈, 주인공 이혜경) + 19-7 초기 마나 200 · 19-8~19-12 초기 마나 150 (11/26 시트)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- {'·'.join(f'20-{n}' for n in scenes)} 은 전투 없는 스토리 페이즈 (enemy_count=0, story_complete_scene).
-- 20-13 은 진영 HP 보스전 (type=boss, 보스 불량배-E). 불량배-D 는 쓰러지면 2턴 후 부활.
-- 클리어 보상 = 시트대로 스탯 포인트 {PTS} (CH18·19 는 3). 마나 재충전 · 20-8 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 · 엔진 변경 없음 → 엔진 해시 그대로, Edge Function 재배포 불필요.
-- 생성: python3 tools/build_ch20_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: story ch20 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  {cfg}
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값). 19-7~19-12 는 초기 마나만 바뀜
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch20 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
{(','+chr(10)).join(rows)}
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
"""
chk = f"""-- 읽기만 함. staging 전용. story_ch20_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_ch20_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select count(*) from public.story_phase_config where chapter = 20) = {len(P)}
  and (select count(*) from public.story_phase_config where chapter = 20 and enemy_count = 0) = {len(scenes)}
  and (select count(*) from public.story_phase_config where chapter = 20 and points = {PTS}) = {len(P)}
  and (select type from public.story_phase_config where chapter = 20 and phase = 13) = 'boss'
  and (select enemy_count from public.story_phase_config where chapter = 20 and phase = 13) = 6
  and (select count(*) from public.battle_story_defs_v2 where chapter = 20 and variant = '') = {len(P)}
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = '10147'
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = '10146'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 20 and phase = 13 and variant = '') = 200
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 19 and phase = 7 and variant = '') = 200
  and (select count(*) from public.battle_story_defs_v2 where chapter = 19 and phase between 8 and 12 and variant = '' and (definition->>'mana')::int = 150) = 5
) as ok;
"""
out = {'supabase/story_ch20_staging.sql': sql, 'supabase/story_ch20_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, t in out.items() if open(f, encoding='utf8').read() != t]
    if bad: raise SystemExit('stale: ' + ', '.join(bad))
    print('ch20 staging SQL up to date'); sys.exit(0)
for f, t in out.items(): open(f, 'w', encoding='utf8').write(t)
print('ch20 staging SQL:', len(rows), 'defs (ch20', len(P), '+ 19-7~12)')
