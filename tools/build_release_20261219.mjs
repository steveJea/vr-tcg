// 2026-12-19 22:00 KST 운영 릴리스(12/8 → 12/19 staging 전체 이관) 준비물 생성기
// 오프라인 전용: DB 접속·배포·비밀값 읽기 없음.
//  1) Edge Function 5종 운영 번들: 현재 staging dashboard_single_file.ts → productionBundle()
//  2) 운영 SQL 패키지 (supabase/production/20261219/):
//     - 00_pre_check_production.sql
//     - 01_schema_and_data_production.sql
//     - 02_functions_and_hashes_production.sql
//     - 99_post_check_production.sql
// 사용: node tools/build_release_20261219.mjs [--check]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { productionBundle } from './build_production_release.mjs';
import { splitStatements, stripLeadingComments } from './sql_statements.mjs';

const root = new URL('../', import.meta.url);
const rd = p => readFile(new URL(p, root), 'utf8');

export const OUT = 'supabase/production/20261219';
export const STAGING_ID = '7703759698107299042';
export const PROD_ID = '7692130048193495360';
export const PROD_REF = 'htarwisgkkphutxxnuak';
export const STAGING_REF = 'cuyqchmdcnsgzkwyclji';

export const EDGES = [
  'pvp-verify-v3',
  'guildbattle-verify-v4',
  'arcade-verify-v5',
  'story-tower-verify-v6',
  'story-direct-verify-v7',
];

export const EXPECTED_HASHES = {
  pvp_policy_v3: '307ac728c1307af0b2bb7df84394a7ac08a99009a6c80a8c9b264c6d112f63a8',
  guildbattle_policy_v4: '6eea9817b9e5d6842f1a058beae03c767d7a977d481fb126fd818e7efdb35872',
  arcade_policy_v5: 'b1f672f371bed94a593f371f6b5b02c6548beed697cded014a556e8a58336e92',
  battle_replay_policy_v6: '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0',
  battle_replay_policy_v7: 'd160ec0849417e0b0ef571197d1a3ca0f0cff6b2ccdf7532eaac0cf84b714496',
};

function stripWrapperStatements(sql, sourceName, opts = {}) {
  const kept = [];
  for (const raw of splitStatements(sql)) {
    const s = stripLeadingComments(raw).trim();
    if (!s) continue;
    if (/^(begin|commit);$/i.test(s)) continue;
    if (/^notify\s+pgrst/i.test(s)) continue;
    if (/^select\s+'[^']*'\s+as\s+result;$/i.test(s)) continue;
    // Strip staging-only cluster guard blocks (we add a unified production guard at top of file)
    if (s.includes(STAGING_ID) && /^do\s+\$/i.test(s)) {
      // Preserve any non-guard precondition checks inside the block by replacing only the cluster check
      if (s.includes('to_regprocedure') || s.includes('to_regclass') || s.includes('not exists')) {
        const patched = s
          .replace(/'STOP:[^']*(?:staging|cuyqchmdcnsgzkwyclji|7703759698107299042)[^']*'/gi, "'STOP: production " + PROD_REF + " only; staging forbidden'")
          .replaceAll(STAGING_ID, PROD_ID)
          .replaceAll(STAGING_REF, PROD_REF);
        kept.push(patched.trim());
      }
      continue;
    }
    if (s.includes(STAGING_ID) || s.includes(STAGING_REF)) {
      throw new Error(sourceName + ': unexpected staging reference remaining in statement: ' + s.slice(0, 120));
    }
    if (opts.onlyStorySkillMeta && !s.includes('story_skill_meta')) continue;
    kept.push(raw.trim());
  }
  return kept.join('\n\n');
}

