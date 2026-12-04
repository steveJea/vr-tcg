// PvP 봇 '불량배001'~'불량배100' (테섭 전용) SQL 생성기. 같은 입력 → 항상 같은 SQL.
//   node tools/build_pvp_bots_sql.mjs          → supabase/pvp_bots_*_staging.sql 4개 다시 쓰기
//   node tools/build_pvp_bots_sql.mjs --check  → 파일이 생성 결과와 같은지만 검사
// 덱: 점수대(800~1400)별 등급 틀 + 결정적 의사난수. MR 없음, UR 은 최상위 일부 봇의 무제한 리그 덱 1장만.
// 레벨: 5 이상, 점수대가 높을수록 조금 높게, 카드마다 들쭉날쭉, 점수대 상한은 약한 편.
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url);
const rd = p => readFileSync(new URL(p, ROOT), 'utf8');
export const STAGING_ID = '7703759698107299042';
export const ENGINE_HASH = '0817368ce9d9565a34e092ca9a6634dc0c72981ad7ac59744fb401662f380c31';
export const N_BOTS = 100;
export const LEAGUES = ['open', 'hr'];
export const MODES = { '1v1': 1, '3v3': 3, boss: 1 };
export const LV_CAP = { NORMAL: 20, RARE: 30, 'HIGH RARE': 40, 'SUPER RARE': 50, 'ULTRA RARE': 60 };
export const botNo = i => String(i).padStart(3, '0');
export const botName = i => '불량배' + botNo(i);
export const botId = i => `b0700000-0000-4000-8000-${String(i).padStart(12, '0')}`;
export const botUid = (i, id) => `pvpbot-${botNo(i)}-${id}`;

function parseCards() {
  const [h, ...rows] = rd('data/cards.csv').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const k = h.split(',');
  return rows.map(l => Object.fromEntries(l.split(',').map((v, i) => [k[i], v.trim()])));
}
const hash = s => { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619) >>> 0; } return x >>> 0; };
const rngOf = s => { let a = hash(s) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));

// 점수대 0~9 (60점 폭) 별 5장 등급 틀. 높은 점수대일수록 R/HR/SR 이 늘지만 SR 은 최대 2장.
const G = { N: 'NORMAL', R: 'RARE', HR: 'HIGH RARE', SR: 'SUPER RARE', UR: 'ULTRA RARE' };
export const TEMPLATES = [
  'N N N N R', 'N N N R R', 'N N R R R', 'N R R R HR', 'R R R HR HR',
  'R R HR HR HR', 'R R HR HR SR', 'R HR HR HR SR', 'R HR HR SR SR', 'HR HR HR SR SR'].map(t => t.split(' ').map(x => G[x]));
export const bandOf = rating => Math.max(0, Math.min(9, Math.floor((rating - 800) / 60)));
export const levelRange = band => ({ min: 5, max: 10 + band * 3 });   // 점수대 상한 (약한 편): 10 ~ 37
export const isUrBot = i => i % 2 === 0 && bandOf(baseRating(i)) === 9;   // 최상위 점수대의 짝수 번호만
export const baseRating = i => 800 + Math.round((i - 1) * 600 / (N_BOTS - 1));
const GRADE_ORD = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'];

