// 균열 토벌 (12/2, 형님 승인 2차): 행동당 직접 피해 상한 15,000 → 30,000 (단계마다 ×1.1), 지속 피해 6,000 그대로,
// 약점 속성 공격력 ×1.25 가 실제로 들어가게 (js/raid-core.js 만 수정 → guildbattle 엔진 해시 1개만 바뀜).
// _raid_numbers_v4 hit_cap/tick_cap 을 클라이언트와 같은 값으로 + 엔진 해시 교체.
// 이전 단계 raid_hitcap15k_staging.sql 을 돌렸든(abd91862…) 안 돌렸든(dcfa5aa1…) 이 파일 하나로 새 값이 됨.
// 출력: supabase/raid_hitcap30k_weak_staging.sql · supabase/raid_hitcap30k_weak_check_staging.sql (STAGING ONLY)
// 사용: node tools/build_raid_hitcap30k_weak_sql.mjs [--check]
import { readFile, writeFile } from 'node:fs/promises';
import { HIT_CAP, TICK_CAP, CAP_GROWTH } from '../js/raid-core.js';
const root = new URL('../', import.meta.url), rd = p => readFile(new URL(p, root), 'utf8');
const G = '7703759698107299042';
const OLDS = ['abd91862cf30ca7758ff783a51161f3a2dd51220ac517e5fdec2851acc4211bb',   // raid_hitcap15k_staging.sql (#798) 실행 후 값
  'dcfa5aa136fd712b43ea4fb14946a5a80127bd1b8ad5c248e15a42882a9a8fea'];  // min_age18_hash_staging.sql (12/2) 실행 후 값
const NEW = (await rd('js/guildbattle-engine-version.js')).match(/[0-9a-f]{64}/)[0];
if (OLDS.includes(NEW)) throw Error('엔진 해시가 그대로입니다 — node tools/build_phase4_engine.mjs 먼저');
const p4 = await rd('supabase/security_phase4_raid_guildwar.sql');
const m = p4.match(/create or replace function public\._raid_numbers_v4\(\) returns jsonb language sql immutable as \$\$ select '([\s\S]*?)'::jsonb \$\$;/);
if (!m) throw Error('_raid_numbers_v4 를 찾지 못함');
const N = JSON.parse(m[1]);
if (N.hit_cap !== HIT_CAP || N.tick_cap !== TICK_CAP || N.hit_cap_growth !== CAP_GROWTH) throw Error('SQL 상한과 js/raid-core.js 가 다름');
const cap1 = HIT_CAP * N.attempt_hits;
const sql = `-- =====================================================================
-- 12/2 균열 토벌 2차: 행동 1번(일반 공격·스킬) 직접 피해 상한 → ${HIT_CAP.toLocaleString('en-US')}, 턴 시작·끝 지속 피해(출혈·중독·화상·저주)는 ${TICK_CAP.toLocaleString('en-US')} 그대로,
-- 약점 속성 공격력 ×1.25 실제 적용 (엔진 수정).
-- 둘 다 단계마다 ×${CAP_GROWTH}. 서버 _raid_numbers_v4 의 hit_cap·tick_cap 을 클라이언트(js/raid-core.js)와 같은 값으로 맞추고
-- guildbattle 엔진 해시 1개를 갱신 (토벌·세력전 공용 엔진). 이전 raid_hitcap15k_staging.sql 실행 여부와 상관없이 됨. 삭제 없음. 여러 번 실행해도 안전.
-- 먼저 Edge Function guildbattle-verify-v4 를 새 dashboard_single_file.ts 로 재배포한 뒤 실행.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 생성: node tools/build_raid_hitcap30k_weak_sql.mjs (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '${G}' then
    raise exception 'STOP: raid hit cap 30k/weak staging cuyqchmdcnsgzkwyclji only; production forbidden';
  end if;
end $guard$;
${m[0]}
do $hash$
begin
  update public.guildbattle_policy_v4 set engine_hash = '${NEW}' where singleton and engine_hash in (${[...OLDS, NEW].map(h => `'${h}'`).join(', ')});
  if not exists (select 1 from public.guildbattle_policy_v4 where singleton and engine_hash = '${NEW}') then
    raise exception 'STOP: guildbattle 엔진 해시가 예상과 다릅니다. min_age18_hash_staging.sql 을 먼저 돌렸는지 확인해 주세요.';
  end if;
  if (public._raid_numbers_v4()->>'hit_cap')::int <> ${HIT_CAP} or (public._raid_numbers_v4()->>'tick_cap')::int <> ${TICK_CAP} or public._raid_attempt_cap_v4(1) <> ${cap1} then
    raise exception 'STOP: 토벌 상한 값이 예상과 다릅니다.';
  end if;
end $hash$;
commit;
`;
const chk = `-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '${G}'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '${NEW}'
  and (public._raid_numbers_v4()->>'hit_cap')::int = ${HIT_CAP}
  and (public._raid_numbers_v4()->>'tick_cap')::int = ${TICK_CAP}
  and (public._raid_numbers_v4()->>'hit_cap_growth')::numeric = ${CAP_GROWTH}
  and public._raid_attempt_cap_v4(1) = ${cap1}
) as ok;
`;
const out = { 'supabase/raid_hitcap30k_weak_staging.sql': sql, 'supabase/raid_hitcap30k_weak_check_staging.sql': chk };
for (const [f, s] of Object.entries(out)) {
  if (process.argv.includes('--check')) { if (await rd(f).catch(() => '') !== s) throw Error('stale ' + f + ' → node tools/build_raid_hitcap30k_weak_sql.mjs'); }
  else await writeFile(new URL(f, root), s);
}
console.log('raid hit cap SQL', NEW.slice(0, 12), `hit ${HIT_CAP} · tick ${TICK_CAP} · attempt ${cap1}`);