function buildPreCheckSql() {
  return `-- =====================================================================
-- 00. 운영 DB 배포 전 사전 점검 (읽기 전용 단일 SELECT · 2026-12-19)
-- PRODUCTION ONLY (${PROD_REF} · system_identifier ${PROD_ID})
-- 모든 컬럼이 true (특히 ok = true) 여야 다음 단계로 진행합니다.
-- =====================================================================
select
  ((select system_identifier::text from pg_catalog.pg_control_system()) = '${PROD_ID}') as is_production,
  (to_regprocedure('public._guild_quest_log_v5(uuid,text,text,integer,integer)') is not null) as has_guild_quest_log_v5,
  (to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is not null) as has_old_story_sweep,
  (to_regprocedure('public._phase7_prev_finish_v2(uuid,jsonb)') is not null
   and to_regprocedure('public._phase7_replayable(text,text,jsonb)') is not null) as has_phase7_replay,
  (to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)') is not null) as has_battle_session_start_v2,
  (exists (select 1 from public.pvp_policy_v3 where singleton)
   and exists (select 1 from public.guildbattle_policy_v4 where singleton)
   and exists (select 1 from public.arcade_policy_v5 where singleton)
   and exists (select 1 from public.battle_replay_policy_v6 where singleton)
   and exists (select 1 from public.battle_replay_policy_v7 where singleton)) as has_policy_rows,
  (to_regclass('public.sigil_defs') is not null
   and to_regclass('public.player_sigils') is not null
   and to_regclass('public.trade_listings') is not null
   and to_regclass('public.trade_offers') is not null
   and to_regclass('public.gallery') is not null
   and to_regclass('public.arcade_gallery_cards') is not null
   and to_regclass('public.battle_story_defs_v2') is not null
   and to_regclass('public.story_skill_meta') is not null) as has_core_tables,
  (to_regclass('public.review_age_grants') is not null) as has_review_age_grants,
  (
    ((select system_identifier::text from pg_catalog.pg_control_system()) = '${PROD_ID}')
    and to_regprocedure('public._guild_quest_log_v5(uuid,text,text,integer,integer)') is not null
    and to_regprocedure('public._phase2_old_story_sweep(integer,integer,integer)') is not null
    and to_regprocedure('public._phase7_prev_finish_v2(uuid,jsonb)') is not null
    and to_regprocedure('public._phase7_replayable(text,text,jsonb)') is not null
    and to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)') is not null
    and exists (select 1 from public.pvp_policy_v3 where singleton)
    and exists (select 1 from public.guildbattle_policy_v4 where singleton)
    and exists (select 1 from public.arcade_policy_v5 where singleton)
    and exists (select 1 from public.battle_replay_policy_v6 where singleton)
    and exists (select 1 from public.battle_replay_policy_v7 where singleton)
    and to_regclass('public.sigil_defs') is not null
    and to_regclass('public.player_sigils') is not null
    and to_regclass('public.trade_listings') is not null
    and to_regclass('public.trade_offers') is not null
    and to_regclass('public.gallery') is not null
    and to_regclass('public.arcade_gallery_cards') is not null
    and to_regclass('public.battle_story_defs_v2') is not null
    and to_regclass('public.story_skill_meta') is not null
  ) as ok;
`;
}