export function generate() {
  const all = parseCards();
  const usable = all.filter(c => !c.base_id && !['ABYSS', 'VOID'].includes(c.class) && c.grade in LV_CAP);
  const byGrade = g => usable.filter(c => c.grade === g).sort((a, b) => a.id.localeCompare(b.id));
  const pools = Object.fromEntries(Object.keys(LV_CAP).map(g => [g, byGrade(g)]));
  const card = id => all.find(c => c.id === id);
  const bots = [];
  for (let i = 1; i <= N_BOTS; i++) {
    const base = baseRating(i), band = bandOf(base), lr = levelRange(band);
    const rb = rngOf('bot:' + i);
    const levels = {};   // 카드 id → 레벨 (봇 하나 안에서 같은 카드는 같은 레벨)
    const lvOf = id => {
      if (levels[id] != null) return levels[id];
      const r = rngOf(`lv:${i}:${id}`), g = card(id).grade;
      const target = 7.5 + band * 2.3 + (r() - 0.5) * 8 + (r() - 0.5) * 3;   // 들쭉날쭉: 대략 ±5
      const hi = Math.min(lr.max, LV_CAP[g] - 1 - ri(r, 0, 3));
      return (levels[id] = Math.max(lr.min, Math.min(hi, Math.round(target))));
    };
    const ratings = {}, record = {}, decks = {};
    for (const league of LEAGUES) for (const [mode, n] of Object.entries(MODES)) {
      const key = `${league}:${mode}`, r = rngOf(`deck:${i}:${key}`);
      const rating = Math.max(800, Math.min(1400, base + (i === 1 || i === N_BOTS ? 0 : ri(r, -9, 9))));
      ratings[key] = rating;
      const games = ri(r, 14, 58), wr = Math.min(0.72, 0.34 + band * 0.035 + (r() - 0.5) * 0.08);
      record[key] = { wins: Math.round(games * wr), losses: games - Math.round(games * wr) };
      const used = new Set(), slots = [];
      for (let s = 0; s < n; s++) {
        let grades = TEMPLATES[band].slice();
        if (league === 'hr') grades = grades.map(g => g === G.SR ? G.HR : g);
        // UR: 무제한 리그, 최상위 일부 봇, 리그·모드마다 첫 덱(슬롯 0)의 SR 1장만 UR 로
        if (league === 'open' && s === 0 && isUrBot(i)) grades[grades.lastIndexOf(G.SR)] = G.UR;
        if (mode === 'boss') {   // 첫 장 = 수비대장 (HR 이하): 틀에서 가장 낮은 등급을 맨 앞으로
          const lo = grades.reduce((m, g, k) => GRADE_ORD.indexOf(g) < GRADE_ORD.indexOf(grades[m]) ? k : m, 0);
          grades = [grades[lo], ...grades.filter((_, k) => k !== lo)];
        }
        const pickFrom = g => { const p = pools[g].filter(c => !used.has(c.id)); const c = p[Math.floor(r() * p.length)]; used.add(c.id); return c; };
        let cards = grades.map(pickFrom);
        if (league === 'hr') {   // 코스트 합 150 이하: 가장 비싼 장부터 같은 등급의 싼 카드로, 그래도 넘으면 한 등급 내림
          for (let guard = 0; cards.reduce((a, c) => a + +c.cost, 0) > 150 && guard < 40; guard++) {
            const idx = cards.map((_, j) => j).filter(j => !(mode === 'boss' && j === 0));   // 보스 리더는 그대로
            const k = idx.reduce((m, j) => +cards[j].cost > +cards[m].cost ? j : m, idx[0]);
            const g = cards[k].grade, cheaper = pools[g].filter(c => !used.has(c.id) && +c.cost < +cards[k].cost).sort((a, b) => +a.cost - +b.cost || a.id.localeCompare(b.id));
            const down = GRADE_ORD[Math.max(0, GRADE_ORD.indexOf(g) - 1)];
            const rep = cheaper.length ? cheaper[Math.floor(cheaper.length / 2)] : pools[down].filter(c => !used.has(c.id)).sort((a, b) => +a.cost - +b.cost)[0];
            used.delete(cards[k].id); used.add(rep.id); cards[k] = rep;
          }
        }
        slots.push(cards.map(c => c.id));
      }
      decks[key] = slots;
    }
    // 같은 덱 안 레벨이 모두 같으면 하나만 한 단계 흔듦
    for (const slots of Object.values(decks)) for (const d of slots) {
      d.forEach(lvOf);
      if (d.length > 1 && new Set(d.map(id => levels[id])).size === 1) { const id = d[d.length - 1]; levels[id] = levels[id] > levelRange(band).min ? levels[id] - 1 : levels[id] + 1; }
    }
    const owned = Object.keys(levels).sort().map(id => [id, levels[id]]);
    const plv = Math.max(8, Math.min(60, 12 + band * 4 + ri(rb, -3, 5)));
    bots.push({ i, no: botNo(i), name: botName(i), id: botId(i), band, base, ratings, record, decks, owned, plv, leader: decks['open:1v1'][0][0] });
  }
  return { bots, card };
}

