// 12/5(토) 운영 릴리스 준비물 생성기 (오프라인 전용: DB 접속·배포·비밀값 읽기 없음).
//  1) Edge Function 5개 운영 번들: 현재 테섭 dashboard_single_file.ts 에 공식 productionBundle() 규칙만 적용.
//  2) 테섭 전용 SQL(본인인증·게이트 켜기/끄기·#783 업적 서버 레벨)을 운영 DB 가드로 바꾼 운영판.
//     바꾸는 것은 DB 고유번호·안내 문구뿐이고, 각 치환은 정확히 정해진 횟수만 맞아야 한다(본문 동일).
//     추가: 06 레이드 상한(#799), 22 조직 의뢰(#807), 23 행동력·소탕 기록(#808).
// 사용: node tools/build_release_20261205.mjs  (쓰기) · --check (최신인지 확인)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { productionBundle } from './build_production_release.mjs';
const root = new URL('../', import.meta.url);
const rd = p => readFile(new URL(p, root), 'utf8');
export const OUT = 'supabase/production/20261205';
export const STAGING_ID = '7703759698107299042', PROD_ID = '7692130048193495360';
export const EDGES = ['pvp-verify-v3', 'guildbattle-verify-v4', 'arcade-verify-v5', 'story-tower-verify-v6', 'story-direct-verify-v7'];
const sub = (s, a, b, n, label) => { const c = s.split(a).length - 1; if (c !== n) throw Error(label + ': expected ' + n + ' x ' + JSON.stringify(a) + ', got ' + c); return s.replaceAll(a, b); };
const HEAD = src => `-- PRODUCTION ONLY (htarwisgkkphutxxnuak · DB 고유번호 ${PROD_ID}). 테섭 DB 에서는 STOP.\n-- 생성: node tools/build_release_20261205.mjs ← supabase/${src} (DB 가드·안내 문구만 운영으로 바꿈, 본문 동일)\n`;
export const SQL = [
  ['10_identity_verify_production.sql', 'identity_verify_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 4, 'idv id');
    s = sub(s, "raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';", "raise exception 'STOP: production htarwisgkkphutxxnuak only';", 1, 'idv stop');
    s = sub(s, 'staging ONLY. 형님이 staging SQL Editor 에서 직접 실행', '운영 ONLY. 형님이 운영 SQL Editor 에서 직접 실행', 1, 'idv head');
    s = sub(s, 'run age_19plus_staging.sql first', 'run age_19plus_production.sql first', 1, 'idv pre');
    s = sub(s, '선행: age_19plus_staging.sql', '선행: age_19plus_production.sql(11/20 운영 실행됨)', 1, 'idv pre2');
    return sub(s, "'identity_verify staging installed (DI HMAC only, flag unchanged)'", "'identity_verify production installed (DI HMAC only, flag unchanged)'", 1, 'idv done');
  }],
  ['10_identity_verify_check_production.sql', 'identity_verify_check_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'idvc id');
    s = sub(s, 'identity_verify_staging.sql 확인용 (읽기 전용 단일 SELECT). staging ONLY.', '10_identity_verify_production.sql 확인용 (읽기 전용 단일 SELECT). 모든 칸 true 여야 함.', 1, 'idvc head');
    return sub(s, ' as is_staging,', ' as is_production,', 1, 'idvc col');
  }],
  ['30_age_gate_on_production.sql', 'age_gate_on_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'on id');
    s = sub(s, "raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';", "raise exception 'STOP: production htarwisgkkphutxxnuak only';", 1, 'on stop');
    s = sub(s, 'run age_19plus_staging.sql first', 'run age_19plus_production.sql first', 1, 'on pre');
    s = sub(s, "  end if;\nend $guard$;", `  end if;
  -- 켜기 전 필수: 본인인증 SQL(10) 설치 + 심의용 계정 3개 부여(11). 없으면 켜지 않는다.
  if to_regprocedure('public.identity_verify_finish(uuid, text, boolean, text, text)') is null then
    raise exception 'STOP: run 10_identity_verify_production.sql first';
  end if;
  if to_regclass('public.review_age_grants') is null then
    raise exception 'STOP: run 11_review_accounts_age_verified_production.sql first (심의용 계정 3개)';
  end if;
  if (select count(*) from public.review_age_grants g join public.profiles p on p.id = g.user_id where p.age_verified) < 3 then
    raise exception 'STOP: run 11_review_accounts_age_verified_production.sql first (심의용 계정 3개가 아직 인증 표시 안 됨)';
  end if;
end $guard$;`, 1, 'on guard');
    s = sub(s, '-- 만 19세 본인인증 게이트 켜기 (staging cuyqchmdcnsgzkwyclji ONLY).', '-- 만 19세 본인인증 게이트 켜기 (운영 htarwisgkkphutxxnuak ONLY). 실행 순서의 맨 마지막.', 1, 'on head');
    return sub(s, '-- 켜기: 미인증 계정은 게임·결제가 막히고 본인인증 창이 뜹니다 (테섭 테스트 계정 전체에 해당). 확인 후 바로 끄세요.',
      '-- 켜기: 로그인한 미인증 계정은 게임·결제가 막히고 본인인증 창이 뜹니다 (운영 전 계정). 문제가 생기면 30_age_gate_off_production.sql 로 바로 끄세요.', 1, 'on note');
  }],
  ['30_age_gate_off_production.sql', 'age_gate_off_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'off id');
    s = sub(s, "raise exception 'STOP: staging cuyqchmdcnsgzkwyclji only';", "raise exception 'STOP: production htarwisgkkphutxxnuak only';", 1, 'off stop');
    s = sub(s, 'run age_19plus_staging.sql first', 'run age_19plus_production.sql first', 1, 'off pre');
    s = sub(s, '-- 만 19세 본인인증 게이트 끄기 (staging cuyqchmdcnsgzkwyclji ONLY).', '-- 만 19세 본인인증 게이트 끄기 (운영 htarwisgkkphutxxnuak ONLY). 문제 생기면 바로 실행.', 1, 'off head');
    return sub(s, '-- 끄기: 게이트를 다시 끕니다 (아무도 막지 않음).', '-- 끄기: 게이트를 다시 끕니다 (아무도 막지 않음). 인증 기록·심의용 계정 부여는 그대로 둡니다(다시 켜면 그대로 통과).', 1, 'off note');
  }],
  ['05_min_age18_hash_production.sql', 'min_age18_hash_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'age id');
    s = sub(s, "raise exception 'STOP: min age 18 hash staging cuyqchmdcnsgzkwyclji only; production forbidden';", "raise exception 'STOP: min age 18 hash production htarwisgkkphutxxnuak only; staging forbidden';", 1, 'age stop');
    s = sub(s, '-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: python3 tools/build_min_age18_sql.py (직접 고치지 말 것)', '-- 운영판: 이 파일은 직접 고치지 말 것 (원본 생성: python3 tools/build_min_age18_sql.py)', 1, 'age head');
    s = sub(s, '이전 값은 sheet_skills1127_staging.sql (11/27) 실행 후 값.', '이전 값은 sheet_skills1127_production.sql (11/27 스킬 30장) 실행 후 값 → 반드시 그 다음에 실행.', 1, 'age prev');
    return sub(s, 'sheet_skills1127_staging.sql 을 먼저 돌렸는지', 'sheet_skills1127_production.sql 을 먼저 돌렸는지', 1, 'age stop2');
  }],
  ['05_min_age18_hash_check_production.sql', 'min_age18_hash_check_staging.sql', s => sub(s, STAGING_ID, PROD_ID, 1, 'agec id')],
  ['20_ach_player_lv_production.sql', 'ach_player_lv_20261202_staging.sql', s => {
    s = sub(s, '-- STAGING ONLY (system_identifier 7703759698107299042). Run in the SQL Editor as one script.\n', '-- Run in the SQL Editor as one script. (#783 업적 「모험가의 길」 서버 레벨 지급 운영판)\n', 1, 'ach head');
    s = sub(s, STAGING_ID, PROD_ID, 1, 'ach id');
    s = sub(s, "raise exception 'STOP: this file is for staging only (production forbidden)';", "raise exception 'STOP: this file is for production htarwisgkkphutxxnuak only (staging/unknown DB refused)';", 1, 'ach stop');
    s = sub(s, '-- idempotent. 여러 번 실행해도 같은 상태가 된다. 운영 금지.', '-- idempotent. 여러 번 실행해도 같은 상태가 된다. 테섭 금지(테섭은 supabase/ach_player_lv_20261202_staging.sql).', 1, 'ach note');
    return sub(s, "'ach player_lv enabled — staging only'", "'ach player_lv enabled — production'", 1, 'ach done');
  }],
  ['20_ach_player_lv_check_production.sql', 'ach_player_lv_20261202_check_staging.sql', s => {
    s = sub(s, '-- STAGING ONLY 읽기만 함 (아무것도 바꾸지 않음). ach_player_lv_20261202_staging.sql 실행 후 한 줄로 확인.', '-- 운영 ONLY 읽기만 함 (아무것도 바꾸지 않음). 20_ach_player_lv_production.sql 실행 후 한 줄로 확인.', 1, 'achc head');
    return sub(s, STAGING_ID, PROD_ID, 1, 'achc id');
  }],
  ['21_dispatch_uid_fix_production.sql', 'dispatch_uid_fix_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 2, 'dsp id');
    s = sub(s, "raise exception 'STOP: this file is for staging only (production forbidden)';", "raise exception 'STOP: this file is for production htarwisgkkphutxxnuak only (staging/unknown DB refused)';", 1, 'dsp stop');
    s = sub(s, '-- STAGING ONLY. Supabase SQL Editor에 이 파일 전체를 한 번에 붙여 실행. 데이터는 바꾸지 않고 dispatch_start 함수만 교체.', '-- 운영 ONLY. 운영 SQL Editor에 이 파일 전체를 한 번에 붙여 실행. 데이터는 바꾸지 않고 dispatch_start 함수만 교체.', 1, 'dsp head');
    return sub(s, 'system_identifier 7692130048193495360. 운영 SQL 아님. 엔진 해시·프론트 변경 없음.', 'system_identifier 7692130048193495360. 테섭 금지(테섭은 supabase/dispatch_uid_fix_staging.sql). 엔진 해시·프론트 변경 없음.', 1, 'dsp note');
  }],
  ['21_dispatch_uid_fix_check_production.sql', 'dispatch_uid_fix_check_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'dspc id');
    return sub(s, '-- 확인용 (읽기 전용, staging): ok = true 면 파견 uid 모호함 수정이 적용된 상태', '-- 확인용 (읽기 전용, 운영): ok = true 면 파견 uid 모호함 수정이 적용된 상태', 1, 'dspc head');
  }],
  ['06_raid_hitcap30k_weak_production.sql', 'raid_hitcap30k_weak_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'raid id');
    s = sub(s, "raise exception 'STOP: raid hit cap 30k/weak staging cuyqchmdcnsgzkwyclji only; production forbidden';", "raise exception 'STOP: raid hit cap 30k/weak production htarwisgkkphutxxnuak only; staging forbidden';", 1, 'raid stop');
    s = sub(s, '-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: node tools/build_raid_hitcap30k_weak_sql.mjs (직접 고치지 말 것)', '-- 운영판: 이 파일은 직접 고치지 말 것 (원본 생성: node tools/build_raid_hitcap30k_weak_sql.mjs). 테섭 금지.', 1, 'raid head');
    return sub(s, 'min_age18_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.', '05_min_age18_hash_production.sql 을 먼저 돌렸는지 확인해 주세요.', 1, 'raid prev');
  }],
  ['06_raid_hitcap30k_weak_check_production.sql', 'raid_hitcap30k_weak_check_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'raidc id');
    return sub(s, '-- 확인용 (읽기 전용): ok = true 면 정상', '-- 06_raid_hitcap30k_weak_production.sql 확인용 (읽기 전용 단일 SELECT). ok = true 여야 함.', 1, 'raidc head');
  }],
  ['22_guild_quest_claim_production.sql', 'guild_quest_claim_enable_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'gqc id');
    s = sub(s, "raise exception 'STOP: guild quest claim enable is staging cuyqchmdcnsgzkwyclji only; production forbidden';", "raise exception 'STOP: guild quest claim enable is production htarwisgkkphutxxnuak only; staging forbidden';", 1, 'gqc stop');
    s = sub(s, '-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.', '-- 운영 ONLY (htarwisgkkphutxxnuak). 테섭 금지(테섭은 supabase/guild_quest_claim_enable_staging.sql).', 1, 'gqc head');
    return sub(s, '-- 확인: supabase/guild_quest_claim_enable_check_staging.sql (ok = true 면 정상)', '-- 확인: supabase/production/20261205/22_guild_quest_claim_check_production.sql (ok = true 면 정상)', 1, 'gqc chk');
  }],
  ['22_guild_quest_claim_check_production.sql', 'guild_quest_claim_enable_check_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'gqcc id');
    return sub(s, '-- 확인용 (읽기 전용): guild_quest_claim_enable_staging.sql 실행 뒤 ok = true 면 정상', '-- 확인용 (읽기 전용): 22_guild_quest_claim_production.sql 실행 뒤 ok = true 면 정상', 1, 'gqcc head');
  }],
  ['23_guild_quest_stamina_phase_log_production.sql', 'guild_quest_stamina_phase_log_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'gqs id');
    s = sub(s, "raise exception 'STOP: guild quest stamina/phase log is staging cuyqchmdcnsgzkwyclji only; production forbidden';", "raise exception 'STOP: guild quest stamina/phase log is production htarwisgkkphutxxnuak only; staging forbidden';", 1, 'gqs stop');
    s = sub(s, '-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.', '-- 운영 ONLY (htarwisgkkphutxxnuak). 테섭 금지(테섭은 supabase/guild_quest_stamina_phase_log_staging.sql).', 1, 'gqs head');
    s = sub(s, '-- 선행: guild_quest_claim_enable_staging.sql (#807). 삭제 없음, create or replace 중심, 여러 번 실행해도 안전.', '-- 선행: 22_guild_quest_claim_production.sql (#807). 삭제 없음, create or replace 중심, 여러 번 실행해도 안전.', 1, 'gqs pre');
    s = sub(s, "raise exception 'STOP: run guild_quest_claim_enable_staging.sql first';", "raise exception 'STOP: run 22_guild_quest_claim_production.sql first';", 1, 'gqs pre2');
    return sub(s, '-- 확인: supabase/guild_quest_stamina_phase_log_check_staging.sql (ok = true 면 정상)', '-- 확인: supabase/production/20261205/23_guild_quest_stamina_phase_log_check_production.sql (ok = true 면 정상)', 1, 'gqs chk');
  }],
  ['23_guild_quest_stamina_phase_log_check_production.sql', 'guild_quest_stamina_phase_log_check_staging.sql', s => {
    s = sub(s, STAGING_ID, PROD_ID, 1, 'gqsc id');
    return sub(s, '-- 확인용 (읽기 전용): guild_quest_stamina_phase_log_staging.sql 실행 뒤 ok = true 면 정상', '-- 확인용 (읽기 전용): 23_guild_quest_stamina_phase_log_production.sql 실행 뒤 ok = true 면 정상', 1, 'gqsc head');
  }],
];
export async function files() {
  const out = new Map();
  for (const name of EDGES) out.set(`${OUT}/functions/${name}/dashboard_single_file.ts`, await productionBundle(name));
  for (const [dst, src, fn] of SQL) {
    const body = fn(await rd('supabase/' + src));
    if (body.includes(STAGING_ID) || /cuyqchmdcnsgzkwyclji/.test(body)) throw Error(dst + ' staging leak');
    out.set(`${OUT}/${dst}`, HEAD(src) + body);
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  for (const [name, content] of await files()) {
    const url = new URL(name, root);
    if (check) { let cur = ''; try { cur = await readFile(url, 'utf8'); } catch {} if (cur !== content) throw Error('stale ' + name + ' — run: node tools/build_release_20261205.mjs'); }
    else { await mkdir(new URL('.', url), { recursive: true }); await writeFile(url, content); }
  }
  console.log(`release 20261205: ${EDGES.length} production Edge bundles + ${SQL.length} production SQL ${check ? 'up to date' : 'written'}`);
}