async function buildSchemaAndDataSql() {
  const parts = [
    ['1. 증표 v2 (전용 40종 LV1~6 · 범용 59종 · 기본 RPC)', 'supabase/sigil_v2_staging.sql', {}],
    ['2. 증표 뽑기 (테이블 · 풀 · 조각 교환 · 보스 소탕 드롭)', 'supabase/sigil_gacha_staging.sql', {}],
    ['3. 증표 소환 개편 (프리미엄/스페셜 증표 소환 · 심연석 즉시 교환 · 우편)', 'supabase/sigil_summon_staging.sql', {}],
    ['4. 증표 성장 (완제 조각 · 성급 · 레벨 · 재료 드롭 · story_sweep)', 'supabase/sigil_grow_staging.sql', {}],
    ['5. 전용 증표 해제 (player_sigils.off · sigil_off · 최종 _gear_snap)', 'supabase/sigil_off_1215_staging.sql', {}],
    ['6. 영혼석 상점 (최대 EX 중복 자동 교환 · 영혼석 상점 · 혼 결합)', 'supabase/soulstone_shop_staging.sql', {}],
    ['7. 거래소 합본 (지정 거래 보완 + 인재/장비 등급 1단계 차이 규칙)', 'supabase/trade_fix1214c_staging.sql', {}],
    ['8. 12/14 스킬 해금 레벨 3건 (김신현·오유나·길선재)', 'supabase/skills1214_staging.sql', { onlyStorySkillMeta: true }],
    ['9. 스토리 5-10 보스 순서 정리 (보스 10360 선두)', 'supabase/story_5_10_boss_first_1215_production.sql', {}],
    ['10. 아케이드 전용 신캐 43명(10556~10598) 도감 등록 + 과거 MVP 채움', 'supabase/arcade_gallery_newchars_1216_production.sql', {}],
    ['11. 스토리 보유 카드 본인 레벨 · 게스트 스테이지 레벨 유지 (debug 91b)', 'supabase/debug91b_story_guest_level_production.sql', {}],
    ['12. 도감 등급별 탭 분자 통일 (gallery_rewards ids 추가)', 'supabase/gallery_rewards_ids_1219_staging.sql', {}],
  ];

  const sections = [];
  for (const [title, file, opts] of parts) {
    const raw = await rd(file);
    const body = stripWrapperStatements(raw, file, opts);
    sections.push(`-- ---------------------------------------------------------------------
-- [${title}]
-- 원본: ${file}
-- ---------------------------------------------------------------------
${body}`);
  }

  return `-- =====================================================================
-- 01. 운영 스키마·데이터·기능 일괄 적용 (2026-12-19 22:00 이관)
-- PRODUCTION ONLY (${PROD_REF} · system_identifier ${PROD_ID}). 테섭 DB에서는 STOP.
-- 생성: node tools/build_release_20261219.mjs (직접 고치지 마세요)
-- 단일 트랜잭션 · 멱등적(여러 번 실행해도 안전). 점검 모드 ON 상태에서 실행하세요.
-- =====================================================================
begin;

do $prod_guard_01$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '${PROD_ID}' then
    raise exception 'STOP: 01_schema_and_data_production.sql is PRODUCTION (${PROD_REF}) ONLY; staging forbidden';
  end if;
end $prod_guard_01$;

${sections.join('\n\n')}

notify pgrst, 'reload schema';
commit;
`;
}

async function buildFunctionsAndHashesSql() {
  const hardeningRaw = await rd('supabase/story_verify_hardening_staging.sql');
  const hardeningBody = stripWrapperStatements(hardeningRaw, 'supabase/story_verify_hardening_staging.sql');

  return `-- =====================================================================
-- 02. 운영 엔진 해시 5종 갱신 + 스토리/탑 전투 검증 강화 (2026-12-19 22:00 이관)
-- PRODUCTION ONLY (${PROD_REF} · system_identifier ${PROD_ID}). 테섭 DB에서는 STOP.
-- 생성: node tools/build_release_20261219.mjs (직접 고치지 마세요)
--
-- [중요] 반드시 운영 Supabase Edge Function 5종을 먼저 배포한 직후 실행하세요!
--   1) pvp-verify-v3
--   2) guildbattle-verify-v4
--   3) arcade-verify-v5
--   4) story-tower-verify-v6
--   5) story-direct-verify-v7
--   (각 운영 번들: supabase/production/20261219/functions/<이름>/dashboard_single_file.ts)
--
-- 단일 트랜잭션 · 멱등적(여러 번 실행해도 안전).
-- =====================================================================
begin;

do $prod_guard_02$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '${PROD_ID}' then
    raise exception 'STOP: 02_functions_and_hashes_production.sql is PRODUCTION (${PROD_REF}) ONLY; staging forbidden';
  end if;
end $prod_guard_02$;

-- ---------------------------------------------------------------------
-- [1. 전투 검증 엔진 해시 5종 최신 운영 번들 기준 갱신]
-- ---------------------------------------------------------------------
do $engine_hashes_1219$
begin
  update public.pvp_policy_v3
     set engine_hash = '${EXPECTED_HASHES.pvp_policy_v3}'
   where singleton;
  update public.guildbattle_policy_v4
     set engine_hash = '${EXPECTED_HASHES.guildbattle_policy_v4}'
   where singleton;
  update public.arcade_policy_v5
     set engine_hash = '${EXPECTED_HASHES.arcade_policy_v5}'
   where singleton;
  update public.battle_replay_policy_v6
     set engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v6}'
   where singleton;
  update public.battle_replay_policy_v7
     set engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v7}'
   where singleton;

  if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '${EXPECTED_HASHES.pvp_policy_v3}')
     or not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '${EXPECTED_HASHES.guildbattle_policy_v4}')
     or not exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '${EXPECTED_HASHES.arcade_policy_v5}')
     or not exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v6}')
     or not exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v7}') then
    raise exception 'STOP: policy singleton row missing; engine_hash update failed';
  end if;
end $engine_hashes_1219$;

-- ---------------------------------------------------------------------
-- [2. 스토리·시련의 탑 전투 검증 강화 (서버 재계산 스위치 ON · 위조 승리 차단)]
-- 원본: supabase/story_verify_hardening_staging.sql
-- ---------------------------------------------------------------------
${hardeningBody}

notify pgrst, 'reload schema';
commit;
`;
}