// ---- 함수 패치 (문자열 1곳 교체 · 이미 바뀐 상태면 건너뜀 · 원문이 정확히 1번 나오지 않으면 STOP) ----
export const PATCHES = [
  { fn: 'public.pvp_start_v3(text,text,uuid,text,text)', what: '매칭: 봇은 가장 최근 시즌 점수로 후보 정렬',
    old: 'left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=season_',
    new: 'left join public.pvp_ratings_v3 r on r.user_id=x.user_id and r.league=p_league and r.mode=p_mode and r.season=(case when public._pvp_is_bot(x.user_id) then (select max(b.season) from public.pvp_ratings_v3 b where b.user_id=x.user_id and b.league=p_league and b.mode=p_mode and b.season<=season_) else season_ end)' },
  { fn: 'public.pvp_start_v3(text,text,uuid,text,text)', what: '시작: 봇은 새 시즌 점수 행을 만들지 않음',
    old: 'perform public._pvp_rating_v3(opp,p_league,p_mode,season_);',
    new: 'if not public._pvp_is_bot(opp) then perform public._pvp_rating_v3(opp,p_league,p_mode,season_); end if;' },
  { fn: 'public.pvp_start_v3(text,text,uuid,text,text)', what: '시작: 봇 방어 예약승(점수 +dl/2, def_wins) 없음',
    old: 'update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_;',
    new: 'update public.pvp_ratings_v3 set rating=rating+dl_/2,def_wins=def_wins+1,updated_at=now() where user_id=opp and league=p_league and mode=p_mode and season=season_ and not public._pvp_is_bot(opp);' },
  { fn: 'public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)', what: '정산: 플레이어가 이겨도 봇 점수·방어 기록 그대로',
    old: 'if a.opp_user is not null then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2',
    new: 'if a.opp_user is not null and not public._pvp_is_bot(a.opp_user) then update public.pvp_ratings_v3 set rating=rating-a.dl/2-a.dw/2' },
  { fn: 'public.pvp_claim_reward(text,text,date)', what: '시즌 순위 보상: 봇을 빼고 순위 계산',
    old: 'where league=p_league and mode=p_mode and season=p_season and games_verified>0) t where t.user_id=u;',
    new: 'where league=p_league and mode=p_mode and season=p_season and games_verified>0 and not public._pvp_is_bot(user_id)) t where t.user_id=u;' },
  { fn: 'public.friends_search(text)', what: '친구 검색에서 봇 제외',
    old: 'where p.id <> uid and (p.nickname ilike',
    new: 'where p.id <> uid and not public._pvp_is_bot(p.id) and (p.nickname ilike' },
  { fn: 'public.friend_request(uuid)', what: '봇에게 친구 신청 불가',
    old: "if not exists (select 1 from profiles where id = p_user) then raise exception 'invalid user'; end if;",
    new: "if not exists (select 1 from profiles where id = p_user) or public._pvp_is_bot(p_user) then raise exception 'invalid user'; end if;" },
  { fn: 'public.admin_list_users(text,integer,integer)', what: '관리자 계정 목록에서 봇 제외 (1/2)',
    old: "where p_search is null or p_search = ''",
    new: "where not public._pvp_is_bot(u.id) and (p_search is null or p_search = ''" },
  { fn: 'public.admin_list_users(text,integer,integer)', what: '관리자 계정 목록에서 봇 제외 (2/2)',
    old: "or coalesce(p.nickname, '') ilike '%' || p_search || '%'",
    new: "or coalesce(p.nickname, '') ilike '%' || p_search || '%') /*pvp-bots*/" },
];
const dq = (tag, s) => { if (s.includes('$' + tag + '$')) throw new Error('quote clash'); return `$${tag}$${s}$${tag}$`; };
// 같은 함수의 문장들은 한 번에 바꿔서 실행 (괄호가 두 곳에 걸친 경우도 안전)
export const GROUPS = [...new Set(PATCHES.map(p => p.fn))].map(fn => ({ fn, edits: PATCHES.filter(p => p.fn === fn) }));
// 아래 모든 SQL 은 파일 전체가 DO 블록 문장 하나 (임시표·begin/commit 없음) → 편집기가 문장·연결을 나눠도 통째로 성공하거나 통째로 취소
const fwd = g => ` declare src text; k int; o text[] := array[${g.edits.map(e => dq('o', e.old)).join(', ')}]; n text[] := array[${g.edits.map(e => dq('n', e.new)).join(', ')}];
 begin
  src := pg_get_functiondef('${g.fn}'::regprocedure);
  if position(n[1] in src) = 0 then
   for i in 1 .. array_length(o, 1) loop
    k := (length(src) - length(replace(src, o[i], ''))) / length(o[i]);
    if k <> 1 then raise exception 'STOP: pvp bots patch % (%번째 문장): 바꿀 문장이 % 번 보임 (1번이어야 함)', '${g.fn}', i, k; end if;
   end loop;
   for i in 1 .. array_length(o, 1) loop src := replace(src, o[i], n[i]); end loop;
   execute src;
  end if;
 end;`;
