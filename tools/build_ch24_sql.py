#!/usr/bin/env python3
"""CH24 「체크메이트」 staging SQL 생성
입력: supabase/security_phase2_clears.sql 의 생성 블록 (node tools/build_phase2_catalog.mjs 먼저), js/story-data-ch24.js
출력: supabase/story_ch24_staging.sql · supabase/story_ch24_check_staging.sql
사용: python3 tools/build_ch24_sql.py [--check]
신규 전투 카드([각성] 임나리 10546 · 폭도A 10544 · 폭도B 10545)는 2026-11-26 형님 카드로 교체 (대역 없음).
엔진 해시 갱신·Edge Function 재배포는 supabase/new_cards_1126_staging.sql (tools/build_newcards1126_sql.py) 쪽."""
import json, re, sys
G = '7703759698107299042'
PTS = 1   # 시트 클리어 보상 '스탯 +1'. 24-6 프리미엄 소환권 10매는 형님 결정으로 안 넣음 (20-8·21-7·22-8·23-9 와 같이 스탯 1)
blk = open('supabase/security_phase2_clears.sql', encoding='utf8').read()
blk = blk[blk.index('-- BEGIN GENERATED PHASE2 STORY'):blk.index('-- END GENERATED PHASE2 STORY')]
rows = [l.rstrip(',;') for l in blk.split('\n') if re.match(r"^\(24,\d+,'',", l)]
for i, r in enumerate(rows):
    if r.endswith("'::jsonb)") is False: raise SystemExit(f'bad row {i}: {r[-40:]}')
s = open('js/story-data-ch24.js', encoding='utf8').read(); ch = json.loads(s[s.index('push(') + 5:s.rindex(')')])
P = ch['phases']
assert len(rows) == len(P), (len(rows), len(P))
cfg = ',\n  '.join(f"(24,{p['no']},'{p['type']}',{PTS},null,{0 if p.get('scene') else len(p['enemies']['ids'])})" for p in P)
scenes = [p['no'] for p in P if p.get('scene')]
sql = f"""-- =====================================================================
-- 스토리 챕터 24 「체크메이트」 (14 페이즈, 주인공 임나리)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). Supabase SQL Editor 에 전체를 붙여넣고 Run. 여러 번 실행해도 안전. 삭제 없음.
-- {('·'.join(f'24-{n}' for n in scenes) + ' 은 전투 없는 스토리 페이즈 (enemy_count=0).') if scenes else '대사 전용 페이즈 없음 (14개 모두 전투).'}
-- 24-14 는 진영 HP 보스전 (type=boss, 보스 임유리 ×6, 쓰러지면 2턴 후 부활). [각성] 임나리가 쓰러지면 김성진(스토리Lv 100, 배틀Lv 1) 난입 (17-14 와 같은 awaken).
-- 클리어 보상 = 시트대로 스탯 포인트 {PTS}. 마나 재충전 · 24-6 프리미엄 소환권은 넣지 않음 (형님 결정).
-- 신규 카드 ([각성] 임나리 10546 · 폭도A 10544 · 폭도B 10545) 반영 (2026-11-26, 대역 없음). 이 파일의 내용은 new_cards_1126_staging.sql 에도 들어 있음.
-- 엔진 해시 갱신은 new_cards_1126_staging.sql (이 파일에는 없음).
-- 생성: python3 tools/build_ch24_sql.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '{G}' then
    raise exception 'STOP: story ch24 staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;

insert into public.story_phase_config (chapter, phase, type, points, reward_grade, enemy_count) values
  {cfg}
on conflict (chapter, phase) do update set type = excluded.type, points = excluded.points, reward_grade = excluded.reward_grade, enemy_count = excluded.enemy_count;

-- battle_story_defs_v2 (tools/build_phase2_catalog.mjs 와 같은 값)
do $cat$
begin
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip ch24 catalog';
    return;
  end if;
  execute $s1$insert into public.battle_story_defs_v2(chapter,phase,variant,definition) values
{(','+chr(10)).join(rows)}
on conflict (chapter,phase,variant) do update set definition=excluded.definition;$s1$;
end $cat$;
commit;
"""
chk = f"""-- 읽기만 함. staging 전용. story_ch24_staging.sql 실행 후 한 줄 확인. 기대: ok=true
-- 생성: python3 tools/build_ch24_sql.py
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '{G}'
  and (select count(*) from public.story_phase_config where chapter = 24) = {len(P)}
  and (select count(*) from public.story_phase_config where chapter = 24 and enemy_count = 0) = {len(scenes)}
  and (select count(*) from public.story_phase_config where chapter = 24 and points = {PTS}) = {len(P)}
  and (select type from public.story_phase_config where chapter = 24 and phase = 14) = 'boss'
  and (select enemy_count from public.story_phase_config where chapter = 24 and phase = 14) = 6
  and (select count(*) from public.battle_story_defs_v2 where chapter = 24 and variant = '') = {len(P)}
  and (select definition->>'bossId' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10325'
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 1 and variant = '') = 200
  and (select (definition->>'mana')::int from public.battle_story_defs_v2 where chapter = 24 and phase = 2 and variant = '') = 150
  and (select definition->'rules'->'revive'->0->>'id' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10325'
  and (select definition->'awaken'->>'id' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10060'
  and (select definition->'awaken'->>'on' from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = '10546'
  and (select jsonb_array_length(definition->'party'->'mustLive') from public.battle_story_defs_v2 where chapter = 24 and phase = 14 and variant = '') = 0
) as ok;
"""
out = {'supabase/story_ch24_staging.sql': sql, 'supabase/story_ch24_check_staging.sql': chk}
if '--check' in sys.argv:
    bad = [f for f, t in out.items() if open(f, encoding='utf8').read() != t]
    if bad: raise SystemExit('stale: ' + ', '.join(bad))
    print('ch24 staging SQL up to date'); sys.exit(0)
for f, t in out.items(): open(f, 'w', encoding='utf8').write(t)
print('ch24 staging SQL:', len(rows), 'defs')