function buildPostCheckSql() {
  return `-- =====================================================================
-- 99. 운영 DB 배포 후 최종 사후 검증 (읽기 전용 단일 SELECT · 2026-12-19)
-- PRODUCTION ONLY (${PROD_REF} · system_identifier ${PROD_ID})
-- 모든 항목이 true (특히 ok = true) 면 DB 이관이 정상 완료된 것입니다.
-- =====================================================================
with checks as (
  select
    ((select system_identifier::text from pg_catalog.pg_control_system()) = '${PROD_ID}') as is_production,
    (exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '${EXPECTED_HASHES.pvp_policy_v3}')
     and exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '${EXPECTED_HASHES.guildbattle_policy_v4}')
     and exists (select 1 from public.arcade_policy_v5 where singleton and engine_hash = '${EXPECTED_HASHES.arcade_policy_v5}')
     and exists (select 1 from public.battle_replay_policy_v6 where singleton and engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v6}' and enabled = true)
     and exists (select 1 from public.battle_replay_policy_v7 where singleton and engine_hash = '${EXPECTED_HASHES.battle_replay_policy_v7}' and enabled = true)) as hashes_and_switches_ok,
    (coalesce((select prosrc like '%story-verify-hardening-v1%' from pg_catalog.pg_proc where oid = to_regprocedure('public.battle_session_finish_v2(uuid,jsonb)')), false)) as story_hardening_ok,
    ((select count(*) from public.sigil_defs) >= 40
     and (select count(*) from public.sigil_gen_defs) = 59
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='player_sigils' and column_name='off')
     and to_regprocedure('public.ssum_status()') is not null
     and to_regprocedure('public.sigil_levelup(text,text)') is not null
     and to_regprocedure('public.sigil_off(text,boolean)') is not null) as sigil_all_ok,
    ((select count(*) from public.soulstone_rates) = 7
     and to_regprocedure('public.soulstone_status()') is not null
     and to_regprocedure('public.soulstone_buy(text,integer)') is not null
     and to_regprocedure('public.soul_combine(text)') is not null) as soulstone_ok,
    (to_regprocedure('public._trade_check_grade_gap(integer[],integer[])') is not null
     and to_regprocedure('public._trade_gear_rank(integer)') is not null
     and to_regprocedure('public.trade_direct_accept(bigint)') is not null) as trade_1214c_ok,
    ((select count(*) from public.story_skill_meta where (card_id, idx, unlock) in (('10062',1,2),('10256',1,2),('10047',1,3))) = 3) as skill_meta_ok,
    (coalesce((select definition->'enemies'->'ids'->>0 = '10360' from public.battle_story_defs_v2 where stage_key = '5:10'), false)) as story_5_10_ok,
    ((select count(*) from public.arcade_gallery_cards where card_id between '10556' and '10598') = 43) as arcade_43_gallery_ok,
    (coalesce((select prosrc like '%debug 91b: story guest card level%' from pg_catalog.pg_proc where oid = to_regprocedure('public.battle_session_start_v2(text,text,jsonb,uuid)')), false)) as debug91b_story_level_ok,
    (to_regprocedure('public._gallery_ids(uuid)') is not null
     and coalesce((select prosrc like '%''ids''%' from pg_catalog.pg_proc where oid = to_regprocedure('public._gallery_rewards_json(uuid)')), false)) as gallery_ids_ok
)
select
  *,
  (is_production and hashes_and_switches_ok and story_hardening_ok and sigil_all_ok and soulstone_ok
   and trade_1214c_ok and skill_meta_ok and story_5_10_ok and arcade_43_gallery_ok
   and debug91b_story_level_ok and gallery_ids_ok) as ok
from checks;
`;
}