const back = g => ` declare src text; o text[] := array[${g.edits.map(e => dq('o', e.old)).join(', ')}]; n text[] := array[${g.edits.map(e => dq('n', e.new)).join(', ')}];
 begin
  src := pg_get_functiondef('${g.fn}'::regprocedure);
  if position(n[1] in src) > 0 then
   for i in reverse array_length(o, 1) .. 1 loop src := replace(src, n[i], o[i]); end loop;
   execute src;
  end if;
 end;`;
const guardIn = what => ` if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '${STAGING_ID}' then
  raise exception 'STOP: ${what} is staging cuyqchmdcnsgzkwyclji only; production htarwisgkkphutxxnuak forbidden';
 end if;`;

export function buildPatch() {
  return `-- =====================================================================
-- PvP 봇(불량배001~100) 1단계: 구분 표 + 함수 패치 (테섭 전용). 생성: node tools/build_pvp_bots_sql.mjs (직접 고치지 마세요)
--   pvp_bots 표(봇 계정 id 목록) · _pvp_is_bot() · 우편 차단 트리거 · 아래 함수의 문장 1곳씩 교체
${PATCHES.map(p => `--   ${p.fn.replace('public.', '')}: ${p.what}`).join('\n')}
--   PvP 엔진 해시(pvp_policy_v3)·엔진 JS 는 건드리지 않음. 여러 번 실행해도 안전 (이미 바뀐 곳은 건너뜀).
--   파일 전체가 DO 문장 하나: 중간에 실패하면 아무것도 안 바뀜 (편집기가 문장을 나눠 실행해도 안전)
--   다음: pvp_bots_seed_staging.sql → pvp_bots_check_staging.sql. 되돌리기: pvp_bots_rollback_staging.sql
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.
-- =====================================================================
do $pvpbots_patch$
begin
${guardIn('pvp bots patch')}

 create table if not exists public.pvp_bots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  no int not null unique check (no between 1 and ${N_BOTS}),
  nickname text not null unique,
  created_at timestamptz not null default now());
 alter table public.pvp_bots enable row level security;
 revoke all on public.pvp_bots from public, anon, authenticated;

 execute $f$create or replace function public._pvp_is_bot(p_uid uuid) returns boolean language sql stable security definer
  set search_path = pg_catalog, public, pg_temp as $$ select exists (select 1 from public.pvp_bots where user_id = p_uid) $$$f$;
 revoke all on function public._pvp_is_bot(uuid) from public, anon, authenticated;

 -- 우편: 봇 앞으로 들어오는 우편 줄은 버림 (전체 우편 복사·시즌패스·관리자 개별 우편 모두)
 execute $f$create or replace function public._pvp_bot_mail_block() returns trigger language plpgsql security definer
  set search_path = pg_catalog, public, pg_temp as $$
  begin
   if public._pvp_is_bot(new.user_id) then return null; end if;
   return new;
  end $$$f$;
 revoke all on function public._pvp_bot_mail_block() from public, anon, authenticated;
 drop trigger if exists pvp_bot_mail_block on public.player_mail;
 create trigger pvp_bot_mail_block before insert on public.player_mail for each row execute function public._pvp_bot_mail_block();

${GROUPS.map(fwd).join('\n')}

 if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '${ENGINE_HASH}') then
  raise exception 'STOP: PvP 엔진 해시가 예상(0817368c)과 다름 — 봇 패치 중단';
 end if;
end $pvpbots_patch$;
`;
}

const lit = s => `'${String(s).replace(/'/g, "''")}'`;
const SRC_COLS = 'no int, id uuid, name text, plv int, leader text, owned jsonb, ratings jsonb, record jsonb, decks jsonb';
const SRC = `jsonb_to_recordset(src) as s(${SRC_COLS})`;
// 봇 계정에 딸린 행 지우기 (시드 전 정리·되돌림 공용). ids 는 uuid[] 변수
const wipe = ids => ` delete from public.pvp_ratings_v3 where user_id = any(${ids});
 delete from public.pvp_decks where user_id = any(${ids});
 delete from public.player_state where user_id = any(${ids});
 delete from public.story_progress where user_id = any(${ids});
 delete from public.profiles where id = any(${ids});
 delete from public.pvp_bots where user_id = any(${ids});
 delete from auth.users where id = any(${ids}) and email like 'pvp-bot-%@bots.invalid';`;

export function buildSeed(gen = generate()) {
  const rows = gen.bots.map(b => ({ no: b.i, id: b.id, name: b.name, plv: b.plv, leader: b.leader, owned: b.owned, ratings: b.ratings, record: b.record, decks: b.decks }));
  const ids = [...new Set(gen.bots.flatMap(b => b.owned.map(o => o[0])))].sort();
  const want = ids.map(id => `(${lit(id)}, ${lit(gen.card(id).grade)})`).join(',');
  return `-- =====================================================================
-- PvP 봇(불량배001~100) 2단계: 계정·덱·점수 넣기 (테섭 전용). 생성: node tools/build_pvp_bots_sql.mjs (직접 고치지 마세요)
--   선행: pvp_bots_patch_staging.sql. 되돌리기: pvp_bots_rollback_staging.sql
--   파일 전체가 DO 문장 하나 (임시표·begin/commit 없음): 중간에 실패하면 아무것도 안 바뀌고, 편집기가 문장·연결을 나눠도 안전
--   다시 실행해도 안전: 앞서 (부분) 실행으로 남은 불량배 봇 행은 먼저 지우고 새로 넣음 (봇 id·메일 주소가 맞는 것만)
--   계정: auth.users (비밀번호 없음 · 로그인 막힘(banned_until) · 메일 주소 @bots.invalid) + profiles(닉네임 고정) + player_state + story_progress(보유 카드)
--   덱: 무제한·HR × 1v1·3v3·보스 전부, 점수: 지금 시즌(_pvp_season) 800~1400, games_verified>0 이라 순위표에 보임
--   MR 없음 · UR 은 최상위 일부 봇의 무제한 리그 첫 덱 1장만 · 장비·증표 없음 · 레벨 5~37
--   닉네임 '불량배001'~'불량배100' 을 봇이 아닌 계정이 쓰고 있으면 STOP (아무것도 안 바뀜)
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.
-- =====================================================================
do $pvpbots_seed$
declare
 src jsonb := ${dq('src', JSON.stringify(rows))}::jsonb;
 bot_ids uuid[]; taken_ text; col_ text; miss_ text; rec record; lm record; slot_ int; ids_ jsonb; uids_ jsonb; snap_ jsonb; lg_ text; md_ text; dk_ jsonb; bad_ text;
begin
${guardIn('pvp bots seed')}
 if to_regclass('public.pvp_bots') is null or to_regprocedure('public._pvp_is_bot(uuid)') is null then
  raise exception 'STOP: pvp_bots_patch_staging.sql 를 먼저 실행하세요';
 end if;
 if position('_pvp_is_bot' in pg_get_functiondef('public.pvp_start_v3(text,text,uuid,text,text)'::regprocedure)) = 0
    or position('_pvp_is_bot' in pg_get_functiondef('public.pvp_engine_settle_v3(uuid,bigint,text,jsonb,jsonb)'::regprocedure)) = 0 then
  raise exception 'STOP: 봇 점수 고정 패치가 없음 — pvp_bots_patch_staging.sql 를 먼저 실행하세요';
 end if;
 foreach col_ in array array['instance_id','aud','role','encrypted_password','email_confirmed_at','banned_until','raw_app_meta_data','raw_user_meta_data','created_at','updated_at'] loop
  if not exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = col_) then
   raise exception 'STOP: auth.users 에 % 열이 없음', col_; end if;
 end loop;
 select string_agg(w.id || ':' || w.g, ', ') into miss_ from (values ${want}) w(id, g)
  left join public.pvp_card_meta cm on cm.id = w.id where cm.id is null or cm.grade <> w.g;
 if miss_ is not null then raise exception 'STOP: pvp_card_meta 에 없거나 등급이 다른 카드: %', miss_; end if;
 if not exists (select 1 from public.pvp_policy_v3 where singleton and engine_hash = '${ENGINE_HASH}') then
  raise exception 'STOP: PvP 엔진 해시가 예상(0817368c)과 다름';
 end if;

 -- 0) 시드 전 정리: 이전 (부분) 실행으로 남은 봇 행 (같은 봇 id)
 select coalesce(array_agg(s.id), '{}') into bot_ids from ${SRC};
${wipe('bot_ids')}
 if exists (select 1 from auth.users where id = any(bot_ids)) then
  raise exception 'STOP: 봇 id 를 봇이 아닌 계정이 쓰고 있음';
 end if;
 if exists (select 1 from public.pvp_bots) then
  raise exception 'STOP: 이 파일의 봇이 아닌 pvp_bots 행이 남아 있음 — pvp_bots_rollback_staging.sql 먼저';
 end if;
 select string_agg(p.nickname || ' (' || p.id || ')', ', ') into taken_
  from public.profiles p join ${SRC} on lower(btrim(p.nickname)) = lower(btrim(s.name));
 if taken_ is not null then raise exception 'STOP: 닉네임을 이미 쓰는 계정이 있음: %', taken_; end if;
 if exists (select 1 from auth.users u join ${SRC} on lower(u.email) = 'pvp-bot-' || lpad(s.no::text, 3, '0') || '@bots.invalid') then
  raise exception 'STOP: 봇 메일 주소를 이미 쓰는 계정이 있음';
 end if;

 -- 1) 계정: 비밀번호 없음, 로그인 영구 차단, 받을 수 없는 메일 주소
 insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, banned_until, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
 select s.id, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'pvp-bot-' || lpad(s.no::text, 3, '0') || '@bots.invalid', '',
        now(), '2999-12-31 00:00:00+00'::timestamptz, '{"provider":"email","providers":["email"],"pvp_bot":true}'::jsonb,
        jsonb_build_object('name', s.name, 'pvp_bot', true), now(), now()
  from ${SRC} order by s.no;
 -- GoTrue 가 NULL 문자열을 못 읽는 열은 빈 문자열로 (있는 열만)
 foreach col_ in array array['confirmation_token','recovery_token','email_change_token_new','email_change','email_change_token_current','reauthentication_token','phone_change','phone_change_token'] loop
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = col_) then
   execute format('update auth.users set %I = '''' where id = any($1) and %I is null', col_, col_) using bot_ids;
  end if;
 end loop;
 insert into public.pvp_bots (user_id, no, nickname) select s.id, s.no, s.name from ${SRC} order by s.no;

 -- 2) 프로필: 닉네임 고정 (직접 정한 닉네임 취급 → 다른 계정이 같은 이름을 못 씀)
 perform set_config('app.nick_rpc', '1', true);
 insert into public.profiles (id, nickname, nick_set) select s.id, s.name, true from ${SRC}
  on conflict (id) do update set nickname = excluded.nickname, nick_set = true, updated_at = now();
 perform set_config('app.nick_rpc', '', true);

 -- 3) 계정 레벨 · 보유 카드 (레벨만, EX·강화·장비·증표 없음)
 insert into public.player_state (user_id, level) select s.id, s.plv from ${SRC}
  on conflict (user_id) do update set level = excluded.level;
 insert into public.story_progress (user_id, data)
 select s.id, jsonb_build_object('owned', (select jsonb_agg(jsonb_build_object('uid', 'pvpbot-' || lpad(s.no::text, 3, '0') || '-' || (o->>0), 'id', o->>0, 'level', (o->>1)::int, 'exp', 0) order by k)
                                            from jsonb_array_elements(s.owned) with ordinality t(o, k)),
                          'leader', 'pvpbot-' || lpad(s.no::text, 3, '0') || '-' || s.leader, 'pvp_bot', true)
  from ${SRC}
  on conflict (user_id) do update set data = excluded.data, updated_at = now();

 -- 4) PvP 덱: 서버 덱 검사(_pvp_snap_mode: 보유·중복·등급·코스트 150·보스 리더)를 그대로 통과한 것만 저장
 for rec in select * from ${SRC} order by s.no loop
  for lm in select split_part(k, ':', 1) l, split_part(k, ':', 2) m, v from jsonb_each(rec.decks) e(k, v) loop
   for slot_ in 0 .. jsonb_array_length(lm.v) - 1 loop
    ids_ := lm.v -> slot_;
    select jsonb_agg('pvpbot-' || lpad(rec.no::text, 3, '0') || '-' || x order by k) into uids_ from jsonb_array_elements_text(ids_) with ordinality t(x, k);
    snap_ := public._pvp_snap_mode(rec.id, uids_, lm.l, lm.m);
    insert into public.pvp_decks (user_id, league, mode, slot, uids, snap, cost, updated_at)
    values (rec.id, lm.l, lm.m, slot_, uids_, snap_ -> 'cards', (snap_ ->> 'cost')::int, now());
   end loop;
  end loop;
 end loop;

 -- 5) 점수: 지금 시즌, 검증 경기 수 > 0 (순위표 노출). 방어 기록 0. 점수는 봇 패치로 고정
 insert into public.pvp_ratings_v3 (user_id, league, mode, season, rating, wins, losses, def_wins, def_losses, streak, games_verified, updated_at)
 select s.id, split_part(e.k, ':', 1), split_part(e.k, ':', 2), public._pvp_season(), (e.v)::int,
        (s.record -> e.k ->> 'wins')::int, (s.record -> e.k ->> 'losses')::int, 0, 0, 0,
        (s.record -> e.k ->> 'wins')::int + (s.record -> e.k ->> 'losses')::int, now()
  from ${SRC}, jsonb_each_text(s.ratings) e(k, v);

 -- 6) 매칭이 실제로 쓰는 덱 읽기(_pvp_decks_v3)가 모든 봇·리그·모드에서 되는지 + 규칙 재확인
 for rec in select b.user_id from public.pvp_bots b loop
  foreach lg_ in array array['open','hr'] loop foreach md_ in array array['1v1','3v3','boss'] loop
   dk_ := public._pvp_decks_v3(rec.user_id, lg_, md_);
  end loop; end loop;
 end loop;
 select string_agg(distinct x.nickname, ', ') into bad_ from (
  select pb.nickname, d.league, d.mode,
         count(*) filter (where cm.grade = 'ULTRA RARE') ur, count(*) filter (where cm.grade in ('MYTHIC RARE','LEGENDARY RARE')) mr
    from public.pvp_decks d join public.pvp_bots pb on pb.user_id = d.user_id
    cross join lateral jsonb_array_elements(d.snap) c join public.pvp_card_meta cm on cm.id = c->>'id'
   group by pb.nickname, d.league, d.mode) x
  where x.mr > 0 or x.ur > 1 or (x.league = 'hr' and x.ur > 0);
 if bad_ is not null then raise exception 'STOP: UR/MR 상한 위반 봇: %', bad_; end if;
 if (select count(*) from public.pvp_bots) <> ${N_BOTS} or (select count(*) from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id) <> ${N_BOTS * 10}
    or (select count(*) from public.pvp_ratings_v3 r join public.pvp_bots b on b.user_id = r.user_id) <> ${N_BOTS * 6} then
  raise exception 'STOP: 봇 수/덱 수/점수 행 수가 예상과 다름';
 end if;
end $pvpbots_seed$;
`;
}