function buildReadme() {
  return [
    '# 운영 이관 패키지 (2026-12-19 22:00 KST)',
    '',
    '`origin/staging`(12/8 이후 154개 커밋)을 운영(`main`, `ag.violenceroyale.com`, Supabase `' + PROD_REF + '`)으로 이관하기 위한 SQL 및 Edge Function 운영 번들입니다.',
    '',
    '## 실행 순서 (2026-12-19 22:00 KST)',
    '1. **점검 ON**: `supabase/maintenance_on_production.sql` 실행',
    '2. **사전 점검**: `00_pre_check_production.sql` 실행 → `ok = true` 확인',
    '3. **스키마·데이터 적용**: `01_schema_and_data_production.sql` 실행',
    '4. **Edge Function 5종 배포** (Supabase 운영 대시보드 `' + PROD_REF + '`에 아래 5개 파일 배포):',
    '   - `functions/pvp-verify-v3/dashboard_single_file.ts`',
    '   - `functions/guildbattle-verify-v4/dashboard_single_file.ts`',
    '   - `functions/arcade-verify-v5/dashboard_single_file.ts`',
    '   - `functions/story-tower-verify-v6/dashboard_single_file.ts`',
    '   - `functions/story-direct-verify-v7/dashboard_single_file.ts`',
    '5. **엔진 해시 5종 + 전투 검증 강화**: `02_functions_and_hashes_production.sql` 실행',
    '6. **PR 머지 및 프론트 배포**: `release/2026-12-19` → `main` 머지 (Cloudflare Pages 자동 배포 완료 확인)',
    '7. **사후 검증**: `99_post_check_production.sql` 실행 → `ok = true` 확인',
    '8. **점검 OFF**: `supabase/maintenance_off_production.sql` 실행',
    '',
    '## 재생성 및 검증',
    '```bash',
    'node tools/build_release_20261219.mjs --check',
    'node tools/test_release_20261219.mjs',
    '```',
    '',
  ].join('\n');
}

export async function generateAll() {
  const out = new Map();
  out.set(`${OUT}/00_pre_check_production.sql`, buildPreCheckSql());
  out.set(`${OUT}/01_schema_and_data_production.sql`, await buildSchemaAndDataSql());
  out.set(`${OUT}/02_functions_and_hashes_production.sql`, await buildFunctionsAndHashesSql());
  out.set(`${OUT}/99_post_check_production.sql`, buildPostCheckSql());
  out.set(`${OUT}/README.md`, buildReadme());
  for (const name of EDGES) {
    const bundle = await productionBundle(name);
    out.set(`${OUT}/functions/${name}/dashboard_single_file.ts`, bundle);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const out = await generateAll();
  for (const [rel, content] of out) {
    const url = new URL(rel, root);
    if (check) {
      const cur = await readFile(url, 'utf8').catch(() => null);
      if (cur !== content) {
        console.error('DRIFT:', rel);
        process.exit(1);
      }
    } else {
      await mkdir(new URL('.', url), { recursive: true });
      await writeFile(url, content, 'utf8');
    }
  }
  console.log(check ? `release 2026-12-19 check ok (${out.size} files)` : `release 2026-12-19 generated (${out.size} files)`);
}