export function buildCheck() {
  return `-- 확인용 (읽기 전용): pvp_bots_patch_staging.sql + pvp_bots_seed_staging.sql 실행 뒤 ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '${STAGING_ID}'
  and to_regclass('public.pvp_bots') is not null
  and (select count(*) from public.pvp_bots) = ${N_BOTS}
  and (select count(*) from public.pvp_bots b join public.profiles p on p.id = b.user_id and p.nickname = b.nickname and p.nick_set) = ${N_BOTS}
  and (select count(*) from public.pvp_bots b join auth.users u on u.id = b.user_id and u.banned_until > now() and coalesce(u.encrypted_password, '') = '') = ${N_BOTS}
  and (select count(*) from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id) = ${N_BOTS * 10}
  and (select count(distinct r.user_id) from public.pvp_ratings_v3 r join public.pvp_bots b on b.user_id = r.user_id where r.games_verified > 0 and r.rating between 800 and 1400) = ${N_BOTS}
  and not exists (select 1 from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id cross join lateral jsonb_array_elements(d.snap) c
                   join public.pvp_card_meta m on m.id = c->>'id' where m.grade in ('MYTHIC RARE','LEGENDARY RARE') or (d.league = 'hr' and m.grade = 'ULTRA RARE'))
  and ${[...new Set(PATCHES.map(p => p.fn))].map(fn => `position('_pvp_is_bot' in pg_get_functiondef('${fn}'::regprocedure)) > 0`).join('\n  and ')}
  and exists (select 1 from pg_trigger where tgname = 'pvp_bot_mail_block' and tgrelid = 'public.player_mail'::regclass)
  and (select engine_hash from public.pvp_policy_v3 where singleton) = '${ENGINE_HASH}'
  and not has_function_privilege('authenticated', 'public._pvp_is_bot(uuid)', 'execute')
  and not has_table_privilege('authenticated', 'public.pvp_bots', 'select')
) as ok,
 (select count(*) from public.pvp_bots) as bots,
 (select count(distinct d.user_id) from public.pvp_decks d join public.pvp_bots b on b.user_id = d.user_id cross join lateral jsonb_array_elements(d.snap) c
   join public.pvp_card_meta m on m.id = c->>'id' where m.grade = 'ULTRA RARE') as ur_bots;
`;
}

export function buildRollback() {
  return `-- =====================================================================
-- PvP 봇(불량배001~100) 되돌리기 (테섭 전용). 생성: node tools/build_pvp_bots_sql.mjs (직접 고치지 마세요)
--   봇 계정·프로필·레벨·보유 카드·PvP 덱·점수 삭제 → 함수 패치 원문으로 → 우편 트리거·_pvp_is_bot·pvp_bots 표 삭제
--   플레이어가 봇과 싸운 기록(pvp_attempts 의 opp_user·opp_snap)과 그때 바뀐 플레이어 점수는 그대로 둠
--   시드가 중간에 끊겨 남은 봇 행(메일 pvp-bot-NNN@bots.invalid 인 계정)도 같이 지움
--   파일 전체가 DO 문장 하나 (임시표·begin/commit 없음). 여러 번 실행해도 안전.
-- STAGING ONLY (cuyqchmdcnsgzkwyclji). 운영 금지.
-- =====================================================================
do $pvpbots_rollback$
declare bot_ids uuid[];
begin
${guardIn('pvp bots rollback')}
 if to_regclass('public.pvp_bots') is not null then
  select coalesce(array_agg(x), '{}') into bot_ids from (select user_id x from public.pvp_bots
   union select id from auth.users where email ~ '^pvp-bot-[0-9]{3}@bots\\.invalid$' and raw_app_meta_data ->> 'pvp_bot' = 'true') t;
 else
  select coalesce(array_agg(id), '{}') into bot_ids from auth.users where email ~ '^pvp-bot-[0-9]{3}@bots\\.invalid$' and raw_app_meta_data ->> 'pvp_bot' = 'true';
 end if;
 delete from public.pvp_ratings_v3 where user_id = any(bot_ids);
 delete from public.pvp_decks where user_id = any(bot_ids);
 delete from public.player_state where user_id = any(bot_ids);
 delete from public.story_progress where user_id = any(bot_ids);
 delete from public.profiles where id = any(bot_ids);
 if to_regclass('public.pvp_bots') is not null then delete from public.pvp_bots where user_id = any(bot_ids); end if;
 delete from auth.users where id = any(bot_ids) and email like 'pvp-bot-%@bots.invalid';

${GROUPS.slice().reverse().map(back).join('\n')}

 drop trigger if exists pvp_bot_mail_block on public.player_mail;
 drop function if exists public._pvp_bot_mail_block();
 drop function if exists public._pvp_is_bot(uuid);
 drop table if exists public.pvp_bots;
end $pvpbots_rollback$;
`;
}

export const FILES = {
  'supabase/pvp_bots_patch_staging.sql': buildPatch,
  'supabase/pvp_bots_seed_staging.sql': buildSeed,
  'supabase/pvp_bots_check_staging.sql': buildCheck,
  'supabase/pvp_bots_rollback_staging.sql': buildRollback,
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check'); let bad = 0;
  for (const [f, fn] of Object.entries(FILES)) {
    const want = fn();
    if (check) { let cur = ''; try { cur = rd(f); } catch {} if (cur !== want) { bad++; console.log('다름:', f); } }
    else { writeFileSync(new URL(f, ROOT), want); console.log('씀:', f, want.length); }
  }
  if (check) { console.log(bad ? `${bad}개 다름 — node tools/build_pvp_bots_sql.mjs` : 'pvp bots SQL: 최신'); process.exit(bad ? 1 : 0); }
}
