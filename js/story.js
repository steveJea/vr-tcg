// ===== 스토리 모드 (로그인 전용) =====
// 저장: Supabase story_progress(user_id, data jsonb) + localStorage 백업. 테이블이 없으면 브라우저에만 저장.
(() => {
  const D = window.STORY_DATA;
  const IMG = '/img/bt_img/';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n).toLocaleString('ko-KR');
  const MAX_PICK = () => window.STORY_DATA?.battleCards || 5;   // 스토리 전투 출전 카드 최대 장수
  // 제한 마나 전투(챕터 1~ · 챕터 0 은 ph.pool 페이즈만): 출전 = 손패 최대 10장 (필드는 그대로 최대 5)
  const POOL_PICK = () => window.STORY_DATA?.poolCards || 10;
  const isPool = (ch, ph) => !!ch && !!ph && (!ch.tutorial || !!ph.pool);
  const pickMax = (ch, ph) => isPool(ch, ph) ? POOL_PICK() : MAX_PICK();
  const RULES_TURNS = () => window.TCG?.RULES?.MAX_TURNS || 40;
  const STATS = ['ATK', 'HP', 'DEF'];
  const ic = (n, o) => window.VRIcon?.icon(n, o) || '';
  const CI = k => window.VRIcon?.cur?.(k) || ({ gold: '🪙', blood: '🩸', shard: '💠', soul: '🔥', tickets: '🎟️', stamina: '🔋' })[k] || '';
  /** 고정 UI 문구의 이모지 → 그림 아이콘 (icons.js swap). 대사 화면엔 이모지가 없음 */
  const UI = h => window.VRIcon?.swap ? window.VRIcon.swap(h) : h;
  const SW = () => window.VRIcon?.icon('sweep', { alt: '소탕' }) || '⚡';   // js/icons.js
  const STAT_LABEL = { ATK: `${ic('atk')} ATK`, HP: `${ic('hp')} HP`, DEF: `${ic('def')} DEF` };
  const RAR = { 'NORMAL': 'N', 'RARE': 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR' };

  const user = () => (window.__STORY_MOCK_CLOUD || window.VRCloud)?.user || window.__STORY_MOCK_USER || null;
  const pool = () => window.TCG?.POOL || [];
  const skillsOf = id => window.TCG?.skillsOf?.(id) || [];
  const card = id => (id = window.cardIdNew ? window.cardIdNew(id) : id, 0) || pool().find(c => String(c.id) === String(id)) || (window.TCG?.NPC || []).find(c => String(c.id) === String(id));   // NPC: 스토리 적 전용
  let save = null, cloudOk = true, serverMode = false;
  const cloud = () => window.__STORY_MOCK_CLOUD || window.VRCloud;

  // ----- 저장 -----
  const KEY = () => `vrTcgStory.v1:${user()?.id || 'guest'}`;
  const fresh = () => ({ v: 1, openingSeen: false, starter: null, owned: [], points: 0, cleared: {}, updatedAt: 0 });
  function loadLocal() { try { return JSON.parse(localStorage.getItem(KEY())) || null; } catch { return null; } }
  async function load() {
    let local = loadLocal(), cdata = null;
    const sb = cloud()?.sb, u = cloud()?.user;
    if (sb && u) {
      try { const { data, error } = await sb.from('story_progress').select('data').eq('user_id', u.id).maybeSingle(); if (error) throw error; cdata = data?.data || {}; serverMode = true; cloudOk = true; }
      catch (e) { cloudOk = false; serverMode = false; console.warn('[story] 클라우드 불러오기 실패 → 브라우저 저장 사용', e?.message || e); }
    }
    // 서버 모드: 서버 기록이 기준 (브라우저 저장은 캐시). 테이블이 없을 때만 브라우저 저장으로 진행
    save = clampPoints({ ...fresh(), ...(serverMode ? cdata : local || {}) });
    if (serverMode || save.statRefunded) cacheLocal();
  }
  // 스토리 클리어 스탯 포인트는 폐지됨. 예전 분배·보유 포인트는 서버 SQL이 회수하고, 클라이언트는 다시 채워 넣지 않음.
  function earnedPoints() { return 0; }
  function refundStats() {}
  function clampPoints(sv) {
    migrate(sv);
    sv.points = 0;
    for (const o of sv.owned || []) { o.boost = {}; o.cpts = 0; o.spentCard = 0; }
    sv.statV = Math.max(sv.statV | 0, 4);
    return sv;
  }
  // ----- 보유 카드 = 카드 1장씩(인스턴스). 예전 형식(count)은 서버 story_merge.sql 과 같은 방식으로 분리 -----
  // { uid, id, level, exp, totalExp, boost, cpts, spentCard, ex, exb } · save.leader = 리더 인스턴스 uid
  const newUid = () => 'c' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('').slice(0, 15);
  const newCard = id => ({ uid: newUid(), id: String(id), boost: {}, level: 1, exp: 0, totalExp: 0, cpts: 0, spentCard: 0, ex: 0, exb: 0 });
  function migrate(sv) {
    if (!Array.isArray(sv.owned)) sv.owned = [];
    const out = [];
    for (const e of sv.owned) {
      if (!e || !e.id) continue;
      if (e.uid) { const { count, ...rest } = e; out.push(rest); continue; }
      const { count, ...rest } = e, c = Math.max(1, Math.min(500, count | 0 || 1));
      out.push({ ...rest, id: String(e.id), uid: newUid() });
      for (let k = 1; k < c; k++) out.push(newCard(e.id));
    }
    sv.owned = out;
    if (sv.starter && !out.some(o => o.uid === sv.leader)) sv.leader = out.find(o => o.id === String(sv.starter))?.uid || null;
    return sv;
  }
  const byUid = u => save.owned.find(o => o.uid === u);
  const copiesOf = id => save.owned.filter(o => o.id === String(id));
  const uidEq = (a, b) => a != null && b != null && String(a) === String(b);
  const idEq = (a, b) => uidEq(window.cardIdNew ? window.cardIdNew(a) : a, window.cardIdNew ? window.cardIdNew(b) : b);
  /** 화면에 왕관을 붙일 인스턴스. 저장된 leader uid 가 보유 목록과 안 맞으면(타입·옛 id) 시작 캐릭터, 그다음 마지막 출전 첫 장, 그다음 가장 강한 장. 마이페이지 대표 카드와 같은 장 */
  function leaderUidNow() {
    const owned = save?.owned || [];
    if (owned.some(o => uidEq(o.uid, save?.leader))) return String(save.leader);
    if (save?.starter) { const o = owned.find(x => idEq(x.id, save.starter)); if (o) return String(o.uid); }
    let deck = [];
    try { deck = JSON.parse(localStorage.getItem(`vrTcgPick:story:${user()?.id || 'guest'}`) || '[]'); } catch {}
    const by = new Map(owned.map(o => [String(o.uid), o]));
    const first = (Array.isArray(deck) ? deck : []).map(u => by.get(String(u))).find(Boolean);
    if (first) return String(first.uid);
    let best = null, bp = -1;
    for (const o of owned) { const c = card(o.id); const p = Math.round((+c?.power || 0) * (1 + Math.max(0, +o.exb || 0) / 100)); if (!best || p > bp || (p === bp && (o.level | 0) > (best.level | 0))) { best = o; bp = p; } }
    return best ? String(best.uid) : null;
  }
  const isLeader = o => !!o && uidEq(o.uid, leaderUidNow());
  /** 전투 출전 카드: 카드마다 1장 (리더 인스턴스, 아니면 레벨·EX 가 가장 높은 장) */
  function deckInstances() {
    const lead = leaderUidNow();
    const best = new Map();
    for (const o of save.owned) {
      const b = best.get(o.id), score = x => (uidEq(x.uid, lead) ? 1e9 : 0) + (x.ex | 0) * 1e5 + (x.level | 0);
      if (!b || score(o) > score(b)) best.set(o.id, o);
    }
    const list = [...best.values()];
    return list.sort((a, b) => (uidEq(b.uid, lead) - uidEq(a.uid, lead)));
  }
  const repOf = id => deckInstances().find(o => o.id === String(id));
  function cacheLocal() { try { localStorage.setItem(KEY(), JSON.stringify(save)); } catch {} }
  // 브라우저 저장 (테이블이 없을 때만 쓰는 대체 경로)
  async function persist() { save.updatedAt = Date.now(); cacheLocal(); }
  const missingFn = e => /PGRST202|PGRST205|42883|42P01|Could not find|does not exist/i.test(`${e?.code} ${e?.message}`);
  /** 서버 쓰기: 서버 함수(rpc) 호출 후 서버가 돌려준 data 로 교체. 서버 함수가 없으면 local() 로 브라우저 저장 */
  async function act(rpc, args, local, pick = r => r) {
    if (serverMode) {
      const { data, error } = await (rpc === 'battle_session_start_v2'
        ? window.VRBattleSession.start(args.p_mode, args.p_target, args.p_party).then(data => ({ data }), error => ({ error }))
        : rpc === 'battle_session_finish_v2'
          ? window.VRBattleSession.finish(storySession, args.p_report).then(data => ({ data }), error => ({ error }))
          : cloud().sb.rpc(rpc, args));
      if (!error) { const r = data || {}; save = clampPoints({ ...fresh(), ...(pick(r) || {}) }); cacheLocal(); return { ok: true, r, raw: r }; }
      if (rpc.startsWith('battle_session_') || !missingFn(error)) { console.warn('[story] 서버 거부', rpc, error.message); const why = /party restriction/i.test(error.message || '') ? '출전 조건에 맞지 않는 카드가 있어요. 필수 출전은 예외이고, 나머지는 이번 페이즈 금지(성별·등급 등)를 지켜야 해요.' : String(error.message || '').replaceAll('인재', '카드'); toast(`⚠️ 저장 실패: ${why}`); return { ok: false, error }; }
      serverMode = false; cloudOk = false; console.warn('[story] 서버 함수 없음 → 브라우저 저장', rpc);
    }
    const r = await local?.(); await persist(); return { ok: true, r, local: true };
  }
  async function reload() { if (!serverMode) return; try { const u = cloud().user; const { data } = await cloud().sb.from('story_progress').select('data').eq('user_id', u.id).maybeSingle(); if (data?.data) { save = clampPoints({ ...fresh(), ...data.data }); cacheLocal(); } } catch {} }


  // ----- 카드 계산 -----
  // 최종 스탯 = 기본 스탯 × 레벨 배율(반올림) + 스탯 포인트 강화. 레벨 배율 = 1 + 등급별 비율 × (레벨 − 1)
  const LV_RATE = { 'NORMAL': 0.01, 'RARE': 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06, 'LEGENDARY RARE': 0.05 };
  const lvPct = o => { const c = card(o.id); return c ? Math.round((LV_RATE[c.grade] || 0.01) * (Math.max(1, o.level | 0 || 1) - 1) * 100) : 0; };
  // EX 합성: 기본 스탯 × (1 + EX 보너스 합계%) 가 새 기본 스탯 → 그 위에 레벨 % → 반올림 → 포인트 강화 더하기
  const exOf = o => Math.max(0, o?.ex | 0), exbOf = o => Math.max(0, +o?.exb || 0);
  const exName = (o, name) => name;   // EX 단계는 별 색으로만 표시 (이름표에 [EXn] 안 붙임). 표시 전용
  // ----- 스탯 포인트 규칙 (서버 story_statpt.sql 과 같음) -----
  /** 한 스탯에 n 포인트 넣었을 때 오르는 양: statFull 개까지 1당 statPerPoint, 그 뒤로는 절반 (버림) */
  const ptGain = (s, n) => { n = Math.max(0, n | 0); const k = D.statPerPoint[s], f = D.statFull ?? Infinity; return k * Math.min(n, f) + Math.floor(k * Math.max(0, n - f) / 2); };
  /** 다음 1포인트 효율 표시: 그대로면 +k, 절반 구간이면 +k/2 */
  const ptNext = (s, n) => { const k = D.statPerPoint[s]; return (n | 0) >= (D.statFull ?? Infinity) ? k / 2 : k; };
  /** 한 스탯 상한: 그 카드 포인트 합계의 절반(올림) */
  const ptCap = total => Math.ceil(Math.max(0, total) / 2);
  const ptSum = b => STATS.reduce((a, s) => a + (b?.[s] | 0), 0);
  const ptOk = b => { const cap = ptCap(ptSum(b)); return STATS.every(s => (b?.[s] | 0) <= cap); };
  const statCalc = (o, s) => { const c = card(o.id); return Math.round(c[s] * (1 + exbOf(o) / 100) * (1 + lvPct(o) / 100)) + ptGain(s, (o.boost || {})[s]); };
  /** 레벨·EX 반영 power: 카드 power × (1+EX%) × (1+레벨%) (스탯과 같은 배율, js/pvp-core.js snapCard 와 같음) */
  const powerCalc = o => { const c = card(o.id); return Math.round((+c?.power || 0) * (1 + exbOf(o) / 100) * (1 + lvPct(o) / 100) * (window.TCG?.skillLvPowerMult?.(o.id, o.skillLv) || 1)); };   // + 스킬 레벨
  function boosted(o) {
    const c = card(o.id); if (!c) return null;
    return { ...c, name: exName(o, c.name), ex: exOf(o), slv: Math.max(1, o.level | 0 || 1), ATK: statCalc(o, 'ATK'), HP: statCalc(o, 'HP'), DEF: statCalc(o, 'DEF'), power: powerCalc(o), ...(o.skillLv && typeof o.skillLv === 'object' ? { skillLv: { ...o.skillLv } } : {}) };
  }

  // ----- 카드 레벨 (서버 story_levels.sql 과 같은 규칙. 브라우저 저장 대체 경로·미리보기용) -----
  // 다음 레벨 EXP = 레벨×100 · 최대 레벨 N20 R30 HR40 SR50 UR60 MR70 (+ex 합성 1회당 +10, 추후 EX 합성용) · 레벨당 기본 스탯 +N1% R2% HR3% SR4% UR5% MR6% (레벨업 포인트 지급은 없음, 예전에 받은 카드 전용 포인트는 그대로 사용 가능)
  const LV_CAP = { 'NORMAL': 20, 'RARE': 30, 'HIGH RARE': 40, 'SUPER RARE': 50, 'ULTRA RARE': 60, 'MYTHIC RARE': 70, 'LEGENDARY RARE': 100 };
  const FEED_EXP = { 'NORMAL': 50, 'RARE': 150, 'HIGH RARE': 400, 'SUPER RARE': 1000, 'ULTRA RARE': 3000, 'MYTHIC RARE': 6000, 'LEGENDARY RARE': 12000 };
  const lvCap = o => (LV_CAP[card(o.id)?.grade] || 20) + 5 * exOf(o);   // EX 단계마다 최대 레벨 +5
  const MAX_EX = { 'NORMAL': 1, 'RARE': 2, 'HIGH RARE': 3, 'SUPER RARE': 4, 'ULTRA RARE': 5, 'MYTHIC RARE': 6, 'LEGENDARY RARE': 7 };
  const maxEx = o => MAX_EX[card(o.id)?.grade] || 1;
  /** 합성 미리보기 (서버 story_merge 와 같은 계산): 10% × (대상 Lv/최대) × (재료 Lv/최대) */
  const mergeCalc = (o, m) => { const cap = lvCap(o), ratio = Math.min(1, o.level / cap), mcap = lvCap(m), mratio = Math.min(1, m.level / mcap), bonus = Math.round(10 * ratio * mratio * 100) / 100;
    return { cap, ratio, mcap, mratio, bonus, exb: Math.round((exbOf(o) + bonus) * 100) / 100, ex: exOf(o) + 1, capTo: cap + 5 }; };
  /** 합성 재료 후보: 같은 카드의 다른 장 (리더 제외), 레벨 높은 순 */
  const materialsOf = o => copiesOf(o.id).filter(x => x.uid !== o.uid && !isLocked(x)).sort((a, b) => b.level - a.level || b.exp - a.exp);
  const norm = o => Object.assign(o, { boost: o.boost || {}, level: Math.max(1, o.level | 0 || 1), exp: Math.max(0, o.exp | 0), totalExp: Math.max(0, o.totalExp | 0), cpts: Math.max(0, o.cpts | 0), spentCard: Math.max(0, o.spentCard | 0) });
  /** EXP 적용 결과 (원본 변경 없음): { level, exp, totalExp, cpts, wasted } */
  function gainCalc(o, amt) {
    const n = norm({ ...o }), cap = lvCap(n); let { level, exp, totalExp, cpts } = n, wasted = 0;
    if (level >= cap) return { level, exp: 0, totalExp, cpts, wasted: amt };
    exp += amt;
    while (level < cap && exp >= level * 100) { exp -= level * 100; level++; }
    if (level >= cap) { wasted = exp; totalExp += amt - exp; exp = 0; } else totalExp += amt;
    return { level, exp, totalExp, cpts, wasted };
  }
  const lvBar = o => { const n = norm({ ...o }), cap = lvCap(n), max = n.level >= cap;
    const pc = lvPct(n); return `<div class="story-lv"><b>Lv.${n.level}${pc ? ` <i class="story-lvpct">+${pc}%</i>` : ''}</b>${max ? '<em>MAX</em>' : `<span>${n.exp}/${n.level * 100}</span>`}</div><div class="story-exp"><i style="width:${max ? 100 : Math.min(100, n.exp / n.level)}%"></i></div>`; };
  const ownedCards = () => deckInstances().map(o => ({ ...boosted(o), uid: o.uid })).filter(x => x.id);
  const normals = () => pool().filter(c => c.grade === 'NORMAL').sort((a, b) => a.power - b.power);
  const rand = a => a[Math.floor(Math.random() * a.length)];
  /** 스토리 레벨 배율만 적용한 카드 (적 enemies.storyLevels · 각성 난입): HP·ATK·DEF × (1 + 등급 비율 × (Lv−1)) */
  function lvScaled(c, lv) { const m = 1 + (LV_RATE[c.grade] || 0.01) * (Math.max(1, lv) - 1); const o = { ...c, HP: Math.round(c.HP * m), ATK: Math.round(c.ATK * m), DEF: Math.round(c.DEF * m), storyLv: lv, storyBoost: true }; o.power = window.TCG?.calcPower ? TCG.calcPower(o) : c.power; return o; }
  function pickEnemies(ph, rng) {
    // enemies.boost: { 카드 id: { HP, ATK, DEF, power } } 이 페이즈에서만 쓰는 적 능력치 (카드 원본은 그대로)
    if (ph.enemies.ids) return ph.enemies.ids.map(card).filter(Boolean).map(c => { const sl = ph.enemies.storyLevels?.[String(c.id)]; if (sl) c = lvScaled(c, sl); const b = ph.enemies.boost?.[String(c.id)]; if (!b) return { ...c }; const e = { ...c, ...b, storyBoost: true }; e.power = window.TCG?.calcPower ? TCG.calcPower(e) : (b.power ?? c.power); return e; });   // boost power = 옵션 B 공식(boost 스탯)   // 같은 id 적 여러 명(CH6 J×5 등)도 서로 다른 객체로
    if (rng && window.VRDirect?.rollRank) return window.VRDirect.rollRank(ph, rng, normals());
    const [a, b] = ph.enemies.rank || [0, 0], list = normals().slice(a, b), out = [];
    while (out.length < ph.enemies.count && list.length) out.push(list.splice(Math.floor(Math.random() * list.length), 1)[0]);
    return out;
  }

  // 고른 캐릭터 전용 대본(byStarter)이 있으면 챕터 기본값 위에 덮어씀
  // 챕터 2~: 고른 루트(byRoute, save.routes[챕터 id]) 대본을 덮어씀. 루트 주인공(hero)은 출전 카드 필수
  // 챕터 맵 배경 키: 시작 캐릭터별 대본(byStarter)이 있으면 ch_bg_<챕터id>_<캐릭터id>, 아니면 ch_bg_<챕터id>
  const bgKey = base => base.byStarter && save?.starter ? `${base.id}_${save.starter}` : String(base.id);
  // 챕터 1 공용 ch_bg_1 / ch_bg_pc_1 은 파일이 없다. 시작 캐릭터 그림만 고른다 (없는 공용 키는 요청하지 않는다).
  const BG_NO_GENERIC = new Set([1]);
  // img/story 에 있는 키만 요청한다. CSS url() 을 쉼표로 이어 붙이면 겹친 레이어라 두 장을 모두 받는다.
  // 화면 종류에 맞는 파일 하나를 고르고, 없으면 다음 후보 한 장, 그것도 없으면 밤색 그라데이션(요청 없음).
  const BG_M = new Set('0 1_10111 1_10224 1_10265 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24'.split(' '));
  const BG_PC = new Set('0 1_10111 1_10224 1_10265 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24'.split(' '));
  // 허브 큰 칸(PC 약 936×300)에서 16:9 배경의 얼굴이 잘리지 않게 맞춘 background-position.
  // OpenCV YuNet 으로 ch_bg_pc_*.webp 의 얼굴을 잡아, 칸 높이의 약 38%에 오도록 계산했다.
  // 정수리가 화면 위에 붙는 그림(4·9·12)은 0%라서 머리 위를 잘라 내지 않는다.
  const BG_FOCUS = {
    '0': '50% 44%', '1_10111': '50% 30%', '1_10224': '50% 12%', '1_10265': '50% 40%',
    '2': '50% 18%', '3': '50% 33%', '4': '50% 0%', '5': '50% 21%', '6': '50% 40%', '7': '50% 39%',
    '8': '50% 17%', '9': '50% 0%', '10': '50% 44%', '11': '50% 31%', '12': '50% 0%', '13': '50% 21%',
    '14': '50% 30%', '15': '50% 30%', '16': '50% 30%', '17': '50% 28%', '18': '50% 30%', '19': '50% 18%',
    '20': '50% 28%', '21': '50% 23%', '22': '50% 24%', '23': '50% 0%', '24': '50% 0%',   // 11/27 YuNet (23·24 얼굴이 위쪽 → 0%)
  };
  // 모바일 허브 큰 칸(세로 그림 1008×1792 를 넓은 칸에 cover). OpenCV YuNet 으로 ch_bg_*.webp 얼굴을 잡아 칸 높이 약 40%에 맞춤.
  const BG_FOCUS_M = {
    '0': '50% 43%', '1_10111': '50% 17%', '1_10224': '50% 15%', '1_10265': '50% 26%',
    '2': '50% 16%', '3': '50% 25%', '4': '50% 11%', '5': '50% 6%', '6': '50% 10%', '7': '50% 29%',
    '8': '50% 23%', '9': '50% 22%', '10': '50% 17%', '11': '50% 28%', '12': '50% 8%', '13': '50% 11%',
    '14': '50% 18%', '15': '50% 14%', '16': '50% 22%', '17': '50% 12%', '18': '50% 8%', '19': '50% 10%',
    '20': '50% 20%', '21': '50% 40%', '22': '50% 22%', '23': '50% 11%', '24': '50% 22%',   // 11/27 YuNet (21 = 금어진 얼굴)
  };
  // css/story.css 에서 쓰던 PC 맵 조건과 같다 (가로 4:3 이상 · 너비 901px 이상).
  const mapPc = () => matchMedia('(min-aspect-ratio: 4/3) and (min-width: 901px)').matches;
  const bgKeysOf = base => {
    const key = bgKey(base), id = String(base.id), keys = [key];
    if (key !== id && !BG_NO_GENERIC.has(base.id | 0)) keys.push(id);
    return keys;
  };
  const bgFile = (keys, set, prefix) => { const k = keys.find(x => set.has(x)); return k ? `img/story/${prefix}${k}.webp` : ''; };
  // 없는 파일을 시험할 때만 테스트를 위해 갈아끼운다. 평소에는 위 목록.
  const bgSets = () => window.__STORY_BG_FILES || { m: BG_M, pc: BG_PC };
  // PC: 가로 그림 한 장. 그 파일이 없으면 세로 그림 한 장. 모바일: 세로 그림 한 장만.
  const mapBgSrc = base => { const keys = bgKeysOf(base), sets = bgSets(); return mapPc() ? (bgFile(keys, sets.pc, 'ch_bg_pc_') || bgFile(keys, sets.m, 'ch_bg_')) : bgFile(keys, sets.m, 'ch_bg_'); };
  /** 챕터 그림 한 장. order 가 고르는 순서 (pc = 가로 ch_bg_pc_, m = 세로 ch_bg_). 없으면 초상화, 그것도 없으면 오프닝 포스터.
   *  허브: PC 는 ['pc'], 모바일은 ['m','pc']. 마이페이지 진행 챕터는 가로가 맞아 ['pc','m'] (세로 그림은 그 칸에서 어색하다). */
  function chapterArt({ bg, id, cover, order = ['pc', 'm'] } = {}) {
    const key = String(bg ?? id ?? ''), cid = String(id ?? '');
    const keys = [key];
    if (key && cid && key !== cid && !BG_NO_GENERIC.has(cid | 0)) keys.push(cid);
    const sets = bgSets();
    const at = (table) => table[key] || table[cid] || '50% 30%';
    for (const kind of order) {
      if (kind === 'pc') { const src = bgFile(keys, sets.pc, 'ch_bg_pc_'); if (src) return { src, pos: at(BG_FOCUS) }; }
      else if (kind === 'm') { const src = bgFile(keys, sets.m, 'ch_bg_'); if (src) return { src, pos: at(BG_FOCUS_M) }; }
    }
    const portrait = cover && !/\/NORMAL\.webp$/.test(String(cover)) ? String(cover) : 'img/story/opening_poster.webp';
    return { src: portrait, pos: '' };
  }
  // 허브에 보이는 지금 챕터와 이웃만. 16챕터를 한꺼번에 받지 않는다.
  function preloadMapBgs(idxs) {
    const seen = new Set();
    for (const i of idxs) {
      const base = D.chapters[i]; if (!base) continue;
      const src = mapBgSrc(base); if (!src || seen.has(src)) continue;
      seen.add(src);
      const img = new Image(); img.decoding = 'async'; img.src = src;
    }
  }
  const routeOf = base => base.byRoute ? save?.routes?.[base.id] || null : null;
  function chapterFor(base) {
    const key = base.byStarter ? save?.starter : routeOf(base);
    const o = (base.byStarter || base.byRoute)?.[key]; if (!o) return base;
    return { ...base, route: base.byRoute ? key : undefined, hero: o.hero, subtitle: o.subtitle ?? base.subtitle, start: base.byRoute ? o.start ?? base.start : o.start, ending: base.byRoute ? o.ending ?? base.ending : o.ending, endingVideo: o.endingVideo ?? base.endingVideo,
      phases: base.phases.map(p => { const x = o.phases?.[p.no]; return x ? { ...p, ...x, lines: x.lines ? { default: x.lines } : p.lines } : p; }) };
  }
  /** 스토리 컷인 이미지 (스킬 컷인처럼): 어두운 배경 위 가운데에 비율 유지(contain)로 페이드 인 → 약 2.2초 또는 탭 → 페이드 아웃 → done */
  // 대사 줄의 video: 전체화면 영상 컷인 (소리 켜고 재생 · 건너뛰기 · 영상 바깥 클릭 시 닫힘 · 끝나면 대사 진행). 다시 볼 때도 매번 재생
  function storyVideo(src, done) {
    const snd = window.VRSound; snd?.hold?.(true);
    const el = document.createElement('div'); el.className = 'story-vcut';
    el.innerHTML = `<video playsinline preload="auto" src="${esc(src)}"></video>
      <button class="story-vcut-skip" type="button" data-noemoji>건너뛰기 ▶▶</button>
      <div class="story-ovp-tap hidden"><button type="button">▶</button></div>`;
    document.body.appendChild(el);
    const v = el.querySelector('video'), tap = el.querySelector('.story-ovp-tap');
    let out = false;
    const close = () => { if (out) return; out = true; removeEventListener('keydown', key); try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} el.remove(); snd?.hold?.(false); done(); };
    const key = e => { if (e.key === 'Escape') close(); };
    el.querySelector('.story-vcut-skip').onclick = e => { e.stopPropagation(); close(); };
    v.onclick = e => e.stopPropagation();
    el.onclick = close;   // 영상 바깥 클릭
    tap.querySelector('button').onclick = e => { e.stopPropagation(); v.muted = false; v.play().then(() => tap.classList.add('hidden')).catch(() => { v.muted = true; v.play().then(() => tap.classList.add('hidden')).catch(() => {}); }); };
    v.onended = close; v.onerror = () => { if (v.getAttribute('src')) close(); };
    addEventListener('keydown', key);
    v.play().catch(() => tap.classList.remove('hidden'));
    window.__storyVideo = { el, v, close };
  }
  /** 대사와 함께 보이는 미디어 (그림·영상): 대사 상자 위쪽 패널에 계속 떠 있고, 다음 미디어가 나오거나 장면(대사 묶음)이 끝나면 사라짐.
   *  탭은 대사로 넘어감 (패널은 클릭 통과). 영상은 소리 켜고 재생 시도 → 막히면 소리 끄고 재생, 끝나면 마지막 장면에 멈춤. 엔딩 영상(endingVideo)은 그대로 */
  /** 돋보기: 원본 그림 전체 화면 보기 (contain). 바깥 탭·X 로 닫힘. 열려 있는 동안 대사 안 넘어감 (대사 상자 밖 레이어) */
  function zoom(src) {
    document.getElementById('story-zoom')?.remove();
    const z = document.createElement('div'); z.id = 'story-zoom'; z.className = 'story-zoom';
    z.innerHTML = `<img src="${esc(src)}" alt=""><button type="button" class="story-zoom-x" aria-label="닫기">✕</button>`;
    // 크게 보기: 화면(뷰포트)에 맞춰 최대한 크게. 세로 화면에서 가로 CG 는 90도 돌려 긴 쪽을 세로로 써서 본문(잘라 채운 패널)보다 크게 보여 줌
    const zi = z.querySelector('img');
    const zfit = () => {
      const nw = zi.naturalWidth, nh = zi.naturalHeight; if (!nw || !nh) return;
      const vw = window.visualViewport?.width || innerWidth, vh = window.visualViewport?.height || innerHeight;
      const rot = vh > vw && nw > nh;
      const aw = (rot ? vh : vw) * 0.98, ah = (rot ? vw : vh) * 0.98;
      const k = Math.min(aw / nw, ah / nh);
      zi.style.width = `${Math.round(nw * k)}px`; zi.style.height = `${Math.round(nh * k)}px`;
      zi.style.maxWidth = 'none'; zi.style.maxHeight = 'none';
      zi.classList.toggle('rot', rot);
    };
    zi.onload = zfit; if (zi.complete) zfit();
    addEventListener('resize', zfit); window.visualViewport?.addEventListener?.('resize', zfit);
    const close = e => { e?.stopPropagation(); z.remove(); removeEventListener('keydown', key, true); removeEventListener('resize', zfit); window.visualViewport?.removeEventListener?.('resize', zfit); };
    const key = e => { e.stopPropagation(); e.preventDefault(); if (e.key === 'Escape') close(); };
    z.onclick = e => { if (e.target.tagName !== 'IMG') close(e); else e.stopPropagation(); };
    addEventListener('keydown', key, true); document.body.appendChild(z);
  }
  function storyMedia() {
    let el = null, v = null, held = false, cur = '';
    const snd = window.VRSound;
    const unhold = () => { if (held) { held = false; snd?.hold?.(false); } };
    const clear = () => {   // 디졸브(페이드 아웃) 후 제거. 영상 소리도 함께 줄이고 BGM 복귀
      const e = el, vv = v; el = null; v = null; cur = ''; document.body.classList.remove('story-media-on'); document.getElementById('story-zoom')?.remove();
      if (!e) return unhold();
      e._zb?.remove(); e.classList.remove('on');
      if (vv) { const t0 = vv.volume; let k = 0; const fade = setInterval(() => { k++; try { vv.volume = Math.max(0, t0 * (1 - k / 8)); } catch {} if (k >= 8) clearInterval(fade); }, 50); }
      setTimeout(() => { if (vv) { try { vv.pause(); vv.removeAttribute('src'); vv.load(); } catch {} } e.remove(); }, 420);
      unhold();
    };
    const set = (kind, src) => {
      const key = kind + ':' + src; if (key === cur) return; clear(); cur = key;
      el = document.createElement('div'); el.className = 'story-media'; el.setAttribute('aria-hidden', 'true');
      // 장면 그림·영상의 가로/세로 비율 판별 → data-orient (모바일 세로 표시 방식 분기: 가로 = 꽉 차게+위아래 페이드, 세로 = 채우기)
      const orientEl = el;
      const markOrient = (w, h) => { if (w > 0 && h > 0) orientEl.dataset.orient = w > h ? 'landscape' : 'portrait'; };
      el.innerHTML = kind === 'video' ? `<video playsinline preload="auto" src="${esc(src)}"></video>` : `<img src="${esc(src)}" alt="">`;
      document.body.appendChild(el); document.body.classList.add('story-media-on'); fit();
      if (kind !== 'video') {   // 돋보기 버튼은 대사 화면보다 위 레이어 (미디어 패널은 대사 화면 뒤)
        const zb = document.createElement('button'); zb.type = 'button'; zb.className = 'story-media-zoom'; zb.setAttribute('aria-label', '크게 보기'); zb.textContent = '🔍';
        zb.onclick = e => { e.stopPropagation(); zoom(src); }; el._zb = zb; document.body.appendChild(zb);
      }
      requestAnimationFrame(() => el?.classList.add('on'));
      if (kind === 'video') {
        v = el.querySelector('video'); snd?.hold?.(true); held = true;
        v.onended = unhold; v.onerror = unhold;
        v.play().catch(() => { if (!v) return; v.muted = true; unhold(); v.play().catch(() => {}); });
        v.addEventListener('loadedmetadata', () => markOrient(v.videoWidth, v.videoHeight));
        if (v.videoWidth) markOrient(v.videoWidth, v.videoHeight);
      } else {
        const im = el.querySelector('img'); im.onerror = () => clear();
        im.addEventListener('load', () => markOrient(im.naturalWidth, im.naturalHeight));
        if (im.complete && im.naturalWidth) markOrient(im.naturalWidth, im.naturalHeight);
      }
    };
    // 대사 상자 위의 실제 가용 높이. 회전·주소창·긴 대사·메뉴 숨김 뒤에도 다시 맞춤.
    let observedBox = null;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    function fit() {
      if (!el) return; const box = document.querySelector('#story-dlg .story-dlg-box');
      if (box !== observedBox) { observer?.disconnect(); if (box) observer?.observe(box); observedBox = box; }
      const height = window.visualViewport?.height || innerHeight;
      const top = box ? box.getBoundingClientRect().top : height * 0.6;
      el.style.height = Math.max(0, Math.min(height, top) - 12) + 'px';
    }
    const dispose = () => {
      clear(); observer?.disconnect(); removeEventListener('resize', fit);
      window.visualViewport?.removeEventListener('resize', fit);
      if (storyMedia.cur === api) storyMedia.cur = null;
    };
    addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit);
    const api = { set, clear, fit, dispose }; storyMedia.cur?.dispose(); storyMedia.cur = api; return api;
  }
  function storyCutin(src, done) {
    const el = document.createElement('div'); el.className = 'story-cutin';
    el.innerHTML = `<div class="story-cutin-bg" style="background-image:url('${esc(src)}')"></div><img class="story-cutin-img" src="${esc(src)}" alt="">`;
    document.body.appendChild(el);
    let out = false, t;
    const close = () => { if (out) return; out = true; clearTimeout(t); el.classList.remove('on'); setTimeout(() => { el.remove(); done(); }, 450); };
    el.onclick = e => { e.stopPropagation(); close(); };
    const img = el.querySelector('img');
    const markCutin = () => { if (!img.naturalWidth) return; if (img.naturalWidth > img.naturalHeight) img.classList.add('wide'); el.dataset.orient = img.naturalWidth > img.naturalHeight ? 'landscape' : 'portrait'; };
    img.addEventListener('load', markCutin);
    const go = () => { requestAnimationFrame(() => el.classList.add('on')); t = setTimeout(close, 2600); };
    if (img.complete) markCutin();
    img.complete ? go() : (img.onload = go, img.onerror = () => { out = true; el.remove(); done(); });
  }
  // ----- 챕터 선택 -----
  let curCh = null;
  // 챕터 전용 초상화 (STORY_DATA.chapterPortraits[챕터id][화자] = slug). 없으면 공통 portraits
  const pslug = nm => nm ? (D.chapterPortraits?.[D.chapters[curCh]?.id]?.[nm] || D.portraits?.[nm]) : null;          // 보고 있는 챕터 위치 (D.chapters 기준)
  const portraitSrc = (slug, ex) => { if (!slug) return null; const alias = D.portraitAlias?.[`${slug}_${ex}`]; return `img/story/portraits/${alias || `${slug}_${ex}`}.webp`; };
  let chReady = {};          // 서버에 페이즈 설정이 있는 챕터 (서버 모드에서만 확인)
  const chapterDone = base => base.phases.every(p => (save.cleared[base.id] || []).includes(p.no));
  const CH1 = () => Math.max(0, D.chapters.findIndex(c => c.id === 1));   // 챕터 1 위치 (앞에 챕터 0 튜토리얼이 있으면 1)
  // 신규 CH1은 CH0 완료 후. 기존 CH1 진행은 보존. 이후는 이전 챕터 완료 후(계정 레벨 장벽 없음).
  // 레벨 장벽은 클라이언트와 서버 모두 제거. 단계/챕터 클리어 검증은 서버에서 유지.
  const chNeedLv = () => 0; // Previous clears, never account level, open chapters.
  const chLvLock = c => { const need = chNeedLv(c), P = window.VRPlayer?.now?.(); return need > 0 && !!P && (P.level | 0) < need && !(save.cleared[c.id] || []).length; };
  const hasMainProgress = () => D.chapters.some(c => c.id >= 1 && (save.cleared[c.id] || []).length);
  const chapterOpen = i => { const c = D.chapters[i]; if (!c) return false; if (c.id === 0) return chReady[0] !== false; if (c.id === 1) return hasMainProgress() || !D.chapters.some(x => x.id === 0) || chapterDone(D.chapters.find(x => x.id === 0)); return chapterDone(D.chapters[i - 1]) && chReady[c.id] !== false && !chLvLock(c); };
  // 신규 사용자는 CH0 전체 완료. 기존 CH1+ 사용자를 CH0으로 강제 되돌리지 않음.
  const ch0Core = c => c;
  const ch0Pending = () => { const c = D.chapters.find(x => x.id === 0); return !!c && !hasMainProgress() && chReady[0] !== false && !chapterDone(ch0Core(c)); };
  async function checkChapters() {
    chReady = {};
    if (!serverMode) return;
    try { const { data, error } = await cloud().sb.from('story_phase_config').select('chapter'); if (error) throw error; const have = new Set((data || []).map(r => r.chapter));
      for (const c of D.chapters) chReady[c.id] = have.has(c.id); } catch {}
  }
  const latestOpen = () => { let i = 0; while (i + 1 < D.chapters.length && chapterOpen(i + 1)) i++; return i; }
  const introOf = s => D.chapters[CH1()].byStarter?.[s.id]?.intro || s.tagline;

  // ----- BGM -----
  const BGM = { story: 'audio/story_story.mp3', battle: 'audio/story_battle.mp3', boss: 'audio/story_boss.mp3', ending: 'audio/story_ending.mp3', main: 'audio/main.mp3',
    tower: 'audio/tower.mp3', gacha: 'audio/gacha.mp3', mypage: 'audio/mypage.mp3', arcade: 'audio/arcade_battle.mp3', boss2: 'audio/story_boss2.mp3', crisis: 'audio/crisis.mp3' };
  const BOSS2_FROM = 8;   // 스토리 보스 BGM 2 (BOSS_2): 이 챕터부터
  const bgm = k => { try { window.VRSound?.setTrack?.(BGM[k]); } catch {} };

  // ----- 화면 -----
  const root = () => $('story-screen');
  let cardsScroll = null;   // 보유 카드 상세를 열기 직전 목록 스크롤·정렬·필터. 다른 화면으로 가면 버림
  let keepCardsScroll = false;
  function show(html, track = 'story') {
    if (!String(html).includes('id="story-dlg"')) storyMedia.cur?.dispose();   // 대사 화면을 떠나면 미디어 패널도 닫음
    parkGachaBgVideo();   // 화면이 바뀌면 배경 영상을 떼 둠 (카드 소환에서만 다시 붙임)
    bgm(track);
    const r = root(); r.innerHTML = `<div class="story-wrap">${UI(html)}</div>`;
    r.classList.remove('hidden'); $('start-screen').classList.add('hidden'); $('game').classList.add('hidden');
    if (!keepCardsScroll) cardsScroll = null;   // 카드 목록을 다시 그릴 때는 renderCards 가 먼저 복사해 둠
    r.scrollTop = 0;
    // 대사·전투 결과로 바뀌는 즉시 메뉴를 숨김. 미디어 높이도 최종 레이아웃에서 잼.
    window.VRGnb?.paint?.(); window.VRTnb?.paint?.();
  }
  function home() { parkGachaBgVideo(); cardsScroll = null; if (ext) { const e = ext; ext = null; $('story-pop')?.classList.add('hidden'); root().classList.add('hidden'); $('start-screen').classList.remove('hidden'); repaintNav(); e.done?.(); return; }
    bgm('main'); root().classList.add('hidden'); $('start-screen').classList.remove('hidden'); mailBtn(); repaintNav(); }
  const repaintNav = () => { try { window.VRGnb?.paint?.(); window.VRTnb?.paint?.(true); } catch {} };   // 홈으로 돌아오면 상단·하단 메뉴 바로 다시 그림
  /** 바깥 화면에서 카드 육성 (레벨업·합성·장비): 보유 카드 + 상세 열기 → 돌아가기/처음으로 = done() */
  const trainCard = (uid, done, label) => openPage(() => { ext = { done, label }; renderCards(); if (byUid(uid)) cardDetail(uid); });
  const canMergeUid = uid => { const o = save?.owned?.find(x => x.uid === uid); return !!o && canMerge(o); };
  const topBar = (title, back = 'home', nav = true) => (back === 'hub' && !save?.starter && (back = 'home'), nav && !save?.starter && (nav = false), 0) || `<div class="story-top"><button class="story-back" data-go="${back}">← ${back === 'home' ? '처음으로' : back === 'hub' ? '스토리 메인' : back === 'mypage' ? '마이페이지' : '돌아가기'}</button><div class="story-top-title">${title}</div>${nav ? `<span class="flex gap-1.5"><button class="story-mycards story-gacha-btn" data-go="gacha">🎴 카드 소환${canDraw() ? '<i class="story-badge">1</i>' : ''}</button><button class="story-mycards" data-go="cards">🃏 보유 카드</button><button class="story-mycards" data-go="decks">🗂 덱</button></span>` : '<span></span>'}</div>`;
  function bind(extra = {}) {
    root().querySelectorAll('[data-go]').forEach(b => b.onclick = () => ({ home, hub: renderHub, map: renderMap, cards: renderCards, decks: renderDecks, gacha: renderShop, bonds: renderBonds, ...extra })[b.dataset.go]?.());
  }
  // 장비·증표 (gear.js 가 불러 둔 내 장비 → gear-core.js applyGear). 서버에 장비가 없거나 아직 못 불렀으면 그대로
  // 게스트 카드(guest:...)는 서버(battle_session_start_v2)가 내 장비·증표를 씌우지 않으므로 제외 (챕터 0-3 고정 Lv1 임유리 등)
  // 서버 스냅샷(snapGear)이 있으면 서버와 똑같은 장비·증표를 적용 (조직 대여 카드 원주인 장비 포함)
  const gearOn = (c, mode, snapGear = null) => {
    if (!c?.id || !window.VRGearCore || !serverMode) return c;
    if (snapGear) return window.VRGearCore.applyGear(c, snapGear, mode);
    if (c.guest || String(c.uid || '').startsWith('guest:')) return c;
    return window.VRGear?.ready ? window.VRGearCore.applyGear(c, window.VRGear.forCard(c.id), mode) : c;
  };
  // 화면 표시용: 장비 들어간 스탯 (스토리 기준 100%). 게스트는 내 장비 미적용
  const shown = o => { const b = boosted(o); return b ? (o?.guest || String(o?.uid || '').startsWith('guest:') ? b : gearOn(b, 'story')) : b; };
  // 전투 전 장비 불러오기 (로그인 직후·새로고침 뒤 장비 화면을 안 거쳐도 전투에 장비 반영)
  const gearReady = () => (serverMode && window.VRGear && !window.VRGear.ready && !window.VRGear.off) ? window.VRGear.load().catch(() => null) : null;
  let gearPrev = null;   // 장비 바꾼 직전 스탯 → 상세 화면 다시 그릴 때 +N/-N 표시
  const gDelta = (v, p) => p == null || v === p ? '' : `<em class="gear-dlt ${v > p ? 'up' : 'dn'}">${v > p ? '+' : '-'}${fmt(Math.abs(v - p))}</em>`;
  const rcls = c => `rar-${(RAR[c?.grade] || 'N').toLowerCase()}`;
  const tile = (c, extra = '') => `<div class="story-card ${rcls(c)}"><div class="story-card-img"><img src="${cardThumb(c.id)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.visibility='hidden'"><span class="story-rar">${RAR[c.grade] || 'N'}</span></div><div class="story-card-name">${esc(c.name)}</div><div class="story-card-stats"><span class="text-orange-400">${ic('atk', { cls: 'ui-ic-sm' })}${fmt(c.ATK)}</span><span class="text-red-400">${ic('hp', { cls: 'ui-ic-sm' })}${fmt(c.HP)}</span><span class="text-sky-400">${ic('def', { cls: 'ui-ic-sm' })}${fmt(c.DEF)}</span></div>${extra}</div>`;

  // 바깥 클릭으로 닫히는 팝업
  /** 팝업 안 요소 → '클래스#순번' 키 (다시 그려도 같은 스크롤 상자를 찾게) */
  const popScrollKeys = m => { const map = new Map(), n = {}; for (const e of [m, m.querySelector('.story-pop-panel'), ...m.querySelectorAll('.story-pop-panel *')]) { if (!e) continue; const c = e.tagName + '.' + e.className; n[c] = (n[c] | 0) + 1; map.set(c + '#' + n[c], e); } return map; };
  // ----- 페이지 시스템: 큰 팝업(출전 고르기·스탯 분배·합성 미리보기·일괄 분해·소탕)은 #story-pop 을 페이지 몸통으로 옮겨 페이지로. 작은 확인·상세는 예전 팝업 -----
  // 쓰는 법: popPage('story-pick', '출전 고르기'); popup(...)  → 다음 popup 한 번만 페이지. 뒤로가기 = 닫기(취소, onClose 실행). close(true)→바로 popup 은 같은 페이지 유지
  let nextPage = null, popClosing = false;
  const popPage = (name, title) => { nextPage = window.VRPages ? [name, title] : null; };
  const PP = window.VRPages;
  function popToBody(m) { if (m.parentNode !== document.body) document.body.appendChild(m); m.classList.remove('story-pop-page'); }
  function popPageOpen(m, name, title) {
    try {
      if (!PP.has?.(name)) PP.register(name, { title, render: body => { const e = $('story-pop'); if (e) { body.classList.add('story-pop-body'); body.appendChild(e); } },
        leave: body => { body?.classList.remove('story-pop-body'); const e = $('story-pop'); if (!e || e.parentNode !== body) return; popToBody(e); if (!popClosing && !PP.inStack?.(name)) e._close?.(); } });   // 뒤로가기로 빠짐 = 닫기
      if (PP.current !== name) { if (/^story-p/.test(PP.current || '') && PP.current !== name) { popClosing = true; try { PP.closeNow(); } finally { popClosing = false; } } PP.open(name); }
      else { const b = document.querySelector('#vr-page .vr-page-body'); if (b && m.parentNode !== b) { b.classList.add('story-pop-body'); b.appendChild(m); } }
      m.classList.add('story-pop-page'); return true;
    } catch (e) { console.error('[story] page', e); popToBody(m); return false; }
  }
  // 스토리 화면(지도·카드·덱·상점 등)에서 폰 뒤로가기 = 그 화면의 '←' 버튼 (없으면 처음으로). 대사·영상·전투 중엔 무시 (pages.js busy)
  PP?.onLobbyBack?.(() => { const r = root(); if (!r || r.classList.contains('hidden') || $('game') && !$('game').classList.contains('hidden')) return false;
    if (r.querySelector('#story-dlg, .story-vcut')) return true;
    const b = [...r.querySelectorAll('.story-back[data-go]')].find(x => /^\s*←/.test(x.textContent) && !x.disabled); if (b) { b.click(); return true; }
    home(); return true; });
  function popup(html, onClose) {
    const pg = nextPage; nextPage = null;
    let m = $('story-pop'); if (!m) { m = document.createElement('div'); m.id = 'story-pop'; document.body.appendChild(m); }
    m.className = 'fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4';
    if (pg && PP) popPageOpen(m, pg[0], pg[1]);
    else if (m.parentNode !== document.body) { popToBody(m); const cur = PP?.current; if (/^story-p/.test(cur || '')) { popClosing = true; try { PP.closeNow(); } finally { popClosing = false; } } }   // 페이지였던 창 위에 작은 창 → 페이지는 닫고 작은 창만
    m.innerHTML = `<div class="story-pop-panel">${UI(html)}</div>`;
    const keep = m._keep; m._keep = null;   // 같은 팝업 다시 그리기(close(true) → 바로 popup): 스크롤 위치 유지 (출전 고르기·덱 편집에서 카드 탭)
    if (keep && performance.now() - keep.at < 1000) { const ks = popScrollKeys(m); for (const [k, t, l] of keep.pos) { const e = ks.get(k); if (e) { e.scrollTop = t; e.scrollLeft = l; } } }
    let down = false;
    m.onpointerdown = e => { down = e.target === m; };
    m.onclick = e => { if (down && e.target === m) close(); down = false; };
    const close = silent => { if (silent !== true) window.VRVoice?.stopAll(150); if (silent === true) { const pos = []; for (const [k, e] of popScrollKeys(m)) if (e.scrollTop || e.scrollLeft) pos.push([k, e.scrollTop, e.scrollLeft]); m._keep = { at: performance.now(), pos }; } m.className = 'hidden'; m.innerHTML = '';
      if (m.parentNode !== document.body) { const cur = PP?.current; const shut = () => { if (m.classList.contains('story-pop-page') || PP?.current !== cur) return; popToBody(m); popClosing = true; try { PP.closeNow(); } finally { popClosing = false; } };
        if (silent === true) queueMicrotask(shut); else shut(); }   // 페이지였으면 페이지도 닫음 (close(true) 뒤 바로 다시 그리면 유지)
      if (silent !== true) onClose?.(); };
    m._close = () => close();   // close(true): 다음 팝업으로 넘어갈 때 onClose 생략
    m.querySelectorAll('[data-close-pop]').forEach(b => b.onclick = () => close());
    if (!m._escBound) { m._escBound = true; document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden') && !m.classList.contains('story-pop-page') && !m.hasAttribute('data-vr-under')) m._close?.(); }); }
    return { el: m, close };
  }

  async function enter(mode) {   // mode 'go' = 로비 '이어하기' 타일: 첫 진입 흐름이 끝났으면 허브를 거치지 않고 바로 다음 페이즈
    if (!user()) {
      popup(`<div class="text-xl font-black mb-2">${ic('story_mode', { alt: '' })} 스토리 모드</div>
        <button id="story-login" class="w-full py-3 rounded-xl bg-amber-400 text-black font-bold">${ic('login', { alt: '' })} 로그인</button><button data-close-pop class="w-full mt-2 py-2 rounded-xl bg-white/10">닫기</button>`);
      $('story-login').onclick = () => window.VRCloud?.login?.();
      return;
    }
    if (!window.TCG?.ready) return;
    await load();
    if (serverMode) await window.VRGear?.load?.();   // 장비 (전투 반영용)
    await checkChapters(); curCh = null; tickets = null;
    if (!save.openingSeen) { renderOpening(); return 'gate'; }
    if (ch0Pending()) { if (mode === 'hub') ch0Ask(); else autoCh0(); return 'gate'; }   // 📜 스토리(챕터 목록) 버튼: 챕터 0(튜토리얼) 중이면 바로 연출로 넘기지 않고 한 번 안내
    if (pullPending()) { forcedPull(); return 'gate'; }   // 챕터 0 클리어 후 강제 10회 프리미엄 영입 (끝낼 때까지 매번)   // 챕터 0 미클리어(새·기존 사용자 모두): 목록 대신 바로 시작 (클리어 기록 = 서버 진행, 비로그인 모의는 localStorage)
    if (!save.starter) { renderSelect(); return 'gate'; }
    if (mode === 'quiet') return;   // 소환 등 목적 화면만 열 때 허브를 먼저 그리지 않음 (PvP→소환에 스토리 허브가 잠깐 비치던 것)
    renderHub();
    if (mode === 'go' && nextPlay()) goContinue();
  }

  // ----- 오프닝 영상 (처음 들어올 때 1회 + '오프닝 다시 보기') -----
  // 전체 화면 · 건너뛰기는 떠 있는 동안 항상 눌림 · 소리 자동재생이 막히면 '눌러서 재생' 안내 · 재생 중 BGM 정지
  // 영상은 이 함수가 불릴 때만 만들어짐(메인 화면에서 미리 받지 않음)
  function playOpening(next) {
    const o = D.opening; if (!o.video) return next();
    const snd = window.VRSound; snd?.hold?.(true);
    document.getElementById('story-opening-fx')?.remove();
    const el = document.createElement('div'); el.id = 'story-opening-fx'; el.className = 'story-ovp';
    el.innerHTML = `<video playsinline preload="auto" ${o.poster ? `poster="${esc(o.poster)}"` : ''} src="${esc(o.video)}"></video>
      <button class="story-ovp-skip on" type="button" data-noemoji>건너뛰기 ▶▶</button>
      <div class="story-ovp-tap hidden"><button type="button">▶</button></div>`;
    document.body.appendChild(el);
    const v = el.querySelector('video'), skip = el.querySelector('.story-ovp-skip'), tap = el.querySelector('.story-ovp-tap');
    let ended = false;
    const finish = () => { if (ended) return; ended = true; removeEventListener('keydown', key); try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} el.remove(); snd?.hold?.(false); next(); };
    const key = e => { if (e.key === 'Escape') finish(); };
    const start = () => v.play().then(() => tap.classList.add('hidden')).catch(() => { tap.classList.remove('hidden'); });
    skip.onclick = e => { e.stopPropagation(); finish(); };
    tap.querySelector('button').onclick = e => { e.stopPropagation(); v.muted = false; v.play().then(() => tap.classList.add('hidden')).catch(() => { v.muted = true; v.play().then(() => tap.classList.add('hidden')).catch(() => {}); }); };
    v.onended = finish; v.onerror = () => { if (v.getAttribute('src')) finish(); };   // 영상 파일을 못 읽으면 바로 다음으로
    addEventListener('keydown', key);
    start();
    window.__storyOpening = { el, v, finish };
  }
  function renderOpening() {
    show('<div class="min-h-[60vh]"></div>');
    playOpening(async () => { await act('story_mark_seen', { p_key: 'openingSeen' }, () => { save.openingSeen = true; }); ch0Pending() ? autoCh0() : save.starter ? renderMap() : renderSelect(); });
  }
  const replayBtn = `<button class="story-back" data-go="opening">${ic('opening', { alt: '' })} 오프닝 다시 보기</button>`;

  function renderSelect() {
    if (pullPending()) return forcedPull();
    show(`<div class="text-center"><div class="story-chapter-sub">MAIN STORY</div><div class="text-2xl md:text-3xl font-black mt-1">함께할 캐릭터를 골라 주세요</div>
      <div class="text-sm text-zinc-400 mt-1">고른 카드는 내 카드로 영구 귀속되고, 리더가 돼요.</div></div>
      <div class="story-select">${D.starters.map(s => { const c = card(s.id); return c ? `<button class="story-pick" data-pick="${s.id}">${tile(c)}<div class="text-xs text-zinc-400 mt-1 story-intro-text">${esc(introOf(s))}</div></button>` : ''; }).join('')}</div>
      <div class="text-center mt-4 flex gap-2 justify-center flex-wrap"><button class="story-back" data-go="home">← 처음으로</button>${replayBtn}</div>`);
    bind({ opening: () => playOpening(renderSelect) });
    root().querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      const c = card(b.dataset.pick);
      const p = popup(`<div class="text-lg font-black mb-3">${esc(c.name)}(으)로 시작할까요?</div>${tile(c)}<div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="story-pick-ok" class="flex-1 py-2.5 rounded-xl bg-amber-400 text-black font-bold">결정</button></div>`);
      $('story-pick-ok').onclick = async () => { p.close(); const r = await act('story_choose_starter', { p_id: String(c.id) }, () => { save.starter = String(c.id); const lead = newCard(c.id); save.leader = lead.uid; save.owned = [lead, ...save.owned]; }); if (!r.ok) return renderSelect(); curCh = CH1(); const ch = chapterFor(D.chapters[CH1()]); chapterIntro(ch, () => startStory(ch)); };
    });
  }

  function chapterIntro(ch, next) {
    show(`<div class="story-intro" id="story-intro"><div class="story-chapter-sub">MAIN STORY</div><div class="story-chapter-big">${esc(ch.title)}</div><div class="story-chapter-name">${esc(ch.subtitle)}</div><div class="vr-more" aria-hidden="true">▼</div></div>`);
    $('story-intro').onclick = next;
  }

  // ----- 루트 선택 (챕터 2~): 서버 story_choose_route. 그 챕터 페이즈를 깨기 전까지만 바꿀 수 있음 -----
  function renderRouteSelect(i) {
    const base = D.chapters[i], cur = routeOf(base);
    show(`${topBar(esc(base.title))}<div class="text-center mt-3"><div class="story-chapter-sub">${esc(base.title)}</div><div class="text-2xl md:text-3xl font-black mt-1">${esc(base.routeTitle || '루트를 골라 주세요')}</div>
      <div class="text-sm text-zinc-400 mt-1">${esc(base.routeNote || '')}</div></div>
      <div class="story-select">${(base.routeOrder || Object.keys(base.byRoute)).map(id => [id, base.byRoute[id]]).map(([id, r]) => { const c = card(id); return c ? `<button class="story-pick ${cur === id ? 'on' : ''}" data-route="${id}">${tile(c, `<div class="text-[10px] mt-0.5 ${repOf(id) ? 'text-emerald-300' : 'text-sky-300'}">${repOf(id) ? '보유 카드로 출전' : '게스트로 출전'}</div>`)}<div class="text-xs text-zinc-400 mt-1 story-intro-text">${esc(r.tagline || '')}</div></button>` : ''; }).join('')}</div>
      <div class="text-center mt-4"><button class="story-back" data-go="${cur ? 'map' : 'prev'}">← ${cur ? '돌아가기' : `${esc(D.chapters[Math.max(0, i - 1)].title)}로`}</button></div>`);
    bind({ map: () => renderMap(i), prev: () => renderMap(Math.max(0, i - 1)) });
    root().querySelectorAll('[data-route]').forEach(b => b.onclick = () => {
      const c = card(b.dataset.route);
      const p = popup(`<div class="text-lg font-black mb-3">${esc(c.name)} 루트로 갈까요?</div>${tile(c)}<div class="text-xs text-zinc-400 mt-2">페이즈를 하나라도 깨면 루트를 바꿀 수 없어요.</div><div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="story-route-ok" class="flex-1 py-2.5 rounded-xl bg-amber-400 text-black font-bold">결정</button></div>`);
      $('story-route-ok').onclick = async () => { p.close(true); const r = await act('story_choose_route', { p_chapter: base.id, p_route: String(c.id) }, () => { save.routes = { ...(save.routes || {}), [base.id]: String(c.id) }; });
        if (!r.ok) return renderRouteSelect(i); curCh = i; const ch = chapterFor(base); chapterIntro(ch, () => renderMap(i)); };
    });
  }
  // 루트 시작 스토리: 루트마다 1번 (본 표시는 이 브라우저에만 저장)
  const RS_KEY = ch => `vrTcgStoryRouteStart:${user()?.id || 'guest'}:${ch.id}:${ch.route || 'main'}`;
  const routeStartSeen = ch => { if (clearedOf(ch).length) return true; try { return localStorage.getItem(RS_KEY(ch)) === '1'; } catch { return true; } };   // 페이즈를 하나라도 깼으면 본 것으로
  const markRouteStart = ch => { try { localStorage.setItem(RS_KEY(ch), '1'); } catch {} };
  function contentWarn(ch, next) {
    const k = `vr-story-warn-${ch.id}`; let seen = false; try { seen = !!localStorage.getItem(k); } catch {}
    if (!ch.warning || seen) return next();
    const el = document.createElement('div'); el.className = 'story-warn';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72)';
    el.innerHTML = `<div style="max-width:20rem;margin:1rem;padding:1.25rem 1.5rem;border-radius:14px;background:#18181b;border:1px solid #f87171;text-align:center;color:#f4f4f5"><div style="font-size:1.6rem">⚠️</div><div style="font-weight:700;margin:.35rem 0 .5rem;color:#fca5a5">콘텐츠 주의</div><div style="font-size:.9rem;line-height:1.5">${esc(ch.warning)}</div><div class="vr-more" aria-hidden="true">▼</div></div>`;
    el.addEventListener('click', () => { try { localStorage.setItem(k, '1'); } catch {} el.remove(); next(); });
    document.body.appendChild(el);
  }
  // ----- 챕터 0 클리어 보상: 프리미엄 소환권 10장(기존 '챕터 클리어 +10' 그대로) → 10회 프리미엄 영입 강제 -----
  // 끝 표시: 서버 save.ch0Pull (story_mark_seen('ch0Pull'), supabase/story_ch0_pull.sql) · 서버 함수가 아직 없으면 이 브라우저 localStorage
  const PULL_KEY = () => `vrCh0Pull:${user()?.id || 'guest'}`;
  let forcedPullOn = false;
  const pullPending = () => { const c = D.chapters.find(x => x.id === 0); if (!c || !chapterDone(ch0Core(c)) || save?.ch0Pull) return false; try { if (localStorage.getItem(PULL_KEY())) return false; } catch {} return true; };
  async function markPullDone() {
    save.ch0Pull = true; try { localStorage.setItem(PULL_KEY(), '1'); } catch {}
    if (serverMode) { try { await cloud().sb.rpc('story_mark_seen', { p_key: 'ch0Pull' }); } catch {} }   // SQL 전이면 'invalid key' → localStorage 만으로 동작
    else await persist();
  }
  function beginChapter1() { const i = CH1(); curCh = i; hubC = i; return renderMap(i); }   // 스타터·루트·시작 대사는 챕터 1 지도 진입이 그대로 처리. 허브로 보내지 않음
  async function forcedPull() {
    const r = await syncTickets();
    if ((tickets | 0) < 10) { await markPullDone(); return beginChapter1(); }   // 프리미엄 소환권이 이미 쓰였으면(예: 다른 기기) 막히지 않게 건너뛰고 챕터 1로
    forcedPullOn = true;
    renderShop('special');
    if (r?.added) toast(`🎟️ 챕터 0 클리어 보상: 프리미엄 소환권 +${r.added}`);
    window.VRTutorial?.finishIf?.('ch0_pull');
    window.VRTutorial?.start('ch0_pull', { force: true, def: { noSkip: true, anchor: '.gr-forced', steps: [
      { text: '챕터 0 클리어 보상으로 프리미엄 소환권 10장을 받았어. 바로 써 봐.', speaker: '임유리', face: 'card:10325', wait: 'tap' },
      { target: '.gr-go10', text: '10회 프리미엄 소환! (HR 이상 1장 보장)', speaker: '임유리', face: 'card:10325', wait: 'tap_target' }] } });
  }
  /** 📜 스토리 버튼인데 챕터 0이 안 끝났을 때: 챕터 목록은 챕터 0 클리어 뒤에 열린다고 알리고 「이어하기」로만 시작 */
  function ch0Ask() {
    const i = D.chapters.findIndex(c => c.id === 0), ch = i >= 0 ? chapterFor(D.chapters[i]) : null;
    const ph = ch && (ch.phases.find(p => !(save.cleared?.[0] || save.cleared?.['0'] || []).includes(p.no)) || ch.phases[0]);
    const p = popup(`<div class="text-xl font-black mb-2">${ic('story_mode', { alt: '' })} 스토리</div>
      <div class="text-sm text-zinc-300 mb-4">챕터 목록은 <b>챕터 0</b>을 클리어하면 열려요.${ph ? `<br><small class="text-zinc-400">다음: ${esc(ch.title)} · Phase.${ph.no}</small>` : ''}</div>
      <button id="story-ch0-go" class="w-full py-3 rounded-xl bg-amber-400 text-black font-bold">▶ 이어하기</button><button data-close-pop class="w-full mt-2 py-2 rounded-xl bg-white/10">닫기</button>`);
    $('story-ch0-go').onclick = () => { p.close(true); $('story-pop')?.classList.add('hidden'); autoCh0(); };
  }
  /** 챕터 0 자동 시작: 도입 내레이션(처음 한 번) → 아직 안 깬 첫 페이즈 */
  function autoCh0() {
    const i = D.chapters.findIndex(c => c.id === 0), ch = chapterFor(D.chapters[i]); curCh = i; hubC = i;
    const ph = ch.phases.find(p => !(save.cleared?.[0] || save.cleared?.['0'] || []).includes(p.no)) || ch.phases[0];
    const go = () => startPhase(ch, ph);
    if (ch.start?.length && !routeStartSeen(ch)) return markRouteStart(ch), playLines(ch.start, [], () => { try { localStorage.setItem(RS_KEY(ch), '1'); } catch {} go(); }, 'story', ch.hero);
    go();
  }
  function routeStart(ch) { if (document.querySelector('.story-warn')) return; contentWarn(ch, () => routeStart0(ch)); }
  function routeStart0(ch) { markRouteStart(ch); playLines([...(ch.single && ch.tagline ? [{ speaker: '내레이션', text: ch.tagline.replace(/\n/g, ' ') }] : []), ...ch.start], [], () => { try { localStorage.setItem(RS_KEY(ch), '1'); } catch {} renderMap(); }, 'story', ch.hero); }

  // 시작 스토리: 캐릭터 선택 직후 1번
  function startStory(ch) {
    if (!ch.start?.length || save.startSeen) return renderMap();
    playLines(ch.start, [], async () => { await act('story_mark_seen', { p_key: 'startSeen' }, () => { save.startSeen = true; }); renderMap(); });
  }
  const clearedOf = ch => save.cleared[ch.id] || [];
  // ----- 별 보상 (supabase/story_star_rewards.sql): 챕터 별 합계 → ★9 · ★18 · 전부 상자 (프리미엄 소환권 + 골드). 서버가 별을 다시 셈 -----
  let starSt = null, starAt = 0;
  async function starStatus(force) {
    if (!serverMode) return null;
    if (!force && starSt && Date.now() - starAt < 20000) return starSt;
    try { const { data, error } = await cloud().sb.rpc('story_star_status'); if (error) throw error; starSt = data || []; } catch { starSt = null; }   // SQL 전이면 상자 안 보임
    starAt = Date.now(); return starSt;
  }
  async function starBox(base) {
    const all = await starStatus(), c = all?.find(x => x.chapter === base.id), box = root().querySelector('[data-starbox]');
    if (!box || !c || !c.max || !c.milestones?.length) return;
    const ready = c.milestones.some(m => m.ready && !m.claimed);
    box.innerHTML = `<button class="story-starbox ${ready ? 'ready' : ''}" type="button" aria-label="별 보상"><span class="story-starbox-ic">🎁</span><b>${ic('story_star_on', { alt: '' })} ${c.total}/${c.max}</b>${ready ? '<i class="story-badge">!</i>' : ''}</button>`;
    box.querySelector('button').onclick = () => starPop(base, c);
  }
  function starPop(base, c) {
    const row = m => `<div class="story-starm ${m.claimed ? 'done' : m.ready ? 'ready' : ''}"><span class="story-starm-n">${m.key === 'all' ? '전부' : ''} ${ic('story_star_on', { alt: '' })}${m.need}</span><span class="story-starm-r">🎟️ ${m.tickets} · 🪙 ${fmt(m.gold)}</span>${m.claimed ? '<span class="story-starm-ok">✔</span>' : `<button class="story-btn story-starm-go" data-claim="${m.key}" ${m.ready ? '' : 'disabled'}>${m.held ? '지급 보류' : m.ready ? '받기' : '🔒'}</button>`}</div>`;
    const p = popup(`<div class="story-pop-title">🎁 별 보상 · ${esc(base.title)}</div><div class="story-starbar"><i style="width:${Math.min(100, c.total / c.max * 100).toFixed(1)}%"></i><b>${ic('story_star_on', { alt: '' })} ${c.total} / ${c.max}</b></div>
      <div class="text-[11px] text-zinc-400 mb-2">마나 전투 별(${ic('story_star_on', { alt: '' })}1 클리어 · 10턴 이내 · 남은 마나 30%)을 모으면 받아요</div>${c.milestones.map(row).join('')}`);
    p.el.querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      const { data, error } = await cloud().sb.rpc('story_star_claim', { p_chapter: base.id, p_key: b.dataset.claim });
      if (error) { toast(/reward verification pending/.test(error.message) ? '지급 보류' : /not enough stars/.test(error.message) ? '별이 모자라요' : /already/.test(error.message) ? '이미 받았어요' : `⚠️ ${error.message}`); b.disabled = false; return; }
      toast(`🎁 프리미엄 소환권 +${data.gave.tickets} · 🪙 골드 +${fmt(data.gave.gold)}`);
      if (data.wallet) window.VRPlayer?.setWallet?.(data.wallet);
      if (data.tickets != null) tickets = data.tickets;
      starSt = (starSt || []).map(x => x.chapter === base.id ? data.status : x);
      p.close(true); starPop(base, data.status); starBox(base);
    });
  }
  // PC(901px+)는 화면 폭에 맞춰 한 줄 칸 수를 늘림. 노드+연결선 ≈ 120px
  let mapPcNow = false, mapRsT;
  addEventListener('resize', () => { clearTimeout(mapRsT); mapRsT = setTimeout(() => { if (document.querySelector('.story-map-screen') && mapPc() !== mapPcNow) renderMap(); }, 200); });
  // 📮 우편 버튼 (가방과 분리) — 안 받은 우편 수 뱃지
  function mailBtn() {
    const ws = document.querySelectorAll('[data-mailbtn]'); if (!ws.length) return;   // 우편 유무와 상관없이 항상 표시 (메인 상단·허브·챕터 맵)
    for (const w of ws) { if (w.querySelector('.story-mailbtn')) continue;
    w.innerHTML = '<button class="story-mailbtn" type="button" aria-label="우편함" title="우편함"><img class="ui-btn-ic" src="img/ui/icon/mail.webp" alt="우편" width="20" height="20"><span>우편</span></button>';
    w.firstChild.onclick = () => { const G = window.VRGear; if (!G || G.off) return toast('📮 우편함을 불러올 수 없어요. 잠시 후 다시 시도해 주세요'); G.mailbox({ back: () => G.unread?.() }); }; }
    window.VRGear?.unread?.(); setTimeout(() => window.VRGear?.unread?.(), 1500);
  }
  document.addEventListener('vr-mail-unread', e => { document.querySelectorAll('[data-mailbtn] .story-mailbtn').forEach(b => { b.querySelector('.story-badge')?.remove();
    if (e.detail > 0) b.insertAdjacentHTML('beforeend', `<i class="story-badge">${e.detail > 99 ? '99+' : e.detail}</i>`); }); });
  // 메인 화면 상단 📮: 처음 로드 · 로그인 뒤(장비 모듈 준비) · 처음으로 돌아올 때
  setTimeout(mailBtn, 0); setTimeout(mailBtn, 3000);
  function renderMap(idx) {
    if (pullPending()) return forcedPull();
    if (typeof idx === 'number') curCh = idx;
    if (curCh == null || !chapterOpen(curCh)) curCh = latestOpen();
    const base = D.chapters[curCh];
    if (base.byRoute && !routeOf(base)) return renderRouteSelect(curCh);
    const ch = chapterFor(base), done = clearedOf(ch);
    if (base.id >= 1 && !save.starter) return renderSelect();   // 챕터 0(튜토리얼) 뒤 첫 캐릭터 고르기
    if (base.id === 1 && ch.start?.length && !save.startSeen) return startStory(ch);
    const needStart = (ch.route || ch.single) && ch.start?.length && !routeStartSeen(ch);   // 지도를 먼저 그린 뒤 그 위에 콘텐츠 주의 (이전 결과 화면 위에 뜨지 않게)
    const nextNo = ch.phases.find(p => !done.includes(p.no))?.no;
    const hero = ch.hero && card(ch.hero);
    const swOn = serverMode && done.length, swP = window.VRPlayer?.now?.(), swNeed = swP?.unlocks?.sweep ?? SWEEP_LV, swLock = !!swP && (swP.level | 0) < swNeed;
    const orderedPhases = [...ch.phases].sort((a, b) => (a.no | 0) - (b.no | 0));
    mapPcNow = mapPc();
    // 위에서 아래로 구불구불 내려가는 세로 S자 맵 좌표 계산 (5~21+ 페이즈 모두 자연스럽게 대응)
    const nPh = orderedPhases.length, MAP_TOP = 54, MAP_GAP = 104, BOSS_PRE = 32, BOSS_POST = 26;
    const pts = []; let curY = MAP_TOP;
    for (let i = 0; i < nPh; i++) {
      const p = orderedPhases[i], isBoss = p.type === 'boss';
      if (i > 0) curY += MAP_GAP + (isBoss ? BOSS_PRE : 0) + (orderedPhases[i - 1].type === 'boss' ? BOSS_POST : 0);
      else if (isBoss) curY += 20;
      const x = (i === 0 || i === nPh - 1) ? 50 : Math.round(50 + (nPh <= 6 ? 25 * Math.sin(i * Math.PI / 2) : 27 * Math.sin(i * 0.78)));
      pts.push({ x, y: curY, p });
    }
    const lastBoss = nPh > 0 && orderedPhases[nPh - 1].type === 'boss';
    const mapH = (pts.length ? pts[pts.length - 1].y : MAP_TOP) + (lastBoss ? 128 : 96);
    const segPath = (a, b) => { const my = (a.y + b.y) / 2; return ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`; };
    let fullPath = pts.length ? `M ${pts[0].x} ${pts[0].y}` : '', progPath = '';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], seg = segPath(a, b);
      fullPath += seg;
      if (done.includes(b.p.no) || b.p.no === nextNo) progPath += ` M ${a.x} ${a.y}${seg}`;
    }
    const bossImgOf = p => { const bid = p.bossCard || p.enemies?.boss || p.enemies?.ids?.[0]; return bid ? `${IMG}${bid}.webp` : ''; };
    const nodesHtml = pts.map(pt => {
      const p = pt.p, st = done.includes(p.no) ? 'done' : p.no === nextNo ? 'next' : 'lock', boss = p.type === 'boss';
      const bImg = boss ? bossImgOf(p) : '';
      const dot = boss
        ? (bImg
            ? `<img class="story-node-boss-img" src="${bImg}" alt="" loading="lazy" onerror="this.remove()"><img class="story-node-crown" src="img/ui/crown_yellow.webp" alt="">`
            : `${ic('crown', { alt: '보스', cls: 'story-node-ic' })}<img class="story-node-crown" src="img/ui/crown_yellow.webp" alt="">`)
        : st === 'done' ? '✔' : st === 'lock' ? '🔒' : p.no;
      const stars = st === 'done' ? starHtml(starsOf(ch.id, p.no), 'node') : '';
      return `<button type="button" class="story-node ${st} ${p.type}" data-phase="${p.no}" style="left:${pt.x}%;top:${pt.y}px" ${st === 'lock' ? 'disabled' : ''} aria-label="Phase ${p.no}${boss ? ' 보스' : ''}${st === 'done' ? ' 다시 하기' : ''}"><span class="story-node-dot">${dot}${boss && st === 'done' ? '<i class="story-node-ok">✔</i>' : ''}</span>${boss ? `<em class="story-node-bb">BOSS · ${p.no}</em>` : `<span class="story-node-label">P${p.no}</span>`}${stars}</button>`;
    }).join('');
    // 챕터 탭 대신 제목 옆 ‹ › : 방향으로 가장 가까운 열린 챕터로 이동, 없으면 흐리게
    const seekCh = d => { for (let i = curCh + d; i >= 0 && i < D.chapters.length; i += d) if (chapterOpen(i)) return i; return -1; };
    const prevI = seekCh(-1), nextI = seekCh(1);
    const arr = (i, cls, lbl, t) => `<button class="story-charr ${cls}" ${i >= 0 ? `data-ch="${i}"` : 'disabled'} aria-label="${lbl}">${t}</button>`;
    const nextCh = D.chapters[curCh + 1], nextOpen = nextCh && chapterOpen(curCh + 1);
    const mapSrc = mapBgSrc(base);
    show(`<div class="story-map-bg${mapPcNow ? ' pc' : ''}" aria-hidden="true"${mapSrc ? ` style="background-image:url(${mapSrc})"` : ''}></div>
      <div class="story-map-screen"><div class="story-map-top">${topBar('', 'hub')}<div class="story-map-status"><div class="story-player-row" data-vr-player></div><div class="story-starbox-wrap" data-starbox></div><span data-mailbtn></span></div></div>
      <div class="story-map-head text-center"><div class="story-chtitle">${arr(prevI, 'l', '이전 챕터', '‹')}<div class="story-chapter-big text-3xl md:text-5xl">${esc(ch.title)}</div>${arr(nextI, 'r', '다음 챕터', '›')}</div><div class="story-chapter-name">${esc(ch.subtitle)}</div>
        ${hero && ch.route ? `<div class="story-route-tag">루트 <b>${esc(hero.name)}</b>${clearedOf(ch).length ? '' : ' <button class="story-mini" data-go="route">루트 바꾸기</button>'}</div>` : ''}</div>
      <div class="story-map story-vmap" style="height:${mapH}px">
        <svg class="story-vmap-svg" viewBox="0 0 100 ${mapH}" preserveAspectRatio="none" aria-hidden="true">${fullPath ? `<path d="${fullPath}" class="story-vmap-road"/><path d="${fullPath}" class="story-vmap-line"/>` : ''}${progPath ? `<path d="${progPath}" class="story-vmap-line-on"/>` : ''}</svg>
        ${nodesHtml}
      </div>
      <div class="story-map-foot">
      ${!serverMode && !window.__STORY_MOCK_USER ? '<div class="text-[11px] text-amber-400 text-center">⚠️ 서버 저장 준비 중이라 이 브라우저에만 저장돼요</div>' : ''}
      ${nextNo ? '' : `<div class="story-clear">✔ CLEAR ${nextOpen ? `<button class="story-btn" data-ch="${curCh + 1}">${esc(nextCh.title)} →</button>` : '<small>🔒</small>'}</div>`}
      <div class="text-center mt-2 flex flex-wrap gap-2 justify-center">${chapterDone(base) && videoOf(base) ? `<button class="story-back story-vid-btn" data-go="endvideo" title="엔딩 영상 다시 보기">🎬 엔딩</button>` : ''}${chapterDone(base) ? `<button class="story-back story-replay-btn" data-go="replay" title="P1부터 마지막 페이즈까지 대사만 다시 보기 (전투 없음)">📖 스토리 다시보기</button>` : ''}${base.id <= 1 ? `<button class="story-back" data-go="opening" title="오프닝 다시 보기">${ic('opening', { alt: '' }) || '🎬'} 오프닝</button>` : ''}</div>
      </div></div>`);
    mailBtn();
    starBox(base);   // 별 보상 상자 (마나 전투 별 합계 · ★9/★18/전부)
    bind({ stats: () => openStats(renderMap), opening: () => playOpening(renderMap), endvideo: () => endingVideo(base), replay: () => replayStory(base), route: () => renderRouteSelect(curCh),
      rule: () => { try { if (localStorage.getItem('vrStoryRuleOnce') === '1') return; localStorage.setItem('vrStoryRuleOnce', '1'); } catch {} popup(`<div class="text-lg font-black mb-2">⚔️ 전원 필드 시작 · ${RULES_TURNS()}턴</div><button data-close-pop class="story-btn w-full mt-4">확인</button>`); } }); playerPaint();
    root().querySelectorAll('[data-ch]').forEach(b => b.onclick = () => renderMap(+b.dataset.ch));
    // 페이즈 누르면 팝업: 안 깬 페이즈 = [도전하기], 깬 페이즈 = [도전하기][소탕하기]
    root().querySelectorAll('[data-phase]').forEach(b => b.onclick = () => {
      const ph = ch.phases.find(p => p.no === +b.dataset.phase), cleared = done.includes(ph.no), canSw = swOn && cleared;
      const swStars = canSw && starsOf(ch.id, ph.no) < SWEEP_STARS;   // 2성 이상 클리어해야 소탕 (최고 성급 기준)
      const pp = popup(`<div class="story-phpop"><div class="story-phpop-t">${esc(ch.title)} · Phase.${ph.no}</div>${ph.title ? `<div class="story-phpop-s">${esc(ph.title)}</div>` : ''}
        <div class="story-phpop-a"><button class="story-btn" data-ph-go>⚔️ 도전하기</button>${canSw ? `<button class="story-btn story-btn-sw ${swStars ? 'locked' : ''}" data-ph-sw ${swStars ? 'disabled aria-disabled="true"' : ''}>${swStars ? '🔒 ' : SW() + ' '}소탕하기</button>` : ''}</div>${swStars ? `<div class="story-sweep-need">★★ 이상 소탕 가능</div>` : ''}</div>`);
      pp.el.querySelector('[data-ph-go]').onclick = () => { pp.close(true); startPhase(ch, ph); };
      pp.el.querySelector('[data-ph-sw]')?.addEventListener('click', () => {
        const P = window.VRPlayer?.now?.(), need = P?.unlocks?.sweep ?? SWEEP_LV;
        if (P && (P.level | 0) < need) return toast(`${SW()} 소탕은 플레이어 Lv.${need}부터 (현재 Lv.${P.level | 0})`);
        pp.close(true); sweepPop(ch, ph); });
    });
    requestAnimationFrame(() => {
      const target = nextNo && nextNo > 1 ? root().querySelector('.story-node.next') : null;
      if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else { const scr = document.getElementById('story-screen'); if (scr) scr.scrollTop = 0; }
    });
    if (needStart) routeStart(ch);
  }

  // ----- 소탕 (phaseE_5.sql story_sweep): 클리어한 페이즈를 1/5/10회 자동 정산. 플레이어 Lv5+, 1회 행동력 6 -----
  const SWEEP_LV = 5, SWEEP_RUNS = [1, 5, 10], SWEEP_STARS = 2;
  const sweepStarsOk = (ch, ph) => starsOf(ch.id, ph.no) >= SWEEP_STARS;
  function sweepPop(ch, ph) {
    if (!sweepStarsOk(ch, ph)) return toast('★★ 이상 소탕 가능');
    const P = window.VRPlayer?.now?.(), cost = window.VRPlayer?.cost ?? 6, st = P?.stamina ?? 0;
    popPage('story-psweep', '소탕');
    const p = popup(`<div class="text-lg font-black">${SW()} 소탕 · ${esc(ch.title)} Phase.${ph.no}</div>
      <div class="text-xs text-zinc-400 mt-1">🪙 🩸 💠 EXP</div>
      <div class="story-sweep-runs">${SWEEP_RUNS.map(n => { const c = n * cost, okk = st >= c; return `<button class="story-btn ${okk ? '' : 'short'}" data-runs="${n}" ${okk ? '' : 'disabled'}>${n}회<small>🔋 ${c}</small></button>`; }).join('')}</div>
      <div class="text-xs text-center text-zinc-400 mt-2">보유 행동력 🔋 ${st}</div>
      <div class="text-center mt-3"><button class="story-btn ghost" data-x>닫기</button></div>`);
    p.el.querySelector('[data-x]').onclick = () => p.close(true);
    p.el.querySelectorAll('[data-runs]').forEach(b => b.onclick = () => { p.el.querySelectorAll('[data-runs]').forEach(x => x.disabled = true); doSweep(ch, ph, +b.dataset.runs, p); });
  }
  // 회차별 보너스(이상한 조각·각성자의 혼)가 나온 회차만 글로: "보너스: 4회차 · 8회차 · 9회차 이상한 조각". 없으면 줄 숨김
  function sweepBonus(per) {
    const pr = Array.isArray(per) ? per : [];
    const parts = [['shard', '이상한 조각'], ['soul', '각성자의 혼']].map(([k, nm]) => {
      const at = pr.map((x, i) => (+x?.[k] > 0 ? i + 1 : 0)).filter(Boolean);
      if (!at.length) return '';
      return `${at.length === pr.length && pr.length > 1 ? '매 회차' : at.map(i => `${i}회차`).join(' · ')} ${nm}`;
    }).filter(Boolean);
    return parts.length ? `<div class="text-[11px] text-zinc-400 text-center mt-2">보너스: ${parts.join(' / ')}</div>` : '';
  }
  async function doSweep(ch, ph, n, pop) {
    if (!sweepStarsOk(ch, ph)) { pop.close(true); return toast('★★ 이상 소탕 가능'); }
    const { data: r, error } = await cloud().sb.rpc('story_sweep', { p_chapter: ch.id, p_phase: ph.no, p_runs: n });
    pop.close(true);
    if (error) { const m = error.message || ''; toast(/bag full/.test(m) ? '🎒 장비 가방이 꽉 찼어요. 정리하거나 칸을 늘린 뒤 소탕해 주세요' : /stamina/.test(m) ? '🔋 행동력이 부족해요' : /locked/.test(m) ? `${SW()} 소탕은 플레이어 Lv.${SWEEP_LV}부터` : /not cleared/.test(m) ? '클리어한 페이즈만 소탕할 수 있어요' : /needs 2 stars/.test(m) ? '★★ 이상 소탕 가능' : `⚠️ 소탕 실패: ${m}`); window.VRPlayer?.status(true).then(() => window.VRPlayer.paint()); return; }
    if (r.player) window.VRPlayer?.set(r.player); window.VRPlayer?.setWallet(r.wallet);
    try { window.dispatchEvent(new CustomEvent('vr:daily', { detail: { k: 'battle', win: true, mode: 'story', n: r.runs | 0 || n, sweep: true } })); } catch {}   // 소탕도 스토리 클리어 미션에 포함
    const againCost = n * (window.VRPlayer?.cost ?? 6), againSt = window.VRPlayer?.now?.()?.stamina, againOk = againSt == null || againSt >= againCost;
    const d = r.drops || {}, line = (k, ic2, nm) => d[k] ? `<div class="story-sweep-get">${ic2} ${nm} <b>+${fmt(d[k])}</b></div>` : '';
    const res = popup(`<div class="text-lg font-black text-center">${SW()} 소탕 완료 ×${r.runs}</div>
      <div class="text-xs text-center text-zinc-400">${esc(ch.title)} Phase.${ph.no} · 🔋 −${r.stamina}</div>
      <div class="story-sweep-res">${line('gold', CI('gold'), '골드')}${line('blood', CI('blood'), '순수한 피')}${line('shard', CI('shard'), '이상한 조각')}${line('soul', CI('soul'), '각성자의 혼')}
        <div class="story-sweep-get">${ic('player_xp')} 플레이어 경험치 <b>+${fmt(r.player?.gained_xp || 0)}</b></div></div>
      ${r.player?.levelups ? `<div class="text-center text-amber-300 font-bold mt-2">LEVEL UP! Lv.${r.player.level}${r.player.levelup_gold ? ` · 🪙 +${fmt(r.player.levelup_gold)}` : ''}</div>` : ''}
      ${sweepBonus(r.per_run)}
      <div class="story-phpop-a mt-3"><button class="story-btn ghost" data-x>확인</button><button class="story-btn story-btn-sw" data-again ${againOk ? '' : 'disabled'} title="${againOk ? '' : '행동력이 부족해요'}">${SW()} 소탕하기 ×${n}<small> 🔋 ${againCost}</small></button></div>`, () => afterSweepResult(r));
    res.el.querySelector('[data-x]').onclick = () => res.close();
    // 같은 페이즈·같은 횟수로 바로 다시 소탕 (한 번만 눌리게 잠금 → 결과 팝업 새로 뜸). 다시 소탕은 close(true)라 아래 후속은 안 탄다.
    res.el.querySelector('[data-again]').onclick = e => { const b = e.currentTarget; if (b.disabled) return; res.el.querySelectorAll('button').forEach(x => x.disabled = true); doSweep(ch, ph, n, res); };
  }
  /** 소탕 결과를 닫은 뒤: 장비 획득 → 레벨업. 결과 창 위에 겹쳐 가운데를 가리지 않는다. */
  async function afterSweepResult(r) {
    if (r.gear?.length || r.sigil?.length) { try { await window.VRGear?.showDrops?.(); } catch {} }
    if (r.player?.levelups) levelUpFx(`PLAYER LEVEL UP! Lv.${r.player.level}`);
    renderMap();
  }

  // ----- 스토리 메인 (허브): 이어하기 · 챕터 목록 · 메뉴. 배경 img/story/hub/bg_pc.webp / bg_m.webp (없으면 메인 배경) -----
  function nextPlay() {   // 열린 챕터 중 안 깬 페이즈가 있는 첫 챕터
    for (let i = 0; i < D.chapters.length; i++) {
      if (!chapterOpen(i)) { if (D.chapters[i].id === 0) continue; break; }
      if (D.chapters[i].id === 0 && save.starter) continue;   // 기존 사용자: 이어하기는 챕터 0 건너뜀 (원하면 챕터 목록에서)
      const base = D.chapters[i], ch = chapterFor(base), ph = ch.phases.find(p => !clearedOf(ch).includes(p.no));
      if (ph) return { i, base, ch, ph };
    }
    return null;
  }
  // ----- 인연: data/combos.json 의 특정 조합. 보유한 카드는 공개, 없는 카드는 실루엣 -----
  const combosAll = () => window.TCG?.combos?.() || [];
  const bondEff = b => { const k = [b.atk && 'ATK', b.def && 'DEF', b.hp && 'HP'].filter(Boolean).join('·'); return `${b.scope === 'all' ? '아군 전체' : '조합 카드'} ${k} +${Math.round((b.value || 0) * 100)}%`; };
  function bondStats() { const have = new Set(save.owned.map(o => o.id)), list = combosAll(); return { total: list.length, done: list.filter(b => b.cards.every(id => have.has(String(id)))).length }; }
  function renderBonds() {
    const have = new Set(save.owned.map(o => o.id)), list = combosAll().map(b => ({ ...b, n: b.cards.filter(id => have.has(String(id))).length }))
      .sort((a, b) => (b.n === b.cards.length) - (a.n === a.cards.length) || b.n / b.cards.length - a.n / a.cards.length);
    const st = bondStats();
    show(`${topBar('🤝 인연', 'hub')}<div class="text-center text-sm text-zinc-400 my-2"><details class="vr-tip" style="display:inline-block"><summary>ⓘ</summary><p>특정 카드가 함께 필드에 있으면 발동해요</p></details> 완성 ${st.done}/${st.total}</div>
      <div class="story-bonds">${list.map(b => { const full = b.n === b.cards.length;
        return `<div class="story-bond ${full ? 'full' : ''}"><div class="story-bond-h"><b>${esc(b.name)}</b><span class="story-bond-n">${b.n}/${b.cards.length}${full ? ' ✔' : ''}</span></div>
          <div class="story-bond-cards">${b.cards.map(id => { const c = card(id), own = have.has(String(id));
            return `<div class="story-bond-card ${own ? 'own' : 'sil'} ${rcls(c)}"><img src="${IMG}${id}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${own ? esc(c?.name || '') : '???'}</span></div>`; }).join('')}</div>
          <div class="story-bond-eff">${esc(bondEff(b))}</div></div>`; }).join('') || '<div class="text-center text-zinc-500">인연 데이터가 없어요</div>'}</div>`);
    bind();
  }
  // 허브 챕터 선택: 3칸 세로 (위 = 다음 챕터, 가운데 = 진행 중(크게), 아래 = 최근 클리어). ▲▼/스와이프로 이전 챕터 다시 하기
  let hubC = null, hubCur = null;
  // rewardCard 는 등급('NORMAL')이라 그림 id 가 아니다. 숫자 id 만 커버로 쓴다.
  const coverId = v => /^\d+$/.test(String(v ?? '')) ? String(v) : '';
  const chCover = base => {
    const r = routeOf(base);
    const hero = base.hero || (base.byStarter && save?.starter) || '';
    return [r, hero, ...(base.routeOrder || [])].map(coverId).find(Boolean) || '';
  };
  function hubCurIdx() { const nx = nextPlay(); if (nx) return nx.i; let k = 0; while (k + 1 < D.chapters.length && chapterOpen(k + 1)) k++; return k; }
  function hubSlot(i, size) {
    const base = D.chapters[i]; if (!base) return `<div class="hub-ch-slot ${size} empty"></div>`;
    const open = chapterOpen(i), ch = chapterFor(base), n = clearedOf(ch).length, tot = ch.phases.length, done = open && n >= tot, cv = chCover(base);
    const why = open ? '' : (i && !chapterDone(D.chapters[i - 1]) ? '이전 챕터 클리어 후' : chLvLock(D.chapters[i]) ? `Lv ${chNeedLv(D.chapters[i])}` : '');
    const st = !open ? `🔒 ${why}` : done ? '✔ 클리어 · 다시 하기' : n ? `진행 중 ${n}/${tot}` : '새 챕터';
    // 슬롯마다 그림 한 장. PC 는 가로 배경만, 모바일은 세로 배경(없으면 가로). 없을 때만 초상화·오프닝 포스터.
    const id = coverId(cv);
    const art = chapterArt({ bg: bgKey(base), id: base.id, cover: id ? `${IMG}${id}.webp` : '', order: mapPc() ? ['pc'] : ['m', 'pc'] });
    const img = art.pos ? `background-image:url(${art.src});background-position:${art.pos}` : `background-image:url(${art.src})`;
    return `<button class="hub-ch-slot ${size} ${open ? '' : 'locked'} ${done ? 'done' : ''}" data-hubch="${i}" ${open ? '' : 'disabled'}>
      <span class="hub-ch-img" style="${img}"></span>
      <span class="hub-ch-txt"><small>${esc(base.title)}</small><b>${esc(ch.subtitle || base.title)}</b><i>${st}</i></span>
      ${done && videoOf(base) ? `<span class="story-hub-vid" role="button" data-hubvid="${i}" title="엔딩 영상 다시 보기">🎬</span>` : ''}</button>`;
  }
  function renderHub() {
    rosterFrom = null;
    if (pullPending()) return forcedPull();
    const nx = nextPlay(), cur = hubCurIdx();
    if (hubC == null || hubC > cur || hubCur !== cur) { hubC = cur; hubCur = cur; }
    const c = hubC;
    const sel = `<div class="hub-ch" id="hub-ch">
      <button class="hub-ch-arr" id="hub-up" ${c < cur ? '' : 'disabled'} aria-label="다음 챕터 쪽으로">▲</button>
      ${hubSlot(c + 1, 'small')}${hubSlot(c, 'big')}${hubSlot(c - 1, 'small')}
      <button class="hub-ch-arr" id="hub-down" ${c > 0 ? '' : 'disabled'} aria-label="이전 챕터 보기">▼</button></div>`;
    show(`<div class="story-hub-bg" aria-hidden="true"></div><div class="story-hub">
      <div class="story-top hub-top"><div class="hub-top-r1"><button class="story-back" data-go="home">← 처음으로</button><b class="hub-title">${ic('story_mode', { alt: '' })} 스토리</b><span data-vr-player></span></div><div class="hub-top-r2">${document.body.classList.contains('gnb-on') ? `<button class="hub-chip" data-go="cards" title="내 카드">🃏 내 카드</button><button class="hub-chip" data-go="bonds" title="인연 조합">🤝 인연</button>` : ''}<span data-dailybtn></span><span data-mailbtn></span></div></div>
      ${HUB_SECTIONS.map(f => { try { return f() || ''; } catch { return ''; } }).join('')}${sel}
      <button class="story-hub-go main-btn" id="story-continue" ${nx ? '' : 'disabled'}><b>▶ 이어하기</b><small>${nx ? `${esc(nx.base.title)} · Phase.${nx.ph.no}` : '열린 챕터를 모두 클리어했어요'}</small></button>
      <button class="hub-gacha" data-go="gacha"><span class="hub-gacha-t"><b>🎴 카드 소환</b><small>${canDraw() ? '오늘의 일반 소환 가능!' : '프리미엄 소환'}</small></span><span class="story-hub-tk">${tickets ? `🎟️ ${tickets}` : ''}</span>${canDraw() ? '<i class="story-badge">1</i>' : ''}</button>
      <div class="hub-menu">
        <button data-go="cards" title="내 카드"><span>🃏</span>내 카드</button>
        <button data-go="bonds" title="인연 조합"><span>🤝</span>인연</button>
        <button id="story-quest" type="button" onclick="window.VRQuest&&VRQuest.open()"><span>🗼</span>시련의 탑</button>
        <button id="story-mypage" type="button" onclick="window.VRMyPage&&VRMyPage.open()" data-friendbadge><span>👤</span>마이</button>
        <button id="story-trade" type="button" onclick="window.VRTrade&&VRTrade.open()" title="카드·장비 거래"><span><img class="ui-ic" src="img/ui/trade.webp" alt=""></span>거래</button></div>
    </div>`);
    const mv = d => { const n = Math.max(0, Math.min(cur, hubC + d)); if (n !== hubC) { hubC = n; renderHub(); } };
    $('hub-up').onclick = () => mv(1); $('hub-down').onclick = () => mv(-1);
    { const el = $('hub-ch'); let y0 = null; el.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (Math.abs(dy) > 40) mv(dy < 0 ? -1 : 1); }); }
    bind(); playerPaint(); mailBtn();
    preloadMapBgs([c - 1, c, c + 1]);   // 지금 칸과 이웃 챕터의 맵 배경만. 화면 종류(PC/모바일)에 맞는 한 장.
    if (tickets == null) syncTickets().then(r => { if (r.added) toast(`🎟️ 프리미엄 소환권 +${r.added} (챕터 클리어 보상)`); if (r.special_added) toastSpecial(r.special_added); const el = root().querySelector('.story-hub-tk'); if (el) el.textContent = tickets ? `🎟️ ${tickets}` : ''; });
    root().querySelectorAll('[data-hubch]').forEach(b => b.onclick = () => renderMap(+b.dataset.hubch));
    // 챕터 카드의 「연출」(엔딩 영상) 아이콘: 카드(지도 이동)보다 먼저  capture 단계에서 잡아 바로 그 챕터 엔딩 영상 재생
    $('hub-ch')?.addEventListener('click', e => { const v = e.target.closest?.('[data-hubvid]'); if (!v) return; e.preventDefault(); e.stopPropagation(); endingVideo(D.chapters[+v.dataset.hubvid]); }, true);
    root().querySelectorAll('[data-hubvid]').forEach(b => { b.onclick = e => { e.preventDefault(); e.stopPropagation(); endingVideo(D.chapters[+b.dataset.hubvid]); }; });
    $('story-continue').onclick = goContinue;
  }
  /** 이어하기: 허브 큰 버튼 · 로비 타일 공용 */
  function goContinue() {
    const nx = nextPlay(); {
      if (!nx) return;
      curCh = nx.i;
      // 루트 선택·시작 대사가 남았으면 지도 쪽 흐름으로, 아니면 바로 다음 페이즈
      if ((nx.base.byRoute && !routeOf(nx.base)) || (nx.base.id === 1 && nx.ch.start?.length && !save.startSeen) || ((nx.ch.route || nx.ch.single) && nx.ch.start?.length && !routeStartSeen(nx.ch))) return renderMap(nx.i);
      startPhase(nx.ch, nx.ph);
    };
  }
  /** 로비 현재 챕터 칸: 이어할 페이즈가 있으면 goContinue, 없으면 그 챕터 맵 */
  const playCurrent = () => openPage(() => { if (nextPlay()) goContinue(); else renderMap(hubCurIdx()); }, true);

  // ----- 스토리 다시보기 (클리어한 챕터): 시작 대사 → P1~마지막 페이즈의 전·후 대사(멀티미디어 포함)를 순서대로. 전투·보상·EXP·행동력·진행 저장 없음 -----
  // 페이즈마다 제목 화면(누르면 계속 · 나가기). 대사 화면의 '건너뛰기'는 그 장면만 넘김. 엔딩 영상은 자동 재생 안 함 (지도 '🎬 엔딩' 버튼 따로)
  function replayStory(base) {
    const ch = chapterFor(base), list = ch.phases || [];
    const exit = () => renderMap(curCh);
    const card0 = (sub, big, name, go, last) => {
      show(`<div class="story-intro" id="story-intro"><div class="story-chapter-sub">${esc(ch.title)} · 스토리 다시보기</div><div class="story-chapter-big">${big}</div><div class="story-chapter-name">${name}</div><div class="text-xs text-zinc-500 mt-8">${last ? '' : '<span class="vr-more" aria-hidden="true">▼</span>'}</div>
        <div class="flex gap-2 justify-center mt-6">${last ? '<button class="story-btn" id="story-rp-done">지도로</button>' : '<button class="story-back" id="story-rp-exit">나가기</button>'}</div></div>`);
      $('story-intro').onclick = e => { if (e.target.closest('#story-rp-exit, #story-rp-done')) return exit(); if (!last) go(); };
    };
    const phase = k => {
      const ph = list[k]; if (!ph) return card0('', 'THE END', esc(ch.subtitle || ''), null, true);
      const pre = ph.lines?.[save.starter] || ph.lines?.default || [], enemies = ph.enemies?.ids ? pickEnemies(ph) : [], after = ph.after || [];
      const next = () => phase(k + 1), aft = () => after.length ? card0('', '[전투 후]', `Phase.${ph.no}${ph.afterTitle ? ` · ${esc(ph.afterTitle)}` : ''}`, () => playLines(after, [], next, /엔딩/.test(ph.afterTitle || '') ? 'ending' : 'story', ph.hero || ch.hero, exit)) : next();   // 다시보기 전용: 전투 후 대사 앞 구분 페이지
      card0('', `Phase.${ph.no}`, `${esc(ph.title || '')}`, () => pre.length ? playLines(pre, enemies, aft, 'story', ph.hero || ch.hero, exit) : aft());
    };
    const start = [...(ch.single && ch.tagline ? [{ speaker: '내레이션', text: ch.tagline.replace(/\n/g, ' ') }] : []), ...(ch.start || [])];
    card0('', esc(ch.title), esc(ch.subtitle || ''), () => start.length ? playLines(start, [], () => phase(0), 'story', ch.hero, exit) : phase(0));
  }
  function startPhase(ch, ph, opts = {}) {
    const enemies = ph.enemies?.ids ? pickEnemies(ph) : [];
    show(`<div class="story-intro" id="story-intro"><div class="story-chapter-sub">${opts.fromNext ? '다음 페이즈 · ' : ''}${esc(ch.title)}</div><div class="story-chapter-big">Phase.${ph.no}</div><div class="story-chapter-name">${esc(ph.title)}</div><div class="vr-more" aria-hidden="true">▼</div></div>`);
    // 재도전·이미 본 페이즈: 시작 전 대사 생략하고 바로 전투 준비 (첫 관람·튜토리얼 페이즈 첫 진입은 대사 그대로)
    // scene: 전투 없는 스토리 페이즈 (CH16 P12 · CH17 P7/P12/P15). 대사 후 클리어.
    const skip = phaseSeen(ch, ph);
    const proceed = () => {
      if (ph.scene || !ph.enemies?.ids) {
        const done = () => result(ch, ph, true, 'scene', {});
        const after = ph.after || [];
        return after.length ? playLines(after, [], done, /엔딩/.test(ph.afterTitle || '') ? 'ending' : 'story', ph.hero || ch.hero) : done();
      }
      pickDeck(ch, ph, enemies);
    };
    // 페이즈 제목 카드는 대사를 이미 봤어도 항상 보여 줌. 앞 화면(NEXT 등)에서 이어진 탭이 바로 넘기지 않게 잠깐 잠금
    const shownAt = performance.now(), intro = $('story-intro');
    intro.onclick = () => { if (performance.now() - shownAt < 600 || intro.dataset.go) return; intro.dataset.go = '1'; skip ? proceed() : dialogue(ch, ph, enemies, proceed); };
  }
  // 본 표시는 계정별 키 (예전 키는 계정 구분이 없어 같은 기기에서 다른·초기화한 계정이 챕터 0 대사를 통째로 건너뛰었음)
  const PS_KEY = (ch, ph) => `vr-story-phseen2:${user()?.id || 'guest'}:${ch.id}-${save.starter || ''}-${ph.no}`;
  function phaseSeen(ch, ph) {
    if (clearedOf(ch).includes(ph.no)) return true;
    if (ch.tutorial) return false;   // 챕터 0(튜토리얼): 깰 때까지 전투 전 대사를 항상 보여 줌 (기기에 남은 본 표시로 건너뛰지 않음)
    try { return !!localStorage.getItem(PS_KEY(ch, ph)); } catch { return false; }
  }
  function dialogue(ch, ph, enemies, next) {
    playLines(ph.lines?.[save.starter] || ph.lines?.default || [], enemies, () => { try { localStorage.setItem(PS_KEY(ch, ph), '1'); } catch {} (next || (() => pickDeck(ch, ph, enemies)))(); }, 'story', ph.hero || ch.hero);
  }
  // 대사 초상화: 스토리 전용 NPC 카드는 이 저장소 img/npc/<id>.webp, 나머지는 bt_img (없으면 img-fallback.js 가 img/npc 로 재시도)
  const picOf = c => (window.TCG?.NPC || []).some(n => String(n.id) === String(c.id)) ? `img/npc/${c.id}.webp` : `${IMG}${c.id}.webp`;
  function playLines(lines, enemies, next, track = 'story', heroId = null, exitReplay = null) {
    const heroes = (Array.isArray(heroId) ? heroId : [heroId || save.starter]).map(card).filter(Boolean);   // 대사 왼쪽(주인공) 자리. 여러 명 가능
    const starter = heroes[0] || card(save.starter), enemy = enemies[0];
    const byName = n => enemies.find(c => c.name === n) || pool().filter(c => c.name === n).sort((a, b) => (a.region === starter?.region ? -1 : 0) - (b.region === starter?.region ? -1 : 0))[0] || (window.TCG?.NPC || []).find(c => c.name === n) || null;   // NPC(불량배·수상한 남자 등)는 적에 없어도 이름으로 찾기
    const who = L => L.portrait !== undefined ? (L.portrait === 'starter' ? starter : L.portrait === 'enemy' ? enemy : L.portrait ? card(L.portrait) : null)
      : (D.noPortrait || []).includes(L.speaker) ? null : (heroes.find(h => h.name === L.speaker) || byName(L.speaker));
    // 페이즈 시작 때 이 대사에 나올 초상화를 미리 받아 디코드 → 줄 넘길 때 버벅임 방지
    { const seen = new Set();
      for (const L0 of lines) { try {
        const tag = /^(.+?)\s*\(([^()]+)\)$/.exec(L0.speaker || ''), tagOk = tag && D.exprSlug?.[tag[2].trim()], L = tagOk ? { ...L0, speaker: tag[1], expr: L0.expr || L0.face || tag[2].trim() } : { ...L0, expr: L0.expr || L0.face };
        const pc = who(L), sp = L.speaker === 'starter' ? starter?.name : L.speaker === 'enemy' ? enemy?.name : L.speaker;
        const nm = pc ? pc.name : sp, slug = L.slug || pslug(nm), slug0 = nm && D.portraits?.[nm];
        const ex = D.exprSlug?.[String(L.expr || '').trim().toLowerCase()] || D.exprSlug?.[String(L.expr || '').trim()] || 'base';
        const src = slug ? portraitSrc(slug, ex) : pc ? picOf(pc) : null;
        if (!src || seen.has(src)) continue; seen.add(src);
        const im = new Image(); im.decoding = 'async'; im.src = window.cardImgOverride ? window.cardImgOverride(src) : src; im.decode?.().catch(() => {});
        (playLines.cache ||= []).push(im); if (playLines.cache.length > 40) playLines.cache.shift();
      } catch {} } }
    let i = 0;
    const media = storyMedia();
    const step = () => {
      if (i >= lines.length) { media.dispose(); return next(); }
      // 대사 줄의 video·image: 따로 넘기는 단계 없이 그 대사와 함께 표시 (다음 미디어 / 장면 끝까지 유지)
      // 그 대사 한 줄에서만 표시 → 다음 줄로 넘어가면 디졸브. 글 없는 미디어 줄은 바로 다음 대사 한 줄에 붙임
      const own = lines[i].video ? ['video', lines[i].video] : lines[i].image ? ['image', lines[i].image] : null;
      if (own && !String(lines[i].text || '').trim()) { step.carry = own; i++; return step(); }
      const m = own || step.carry; step.carry = null;
      if (m) media.set(m[0], m[1]); else media.clear();
      const L0 = lines[i], tag = /^(.+?)\s*\(([^()]+)\)$/.exec(L0.speaker || ''), tagOk = tag && D.exprSlug?.[tag[2].trim()], L = tagOk ? { ...L0, speaker: tag[1], expr: L0.expr || L0.face || tag[2].trim() } : { ...L0, expr: L0.expr || L0.face };
      const pc = who(L), sp = L.speaker === 'starter' ? starter?.name : L.speaker === 'enemy' ? enemy?.name : (L.speaker === '내레이션' ? null : L.speaker);
      const nm = pc ? pc.name : sp, slug = L.slug || pslug(nm), slug0 = nm && D.portraits?.[nm];   // 카드 없는 화자(CH7 유연 아버지·어머니)도 초상화 지정 가능
      const left = pc ? heroes.includes(pc) : !slug;
      const ex = D.exprSlug?.[String(L.expr || '').trim().toLowerCase()] || D.exprSlug?.[String(L.expr || '').trim()] || 'base';
      show(`<div class="story-dlg" id="story-dlg">
        <div class="story-dlg-stage">${pc || slug ? (slug ? `<img class="story-portrait sp ${left ? 'left' : 'right'}" src="${portraitSrc(slug, ex)}" alt="${esc(pc?.name || sp)}" data-fb="${[...[D.exprAlt?.[ex]].filter(Boolean).map(x => `${slug}_${x}`), ...(slug0 && slug0 !== slug && ex !== 'base' ? [ex, D.exprAlt?.[ex]].filter(Boolean).map(x => `${slug0}_${x}`) : []), ex !== 'base' && `${slug}_base`].filter(Boolean).map(x => `img/story/portraits/${x}.webp`).join('|')}" onerror="const q=(this.dataset.fb||'').split('|').filter(Boolean);if(q.length){this.dataset.fb=q.slice(1).join('|');this.src=q[0]}else{this.onerror=null;this.classList.remove('sp');${pc ? `this.src='${picOf(pc)}'` : `this.remove()`}}">` : `<img class="story-portrait ${left ? 'left' : 'right'}" src="${picOf(pc)}" alt="${esc(pc?.name || sp)}">`) : ''}</div>
        <div class="story-dlg-box">${sp ? `<div class="story-dlg-name">${esc(sp)}</div>` : ''}<div class="story-dlg-text">${esc(L.text)}</div><div class="story-dlg-next">▼ ${i + 1}/${lines.length}</div></div>
        <button class="story-dlg-skip" id="story-dlg-skip">건너뛰기 ⏭</button>${exitReplay ? '<button type="button" class="story-dlg-exit" id="story-dlg-exit" aria-label="나가기" title="나가기">✕</button>' : ''}</div>`, track);
      media.fit();
      $('story-dlg').onclick = e => { if (exitReplay && e.target.closest('#story-dlg-exit')) { e.stopPropagation(); media.dispose(); document.getElementById('story-zoom')?.remove(); return exitReplay(); } if (e.target.id === 'story-dlg-skip') { i = lines.length; } else i++; step(); };
    };
    step();
  }

  // ----- 스토리 전투 규칙: 출전 카드(최대 5장) 전부 필드에서 시작, 손패·드로우·용병 없음, 내 진영 없음 -----
  /** 보스전 상대 진영 HP: 페이즈 baseHp → 챕터 표(bossBaseHp) → 표 뒤 챕터는 마지막 값 + 250씩 */
  function bossHp(ch, ph) {
    if (ph.baseHp) return ph.baseHp;
    const t = D.bossBaseHp || [500], i = Math.max(0, (ch.id | 0 || 1) - 1);
    return i < t.length ? t[i] : t[t.length - 1] + 250 * (i - t.length + 1);
  }
  /** 보스 카드: 페이즈 bossId → enemyName 과 같은 이름 → ids 지정 시 첫 카드 → 가장 강한 카드 */
  function bossOf(ph, enemies) {
    if (!enemies.length) return null;
    const byId = ph.bossId != null && enemies.find(c => String(c.id) === String(ph.bossId));
    const byName = ph.enemyName && enemies.find(c => c.name === ph.enemyName);
    return byId || byName || (ph.enemies?.ids ? enemies[0] : [...enemies].sort((a, b) => (b.power || 0) - (a.power || 0))[0]);
  }
  // 배틀 모드별 마지막 출전 덱 (스토리·탑이 같은 키를 써서 서로 덮어쓰던 문제)
  const PICK_KEY = (mode = 'story') => `vrTcgPick:${mode}:${user()?.id || 'guest'}`;
  const pickKeyRead = mode => {
    const uid = user()?.id || 'guest', k = PICK_KEY(mode);
    try {
      const v = localStorage.getItem(k); if (v) return v;
      // 예전 공용 키 → 스토리 모드로 한 번만 이전
      if (mode === 'story') {
        const legacy = localStorage.getItem(`vrTcgStoryPick:${uid}`);
        if (legacy) { try { localStorage.setItem(k, legacy); } catch {} return legacy; }
      }
    } catch {}
    return '[]';
  };
  /** 출전 카드 고르기 (카드마다 1장, 최대 5장). 보유 카드가 5종 이하면 전부 출전 */
  /** 페이즈 필수 출전: party.forced (없으면 루트 주인공). 보유하지 않은 카드는 게스트(리더 레벨, 강화·EX 없음, 전투 EXP 없음) */
  const isGuest = o => String(o?.uid || '').startsWith('guest:');
  function guestOf(id) {
    const lead = byUid(save.leader) || save.owned[0], g = { uid: 'guest:' + id, id: String(id), boost: {}, level: 1, exp: 0, totalExp: 0, cpts: 0, spentCard: 0, ex: 0, exb: 0, guest: true };
    // 서버(battle_session_start_v2)는 시트 레벨 없는 게스트를 '플레이어 레벨'로 스냅샷한다. 로그인(서버) 모드는 같은 값을 써야 v7 재계산과 결과가 같음 (2-8 김신현)
    const plv = serverMode ? +(window.VRPlayer?.now?.()?.level || 0) : 0;
    // 디버그 91: 게스트 레벨 = 계정(플레이어) 레벨, 단 카드 등급 한도 레벨까지 (예: 계정 100 · UR 게스트 → 60)
    g.level = Math.max(1, Math.min(lvCap(g), plv > 0 ? (plv | 0) : (norm({ ...(lead || {}) }).level || 1))); return g;
  }
  // 게스트의 스테이지 지정 레벨(party.levels · loanLevel)과 party.fixedLevel 에 씀. 등급 최대 레벨을 넘어도 됨 (CH8 안소라 Lv80 등)
  const guestLv = lv => Math.max(1, Math.min(100, lv | 0));
  function partyOf(ch, ph) {
    const pt = ph.party || (ch.hero ? { forced: [ch.hero] } : null);
    // party.levels { id: Lv }: 보유하지 않은 필수 카드(게스트)의 레벨 (CH7: 시트 강제배정 레벨)
    // 디버그 91: 보유 카드는 시트 레벨(party.levels)로 올리지 않고 내 카드 레벨 그대로.
    // 형님 추가 지시: 스테이지가 보유하지 않은 필수 카드(게스트)에 정한 레벨(party.levels, 예: CH8 안소라 Lv80)은 그대로 쓰고, 정한 레벨이 없을 때만 계정 레벨(등급 한도까지).
    // party.fixedLevel (챕터 0 튜토리얼)은 예전처럼 게스트 Lv 고정
    const forced = (pt?.forced || []).map(id => { const fx = pt?.fixedLevel?.[id]; if (fx) return { ...guestOf(id), level: guestLv(fx) }; const o = repOf(id); if (o) return o; const g = guestOf(id), lv = pt?.levels?.[id]; return lv ? { ...g, level: guestLv(lv), overCap: (lv | 0) > lvCap(g) } : g; }).filter(o => card(o.id));
    // 추가 조건 (챕터 3~): noMale · maxMor(필수 카드 제외) · maxGrade. 필수 카드는 조건 예외
    const GO = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'], gi = pt?.maxGrade ? GO.indexOf(pt.maxGrade) : -1;
    const rules = [];
    if (pt?.noMale) rules.push({ ok: c => !!c.gender && c.gender !== 'MALE', note: '🚹 남성 출전 불가' });
    if (pt?.noFemale) rules.push({ ok: c => !!c.gender && c.gender !== 'FEMALE', note: '🚺 여성 출전 불가' });
    if (pt?.costBelow != null) rules.push({ ok: c => (+c.cost || 0) < pt.costBelow, note: `코스트 ${pt.costBelow} 이상 출전 불가` });   // CH12
    if (pt?.maxMor != null) rules.push({ ok: c => (+c.MOR || 0) <= pt.maxMor, note: `MOR ${pt.maxMor + 1} 이상 출전 불가` });
    const EL = { DARK: '🌑 어둠', LIGHT: '☀️ 빛', FIRE: '🔥 불', ICE: '❄️ 얼음', WIND: '🍃 바람', ABYSS: '🕳️ 심연', VOID: '🌌 공허' };
    for (const el of pt?.banClass || []) rules.push({ ok: c => c.class !== el, note: `${EL[el] || el} 속성 출전 불가` });
    if (pt?.only) { const only = new Set(pt.only.map(String)); rules.push({ ok: c => only.has(String(c.id)), note: '정해진 카드만 출전 가능' }); }   // party.only: 이 카드들만 (챕터 0 P3: 오유나·황보예)
    if (pt?.onlyClass) rules.push({ ok: c => c.class === pt.onlyClass, note: `${EL[pt.onlyClass] || pt.onlyClass} 속성만 출전 가능` });   // 속성 탑
    if (gi >= 0) rules.push({ ok: c => { const i = GO.indexOf(c.grade); return i >= 0 && i <= gi; }, note: `${RAR[GO[gi + 1]] || ''} 이상 출전 불가` });
    const gmin = pt?.minGrade ? GO.indexOf(pt.minGrade) : -1;
    if (gmin > 0) rules.push({ ok: c => GO.indexOf(c.grade) >= gmin, note: `${RAR[pt.minGrade] || ''} 이상만 출전 가능` });   // party.minGrade: 이 등급 이상만 (스페셜 스테이지 출전금지 'R 이하' → HR 이상만)
    const allow = o => { const c = card(o.id); return !!c && rules.every(r => r.ok(c)); };
    if (pt?.noExtra) rules.push({ ok: () => false, note: '추가 편성 불가' });
    // party.solo: 필수 카드만 단독 출전 (CH8~11 공용) · party.exclude: 특정 인물 출전 금지 (조건 창에도 표시)
    if (pt?.solo) rules.push({ ok: () => false, note: '단독 출전' });
    const banNotes = (pt?.exclude || []).map(String).filter(id => !(pt?.forced || []).map(String).includes(id)).map(id => card(id)?.name).filter(Boolean).map(n => `${esc(n)} 출전 금지`);
    // party.guests: 고를 수 있는 게스트(보유 안 해도 출전 후보, 필수 아님). 보유 중이면 내 카드로. 서버와 같이 출전 조건 예외
    // chapter.loan: 그 챕터에서만 빌려 쓰는 카드 (보유 X, 게스트로 출전 후보 · 챕터 끝나면 회수 = 저장 안 함). 보유 중이면 내 카드. 출전 금지·필수와 겹치면 제외
    // 보유 중인 loan도 loan:true 를 달아 두어야 고르기·출전 검사가 maxMor 등 조건을 적용함 (서버는 chapter.loan 을 party.guests 예외로 보지 않음)
    const asLoan = o => o ? { ...o, loan: true } : o;
    // 디버그 91: 대여 카드 — 보유 중이면 내 카드 레벨. 보유하지 않았으면 챕터가 정한 레벨(loanLevel / party.levels)이 있으면 그 레벨, 없으면 계정 레벨(등급 한도까지)
    const loanLv = id => ch.loanLevel?.[id] ?? pt?.levels?.[id];
    const loans = (ch.loan || []).filter(id => !(pt?.guests || []).map(String).includes(String(id))).map(id => { const o = repOf(id); if (o) return asLoan(o); const g = guestOf(id), lv = loanLv(id); return asLoan(lv ? { ...g, level: guestLv(lv), overCap: (lv | 0) > lvCap(g) } : g); });
    const guests = [...(pt?.guests || []).map(id => repOf(id) || guestOf(id)), ...loans].filter(o => card(o.id));
    return { forced, guests, exclude: new Set([...(pt?.exclude || []), ...(pt?.forced || [])].map(String)), allow, notes: [...rules.map(r => r.note), ...banNotes], max: pt?.solo ? Math.max(1, forced.length) : pt?.max };
  }
  // ----- 조직 카드 대여 (supabase/guild_lend.sql): 빌린 카드 1명 (원주인 레벨·스탯 스냅샷, 12시간) · 스토리·시련의 탑 출전 고르기에만 (소탕 X) -----
  let lendLoan = null, lendAt = 0;
  async function loadLend(force) {
    if (!serverMode || !user()) { lendLoan = null; return null; }
    if (!force && Date.now() - lendAt < 30000) return lendLoan;
    try { const { data, error } = await cloud().sb.rpc('guild_lend_status'); if (error) throw error; lendLoan = data?.loan || null; } catch { lendLoan = null; }   // SQL 전·조직 없음 → 대여 없음
    lendAt = Date.now(); return lendLoan;
  }
  const lendLeft = l => Math.max(0, new Date(l?.expires_at || 0) - Date.now());
  const lendTime = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };
  /** 지금 쓸 수 있는 대여 카드 (게스트 uid → EXP·저장 없음). 이미 같은 카드를 갖고 있으면 없음 */
  function lendInst() {
    const l = lendLoan; if (!l || lendLeft(l) <= 0 || !card(l.card_id) || copiesOf(l.card_id).length) return null;
    const s = l.snap || {};
    return { uid: 'guest:lend:' + l.id, id: String(l.card_id), level: Math.max(1, s.level | 0 || 1), boost: s.boost || {}, ex: s.ex | 0, exb: +s.exb || 0, ...(s.skillLv ? { skillLv: s.skillLv } : {}), exp: 0, totalExp: 0, cpts: 0, spentCard: 0, guest: true, lend: { until: l.expires_at, from: l.lender_name || '' } };
  }
  const lendBadge = o => o?.lend ? `<span class="story-lend">대여 · ${lendTime(lendLeft({ expires_at: o.lend.until }))}</span>` : '';
  /** opts (퀘스트 등 재사용): { onGo(list), onCancel(), note, noLend } — 없으면 스토리 페이즈 전투 */
  function pickDeck(ch, ph, enemies, opts = null) {
    if (!opts?.noLend && serverMode && Date.now() - lendAt >= 30000) return loadLend().then(() => pickDeck(ch, ph, enemies, opts));
    const pickMode = opts?.mode || 'story';
    const { forced, guests = [], exclude, allow, notes, max } = partyOf(ch, ph), pm = opts?.pickMax ? Math.max(1, opts.pickMax | 0) : opts ? MAX_PICK() : pickMax(ch, ph), slots = Math.max(0, Math.min(pm, max || pm) - forced.length);   // party.max: 필수 포함 최대 장수
    const ln = opts?.noLend ? null : lendInst(), lend = ln && !exclude.has(ln.id) && allow(ln) && !guests.some(g => g.id === ln.id) ? [ln] : [];
    const all = [...new Map([...deckInstances().filter(o => !exclude.has(o.id) && allow(o)), ...lend, ...guests.filter(o => !exclude.has(o.id) && (!o.loan || allow(o)))].map(o => [o.uid, o])).values()];   // 같은 uid면 뒤(대여 카드의 시트 레벨 사본)가 이김
    const go = opts?.onGo || (list => battle(ch, ph, enemies, list));
    if (all.length <= slots && !forced.length) return go(all);
    if (ph.party?.auto && !opts) return go(forced);   // party.auto: 고르기 창 없이 필수 카드만 (챕터 0 튜토리얼)
    let last = []; try { last = JSON.parse(pickKeyRead(pickMode) || '[]'); } catch {}
    const valid = new Set(all.map(o => o.uid));
    // 디버그 82: 새 페이즈로 넘어가면 지난 페이즈 출전 카드를 끌고 오지 않고 빈 상태(리셋)로 시작. 같은 페이즈를 다시 열 때(패배 후 재도전 등)만 마지막 선택 복원
    const phKey = !opts && ch?.id != null && ph?.no != null ? `${ch.id}:${ph.no}` : null;
    let lastPh = null; try { lastPh = phKey ? localStorage.getItem(PICK_KEY(pickMode).replace('vrTcgPick:', 'vrTcgPickPh:')) : null; } catch {}
    const fresh = !!phKey && last.length > 0 && lastPh !== phKey;
    let sel = fresh ? [] : last.filter(u => valid.has(u)).slice(0, slots);
    if (!sel.length && !fresh) sel = all.slice().sort((a, b) => (isLeader(b) - isLeader(a)) || (shown(b)?.power || 0) - (shown(a)?.power || 0)).slice(0, slots).map(o => o.uid);
    const deck0 = new Set(sel);   // 현재 덱: 창을 연 순간의 출전 카드 (고르는 동안 자리가 바뀌지 않게)
    let list = sortInst(all, deck0);
    const rec = new Set((ph.recommend || ph.party?.recommend || ch.recommend || []).map(String)), pf = { skill: false, rec: false };
    const pfOk = o => (!pf.skill || skillsOf(o.id).length > 0) && (!pf.rec || rec.has(String(o.id)));
    /** 출전 카드 타일: 등급·별·기술 수·레벨·이름 */
    /** 출전 카드 타일 (이름·기술 수 없이): 등급·별(EX는 별 색)·스킬 유무·레벨·코스트 */
    const skDot = id => skillsOf(id).length ? `<span class="story-skn story-skn-dot" data-skid="${esc(String(id))}" role="button" tabindex="0" aria-label="기술 보기" title="기술 보기">✦</span>` : '';
    /** 출전 고르기 별: EX 단계 수만큼 앞쪽 별을 빨강, 나머지는 노랑 */
    // pickStars: 모듈 공용 (아래 exStars)
    const pickTile = o => { const c = shown(o); return `<div class="story-card story-pick-tile ${rcls(c)}" title="${esc(c.name)}"><div class="story-card-img"><img src="${cardThumb(c.id)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.visibility='hidden'">${pickStars(c, o)}${skDot(o.id)}${deck0.has(o.uid) ? '<span class="story-curdeck">현재 덱</span>' : ''}${lendBadge(o)}</div><div class="story-pick-meta"><span>Lv.${norm({ ...o }).level}</span><span class="story-pick-cost">C${+c.cost || 0}</span>${isLeader(o) ? `<span>${ic('crown', { alt: '리더' })}</span>` : ''}</div></div>`; };
    const boss = ph.type === 'boss';
    const fTile = o => { const c = shown(o), nm = c?.name || '카드'; return `<div class="story-pick-card on locked" title="${esc(nm)} · 이번 페이즈 필수 출전">${pickTile(o).replace('</div><div class="story-pick-meta">', `</div><div class="story-pick-name">${esc(nm)}</div><div class="story-pick-meta">${isGuest(o) ? '<span class="text-sky-300">게스트</span>' : ''}`)}<i class="story-pick-check">🔒</i></div>`; };
    const draw = () => {
      popPage('story-pick', '출전 고르기');
      const pickNote = [opts?.note || '', (ph.rules?.mustKill || []).length && !boss ? '👑 보스를 쓰러뜨리면 승리해요.' : boss ? '👑 보스전' : ''].filter(Boolean).join('<br>');
      const p = popup(`<div class="story-pop-title">출전 카드 선택 <span class="text-emerald-300">${forced.length + sel.length}/${forced.length + slots}</span></div>${ph?.no != null && ch?.title ? `<div class="story-pick-ph">${esc(ch.title)} · Phase.${ph.no}${ph.title ? ` ${esc(ph.title)}` : ''}</div>` : ''}
        ${pickNote ? `<div class="text-xs text-zinc-400 mb-2">${pickNote}</div>` : ''}
        ${forced.length ? `<div class="story-forced-h">${ic('crown', { alt: '' })} 필수 출전 ${forced.length}장</div><div class="story-grid story-deckpick story-forced">${forced.map(fTile).join('')}</div>
          ` : ''}${notes.length ? `<div class="story-forced-h">${notes.map(t => `<span class="text-red-300">${t}</span>`).join(' · ')}</div>` : ''}${ph.enemyFirst ? `<div class="story-hint">${ic('enemy_first', { alt: '' })} 이번 페이즈는 적이 먼저 공격해요</div>` : ''}
        ${decksOf().some(d => d?.uids?.length) ? `<div class="story-sortbar story-deckchips">${decksOf().map((d, i) => d?.uids?.length ? `<button class="story-chip" data-usedeck="${i}">🗂 ${esc(deckName(d, i))}</button>` : '').join('')}</div>` : ''}${sortBar()}<div class="story-sortbar story-pickf"><button class="story-chip ${pf.skill ? 'on' : ''}" data-pf="skill">✦ 스킬</button><button class="story-chip ${pf.rec ? 'on' : ''}" data-pf="rec" ${rec.size ? '' : 'disabled'}>추천 ${rec.size ? '' : '-'}</button><button class="story-chip" data-pickreset ${sel.length ? '' : 'disabled'}>${ic('reset_select', { alt: '리셋' })} 리셋</button></div><div class="story-grid story-deckpick">${list.filter(o => sel.includes(o.uid) || pfOk(o)).map(o => { const on = sel.includes(o.uid);
          return `<button class="story-pick-card ${on ? 'on' : ''}" data-pick="${o.uid}">${pickTile(o)}${on ? '<i class="story-pick-check">✔</i>' : ''}</button>`; }).join('')}</div>
        ${(() => { const lo = byUid(save.leader); if (!lo) return ''; const inF = forced.some(f => f.uid === lo.uid), out = inF ? '' : !all.some(x => x.uid === lo.uid) ? '이번 페이즈에는 리더가 출전할 수 없어 리더 스킬이 꺼져요' : !sel.includes(lo.uid) ? '리더를 출전시키지 않으면 리더 스킬이 꺼져요' : ''; return out ? `<div class="story-hint">${ic('crown', { alt: '' })} ${out}</div>` : `<div class="text-[11px] text-amber-200 mt-2">${ic('crown', { alt: '' })} 리더 스킬 켜짐: ${esc(leaderEff(lo.id)?.text || '')}</div>`; })()}
        <div class="flex gap-2 mt-3 story-pop-actions"><button class="story-back flex-1" data-close-pop>취소</button><button class="story-btn flex-1" id="story-deck-ok" ${sel.length || forced.length ? '' : 'disabled'}>출전 (${forced.length + sel.length}장)</button></div>`, () => (opts?.onCancel || renderMap)());
      p.el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
        const u = b.dataset.pick;
        if (sel.includes(u)) sel = sel.filter(x => x !== u);
        else if (sel.length < slots) sel.push(u);
        else { toast(`최대 ${forced.length + slots}장까지 출전할 수 있어요.`); return; }
        p.close(true); draw();
      });
      p.el.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { setSort(b.dataset.sort); list = sortInst(all, deck0); p.close(true); draw(); });
      p.el.querySelector('[data-pickreset]')?.addEventListener('click', () => { sel = []; deck0.clear(); list = sortInst(all, deck0); p.close(true); draw(); });   // 리셋: 고른 카드 전부 해제 (필수 출전은 그대로) + 덱에 있던 카드도 지금 정렬 순서 자리로
      p.el.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { pf[b.dataset.pf] = !pf[b.dataset.pf]; p.close(true); draw(); });
      p.el.querySelectorAll('[data-usedeck]').forEach(b => b.onclick = () => { const v = new Set(all.map(o => o.uid)); sel = (decksOf()[+b.dataset.usedeck]?.uids || []).filter(u => v.has(u)).slice(0, slots); deck0.clear(); sel.forEach(u => deck0.add(u)); list = sortInst(all, deck0); p.close(true); draw(); });
      $('story-deck-ok').onclick = () => { if (!sel.length && !forced.length) return; try { localStorage.setItem(PICK_KEY(pickMode), JSON.stringify(sel)); if (phKey) localStorage.setItem(PICK_KEY(pickMode).replace('vrTcgPick:', 'vrTcgPickPh:'), phKey); } catch {} p.close(true); go([...forced, ...list.filter(o => sel.includes(o.uid))]); };
    };
    draw();
  }

  let storySession = null;
  let deckUid = {};   // 이번 전투 출전 카드 id → 인스턴스 uid
  /** 스토리 보호 규칙: 공격자 id → 공격하지 않는 카드 id (기본 공격·스킬·반격·광역 모두) */
  const STORY_SPARE = { '10383': ['10384'] };   // 조윤이 → 조윤하
  async function battle(ch, ph, enemies, picked) {
    const hold = document.querySelector('.story-battle-result');
    if (hold) hold.innerHTML = '<div class="text-center py-10 text-zinc-400">전투를 준비하고 있어요.</div>';
    const P = window.VRPlayer, ps = serverMode && P ? await P.status(true) : null;
    if (ps && ps.stamina < P.cost) { staminaShort(ps); return renderMap(); }
    await gearReady();
    const partyList = (picked || deckInstances()).slice(0, pickMax(ch, ph));
    { const pp = partyOf(ch, ph);
      const illegal = partyList.filter(o => {
        if (pp.forced.some(f => uidEq(f.uid, o.uid) || String(f.id) === String(o.id))) return false;
        // party.guests 만 조건 예외 (서버와 동일). chapter.loan 은 예외가 아님
        if ((pp.guests || []).some(g => !g.loan && (uidEq(g.uid, o.uid) || String(g.id) === String(o.id)))) return false;
        return !pp.allow(o);
      });
      if (illegal.length) { const nm = card(illegal[0].id)?.name || '카드'; toast(`⚠️ ${nm}은(는) 이번 페이즈 출전 조건에 맞지 않아요.`); return renderMap(); } }
    const st = await act('battle_session_start_v2', { p_mode: 'story', p_target: `${ch.id}:${ph.no}`, p_party: partyList.map(o => o.uid) }, () => {}, r => r.data);
    storySession = st.raw || null;
    if (!st.ok) { const em = st.error?.message || '', lvM = /level required.*level (\d+)/.exec(em); if (lvM) toast(`🔒 Lv ${lvM[1]}`); else if (/stamina/.test(em)) staminaShort(await P?.status(true)); return renderMap(); }
    const battleRng = storySession?.seed && window.VRDirect?.rngOf ? window.VRDirect.rngOf(storySession.seed) : null;
    if (battleRng && !ph.enemies?.ids) enemies = pickEnemies(ph, battleRng);
    if (ps) P.status(true);
    root().classList.add('hidden');
    const boss = ph.type === 'boss';
    bgm(boss || ph.bgm === 'boss' ? ((ch.id | 0) >= BOSS2_FROM ? 'boss2' : 'boss') : 'battle');   // 챕터 8~ 보스전은 BOSS_2
    // party.statMul: { 카드id: { HP: 2, DEF: 2 } } → 이 페이즈에서만 해당 카드 스탯 배율 (최종 스탯 × 배율, 반올림)
    const SM = ph.party?.statMul || {}, mul = c => { const m = SM[String(c.id)]; if (!m) return c; const o = { ...c }; for (const k of Object.keys(m)) if (o[k] != null) o[k] = Math.round(o[k] * m[k]); return o; };
    // 서버 스냅샷 레벨로 맞춤: 서버가 이 레벨로 전투를 다시 계산함. 게스트(플레이어 레벨)·시트 레벨 바닥 등이 화면 값과 달라도 실제 전투는 서버 값으로 (2-8 '서버가 다시 계산한 결과는 패배')
    const snapCards = serverMode && Array.isArray(storySession?.snapshot?.cards) ? storySession.snapshot.cards : [];
    const snapByUid = new Map(snapCards.filter(c => c && c.uid != null).map(c => [String(c.uid), c]));
    const snapLv = new Map(snapCards.filter(c => c && c.uid != null && Number.isFinite(+c.level) && +c.level >= 1).map(c => [String(c.uid), Math.min(100, +c.level | 0)]));
    const snapGearOf = uid => {
      const sc = snapByUid.get(String(uid)); if (!sc) return null;
      const src = sc.loan && typeof sc.loan === 'object' ? sc.loan : sc;
      return { gear: src.gear || [], sigil: src.sigil ?? null, sigLv: src.sigLv ?? null, gsig: src.gsig ?? null };
    };
    const atSnap = o => { const lv = snapLv.get(String(o.uid)); return lv && lv !== (o.level | 0) ? { ...o, level: lv } : o; };
    // 서버(direct-battle-core)와 같은 순서: 스냅샷 장비·증표 적용(게스트는 미적용) → 페이즈 statMul
    const me = (picked || deckInstances()).slice(0, pickMax(ch, ph)).map(atSnap).map(o => mul(gearOn({ ...boosted(o), uid: o.uid, guest: !!o.guest }, 'story', snapGearOf(o.uid)))).filter(x => x.id);
    { const BL = ph.rules?.blind; if (BL) me.forEach(c => { if (BL[String(c.id)]) c.blindP = +BL[String(c.id)]; }); }   // rules.blind: 내 카드 고정 명중 저하 (CH12 P20)
    deckUid = Object.fromEntries(me.map(c => [String(c.id), c.uid]));
    const bc = boss ? bossOf(ph, enemies) : null;
    if (bc && ph.bossCdMinus) bc.gear = { ...(bc.gear || {}), cd: (bc.gear?.cd || 0) + (ph.bossCdMinus | 0) };   // 페이즈 bossCdMinus: 보스 스킬 쿨타임 -N (장비 쿨타임과 같은 경로, 최소 1)
    // 보스 카드를 맨 앞에 (진영 안 표시), 나머지는 그대로
    const ai = bc ? [bc, ...enemies.filter(c => c !== bc)] : enemies;
    const reserve = (ph.reserve || []).map(id => repOf(id) || guestOf(id)).filter(o => card(o.id)).map(o => mul({ ...boosted(o), uid: o.uid }));
    for (const o of reserve) if (!isGuest(o)) deckUid[o.id] = o.uid;
    window.TCG.startStory({
      chapter: ch.id,   // 전투 배경 키 story_ch{n}(_boss)
      me, ai, leader: (() => { const lo = me.find(c => c.uid === save.leader), le = lo && leaderEff(lo.id); return le ? { ...le, uid: lo.uid } : undefined; })(), win: boss ? 'ko' : 'wipe', aiHp: boss ? bossHp(ch, ph) : undefined, bossId: bc ? String(bc.id) : undefined, enemyLevels: ph.enemies?.levels, aiName: ph.enemyName || (boss ? '보스' : '적군'), rules: (r => { const out = { ...r, revive: (r.revive || []).map(x => x.become && card(x.become) ? { ...x, card: lvScaled(card(x.become), x.storyLevel || x.battleLevel || 1) } : { ...x }) }; if (!out.revive?.length) delete out.revive; return out; })(battleRules(ch, ph) || {}), first: ph.enemyFirst ? 'ai' : 'me',   // 기본 내가 선공, 페이즈 enemyFirst 면 적 선공
     
      seed: storySession?.seed, rng: battleRng,
      // 서버 스냅샷 출전 카드. 보유 중인 예비 소환(0-2 오유나)은 서버가 시작 필드에 배치함.
      snapshotCards: storySession?.snapshot?.cards,
      spare: { ...STORY_SPARE, ...(ph.spare || {}) },
      tutorial: ph.tutorial,
      // 챕터 0: reserve = 소환 대기 카드(소환 버튼으로 필드에) · fullMp = 시작 MP 가득 · meLevels = 내 카드 전투 시작 레벨 · awaken = 쓰러지면 난입
      reserve,
      kickoff: ch.tutorial && !ph.pool ? true : 'external',   // 챕터 0: 가운데 [⚔️ 시작하기] · 그 밖: 조건 창의 [⚔️ 전투 시작]/✕ 가 시작 신호   // 모든 스토리 전투: [시작하기] 눌러야 등장 연출 → 첫 턴 → 가이드 (탑·퀘스트·PvP·전쟁·토벌은 그대로 자동 시작)
      fullMp: !!ph.fullMp, meLevels: ph.party?.battleLevels,
      // 제한 마나 (챕터 1~): 시작에 한 번만, 다시 차지 않음. 출전 카드는 손패 → 코스트 내고 소환. 필수 카드는 1명 2턴·2명+ 3턴 안에 소환
      manaPool: serverMode ? (storySession?.snapshot?.mana ?? undefined) : ch.tutorial && !ph.pool ? undefined : storyMana(ch, ph, me),   // 챕터 0 은 ph.pool 페이즈(P4 튜토리얼)만
      mustSummon: ph.mustSummon ? ph.mustSummon.map(String) : ch.tutorial || !ch.single ? undefined : (ph.party?.forced || ph.party?.mustLive || []).map(String),
      joinAlly: ph.joinAlly && card(ph.joinAlly.id) ? { ...ph.joinAlly, card: lvScaled(card(ph.joinAlly.id), ph.joinAlly.storyLevel || 1) } : undefined,   // 턴 난입 아군 (CH11 P15 이지영): 내 afterTurn 번째 턴이 끝난 뒤 다음 내 턴 시작에 합류
      awaken: ph.awaken ? { ...ph.awaken, card: lvScaled(card(ph.awaken.id), ph.awaken.storyLevel || 1) } : undefined,   // 튜토리얼 가이드 id (data/tutorials/<id>.json · README 참고) — 처음 한 번만   // 조윤이는 조윤하를 공격하지 않음 + 페이즈 spare (예: CH3 P6 안지수 → 조윤하)
      onEnd: (win, reason, st) => result(ch, ph, win, reason, st),
    });
    if (!ch.tutorial || ph.pool) showConditions(ch, ph);   // 챕터 0 P4(마나 전투)는 조건 창도 보여 줌   // 승리·패배 조건 (닫을 수 있음) · 챕터 0 은 가이드가 대신
  }
  // ----- 스토리 제한 마나: 80 + 15×챕터 + 2×플레이어 레벨 (보스 +40, 페이즈 manaBonus 가산 · ph.mana 있으면 그 값 고정) -----
  function storyMana(ch, ph, me) {
    if (Number.isFinite(+ph.mana) && ph.mana !== '' && ph.mana != null) return +ph.mana;
    let lv = +(window.VRPlayer?.now?.()?.level || 0);
    if (!lv) { const lo = (me || []).find(c => c.uid === save.leader); lv = +(lo && (byUid(lo.uid)?.level || lo.level)) || 1; }   // 비로그인 모의: 리더 카드 레벨
    return 80 + 15 * (ch.id | 0) + 2 * lv + (ph.type === 'boss' ? 40 : 0) + (+ph.manaBonus || 0);
  }
  // ----- 페이즈 전투 규칙: 데이터 rules + 단일 루트 챕터(3~)의 필수 출전 카드는 쓰러지면 패배 -----
  const CH3_PAIR_SHIELD = { id: '10384', with: '10383', turns: 2 };   // 조윤하 + 조윤이 동시 출전 → 조윤하 2턴 피해 무효
  function battleRules(ch, ph) {
    const R = { ...(ph.rules || {}) };
    const forced = ch.single ? (ph.party?.mustLive || ph.party?.forced || []).map(String) : [];   // party.mustLive: 쓰러지면 패배할 카드 (없으면 필수 카드 전원)
    const ml = [...new Set([...(R.mustLive || []).map(String), ...forced])];
    if (ml.length) R.mustLive = ml; else delete R.mustLive;
    if (ch.id === 3 && !ph.noPairShield) R.pairShield = CH3_PAIR_SHIELD;   // 챕터 3 밸런스 (코드 전용, SQL 불필요)
    return Object.keys(R).length ? R : undefined;
  }
  /** 승리·패배 조건 (페이즈 규칙에서 자동 생성) */
  function conditionsOf(ch, ph) {
    const R = battleRules(ch, ph) || {}, boss = ph.type === 'boss', nm = id => esc(card(id)?.name || '?');
    const win = [], lose = [], info = [];
    if (R.expire && R.invuln != null) win.push(['⏳', `<b>${R.expire}턴</b> 버티기`, `${R.expire}턴 후 ${nm(R.invuln)} 자동 소멸`]);
    else if (R.mustKill?.length) win.push(['👑', `<b>${R.mustKill.map(nm).join('·')}</b> 쓰러뜨리기`, '다른 적을 모두 쓰러뜨릴 필요는 없어요']);
    else if (boss) win.push(['👑', '상대 진영 HP <b>0</b>', `보스 ${nm(ph.bossId)}는 쓰러지지 않아요`]);
    else win.push(['⚔️', '적 <b>전멸</b>', '']);
    if (R.survive) win.push(['⏳', `또는 <b>${R.survive}턴</b> 생존`, '']);
    if (ph.loseClears) win.push(['📖', '<b>져도 클리어</b> (별 3개 · 다음 페이즈로)', '포기는 제외']);   // 페이즈 loseClears: 패배해도 클리어 (CH12 P14)
    for (const id of R.mustLive || []) lose.push(['💔', `<b>${nm(id)}</b> 쓰러짐`, '']);
    const mp = !ch.tutorial || !!ph.pool, ms = ph.mustSummon || (mp && ch.single ? (ph.party?.forced || ph.party?.mustLive || []) : []);
    if (ms.length) lose.push(['📌', `<b>${ms.map(nm).join('·')}</b> ${ms.length >= 2 ? 3 : 2}턴 안에 소환 못 함`, '']);
    lose.push(['☠️', mp ? '아군 <b>전멸</b> (남은 마나로 소환 불가)' : '아군 <b>전멸</b>', '']);
    if (mp) info.push(['💧', `시작 마나 <b>${storyMana(ch, ph, deckInstances())}</b>`]);
    if (!R.survive) lose.push(['⌛', `<b>${R.maxTurns ? Math.floor(R.maxTurns / 2) : RULES_MAX_MY()}턴</b> 안에 못 이김`, '']);
    for (const [id, p] of Object.entries(R.blind || {})) info.push(['🌫️', `${nm(id)}: 기본 공격 명중률 <b>-${Math.round(p * 100)}%</b>`, '스킬은 영향 없음']);
    if (boss && ph.bossCdMinus) info.push(['⏱️', `보스 스킬 쿨타임 <b>-${ph.bossCdMinus | 0}</b>`]);
    if (R.invuln != null) info.push(['🛡️', `${nm(R.invuln)}: 피해를 입지 않음`]);
    for (const r of R.revive || []) {
      if (r.become) info.push(['⚠️', `${nm(r.id)}를 쓰러뜨리면 <b>${nm(r.become)}</b>이(가) 등장해요`, '쓰러뜨리지 않는 편이 유리해요']);
      else info.push(['🩸', `${nm(r.id)}: 쓰러지면 <b>${Math.max(1, r.delay | 0 || 1)}턴 후</b> 부활 (${r.level === 'keep' ? '레벨 유지' : 'Lv1'})${r.times ? ` · ${r.times}회` : ''}`]);
    }
    if ((R.revive || []).some(r => !r.become) && !(R.expire && R.invuln != null) && !R.mustKill?.length && !boss) info.push([ic('win_sparkle', { alt: '' }) || '✨', '부활 전에 적을 모두 쓰러뜨리면 승리']);
    if (R.pairShield) info.push(['🛡️', `${nm(R.pairShield.id)} + ${nm(R.pairShield.with)} 함께 출전: ${nm(R.pairShield.id)} 처음 <b>${R.pairShield.turns}턴</b> 피해 무효`]);
    for (const [a, ts] of Object.entries(ph.spare || {})) info.push(['🕊️', `${nm(a)}는 ${ts.map(nm).join('·')}를 공격하지 않음`, `${ts.map(nm).join('·')}만 남으면 행동하지 않아요`]);
    for (const id of R.undying || []) info.push(['♾️', `${nm(id)}: 쓰러지지 않음 (불사)`]);
    { const pp = partyOf(ch, ph);
      if (pp.forced.length && pp.max > pp.forced.length && (ph.party?.maxMor != null)) info.push(['🤝', `필수 <b>${pp.forced.map(o => esc(card(o.id)?.name || '')).join('·')}</b> + 품성 ${ph.party.maxMor + 1} 미만 남성 <b>${pp.max - pp.forced.length}장</b>`, `최대 ${pp.max}장`]);
      if (pp.guests?.length) info.push(['🤝', `게스트 <b>${pp.guests.map(o => esc(card(o.id)?.name || '')).join('·')}</b> 중에서도 고를 수 있어요`, pp.max ? `최대 ${pp.max}장` : '']); }
    if (ph.enemyFirst) info.push([ic('enemy_first', { alt: '' }) || '⚡', '적 선공']);
    if (ph.tip && !(ph.rules)) info.push(['💡', esc(ph.tip)]);
    return { win, lose, info };
  }
  // ----- 별점 (마나 전투만, 보상 없음): ★1 클리어 · +★ 내 턴 STAR_TURNS 이내 · +★ 남은 마나 STAR_MANA 이상 (페이즈 starTurns·starMana 로 바꿀 수 있음) -----
  const STAR_TURNS = 10, STAR_MANA = 0.3;
  const starsCalc = (ph, st) => { if (st?.mana == null || !st.maxMana) return 0; const t = ph.starTurns || STAR_TURNS, k = ph.starMana ?? STAR_MANA;
    return 1 + ((st.myTurns | 0) <= t ? 1 : 0) + (st.mana >= Math.ceil(st.maxMana * k) ? 1 : 0); };
  const starsOf = (chId, no) => +(save?.stars?.[chId]?.[no] || 0);
  const starHtml = (n, cls = '') => n ? `<span class="story-stars ${cls}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">${ic(i <= n ? 'story_star_on' : 'story_star_off', { alt: '' })}</i>`).join('')}</span>` : '';
  async function saveStars(ch, ph, n) {
    if (serverMode) { starAt = 0; return; }
    if (!n || n <= starsOf(ch.id, ph.no)) return;
    save.stars = save.stars || {}; save.stars[ch.id] = { ...(save.stars[ch.id] || {}), [ph.no]: n };
    // Authenticated stars are written atomically by battle_session_finish_v2, never a second RPC.
    cacheLocal(); starAt = 0;   // 별 보상 상자 다시 불러오기
  }
  const RULES_MAX_MY = () => Math.floor((window.TCG?.RULES?.MAX_TURNS || 40) / 2);
  /** 조건 창 '⭐ 성급 조건' (제한 마나 전투만). 최고 기록은 별 개수만 저장돼서 개수로 표시 */
  function starCondHtml(ch, ph, row) {
    const me = window.TCG?.S?.me; if (!me?.manaPool || !me.maxMana) return '';
    const t = ph.starTurns || STAR_TURNS, k = ph.starMana ?? STAR_MANA, need = Math.ceil(me.maxMana * k), best = starsOf(ch.id, ph.no);
    return `<div class="sc-sec stars"><div class="sc-t">${ic('star')} 성급 조건${best ? ` <span class="text-[11px] text-amber-300">최고 ${starHtml(best)}</span>` : ''}</div>${[
      [ic('story_star_on', { alt: '' }), '클리어'], [ic('story_star_on', { alt: '' }), `내 턴 ${t}턴 이내`], [ic('story_star_on', { alt: '' }), `남은 마나 ${Math.round(k * 100)}% 이상`, `${need} 이상 / ${me.maxMana}`]].map(row).join('')}</div>`;
  }
  function showConditions(ch, ph) {
    document.getElementById('story-cond')?.remove();
    const c = conditionsOf(ch, ph), row = ([i, t, sub]) => `<div class="sc-row"><span class="sc-ic">${i}</span><span>${t}${sub ? `<small>${sub}</small>` : ''}</span></div>`;
    const el = document.createElement('div'); el.id = 'story-cond'; el.className = 'story-cond';
    el.innerHTML = `<div class="story-cond-box" role="dialog" aria-label="승리·패배 조건"><button type="button" class="story-cond-x" aria-label="닫기">✕</button>
      <div class="sc-h">Phase.${ph.no}${ph.title ? ` 「${esc(ph.title)}」` : ''}</div>
      <div class="sc-sec win"><div class="sc-t">🏆 승리</div>${c.win.map(row).join('')}</div>
      <div class="sc-sec lose"><div class="sc-t">💀 패배</div>${c.lose.map(row).join('')}</div>
      ${c.info.length ? `<div class="sc-sec info">${c.info.map(row).join('')}</div>` : ''}
      ${starCondHtml(ch, ph, row)}
      <button type="button" class="sc-go">⚔️ 전투 시작</button></div>`;
    document.body.appendChild(el);
    const close = () => { el.remove(); window.TCG?.kickoff?.(); };   // 닫으면 전투 시작 (킥오프)
    el.onclick = e => { if (e.target === el || e.target.closest('.story-cond-x, .sc-go')) close(); };
    return el;
  }
  // ----- 플레이어 레벨 · 행동력 (js/player.js, 서버 phaseE_2.sql) -----
  function playerPaint() { const P = window.VRPlayer; if (!P || !serverMode) return; P.paint(); P.status().then(() => P.paint()); }
  function staminaShort(s) {
    const P = window.VRPlayer;
    toast(s?.next_regen_secs && P?.mmss ? `🔋 부족 · ⏱ ${P.mmss(s.next_regen_secs)}` : '🔋 부족');
    if (window.VRGem) window.VRGem.status().then(g => { const it = window.VRGem.item('stamina'); if (!g || !it || it.left === 0) return;   // 심연석으로 충전 (하루 5회, 100부터 +50)
      popup(`<div class="text-center"><div class="text-4xl mb-1">🔋</div><div class="text-lg font-black mb-3">행동력 충전</div><div class="gem-shop one">${window.VRGem.priceBtn('stamina')}</div><button data-close-pop class="w-full mt-3 py-2 rounded-xl bg-white/10">닫기</button></div>`);
      document.querySelectorAll('[data-gem-buy="stamina"]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await window.VRGem.buy('stamina'); if (r) { toast(`🔋 행동력 ${r.stamina} · ${window.VRGem.ICON} −${r.price}`); document.querySelector('[data-close-pop]')?.click(); window.VRPlayer?.status(true).then(() => window.VRPlayer.paint()); } else b.disabled = false; }); });
  }
  function playerResult(p) {
    if (!p) return '';
    const pct = p.xp_next ? Math.min(100, Math.round(p.xp / p.xp_next * 100)) : 100;
    const fromLv = p.levelups ? p.level - p.levelups : null;
    return `<div class="story-pxp"><b class="text-amber-300">+${p.gained_xp | 0}</b> · Lv.${p.level}${p.xp_next ? ` (${p.xp}/${p.xp_next})` : ''}<div class="bar"><i style="width:${pct}%"></i></div>
      ${fromLv != null ? `<div class="story-plvup">Lv.${fromLv}→${p.level}</div>` : ''}</div>`;
  }
  function toast(t) { const el = document.createElement('div'); el.className = 'story-toast'; (window.VRIcon?.setHtml || ((e,s)=>e.textContent=s))(el, t); document.body.appendChild(el); setTimeout(() => el.remove(), 3200); }
  const SP_TK_IC = '<img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권">';
  function toastSpecial(n) {
    if (!(n > 0)) return;
    const el = document.createElement('div'); el.className = 'story-toast';
    el.innerHTML = `${SP_TK_IC} 스페셜 소환권 +${n | 0}`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 3200);
    window.VRSpecial?.refresh?.();
  }

  // ----- 챕터 엔딩 영상 (YouTube). 챕터별 설정: ENDING_VIDEO[챕터 id] 또는 챕터 데이터 endingVideo. 비어 있으면 영상 없음 -----
  const ENDING_VIDEO = { 2: 'EwJcOHqGFck', 3: 'l5oe0IaFjV4', 4: 'sOI2OJzhQSo', 5: 'US-L-am2Tws', 6: '5UXd2Yv5p3E', 7: '0aHko1s4-tA', 8: 'hZVw28WEYHY' };
  const videoOf = ch => String(ch?.endingVideo ?? ENDING_VIDEO[ch?.id] ?? '').trim();
  /** 유튜브 오버레이: 소리 켜고 자동 재생 시도 → 막히면 음소거 자동 재생 + 큰 '소리 켜고 보기' 버튼. 재생 중 BGM 멈춤, 닫으면 다시 재생. 닫을 때 resolve */
  function endingVideo(ch) {
    const id = videoOf(ch); if (!/^[\w-]{6,20}$/.test(id)) return Promise.resolve(false);
    return new Promise(done => {
      const S_ = window.VRSound; let held = false;
      try { S_?.hold?.(true); held = true; } catch {}
      try { if (!held) S_?.stop?.(); } catch {}
      const m = document.createElement('div'); m.id = 'story-video'; m.className = 'story-video';
      const src = muted => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}${muted ? '&mute=1' : ''}`;
      m.innerHTML = `<div class="story-video-box"><iframe id="story-video-ifr" src="${src(false)}" title="ending" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
        <button type="button" class="story-video-tap hidden" id="story-video-tap">🔊 소리 켜고 보기</button></div>
        <button type="button" class="story-video-x" id="story-video-x" aria-label="닫기">✕</button>`;
      document.body.appendChild(m);
      const ifr = m.querySelector('iframe'), tap = m.querySelector('#story-video-tap');
      // 모바일: 전체화면 + 가로 고정 (사용자 탭 안에서만 허용 → 열 때 시도, 막히면 다음 탭에서 다시). iOS(가로 고정 미지원)·전체화면 불가 → 세로일 때 CSS 90도 회전
      const mobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
      const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
      const goFull = async () => {
        if (!mobile || closed || isFs()) return;
        try { const rq = m.requestFullscreen || m.webkitRequestFullscreen; if (!rq) throw 0; await rq.call(m, { navigationUI: 'hide' }); } catch { m.classList.add('rot'); return; }
        m.classList.remove('rot'); try { await screen.orientation?.lock?.('landscape'); } catch {}
      };
      const exitFull = () => { try { screen.orientation?.unlock?.(); } catch {} try { const el = document.fullscreenElement || document.webkitFullscreenElement; if (el === m) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); } catch {} };
      const cmd = (func, args = []) => { try { ifr.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch {} };
      let playing = false;
      const onMsg = e => { if (!/youtube/.test(e.origin || '')) return; try { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; const st = d?.info?.playerState ?? (d?.event === 'onStateChange' ? d.info : undefined); if (st === 1) playing = true; if (st === 0) close(); } catch {} };
      window.addEventListener('message', onMsg);
      ifr.addEventListener('load', () => { try { ifr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'story-video' }), '*'); } catch {} });
      // 소리 있는 자동 재생이 막히면(2.5초 안에 재생 안 됨) 음소거로 다시 + 큰 버튼으로 소리 켜기
      const fb = setTimeout(() => { if (playing) return; ifr.src = src(true); tap.classList.remove('hidden'); }, 2500);
      tap.onclick = () => { goFull(); cmd('unMute'); cmd('setVolume', [100]); cmd('playVideo'); tap.classList.add('hidden'); };
      function close() {
        if (closed) return; closed = true; clearTimeout(fb); window.removeEventListener('message', onMsg); exitFull(); m.remove();
        try { if (held) S_?.hold?.(false); else S_?.play?.(); } catch {}
        done(true);
      }
      m.querySelector('#story-video-x').onclick = close;
      m.onclick = e => { if (e.target === m) close(); };   // 바깥 누르면 닫기
      let closed = false; goFull();
    });
  }
  const rewardIdsOf = (ch, no) => {
    const raw = ch.rewardCards?.[no] ?? D.chapters.find(c => c.id === ch.id)?.rewardCards?.[no];
    if (raw == null || raw === '') return [];
    return (Array.isArray(raw) ? raw : [raw]).map(String).filter(Boolean);
  };
  async function result(ch, ph, win, reason, st = {}) {
    // 페이즈 loseClears (CH12 P14 안지수 vs 임유리): 져도(포기 제외) 승리와 같은 길로 클리어 처리 + 별 3개. 이 플래그 없는 페이즈는 그대로
    const lostOk = !win && !!ph.loseClears && reason !== 'giveup';
    if (!win && !lostOk) {
      let ab = null;
      if (serverMode && storySession) { try { const loss = await window.VRBattleSession.finish(storySession, window.VRBattleSession.report(false, reason, st)); ab = loss.player; if (ab) window.VRPlayer?.set(ab); await reload(); } catch (e) { toast(`⚠️ 패배 기록 저장 실패: ${e?.message || e}`); } }
      show(`<div class="story-battle-result text-center py-10"><div class="story-chapter-big text-red-400">DEFEAT</div><div class="text-zinc-300 mt-2">${reason === 'giveup' ? '도전을 포기했어요.' : reason === 'wipe' ? (window.TCG?.S?.me?.manaPool ? '아군 전멸! 남은 마나로 소환할 수 없어요.' : '아군 전멸!') : reason === 'mustsummon' ? `필수 카드 ${esc(window.TCG?.S?.mustSummonMiss || '')}을(를) 제때 소환하지 못했어요.` : reason === 'mustlive' ? `${esc(window.TCG?.S?.mustLiveDown || card((battleRules(ch, ph)?.mustLive || [])[0])?.name || '필수 출전')} 카드가 쓰러졌어요.` : reason === 'timeout' ? (ph.type === 'boss' ? '턴 제한 안에 상대 진영을 무너뜨리지 못했어요.' : (battleRules(ch, ph)?.mustKill || []).length ? '턴 제한 안에 보스를 쓰러뜨리지 못했어요.' : '턴 제한 안에 적을 모두 쓰러뜨리지 못했어요.') : '패배했어요.'}</div>${ab?.refunded ? `<div class="mt-2 text-emerald-300 text-sm">🔋 행동력 ${ab.refunded} 반환 (보유 ${ab.stamina}/${ab.stamina_max})</div>` : ''}
        <div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="story-retry">다시 도전</button><button class="story-back" data-go="map">챕터 지도로</button></div></div>`);
      bind(); $('story-retry').onclick = () => startPhase(ch, ph); return;
    }
    // 서버가 첫 클리어 여부·보상(카드·포인트)을 결정. 재클리어는 보상 없음
    let first = !clearedOf(ch).includes(ph.no), reward = null, pts = 0;
    // 전투 EXP: 이번 전투에 낸 내 카드 + 처치 수 (서버가 보유 여부·처치 상한·배율을 다시 계산)
    const kills = st.kills || {}, blocks = st.blocks || {}, p_stats = [...new Set(st.played || [])].filter(id => deckUid[id] && !isGuest({ uid: deckUid[id] })).slice(0, 30).map(id => ({ uid: deckUid[id], id, kills: kills[id] | 0, blocks: blocks[id] | 0 }));
    const scene = !!(ph.scene || (!ph.enemies?.ids && win));
    const res = await act(serverMode ? (scene ? 'story_complete_scene' : 'battle_session_finish_v2') : 'story_complete_phase', serverMode ? (scene ? { p_chapter: ch.id, p_phase: ph.no } : { p_report: window.VRBattleSession.report(win, reason, st, p_stats) }) : { p_chapter: ch.id, p_phase: ph.no, p_stats }, () => {
      const exp = [], cap = Math.max(0, (ph.enemies?.ids?.length || ph.enemies?.count || 99) - (ph.type === 'boss' ? 1 : 0)); let ksum = 0, bsum = 0; const bcap = Math.max(0, (ph.enemies?.ids?.length || ph.enemies?.count || 99)) * 2;   // 보스 카드는 쓰러지지 않음
      for (const s of p_stats) {
        const o = byUid(s.uid) || save.owned.find(x => x.id === s.id); if (!o) continue;
        const k = Math.min(s.kills, Math.max(0, cap - ksum)); ksum += k;
        const b = Math.min(s.blocks | 0, 3, Math.max(0, bcap - bsum)); bsum += b;
        const gain = (60 + 20 * k + 10 * b) * (ph.type === 'boss' ? 2 : 1), from = norm(o).level, g = gainCalc(o, gain);
        Object.assign(o, { level: g.level, exp: g.exp, totalExp: g.totalExp, cpts: g.cpts });
        exp.push({ uid: o.uid, id: o.id, kills: k, blocks: b, exp: gain, from, level: g.level });
      }
      if (!first) return { exp };
      const have = new Set(save.owned.map(o => o.id));
      const fixed = rewardIdsOf(ch, ph.no);   // 페이즈 고정 보상 (보유해도 한 장 더, 2장까지)
      const rids = [];
      if (fixed.length) {
        for (const id of fixed) { if (card(id)) { save.owned.push(newCard(id)); rids.push(String(id)); } }
      } else if (ch.rewardCard) {
        const rc = rand(pool().filter(c => c.grade === ch.rewardCard && !have.has(String(c.id))));
        if (rc) { save.owned.push(newCard(rc.id)); rids.push(String(rc.id)); }
      }
      save.cleared[ch.id] = [...clearedOf(ch), ph.no];
      const g = (ch.clearGold || D.chapters.find(c => c.id === ch.id)?.clearGold || {})[ph.no] | 0;
      const b = (ch.clearBlood || D.chapters.find(c => c.id === ch.id)?.clearBlood || {})[ph.no] | 0;
      const drops = (g || b) ? { gold: g, blood: b } : undefined;
      return { first: true, points: 0, reward_id: rids[0] || null, reward_ids: rids, drops, exp };
    }, r => r.data);
    if (!res.ok) {
      const m = String(res.error?.message || ''), why = /요$|주세요\.?$/.test(m) ? esc(m) : /too fast/.test(m) ? '전투가 너무 빨리 끝나서 기록이 인정되지 않았어요.' : /direct replay required/.test(m) ? '전투 결과를 서버가 확인하지 못했어요. 다시 도전해 주세요.' : /battle not started/.test(m) ? '전투 시작 기록이 없어요. (새로고침·다른 기기에서 전투를 시작했을 수 있어요)' : `결과를 서버에 저장하지 못했어요.${m ? ` (${esc(m)})` : ''}`;
      show(`<div class="story-battle-result text-center py-10"><div class="story-chapter-big text-amber-300">!</div><div class="text-zinc-300 mt-2">${why}<br>다시 도전해 주세요.</div><div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="story-retry">다시 도전</button><button class="story-back" data-go="map">챕터 지도로</button></div></div>`);
      bind(); $('story-retry').textContent = '결과 다시 저장'; $('story-retry').onclick = () => result(ch, ph, win, reason, st); return; }
    if (serverMode && res.r && res.r.cleared === false) {
      const prLoss = res.r.player || null; if (prLoss) window.VRPlayer?.set(prLoss);
      show(`<div class="story-battle-result text-center py-10"><div class="story-chapter-big text-red-400">DEFEAT</div><div class="text-zinc-300 mt-2">서버가 이 전투를 다시 계산한 결과는 패배예요. 보상은 없어요.</div>${prLoss?.refunded ? `<div class="mt-2 text-emerald-300 text-sm">🔋 행동력 ${prLoss.refunded} 반환 (보유 ${prLoss.stamina}/${prLoss.stamina_max})</div>` : ''}
        <div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="story-retry">다시 도전</button><button class="story-back" data-go="map">챕터 지도로</button></div></div>`);
      bind(); $('story-retry').onclick = () => startPhase(ch, ph); return;
    }
    const r = res.r || {};
    const pr = res.raw?.player || null; if (pr) window.VRPlayer?.set(pr);
    first = !!r.first; pts = 0;
    const rids = (Array.isArray(r.reward_ids) && r.reward_ids.length ? r.reward_ids : (r.reward_id ? [r.reward_id] : [])).map(String);
    const rewards = rids.map(id => card(id)).filter(Boolean);
    reward = rewards[0] || null;
    // 승리 후 대사: 페이즈 after(막간·루트 엔딩) → 보스면 챕터 엔딩. 첫 클리어 때만
    if (first && ph.after?.length) await new Promise(ok => {
      const go = () => playLines(ph.after, [], ok, /엔딩/.test(ph.afterTitle || '') ? 'ending' : 'story', ph.hero || ch.hero);
      if (!ph.afterTitle) return go();
      show(`<div class="story-intro" id="story-intro"><div class="story-chapter-sub">${esc(ch.title)} · Phase.${ph.no} ${lostOk ? '전투' : '승리'} 후</div><div class="story-chapter-name">${esc(ph.afterTitle)}</div><div class="vr-more" aria-hidden="true">▼</div></div>`);
      $('story-intro').onclick = go;
    });
    if (first && (ph.type === 'boss' || ph.final) && ch.ending?.length) await new Promise(ok => playLines(ch.ending, [], ok, 'ending', ph.hero || ch.hero));
    // 챕터 첫 클리어 + 엔딩 영상 있음 → 승리 화면에 🎬 엔딩 보기 (탭으로 열어야 모바일 전체화면·가로 가능). 영상을 닫기 전까지 NEXT 숨김
    const needVid = first && chapterDone(D.chapters.find(c => c.id === ch.id) || ch) && !!videoOf(ch);
    const tk = r.chapter_reward || (first && chapterDone(D.chapters.find(c => c.id === ch.id) || ch) ? await syncTickets() : null);   // 챕터 첫 클리어 → 프리미엄 소환권
    if (tk?.special_added) toastSpecial(tk.special_added);
    // [다음 챕터로]: 다음 페이즈로, 마지막 페이즈면 다음 챕터로. 다음 챕터가 잠겼으면 🔒, 아예 없으면 숨김
    const nextPh = ch.phases[ch.phases.findIndex(p => p.no === ph.no) + 1] || null;
    const nextI = D.chapters.findIndex(c => c.id === ch.id) + 1, nextChB = nextPh ? null : D.chapters[nextI] || null;
    const ch0Last = ch.id === 0 && !nextPh;   // 챕터 0 마지막 페이즈(0-5): NEXT 없음. 챕터 1은 강제 영입 뒤 버튼으로
    const hasNext = !ch0Last && !!(nextPh || nextChB), nextOpen = !!nextPh || (!!nextChB && chapterOpen(nextI));
    const stars = serverMode ? (r.stars || 0) : ph.loseClears ? 3 : starsCalc(ph, st);   // loseClears 페이즈(CH12 P14)는 이겨도 져도 별 3개
    if (stars) await saveStars(ch, ph, stars);
    const dropShow = { ...(r.drops || {}) };
    if (pr?.levelup_gold) dropShow.gold = (dropShow.gold | 0) + (pr.levelup_gold | 0);
    const dropTxt = (dropShow.gold || dropShow.blood || dropShow.shard || dropShow.soul) ? curTxt(dropShow) : '';
    const tkTxt = [tk?.added ? `${CI('tickets')} +${tk.added}` : '', tk?.special_added ? `${SP_TK_IC} +${tk.special_added}` : ''].filter(Boolean).join(' · ');
    const rewardLine = (dropTxt || tkTxt) ? `<div class="story-drops mt-3">${[dropTxt, tkTxt].filter(Boolean).join(' · ')}</div>` : '';
    const starRow = stars ? `<div class="story-star-res">${starHtml(stars, 'big')}</div>` : '';
    show(`<div class="story-battle-result text-center py-6"><div class="story-chapter-sub">Phase.${ph.no} CLEAR</div><div class="story-chapter-big text-emerald-300">${lostOk ? 'STORY CLEAR' : 'VICTORY'}</div>${starRow}
      ${rewards.length ? `<div class="flex justify-center gap-2 flex-wrap mt-4 story-reward">${rewards.map(c => tile(c)).join('')}</div>` : ''}
      ${rewardLine}
      ${playerResult(pr)}
      ${expList(r.exp)}
      <div class="flex flex-col gap-2 max-w-xs mx-auto mt-5">${needVid ? '<button class="story-btn story-endvid" data-go="endvid">🎬 엔딩 보기</button>' : ''}${hasNext ? `<div class="story-split"><button class="story-btn story-next" ${needVid ? 'style="display:none"' : ''} data-go="nextch" ${nextOpen ? '' : 'disabled'} title="${nextPh ? `Phase.${nextPh.no}` : nextOpen ? esc(nextChB.title) : ''}">${nextOpen ? '▶' : '🔒'} NEXT</button></div>` : ''}<button class="story-back" data-go="map">챕터 지도로</button></div></div>`);
    bind({ endvid: () => endingVideo(ch).then(() => { const n = root().querySelector('.story-next'); if (n) n.style.display = ''; }), nextch: () => { if (nextPh) startPhase(ch, nextPh, { fromNext: true }); else if (nextOpen) { hubC = nextI; chapterCard(nextChB).then(() => renderMap(nextI)); } } });
    if (pr?.levelups) levelUpFx('PLAYER LEVEL UP!'); else if ((r.exp || []).some(e => e.level > e.from)) levelUpFx();
  }
  // 다음 챕터 진입 타이틀 카드: CHAPTER N / 부제 — 페이드 인 → 1.7초 → 페이드 아웃. 탭하면 건너뜀
  function chapterCard(base) {
    return new Promise(ok => {
      let sub = base?.subtitle || ''; try { if (!base.byRoute || routeOf(base)) sub = chapterFor(base).subtitle || sub; } catch {}
      const el = document.createElement('div'); el.className = 'story-chcard';
      el.innerHTML = `<div class="story-chapter-big">${esc(base?.title || '')}</div>${sub ? `<div class="story-chapter-name">${esc(sub)}</div>` : ''}`;
      let done = false; const end = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); ok(); }, 600); };
      el.onclick = end; document.body.appendChild(el); setTimeout(end, 700 + 1700);
    });
  }
  // 전투 EXP 결과 목록
  function expList(list) {
    if (!list?.length) return '';
    return `<div class="story-explist">${list.map(e => { const c = card(e.id), o = (e.uid && byUid(e.uid)) || save.owned.find(x => x.id === e.id) || { id: e.id, level: e.level }, up = e.level > e.from;
      return `<div class="story-exprow ${up ? 'up' : ''}"><img src="${cardThumb(e.id)}" alt=""><div class="flex-1 min-w-0"><div class="flex justify-between text-xs"><b class="truncate">${esc(c?.name)}</b><span class="text-sky-300">EXP +${e.exp}${e.kills ? ` · 처치 ${e.kills}` : ''}${e.blocks ? ` · 막기 ${e.blocks}` : ''}</span></div>${lvBar(o)}${up ? `<div class="story-lvup-tag">LEVEL UP! Lv.${e.from} → Lv.${e.level} · 스탯 +${lvPct({ id: e.id, level: e.level })}%</div>` : ''}</div></div>`; }).join('')}</div>`;
  }
  function levelUpFx(text = 'LEVEL UP!') {
    const el = document.createElement('div'); el.className = 'story-lvup-fx'; el.innerHTML = `<span>${text}</span>`;
    document.body.appendChild(el); try { window.VRSound?.sfx?.('levelup'); } catch {}
    setTimeout(() => el.remove(), 1600);
  }

  // ----- 스탯 분배 (팝업) -----
  // 카드 전용 포인트(레벨업 보상, 그 카드에만)를 먼저 쓰고, 모자라면 전역 포인트(첫 클리어 보상)를 씀
  function openStats(after) {
    if (typeof after === 'function') after();
    return;
    save.owned.forEach(norm);
    let sel = start, left = save.points, tabX = 0;
    const temp = save.owned.map(o => ({ ...(o.boost || {}) })), cleft = save.owned.map(o => o.cpts | 0), gUsed = save.owned.map(() => 0);
    const added = i => STATS.reduce((a, st) => a + (temp[i][st] || 0) - (save.owned[i].boost?.[st] || 0), 0);
    const draw = () => {
      const o = save.owned[sel], c = boosted({ ...o, boost: temp[sel] }), k = D.statPerPoint, avail = left + cleft[sel];
      popPage('story-pstat', '📈 스탯 분배');
      const p = popup(`<div class="text-lg font-black mb-1">📈 스탯 분배</div><div class="text-xs text-zinc-400 mb-3">공용 포인트 <b class="text-emerald-300 text-base">${left}</b>${cleft[sel] ? ` · 이 카드 전용 <b class="text-sky-300 text-base" id="story-cpts">${cleft[sel]}</b>` : ''} · 포인트 1당 ATK +${k.ATK}, HP +${k.HP}, DEF +${k.DEF}
          <div class="text-[11px] text-zinc-500 mt-0.5">같은 스탯 ${D.statFull + 1}번째 포인트부터는 절반 · 한 스탯에는 이 카드 포인트 합계의 절반(올림)까지</div>${cleft.some(Boolean) ? '<div class="text-[11px] text-zinc-500">예전에 받은 카드 전용 포인트를 먼저 써요</div>' : ''}</div>
        <div class="story-tabwrap"><button class="story-tab-arr l" aria-label="왼쪽">‹</button><div class="story-tabs">${save.owned.map((x, i) => { const cc = card(x.id); return `<button data-sel="${i}" class="story-chip ${i === sel ? 'on' : ''}">${x.uid === save.leader ? ic('crown', { alt: '리더' }) + ' ' : ''}${esc(exName(x, cc?.name))} <small>Lv.${x.level}</small>${cleft[i] ? ` <b class="text-sky-300">+${cleft[i]}</b>` : ''}</button>`; }).join('')}</div><button class="story-tab-arr r" aria-label="오른쪽">›</button></div>
        <div class="flex gap-3 items-center"><img src="${cardThumb(c.id)}" class="w-20 aspect-[3/4] object-cover rounded-lg" alt=""><div class="flex-1 space-y-2">${STATS.map(s => { const n = temp[sel][s] | 0, sum = ptSum(temp[sel]), cap = ptCap(sum + 1), canInc = avail && n + 1 <= cap, canDec = n > (o.boost?.[s] || 0) && ptOk({ ...temp[sel], [s]: n - 1 });
          return `<div class="flex items-center gap-2"><span class="w-16 text-sm font-bold">${STAT_LABEL[s]}</span><span class="flex-1 font-black">${fmt(c[s])}${n ? ` <span class="text-emerald-300 text-xs">(+${fmt(ptGain(s, n))})</span>` : ''}
            <span class="story-ptinfo block text-[10px] font-normal ${n >= D.statFull ? 'text-amber-300' : 'text-zinc-500'}">${n}포인트 (최대 ${ptCap(sum)}) · 다음 +${ptNext(s, n)}${n >= D.statFull ? ' (절반)' : ''}${avail && !canInc ? ' · <i class="not-italic text-red-300">상한</i>' : ''}</span></span><button data-dec="${s}" class="story-pm" ${canDec ? '' : 'disabled'}>−</button><button data-inc="${s}" class="story-pm" ${canInc ? '' : 'disabled'}>＋</button></div>`; }).join('')}</div></div>
        <div class="mt-3">🔒</div>
        <div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="story-stat-ok" class="flex-1 py-2.5 rounded-xl bg-emerald-500 text-black font-bold">확정</button></div>`, after);
      // 이름 탭: 스크롤바 숨김(스와이프 가능) + 좌우 화살표. 끝에서는 화살표 비활성/숨김. 다시 그려도 스크롤 위치 유지
      const row = p.el.querySelector('.story-tabs'), al = p.el.querySelector('.story-tab-arr.l'), ar = p.el.querySelector('.story-tab-arr.r');
      const arrows = () => { const max = row.scrollWidth - row.clientWidth - 1; al.disabled = row.scrollLeft <= 0; ar.disabled = row.scrollLeft >= max; p.el.querySelector('.story-tabwrap').classList.toggle('fit', max <= 0); };
      row.scrollLeft = tabX; if (tabX === 0) row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      row.onscroll = () => { tabX = row.scrollLeft; arrows(); };
      al.onclick = () => row.scrollBy({ left: -row.clientWidth * 0.7, behavior: 'smooth' });
      ar.onclick = () => row.scrollBy({ left: row.clientWidth * 0.7, behavior: 'smooth' });
      arrows();
      p.el.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { sel = +b.dataset.sel; draw(); });
      p.el.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => {
        if (!ptOk({ ...temp[sel], [b.dataset.inc]: (temp[sel][b.dataset.inc] | 0) + 1 })) return;
        if (cleft[sel]) cleft[sel]--; else if (left) { left--; gUsed[sel]++; } else return;
        temp[sel][b.dataset.inc] = (temp[sel][b.dataset.inc] || 0) + 1; draw(); });
      p.el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => {
        if (!ptOk({ ...temp[sel], [b.dataset.dec]: (temp[sel][b.dataset.dec] | 0) - 1 })) return;
        temp[sel][b.dataset.dec]--; if (gUsed[sel]) { gUsed[sel]--; left++; } else cleft[sel]++; draw(); });
      $('story-stat-ok').onclick = async () => {
        const alloc = {};
        save.owned.forEach((x, i) => { for (const st of STATS) { const n = (temp[i][st] || 0) - (x.boost?.[st] || 0); if (n > 0) (alloc[x.uid] ||= {})[st] = n; } });
        if (Object.keys(alloc).length) await act('story_allocate', { p_alloc: alloc }, () => {
          save.owned.forEach((x, i) => { const fromCard = added(i) - gUsed[i]; x.boost = temp[i]; x.cpts -= fromCard; x.spentCard += fromCard; });
          save.points = left; });
        p.close();
      };
    };
    draw();
  }

  // ----- 보유 카드 (카드별로 묶어서 보여 주고, 펼치면 한 장씩) -----
  const cptsTotal = () => save.owned.reduce((a, o) => a + (o.cpts | 0), 0);
  let rosterFrom = null;   // 'mypage': 마이페이지에서 연 보유 카드·덱. ← 는 스토리 메인이 아니라 마이페이지
  const backMyPage = () => { rosterFrom = null; home(); window.VRMyPage?.open?.(); };
  /** 분해 잠금: 직접 잠근 카드 + 리더(자동 잠금). 잠긴 카드는 분해·합성 재료로 못 씀 (서버도 같은 검사) */
  // ----- 마이 덱 (최대 10개, 덱에 든 카드는 자동 잠금 · 서버 story_set_decks) · 즐겨찾기 (story_set_fav) -----
  const DECK_MAX = 10;
  const DECK_CARDS = 10;   // 마이 덱 한 덱 최대 장수 (스토리 마나 전투 손패 10장 · 탑·PvP·전쟁·토벌은 앞 5장만)
  const decksOf = () => (Array.isArray(save?.decks) ? save.decks : []).slice(0, DECK_MAX);
  const inDeck = o => !!o && decksOf().some(d => (d?.uids || []).includes(o.uid));
  const isFav = o => !!o?.fav;
  const isLocked = o => !!o && (isLeader(o) || !!o.locked || inDeck(o));
  const canDiscard = o => !isLocked(o) && save.owned.length > 1;
  // ----- 리더 스킬 (스토리 전용): 속성 효과 + 클래스 효과 -----
  const LS_KEYS = [['atk', 'ATK'], ['def', 'DEF'], ['hp', 'HP']], LS_FOE = [['eAtk', 'ATK'], ['eDef', 'DEF']];
  const pc = v => Math.round(v * 100);
  function leaderEff(id) {
    const c = card(id), L = D.leader; if (!c || !L) return null;
    const el = L.el[c.class] || {}, cl = L.cls[c.attribute] || {}, e = {};
    for (const k of ['atk', 'def', 'hp', 'eAtk', 'eDef']) { const v = Math.round(((el[k] || 0) + (cl[k] || 0)) * 1000) / 1000; if (v) e[k] = v; }
    const own = LS_KEYS.filter(([k]) => e[k]).map(([k, l]) => `${l} +${pc(e[k])}%`), foe = LS_FOE.filter(([k]) => e[k]).map(([k, l]) => `${l} −${pc(e[k])}%`);
    const text = [own.length ? `아군 전체 ${own.join(' · ')}` : '', foe.length ? `적 전체 ${foe.join(' · ')}` : ''].filter(Boolean).join(' / ');
    const short = [...own, ...LS_FOE.filter(([k]) => e[k]).map(([k, l]) => `적${l} −${pc(e[k])}%`)].join(' ');
    return { ...e, name: c.name, label: `${el.name || c.class}·${cl.name || c.attribute}`, text, short, deathPenalty: L.deathPenalty ?? 0.3 };
  }
  const leaderUnlocked = () => chapterDone(D.chapters[CH1()]);   // 리더 변경: 챕터 1 클리어 후
  const canMerge = o => exOf(o) < maxEx(o) && materialsOf(o).length > 0;
  const idxOf = o => o?._i ?? save.owned.indexOf(o);   // _i: 다른 창(조직 대여)에 넘긴 사본의 보유 순서
  let ext = null;   // 바깥 화면(PvP 덱 편성)에서 '카드 육성'으로 들어옴 → 나가면 ext.done()
  function groups() {
    const m = new Map();
    for (const o of save.owned) { if (!m.has(o.id)) m.set(o.id, []); m.get(o.id).push(norm(o)); }
    const deck = new Map(deckInstances().map(o => [o.id, o]));
    return [...m.entries()].map(([id, list]) => ({ id, rep: deck.get(id), list: list.sort((a, b) => (isLeader(b) - isLeader(a)) || (b === deck.get(id)) - (a === deck.get(id)) || b.level - a.level) }))
      .sort((a, b) => (isLeader(b.rep) - isLeader(a.rep)) || sortCmp(a, b));
  }
  // ----- 보유 카드 정렬: 등급순 · 레벨순 · 획득순 (기본 획득순 최신 먼저, 같은 버튼 다시 누르면 오름/내림 전환, localStorage 기억) -----
  const SORT_KEY = 'vr-story-card-sort', SORTS = { new: '획득', grade: '등급', level: '레벨', cls: '속성', region: '지역', skill: '스킬', cost: '코스트', name: '이름' }, GRADE_ORD = Object.keys(RAR);
  let cardSort = (() => { try { const v = JSON.parse(localStorage.getItem(SORT_KEY)); if (v && SORTS[v.k]) return { k: v.k, desc: v.desc !== false }; } catch {} return { k: 'new', desc: true }; })();
  const setSort = k => { cardSort = cardSort.k === k ? { k, desc: !cardSort.desc } : { k, desc: true }; try { localStorage.setItem(SORT_KEY, JSON.stringify(cardSort)); } catch {} };
  /** 그룹 정렬 키: 획득 = 그 카드의 가장 최근 장(보유 목록 순서), 등급 = 등급 순위, 레벨 = 대표 장 레벨. 동점은 등급 → 레벨 → 최신 순 */
  const CLS_ORD = ['FIRE', 'ICE', 'WIND', 'DARK', 'LIGHT'], CLS_KO = { FIRE: '불', ICE: '얼음', WIND: '바람', DARK: '어둠', LIGHT: '빛' };
  const clsI = id => { const i = CLS_ORD.indexOf(card(id)?.class); return i < 0 ? 9 : i; };
  const regionsAll = () => [...new Set(save.owned.map(o => card(o.id)?.region).filter(r => r && r !== '-'))].sort((a, b) => a.localeCompare(b, 'ko'));
  const regI = id => { const r = card(id)?.region; const i = regionsAll().indexOf(r); return i < 0 ? 999 : i; };
  const nameCmp = (x, y) => (card(y)?.name || '').localeCompare(card(x)?.name || '', 'ko');
  function sortCmp(a, b) {
    const nw = g => Math.max(...g.list.map(idxOf)), gr = g => GRADE_ORD.indexOf(card(g.id)?.grade || 'NORMAL'), lv = g => g.rep?.level || 0;
    if (cardSort.k === 'name') { const d = nameCmp(a.id, b.id); return cardSort.desc ? d : -d; }
    const key = { new: [nw], grade: [gr, lv, nw], level: [lv, gr, nw], cls: [g => -clsI(g.id), gr, lv], region: [g => -regI(g.id), gr, lv], skill: [g => skillsOf(g.id).length, gr, lv], cost: [g => +card(g.id)?.cost || 0, gr, lv, nw] }[cardSort.k];
    for (const f of key) { const d = f(a) - f(b); if (d) return cardSort.desc ? -d : d; }
    return 0;
  }
  /** 인스턴스 목록 정렬 (모든 카드 목록 창 공용): 리더 → pin(현재 덱 등) → 고른 정렬 */
  function sortInst(list, pin = null) {
    const nw = o => idxOf(o), gr = o => GRADE_ORD.indexOf(card(o.id)?.grade || 'NORMAL'), lv = o => o.level | 0;
    const key = { new: [nw], grade: [gr, lv, nw], level: [lv, gr, nw], cls: [o => -clsI(o.id), gr, lv], region: [o => -regI(o.id), gr, lv], skill: [o => skillsOf(o.id).length, gr, lv], cost: [o => +card(o.id)?.cost || 0, gr, lv, nw], name: [] }[cardSort.k];
    return list.slice().sort((a, b) => (isLeader(b) - isLeader(a)) || (pin ? (pin.has(b.uid) - pin.has(a.uid)) : 0) || (cardSort.k === 'name' ? (cardSort.desc ? nameCmp(a.id, b.id) : -nameCmp(a.id, b.id)) : 0) || (() => { for (const f of key) { const d = f(a) - f(b); if (d) return cardSort.desc ? -d : d; } return 0; })());
  }
  /** 팝업 안 정렬 버튼: 누르면 팝업을 다시 그림 */
  const bindSort = (p, again) => p.el.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { setSort(b.dataset.sort); p.close(true); again(); });
  const sortBar = () => `<div class="story-sortbar">${Object.entries(SORTS).map(([k, l]) => `<button class="story-chip ${cardSort.k === k ? 'on' : ''}" data-sort="${k}" aria-pressed="${cardSort.k === k}">${l}${cardSort.k === k ? (cardSort.desc ? ' ▼' : ' ▲') : ''}</button>`).join('')}</div>`;
  // ----- 보유 카드 필터: 이름 검색 · 등급 · 속성 · 지역 · 즐겨찾기 (세션 동안 유지) -----
  const cardFilter = { q: '', grade: '', cls: '', region: '', fav: false, skill: false };
  // 이름 검색: 그냥 글자 · 초성(ㄱㅅㅈ → 김수진) · 섞어서(김ㅅㅈ). 입력 중인 마지막 글자(받침 아직 없음)는 받침 있는 글자도 맞게
  const KO_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const koSyl = ch => { const n = ch.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? { cho: (n / 588) | 0, jung: ((n % 588) / 28) | 0, jong: n % 28 } : null; };
  const koCharMatch = (nameCh, qCh, last) => {
    if (nameCh === qCh) return true;
    const ns = koSyl(nameCh); if (!ns) return false;
    if (KO_CHO.includes(qCh)) return KO_CHO[ns.cho] === qCh;
    const qs = last ? koSyl(qCh) : null;
    return !!qs && qs.jong === 0 && qs.cho === ns.cho && qs.jung === ns.jung;
  };
  const nameMatches = (name, q) => {
    const n = String(name || '').replace(/\s+/g, ''), k = String(q || '').normalize('NFC').replace(/\s+/g, '');
    if (!k) return true;
    for (let i = 0; i + k.length <= n.length; i++) { let ok = true; for (let j = 0; j < k.length; j++) if (!koCharMatch(n[i + j], k[j], j === k.length - 1)) { ok = false; break; } if (ok) return true; }
    return false;
  };
  const passFilter = (id, list) => { const c = card(id); if (!c) return false; const f = cardFilter;
    return (!f.q || nameMatches(c.name, f.q)) && (!f.grade || c.grade === f.grade) && (!f.cls || c.class === f.cls) && (!f.region || c.region === f.region) && (!f.fav || list.some(isFav)) && (!f.skill || skillsOf(id).length > 0); };
  const filterBar = () => { const f = cardFilter, opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
    return `<div class="story-filter"><input id="sf-q" type="text" inputmode="text" enterkeyhint="search" placeholder="카드명" value="${esc(f.q)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="카드명 검색">
      <select id="sf-grade">${opt('', '등급', f.grade)}${GRADE_ORD.slice().reverse().map(g => opt(g, RAR[g] || g, f.grade)).join('')}</select>
      <select id="sf-cls">${opt('', '속성', f.cls)}${CLS_ORD.map(k => opt(k, CLS_KO[k], f.cls)).join('')}</select>
      <select id="sf-region">${opt('', '지역', f.region)}${regionsAll().map(r => opt(r, r, f.region)).join('')}</select>
      <button id="sf-fav" class="story-chip ${f.fav ? 'on' : ''}" aria-pressed="${f.fav}" title="즐겨찾기">${ic(f.fav ? 'fav_on' : 'fav_off', { alt: '즐겨찾기' })}</button><button id="sf-skill" class="story-chip ${f.skill ? 'on' : ''}" aria-pressed="${f.skill}" title="스킬 있는 카드만">✦ 스킬</button></div>`; };
  // live: 목록만 새로 그리는 함수. 있으면 검색 입력창은 그대로 두고 글자마다 바로 걸러 줌
  //   (입력창을 다시 만들면 천지인·모바일 키보드의 글자 조합이 끊겨서 글자가 안 쳐짐)
  const bindFilter = (again, live) => {
    const q = $('sf-q'); if (!q) return;
    let tm, composing = false;
    const refresh = () => {
      clearTimeout(tm);
      if (cardFilter.q === q.value) return;
      cardFilter.q = q.value;
      if (live) return live();
      if (composing) return;   // live 가 없는 화면은 조합이 끝난 뒤에 한 번만 다시 그림
      const pos = q.selectionStart; again(); const n = $('sf-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} }
    };
    q.addEventListener('compositionstart', () => { composing = true; });
    q.addEventListener('compositionend', () => { composing = false; refresh(); });
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(refresh, live ? 60 : 200); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); q.blur(); } });
    for (const k of ['grade', 'cls', 'region']) $('sf-' + k).onchange = e => { cardFilter[k] = e.target.value; again(); };
    $('sf-fav').onclick = () => { cardFilter.fav = !cardFilter.fav; again(); };
    $('sf-skill').onclick = () => { cardFilter.skill = !cardFilter.skill; again(); };
  };
  /** 내 카드 썸네일: 별(등급) + 이름 + 현재 레벨만 */
  // ----- 덱·출전 고르기 카드의 기술 표시 ✦N: 누르면 기술 이름·설명 팝업 (카드 선택은 그대로). 바깥 누르면 닫힘 -----
  const skBadge = (id, cls = '') => { const n = skillsOf(id).length; return n ? `<span class="story-skn ${cls}" data-skid="${esc(String(id))}" role="button" tabindex="0" aria-label="기술 ${n}개 보기" title="기술 보기">✦${n}</span>` : ''; };
  function skillPop(id, at) {
    document.getElementById('story-skpop')?.remove();
    const c = card(id), list = skillsOf(id); if (!list.length) return;
    const el = document.createElement('div'); el.id = 'story-skpop'; el.className = 'story-skpop';
    el.innerHTML = `<div class="story-skpop-box" role="dialog" aria-label="${esc(c?.name || '')} 기술"><div class="story-skpop-h">${esc(c?.name || '')}</div>${list.map(k => `<div class="story-skpop-row"><div class="story-skpop-n"><b>${esc(k.name)}</b><i class="${k.mode === 'passive' ? 'pas' : 'act'}">${k.mode === 'passive' ? '패시브' : '액티브'}</i>${k.unlock > 1 ? `<small>Lv${k.unlock}</small>` : ''}${k.mode !== 'passive' && k.mp ? `<small>MP ${k.mp}</small>` : ''}</div><div class="story-skpop-d">${esc(k.desc || '')}</div></div>`).join('')}</div>`;
    document.body.appendChild(el);
    const box = el.firstChild, r = at?.getBoundingClientRect?.();
    if (r) { const w = box.offsetWidth, h = box.offsetHeight; box.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`; box.style.top = `${r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`; }
    el.addEventListener('click', e => { if (!e.target.closest('.story-skpop-box')) el.remove(); });
  }
  // 캡처 단계에서 먼저 받아 카드(button) 선택 클릭으로 안 넘어가게
  for (const t of ['click', 'keydown']) document.addEventListener(t, e => { const b = e.target.closest?.('[data-skid]'); if (!b || (t === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); skillPop(b.dataset.skid, b); }, true);
  const exStars = (c, o, cls = 'rstars-over rstars-sm story-pick-stars') => window.rarityStars?.(c, 'story', cls, exOf(o)) || '';
  const pickStars = exStars;
  const ownTile = (o, c, badges = '', after = '') => `<div class="story-card story-own-tile ${rcls(c)}"><div class="story-card-img"><img src="${cardThumb(c.id)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.visibility='hidden'">${exStars(c, o)}${isLeader(o) ? `<span class="story-own-leader" title="리더">${ic('crown', { alt: '리더' })}</span>` : ''}${badges}${after ? `<div class="story-own-acts">${after}</div>` : ''}</div><div class="story-card-name">${esc(c.name.replace(/^\[EX\d+\] /, ''))}</div><div class="story-own-lv">Lv.${o.level}</div></div>`;
  /** 같은 카드 여러 장 (x2 배지): 작은 팝업 · 상세 / 합성 (합성은 기존 미리보기 → 레벨 MAX 아니면 임유리 확인 그대로) */
  function copiesPop(id) {
    const list = copiesOf(id).slice().sort((a, b) => isLeader(b) - isLeader(a) || exOf(b) - exOf(a) || b.level - a.level), c = card(id); if (!list.length || !c) return;
    const rep0 = repOf(id);
    const p = popup(`<div class="story-cp-h"><b>${esc(c.name)}</b> <small>${list.length}장</small><button class="story-cp-x" data-close-pop aria-label="닫기">✕</button></div>
      <div class="story-cp-list">${list.map(x => `<div class="story-cp-row"><button class="story-cp-info" data-cd="${x.uid}"><span class="font-bold">${isLeader(x) ? ic('crown', { alt: '리더' }) + ' ' : x === rep0 ? '⚔️ ' : ''}${(x.locked || inDeck(x)) && !isLeader(x) ? '🔒 ' : ''}${isFav(x) ? ic('fav_on', { alt: '' }) + ' ' : ''}Lv.${x.level}${exOf(x) ? ` <i class="text-red-300 not-italic">EX${exOf(x)}</i>` : ''}</span><small class="text-amber-300">${ic('power', { alt: '전투력' })}${fmt(powerCalc(x))}</small></button>
        ${canMerge(x) ? `<button class="story-cp-merge" data-mg="${x.uid}" title="이 카드에 합성">${ic('merge', { alt: '' }) || ''}합성</button>` : ''}</div>`).join('')}</div>
      <button class="story-btn ghost w-full mt-3" data-close-pop>닫기</button>`);
    p.el.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { p.close(true); cardDetail(b.dataset.cd, true); });
    p.el.querySelectorAll('[data-mg]').forEach(b => b.onclick = () => { p.close(true); mergePreview(b.dataset.mg); });
  }
  /** 목록을 실제로 움직이는 요소 (창 또는 스크롤 상자). 다시 그린 뒤에도 같은 키로 찾음 */
  const scrollKey = el => el === window ? 'window' : el === document.scrollingElement ? 'se' : el === document.documentElement ? 'html' : el === document.body ? 'body' : el?.id === 'story-screen' ? '#story-screen' : el?.classList?.contains('vr-page-body') ? '.vr-page-body' : el?.classList?.contains('story-wrap') ? '.story-wrap' : el?.classList?.contains('story-grid') ? '.story-grid' : el?.id ? '#' + el.id : (() => { const r = root(); if (!r || !el || !r.contains(el)) return ''; const idx = []; let n = el; while (n && n !== r) { const p = n.parentElement; if (!p) return ''; idx.push([...p.children].indexOf(n)); n = p; } return 'i:' + idx.reverse().join('.'); })();
  const scrollEl = key => key === 'window' ? window : key === 'se' ? (document.scrollingElement || document.documentElement) : key === 'html' ? document.documentElement : key === 'body' ? document.body : key === '#story-screen' ? root() : key === '.vr-page-body' ? document.querySelector('.vr-page-body') : key === '.story-wrap' ? root()?.querySelector('.story-wrap') : key === '.story-grid' ? root()?.querySelector('.story-grid') : key?.startsWith?.('#') ? document.getElementById(key.slice(1)) : key?.startsWith?.('i:') ? key.slice(2).split('.').reduce((n, i) => n?.children?.[+i] || null, root()) : null;
  const readScroll = el => el === window ? { top: window.scrollY || window.pageYOffset || document.documentElement?.scrollTop || document.body?.scrollTop || 0, left: window.scrollX || window.pageXOffset || document.documentElement?.scrollLeft || document.body?.scrollLeft || 0 } : { top: el?.scrollTop || 0, left: el?.scrollLeft || 0 };
  const writeScroll = (el, p) => { if (!el || !p) return; if (el === window) { try { window.scrollTo(p.left || 0, p.top || 0); } catch {} if (document.documentElement) { document.documentElement.scrollTop = p.top || 0; document.documentElement.scrollLeft = p.left || 0; } if (document.body) { document.body.scrollTop = p.top || 0; document.body.scrollLeft = p.left || 0; } return; } el.scrollTop = p.top || 0; el.scrollLeft = p.left || 0; };
  const canScroll = el => { if (!el || el === window || el.nodeType !== 1) return false; try { const s = getComputedStyle(el); return /auto|scroll|overlay/.test(`${s.overflow || ''}${s.overflowY || ''}${s.overflowX || ''}`); } catch { return false; } };
  function captureCardsScroll(force) {
    if (cardsScroll && !force) return;   // 레벨업·잠금처럼 상세만 다시 열면 처음 위치를 유지
    const pos = [], seen = new Set(), put = el => { const key = scrollKey(el); if (!el || !key || seen.has(key)) return; seen.add(key); pos.push({ key, ...readScroll(el) }); };
    const r = root(); if (r) put(r);
    if ((window.scrollY || window.pageYOffset || 0) || (window.scrollX || window.pageXOffset || 0)) put(window);
    let n = r?.querySelector('.story-grid') || r;
    while (n) { if (n !== r && (n.scrollTop || n.scrollLeft || canScroll(n))) put(n); n = n.parentElement; }
    cardsScroll = { pos, sort: { k: cardSort.k, desc: cardSort.desc !== false }, filter: { q: cardFilter.q, grade: cardFilter.grade, cls: cardFilter.cls, region: cardFilter.region, fav: !!cardFilter.fav, skill: !!cardFilter.skill } };
  }
  function restoreCardsScroll(snap) {
    if (!snap) return;
    const apply = () => { for (const p of snap.pos) { const el = scrollEl(p.key); if (el) writeScroll(el, p); } };
    apply();
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => fn();
    raf(() => { apply(); raf(apply); });
  }
  function renderCards() {
    const snap = cardsScroll;
    if (snap?.sort && SORTS[snap.sort.k]) { const desc = snap.sort.desc !== false; if (cardSort.k !== snap.sort.k || cardSort.desc !== desc) { cardSort = { k: snap.sort.k, desc }; try { localStorage.setItem(SORT_KEY, JSON.stringify(cardSort)); } catch {} } }
    if (snap?.filter) for (const fk of ['q', 'grade', 'cls', 'region', 'fav', 'skill']) if (fk in snap.filter) cardFilter[fk] = snap.filter[fk];
    const k = D.statPerPoint; save.owned.forEach(norm);
    const all = groups(), gs = all.filter(g => passFilter(g.id, g.list));
    const cardTiles = gs => gs.map(gr => { const o = gr.rep, c = shown(o); if (!c) return ''; const b = o.boost || {}, n = gr.list.length;
        const up = STATS.filter(s => b[s]).map(s => `${s} +${ptGain(s, b[s])}`).join(' · ');
        const mergeable = gr.list.some(canMerge);
        return `<div class="story-group"><div data-uid="${o.uid}" class="story-owned">${ownTile(o, c, `${gr.list.some(x => (x.locked || inDeck(x)) && !isLeader(x)) ? '<div class="story-lockbadge" title="잠금">🔒</div>' : ''}${gr.list.some(isFav) ? `<div class="story-favbadge">${ic('fav_on', { alt: '' })}</div>` : ''}`, `${mergeable ? `<button class="story-merge-mini" data-merge="${(gr.list.find(canMerge)).uid}" title="합성" aria-label="합성">${ic('merge', { alt: '합성' }) || '✦'}</button>` : ''}${n > 1 ? `<button class="story-expand" data-expand="${gr.id}" title="${n}장 보기" aria-label="같은 카드 ${n}장 보기">x${n}</button>` : ''}`)}</div>
          </div>`; }).join('');
    keepCardsScroll = true; try { show(`${ext ? `<button class="story-extback" data-pvpback>← ${esc(ext.label || '돌아가기')}</button>` : ''}${topBar('🃏 보유 카드', rosterFrom === 'mypage' ? 'mypage' : 'hub')}<div class="story-cards-meta">${all.length}종 · ${save.owned.length}장
      <span class="story-cards-acts"><button class="story-mini" data-go="decks">🗂 덱</button>${serverMode && window.VRGear && !window.VRGear.off ? '<button class="story-mini" data-go="gearbag">🎒 장비</button>' : ''}${save.owned.length > 1 ? '<button class="story-mini story-mini-red" data-go="bulk">' + ic('discard', { alt: '' }) + ' 일괄 분해</button>' : ''}</span></div>
      ${(() => { const lo = byUid(save.leader), le = lo && leaderEff(lo.id); return le ? `<div class="story-leader-bar" title="${esc(le.text)}"><div class="min-w-0">${ic('crown', { alt: '' })} <b>${esc(exName(lo, card(lo.id)?.name))}</b> <small>${esc(le.label)}</small></div><button class="story-mini" data-go="leader" ${leaderUnlocked() ? '' : 'disabled title="챕터 1 클리어 후"'}>${leaderUnlocked() ? '변경' : '🔒 CH1'}</button></div>` : ''; })()}
      ${all.length > 1 ? sortBar() + filterBar() : ''}${gs.length ? '' : '<div class="story-empty">없음</div>'}<div class="story-grid">${cardTiles(gs)}</div>
`); } finally { keepCardsScroll = false; }
    bind({ gearbag: () => window.VRGear?.bag?.(), bulk: () => bulkDiscard(), leader: () => pickLeader(), decks: () => { rosterFrom = rosterFrom === 'mypage' ? 'mypage-deck' : null; renderDecks(); }, mypage: backMyPage });
    const bindTiles = () => {
      root().querySelectorAll('[data-uid]').forEach(el => el.onclick = () => cardDetail(el.dataset.uid, true));
      root().querySelectorAll('[data-merge]').forEach(b => b.onclick = e => { e.stopPropagation(); mergePreview(b.dataset.merge); });
      root().querySelectorAll('[data-expand]').forEach(b => b.onclick = e => { e.stopPropagation(); copiesPop(b.dataset.expand); });
    };
    // 이름 검색: 입력창은 그대로 두고 목록만 바꿈 (천지인 등 글자 조합이 끊기지 않게)
    const liveList = () => {
      const grid = root().querySelector('.story-grid'); if (!grid) return;
      const now = groups().filter(g => passFilter(g.id, g.list));
      grid.innerHTML = cardTiles(now);
      grid.previousElementSibling?.classList.contains('story-empty') && grid.previousElementSibling.remove();
      if (!now.length) grid.insertAdjacentHTML('beforebegin', '<div class="story-empty">없음</div>');
      grid.scrollTop = 0; bindTiles();
    };
    bindFilter(() => { cardsScroll = null; renderCards(); }, liveList);   // 필터를 바꾸면 목록은 맨 위 (상세에서 돌아올 때만 스크롤 유지)
    bindTiles();
    root().querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { cardsScroll = null; setSort(b.dataset.sort); renderCards(); });
    if (ext) { const pb = root().querySelector('[data-pvpback]'); if (pb) pb.onclick = () => home(); }
    if (snap) restoreCardsScroll(snap);
  }
  // ----- 카드 레벨업 (단계 E-4, 서버 story_card_levelup): L → L+1 = 순수한 피 ceil(b×L×0.5), 골드 ceil(g×L×10×0.5) -----
  const LV_B = { 'NORMAL': 2, 'RARE': 3, 'HIGH RARE': 5, 'SUPER RARE': 8, 'ULTRA RARE': 12, 'MYTHIC RARE': 18, 'LEGENDARY RARE': 27 };
  const LV_G = { 'NORMAL': 1, 'RARE': 1.5, 'HIGH RARE': 2, 'SUPER RARE': 3, 'ULTRA RARE': 4, 'MYTHIC RARE': 6, 'LEGENDARY RARE': 9 };
  const LV_MULT = 0.5;   // 피 리밸런스 (supabase/blood_rebalance.sql _lv_cost_mult 와 같게)
  const SHARD_BASE = { 'NORMAL': 1, 'RARE': 2, 'HIGH RARE': 4, 'SUPER RARE': 8, 'ULTRA RARE': 15, 'MYTHIC RARE': 30, 'LEGENDARY RARE': 60 };
  /** o 를 n 단계 올리는 비용 (최대 레벨까지만) */
  function lvUpCost(o, n, w) {
    const g = card(o.id)?.grade || 'NORMAL', cap = lvCap(o); let lv = o.level | 0 || 1, k = 0, gold = 0, blood = 0;
    while (k < n && lv < cap) { const b = Math.max(1, Math.ceil(LV_B[g] * lv * LV_MULT)), gg = Math.max(1, Math.ceil(LV_G[g] * lv * 10 * LV_MULT));
      if (w && k > 0 && (gold + gg > (w.gold | 0) || blood + b > (w.blood | 0))) break;
      blood += b; gold += gg; lv++; k++; }
    return { n: k, to: lv, gold, blood };
  }
  const shardCost = o => (SHARD_BASE[card(o.id)?.grade] || 1) * (exOf(o) + 1);
  const W = () => window.VRPlayer?.walletNow || null;
  const afford = (c, w = W()) => !w || ((w.gold | 0) >= (c.gold | 0) && (w.blood | 0) >= (c.blood | 0) && (w.shard | 0) >= (c.shard | 0));
  const costTxt = c => `${c.gold ? `${CI('gold')} ${fmt(c.gold)}` : ''}${c.blood ? ` · ${CI('blood')} ${fmt(c.blood)}` : ''}${c.shard ? `${CI('shard')} ${fmt(c.shard)}` : ''}`;
  function lvUpBox(o) {
    if (!serverMode) return '';
    const cap = lvCap(o); if ((o.level | 0) >= cap) return `<div class="story-lvup-box max">최대 레벨 Lv.${cap}${exOf(o) < maxEx(o) ? ' · 합성(EX)하면 최대 레벨 +5' : ''}</div>`;
    const w = W(), one = lvUpCost(o, 1), ten = lvUpCost(o, 10, w);
    const btn = (c, id, label, t) => `<button id="${id}" class="cd-lvbtn ${afford(c) ? '' : 'short'}" title="${t}" ${afford(c) ? '' : 'disabled'}><b>${label}</b><small>${costTxt(c)}</small></button>`;
    // 한 줄: 레벨업 아이콘 · +1 · +N(최대 10) · 보유 재화
    return `<div class="cd-lvup" title="골드 + 순수한 피로 레벨업 · 전투 EXP 로도 올라요"><span class="cd-lvup-ic">${ic('level_up', { alt: '레벨업' }) || '⬆'}</span>
      ${btn(one, 'story-d-lv1', `Lv.${one.to}`, `레벨업 Lv.${o.level} → ${one.to}`)}${ten.n > 1 ? btn(ten, 'story-d-lv10', `+${ten.n}`, `레벨업 ${ten.n}번 (→ Lv.${ten.to})`) : ''}
      <span class="cd-have">${w ? `${CI('gold')} ${fmt(w.gold)}<br>${CI('blood')} ${fmt(w.blood)}` : '…'}</span></div>`;
  }
  async function doLevelUp(o, n) {
    const c = lvUpCost(o, n, n > 1 ? W() : null); if (!c.n) return;
    const res = await act('story_card_levelup', { p_uid: o.uid, p_levels: n > 1 ? Math.min(n, lvCap(o) - (o.level | 0)) : 1 }, () => null, r => r.data);
    if (!res.ok) { if (/not enough/.test(res.error?.message || '')) toast(`재화가 부족해요 (필요 ${costTxt(c).replace(/<[^>]+>/g, '')})`); window.VRPlayer?.wallet(true); return cardDetail(o.uid); }
    const r = res.r || {}; window.VRPlayer?.setWallet(r.wallet);
    cardDetail(o.uid); levelUpFx(`LEVEL UP! Lv.${r.from} → Lv.${r.level}`);
    toast(`${ic('upgrade')} ${esc(card(o.id)?.name)} Lv.${r.level} · ${CI('gold')} −${fmt(r.gold)} · ${CI('blood')} −${fmt(r.blood)}`);
  }
  // ----- 스킬 레벨 (서버 phaseE_6.sql 과 같은 규칙) -----
  const SK_MAX = 10, SK_STEP = 3, SK_SOUL = { 'NORMAL': 1, 'RARE': 2, 'HIGH RARE': 3, 'SUPER RARE': 5, 'ULTRA RARE': 8, 'MYTHIC RARE': 12, 'LEGENDARY RARE': 18 };
  const skLv = (o, i) => Math.min(SK_MAX, Math.max(1, (o.skillLv || {})[i] | 0 || 1));
  const skCost = (o, lv) => { const g = card(o.id)?.grade || 'NORMAL'; return { soul: (SK_SOUL[g] || 1) * Math.ceil(lv / 2), gold: Math.ceil((LV_G[g] || 1) * lv * 100) }; };
  const skCd = (cd, lv) => cd <= 0 ? cd : Math.max(1, cd - (lv >= 5 ? 1 : 0) - (lv >= 10 ? 1 : 0));
  function skillUp(u, i) {
    if (window.VRUnlocks && !window.VRUnlocks.guard('skill')) return;
    const o = byUid(u), s = o && skillsOf(o.id)[i - 1]; if (!s || s.mode !== 'active') return;
    const lv = skLv(o, i), back = () => cardDetail(u);
    if ((o.level | 0) < s.unlock || lv >= SK_MAX) return back();
    const c = skCost(o, lv), w = W(), ok = !w || ((w.soul | 0) >= c.soul && (w.gold | 0) >= c.gold);
    const cd0 = skCd(s.cooldown, lv), cd1 = skCd(s.cooldown, lv + 1);
    const p = popup(`<div class="sk-up-pop">
      <div class="sk-up-img">${s.fx && !/\.(mp4|webm)$/i.test(s.fx) ? `<img src="data/fx/${esc(s.fx)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('img'),{src:'${cardThumb(o.id)}'}))">` : `<img src="${cardThumb(o.id)}" alt="">`}</div>
      <div class="sk-up-name">${esc(s.name)}</div>
      <div class="sk-up-lv"><span>Lv${lv}</span><b>→</b><span class="to">Lv${lv + 1}</span></div>
      <div class="sk-up-rows"><div>💥 <span>+${(lv - 1) * SK_STEP}%</span> → <b>+${lv * SK_STEP}%</b></div>${cd1 < cd0 ? `<div>⏱ <span>${cd0}</span> → <b>${cd1}</b></div>` : ''}</div>
      <div class="sk-up-cost">${CI('soul')} <b class="${w && (w.soul | 0) < c.soul ? 'short' : ''}">${fmt(c.soul)}</b> <small>/ ${w ? fmt(w.soul | 0) : '…'}</small> · ${CI('gold')} <b class="${w && (w.gold | 0) < c.gold ? 'short' : ''}">${fmt(c.gold)}</b> <small>/ ${w ? fmt(w.gold | 0) : '…'}</small></div>
      <button id="sk-up-go" class="sk-up-go" ${ok ? '' : 'disabled'}>${ic('level_up', { alt: '' }) || '⬆'} Lv${lv + 1}</button></div>`, back);
    $('sk-up-go').onclick = async () => {
      p.close(true);
      const res = await act('story_skill_levelup', { p_uid: o.uid, p_skill: i, p_levels: 1 }, () => null, r => r.data);
      if (!res.ok) { if (/not enough/.test(res.error?.message || '')) toast(`재화가 부족해요 (필요 ${CI('soul')} ${fmt(c.soul)} · ${CI('gold')} ${fmt(c.gold)})`.replace(/<[^>]+>/g, '')); window.VRPlayer?.wallet(true); return back(); }
      const r = res.r || {}; window.VRPlayer?.setWallet(r.wallet);
      back(); levelUpFx(`SKILL Lv${r.level}`);
      toast(`⬆ ${s.name} Lv${r.level} · 🔥 −${fmt(r.soul)} · 🪙 −${fmt(r.gold)}`);
    };
  }
  // 카드 이미지 확대 보기 — 아무 곳이나 탭하면 닫힘, 두 손가락 핀치 확대
  function zoomImg(src) {
    const ov = document.createElement('div'); ov.className = 'cd-zoom-ov';
    ov.innerHTML = `<img src="${src}" alt="">`; document.body.appendChild(ov);
    const im = ov.firstChild, pts = new Map(); let sc = 1, tx = 0, ty = 0, d0 = 0, s0 = 1, moved = false, last = null;
    const ap = () => { im.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`; };
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { d0 = dist(); s0 = sc; moved = true; } last = { x: e.clientX, y: e.clientY }; });
    ov.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && d0) { sc = Math.min(5, Math.max(1, s0 * dist() / d0)); if (sc === 1) tx = ty = 0; ap(); }
      else if (pts.size === 1 && sc > 1 && last) { const dx = e.clientX - last.x, dy = e.clientY - last.y; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true; tx += dx; ty += dy; last = { x: e.clientX, y: e.clientY }; ap(); } });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; if (pts.size === 1) last = [...pts.values()][0];
      if (!pts.size) { if (!moved) ov.remove(); moved = false; } };
    ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); if (!pts.size) moved = false; });
    ov.addEventListener('wheel', e => { e.preventDefault(); sc = Math.min(5, Math.max(1, sc * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); if (sc === 1) tx = ty = 0; ap(); }, { passive: false });
  }
  function cardDetail(u, force) {
    const o = byUid(u); if (!o) return renderCards(); norm(o);
    captureCardsScroll(force);   // 목록에서 새로 열 때만 다시 잼. 팝업이 스크롤을 밀기 전
    const c = shown(o), c0 = boosted(o), dl = gearPrev?.uid === u ? gearPrev : null, cap = lvCap(o), n = copiesOf(o.id).length, rep = repOf(o.id) === o;
    const p = popup(`<div class="cd-top-bar"><button type="button" class="cd-x" data-close-pop aria-label="닫기">✕</button></div><div class="flex gap-3"><div class="cd-img relative shrink-0 self-start"><img src="${IMG}${c.id}.webp" class="w-full aspect-[3/4] object-cover rounded-xl" alt="">${exStars(c, o, 'rstars-over')}<button type="button" class="cd-zoom" aria-label="이미지 확대" title="이미지 확대"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></button></div><div class="flex-1 min-w-0">
        <div class="text-lg font-black truncate">${window.TCG?.cardTitle ? TCG.cardTitle(c, isLeader(o) ? ic('crown', { alt: '리더' }) + ' ' : '') : `${isLeader(o) ? ic('crown', { alt: '리더' }) + ' ' : ''}${esc(c.name)} <span class="text-xs text-zinc-400">${RAR[c.grade] || 'N'}</span>`}</div>${window.TCG?.cardTags?.(c, [n > 1 ? `×${n}${rep ? ' ⚔️' : ''}` : '']) || ''}
        ${o.bound === true ? `<div class="text-[10px] font-bold text-amber-300/90" title="스토리 보상 카드는 거래할 수 없어요"><img class="ui-ic" src="img/ui/bound.webp" alt=""> 귀속</div>` : ""}
        ${lvBar(o)}
        <div class="cd-stats" role="button" tabindex="0" title="눌러서 기본 + 레벨 보기"><div class="cd-power"><span>${ic('power', { alt: '전투력' })} POWER</span><b>${fmt(c.power)}</b>${gDelta(c.power, dl?.power)}<small class="cd-brk">기본 ${fmt(card(o.id).power)}${c.power !== c0.power ? ` <i class="text-sky-300">+${fmt(c.power - c0.power)} 장비</i>` : ''}</small></div>${STATS.map(s => { const base = card(o.id)[s], exB = Math.round(base * (1 + exbOf(o) / 100)) - base, lvB = Math.round(base * (1 + exbOf(o) / 100) * (1 + lvPct(o) / 100)) - base - exB, pt = ptGain(s, o.boost?.[s]);
          return `<div><span>${STAT_LABEL[s]}</span><b>${fmt(c[s])}</b>${gDelta(c[s], dl?.[s])}<small class="cd-brk">기본 ${fmt(base)}${exB ? ` <i class="text-red-300">+${fmt(exB)} EX</i>` : ''}${lvB ? ` <i class="text-amber-300">+${fmt(lvB)} 레벨</i>` : ''}${pt ? ` <i class="text-emerald-300">+${fmt(pt)} 포인트</i>` : ''}${c[s] !== c0[s] ? ` <i class="text-sky-300">+${fmt(c[s] - c0[s])} 장비</i>` : ''}</small></div>`; }).join('')}<div><span>💠 COST</span><b>${+c.cost || 0}</b></div>
          <div class="cd-brk cd-more">최대 Lv.${cap} · 누적 EXP ${fmt(o.totalExp)}${exOf(o) ? ` · <span class="text-red-300">EX${exOf(o)} +${exbOf(o)}%</span> (${exOf(o)}/${maxEx(o)}${exOf(o) >= maxEx(o) ? ' 최대 합성' : ''})` : ''}${n > 1 ? `<br>같은 카드 ${n}장 중 1장${rep ? ' (⚔️ 전투 출전)' : ''} · 전투에는 1장만 나가요 (리더 · 없으면 레벨이 가장 높은 장)` : ''}</div></div>
        </div></div>
      <div id="story-d-lvwrap">${lvUpBox(o)}</div>
      <div id="story-d-gear">${window.VRGear?.slotsHTML?.(o.id, c.grade) || ''}</div>
      ${(() => { const le = leaderEff(o.id); return le ? `<div class="cd-leader ${isLeader(o) ? 'on' : 'dim'}">${ic('crown', { alt: '리더 스킬' })} <span>${esc(le.text)}</span></div>` : ''; })()}
      <div class="cd-acts">${canMerge(o) ? `<button id="story-d-merge" class="cd-sm merge" title="합성 (EX${exOf(o)} → EX${exOf(o) + 1})${serverMode ? ` · 이상한 조각 ${shardCost(o)}` : ''}">${ic('merge', { alt: '합성' })} 합성</button>` : ''}
      <button id="story-d-fav" class="cd-sm fav ${isFav(o) ? 'on' : ''}" title="즐겨찾기" aria-pressed="${isFav(o)}">${ic(isFav(o) ? 'fav_on' : 'fav_off', { alt: '즐겨찾기' })}</button>
      <button id="story-d-lock" class="cd-sm" aria-label="잠금" title="${isLeader(o) ? '리더' : inDeck(o) ? '덱 카드' : '잠금'}" ${isLeader(o) || inDeck(o) ? 'disabled' : ''}>${o.locked && !isLeader(o) && !inDeck(o) ? '🔓' : '🔒'}</button>
      ${isLeader(o) ? '' : `<button id="story-d-leader" class="cd-sm lead" title="${leaderUnlocked() ? '리더로 지정' : '리더 변경: 챕터 1 클리어 후'}" ${leaderUnlocked() ? '' : 'disabled'}>${ic('crown', { alt: '리더 지정' })}</button>`}
      <span class="cd-acts-sep" aria-hidden="true"></span>
      <button id="story-d-discard" class="cd-ic discard" title="분해" aria-label="분해" ${canDiscard(o) ? '' : 'disabled'}>${ic('discard', { alt: '분해' }) || '분해'}</button></div>
      ${skillsOf(o.id).length ? `<div class="story-detail-skills"><div class="text-sm font-black mt-4">${window.VRIcon?.or?.('skill_count', '📜') || '📜'} ${skillsOf(o.id).length}</div>${window.TCG?.skillListHTML?.(c, o.level, { skillLv: o.skillLv, up: serverMode, compact: true }) || ''}</div>` : ''}`, renderCards);
    { const zb = p.el.querySelector('.cd-zoom'); if (zb) zb.onclick = e => { e.stopPropagation(); zoomImg(`${IMG}${c.id}.webp`); }; }
    { const st = p.el.querySelector('.cd-stats'); if (st) { const t = () => st.classList.toggle('open'); st.onclick = t; st.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } }; } }
    gearPrev = null;
    { const gw = $('story-d-gear'), gb = () => { window.VRGear?.bind?.(gw, o.id, c.grade, () => { gearPrev = { uid: o.uid, power: c.power, ATK: c.ATK, HP: c.HP, DEF: c.DEF }; cardDetail(o.uid); window.VRGear?.deckNote?.(); });   // 장비 바뀜 → 스탯 즉시 갱신 (+N/-N) · 덱 다시 저장 안내
        if (!gw.querySelector('.gear-note')) gw.insertAdjacentHTML('beforeend', '<details class="vr-tip gear-note"><summary>ⓘ</summary><p>장비: 스토리·탑·토벌 100% · PvP·구역 전쟁 50% · 아케이드에는 적용되지 않아요</p></details>'); };   // 장비 칸 (gear.js)
      if (gw && window.VRGear && serverMode) { if (window.VRGear.ready) gb(); else window.VRGear.load().then(r => { if (r && gw.isConnected && byUid(o.uid)) cardDetail(o.uid); }); } }
    $('story-d-lock').onclick = () => askYN(o.locked ? '잠금을 풀까요?' : '잠글까요?', () => { p.close(true); setLock(o.uid, !o.locked); });
    $('story-d-fav').onclick = () => askYN(isFav(o) ? '즐겨찾기를 해제할까요?' : '즐겨찾기에 추가할까요?', () => { p.close(true); setFav(o.uid, !isFav(o)); });
    { const lb = $('story-d-leader'); if (lb) lb.onclick = () => { p.close(true); confirmLeader(o.uid, () => cardDetail(o.uid)); }; }
    $('story-d-discard').onclick = () => { p.close(true); pickTarget(o.uid); };
    const mb = $('story-d-merge'); if (mb) mb.onclick = () => { p.close(true); mergePreview(o.uid); };
    document.querySelectorAll('#story-pop [data-skup]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); p.close(true); skillUp(o.uid, +b.dataset.skup); });
    const bindLv = () => { const b1 = $('story-d-lv1'), b10 = $('story-d-lv10');
      if (b1) b1.onclick = () => { b1.disabled = true; doLevelUp(o, 1); };
      if (b10) b10.onclick = () => { b10.disabled = true; doLevelUp(o, 10); }; };
    bindLv();
    if (serverMode && window.VRPlayer) window.VRPlayer.wallet().then(() => { const el = $('story-d-lvwrap'); if (el && p.el.isConnected) { el.innerHTML = lvUpBox(o); bindLv(); } });
  }
  // ----- EX 합성: 대상 + 같은 카드의 다른 장(재료) → EX +1, 기본 스탯 보너스, 레벨 1로 초기화 (서버 story_merge) -----
  function mergePreview(tu, mu) {
    if (window.VRUnlocks && !window.VRUnlocks.guard('merge')) return;
    const o = byUid(tu); if (!o) return renderCards(); norm(o);
    if (serverMode && window.VRPlayer && !W()) { window.VRPlayer.wallet().then(() => mergePreview(tu, mu)); return; }
    const mats = materialsOf(o); if (!mats.length) return cardDetail(tu);
    const mat = mats.find(x => x.uid === mu) || mats[0], c = card(o.id), m = mergeCalc(o, mat), after = { ...o, ex: m.ex, exb: m.exb, level: 1, exp: 0 };
    popPage('story-pmerge', '합성');
    const p = popup(`<div class="text-lg font-black mb-1">${ic('merge', { alt: '' })} 합성 미리보기</div>
      <div class="flex gap-3 items-center"><div class="relative shrink-0"><img src="${cardThumb(c.id)}" class="w-20 aspect-[3/4] object-cover rounded-lg" alt="">${exStars(c, after, 'rstars-over')}</div>
        <div class="flex-1 min-w-0 text-sm"><div class="font-black">${esc(c.name)} <span class="text-red-300">EX${exOf(o)} → EX${exOf(after)}</span></div>
        <div class="mt-1">합성 보너스 <b class="text-red-300">+${m.bonus}%</b> <span class="text-xs text-zinc-400">(누적 ${exbOf(o)}% → ${m.exb}%)</span></div></div></div>
      <div class="text-xs font-bold mt-3 mb-1 text-left">재료로 쓸 카드 (사라져요)</div>
      <div class="story-mat-list">${mats.map(x => `<button class="story-mat ${x === mat ? 'on' : ''}" data-mat="${x.uid}">Lv.${x.level}${exOf(x) ? ` · EX${exOf(x)}` : ''}<small>${Math.round(Math.min(1, x.level / lvCap(x)) * 100)}%</small></button>`).join('')}</div>
      <div class="story-merge-calc">10% × 대상 Lv.${o.level}/${m.cap} (<b>${Math.round(m.ratio * 100)}%</b>) × 재료 Lv.${mat.level}/${m.mcap} (<b>${Math.round(m.mratio * 100)}%</b>) = <b class="text-red-300">+${m.bonus}%</b></div>
      <div class="story-statrows mt-2">${STATS.map(s => `<div><span>${STAT_LABEL[s]}</span><b>${fmt(statCalc(o, s))}</b><small>→ <b class="text-white">${fmt(statCalc(after, s))}</b> (Lv.1 기준)</small></div>`).join('')}</div>
      <div class="text-xs mt-2">레벨 Lv.${o.level} → <b class="text-amber-300">Lv.1</b> · 최대 레벨 Lv.${m.cap} → <b class="text-emerald-300">Lv.${m.capTo}</b></div>
      
      ${mat.cpts || Object.values(mat.boost || {}).some(Boolean) ? '<div class="text-[11px] text-zinc-400 mt-1">재료 카드에 분배한 스탯 포인트는 함께 사라져요.</div>' : ''}
      <div class="story-warn">⚠️ Lv.1 초기화</div>
      ${serverMode ? (() => { const sc = shardCost(o), w = W(), ok = !w || (w.shard | 0) >= sc; return `<div class="story-merge-cost ${ok ? '' : 'short'}">💠 이상한 조각 <b>${sc}</b> 필요 <small>(${SHARD_BASE[c.grade] || 1} × EX${exOf(o) + 1})</small>${w ? ` · 보유 ${fmt(w.shard)}` : ''}${ok ? '' : ' · <b>부족해요</b>'}</div>`; })() : ''}
      <div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="merge-next" class="flex-1 py-2.5 rounded-xl bg-red-500 font-bold" ${serverMode && W() && (W().shard | 0) < shardCost(o) ? 'disabled' : ''}>합성하기</button></div>`, renderCards);
    p.el.querySelectorAll('[data-mat]').forEach(b => b.onclick = () => { p.close(true); mergePreview(tu, b.dataset.mat); });
    $('merge-next').onclick = () => { p.close(true); if (m.ratio < 1 || m.mratio < 1) mergeScold(o, mat, m); else mergeConfirm(o.uid, mat.uid, m); };
  }
  /** 합성 전 레벨 경고 (임유리): 보너스 = 10% × 대상 Lv 비율 × 재료 Lv 비율 → 둘 다 MAX 여야 최대(+10%). 바깥 누르면 취소(미리보기로) */
  function mergeScold(o, mat, m) {
    const low = [m.ratio < 1 ? `대상 Lv.${o.level}/${m.cap}` : '', m.mratio < 1 ? `재료 Lv.${mat.level}/${m.mcap}` : ''].filter(Boolean).join(' · ');
    const p = popup(`<div class="merge-scold"><img src="img/story/portraits/im_yuri_angry.webp" alt="임유리" class="merge-scold-img">
      <div class="merge-scold-bub"><b>임유리</b><p>레벨을 MAX해야 최고로 강해진다고! 그래도 할래?</p><small>${low} → 보너스 +${m.bonus}% (MAX면 +10%)</small></div></div>
      <div class="flex gap-2 mt-3"><button id="scold-go" class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">그래도 합성</button><button id="scold-lv" class="flex-1 py-2.5 rounded-xl bg-amber-400 text-black font-bold">레벨업 하러 갈래</button></div>`, () => mergePreview(o.uid, mat.uid));
    $('scold-go').onclick = () => { p.close(true); mergeConfirm(o.uid, mat.uid, m); };
    $('scold-lv').onclick = () => { p.close(true); cardDetail(m.ratio < 1 ? o.uid : mat.uid); };
  }
  function mergeConfirm(tu, mu, m) {
    const o = byUid(tu), mat = byUid(mu), c = card(o.id);
    const p = popup(`<div class="text-lg font-black mb-2">정말 합성할까요?</div>
      <div class="text-sm"><b>${esc(c.name)}</b> Lv.${o.level} 이 <b class="text-red-300">EX${m.ex}</b> <b class="text-amber-300">Lv.1</b> 이 돼요. (+${m.bonus}%)</div>
      <div class="text-xs text-zinc-400 mt-1">재료: ${esc(c.name)} Lv.${mat.level} 1장${serverMode ? ` + 💠 이상한 조각 ${shardCost(o)}` : ''}</div>
      <div class="story-warn">⚠️ 레벨이 1로 초기화되고 재료 카드가 사라져요. 되돌릴 수 없어요.</div>
      <div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="merge-yes" class="flex-1 py-2.5 rounded-xl bg-red-500 font-bold">합성</button></div>`, renderCards);
    $('merge-yes').onclick = async () => {
      $('merge-yes').disabled = true;
      const res = await act('story_merge', { p_target: tu, p_material: mu }, () => {
        if (!byUid(mu) || mu === tu || mat.id !== o.id || isLocked(mat) || exOf(o) >= maxEx(o)) return null;
        Object.assign(o, { ex: m.ex, exb: m.exb, level: 1, exp: 0 });
        save.owned.splice(idxOf(mat), 1);
        return { ex: m.ex, bonus: m.bonus, exb: m.exb };
      }, r => r.data);
      p.close(true);
      if (!res.ok && /not enough shard/.test(res.error?.message || '')) toast(`💠 이상한 조각이 부족해요 (필요 ${shardCost(o)})`);
      if (!res.ok || !res.r) return renderCards();
      window.VRPlayer?.setWallet(res.r.wallet);
      cardDetail(tu);
      levelUpFx(`EX${res.r.ex} 합성! +${res.r.bonus}%`);
      window.VRAnnouncer?.play?.('ex_merge');
    };
  }
  // ----- 분해 잠금 (서버 story_set_lock) -----
  async function setLock(u, on) {
    const o = byUid(u); if (!o || isLeader(o)) return cardDetail(u);
    const res = await act('story_set_lock', { p_uid: u, p_on: !!on }, () => { if (on) o.locked = true; else delete o.locked; return { locked: !!on }; }, r => r.data);
    if (res.ok) toast(on ? `🔒 ${card(o.id)?.name}` : `🔓 ${card(o.id)?.name}`);
    renderCards(); if (byUid(u)) cardDetail(u);
  }
  async function setFav(u, on) {
    const o = byUid(u); if (!o) return;
    const res = await act('story_set_fav', { p_uid: u, p_on: !!on }, () => { if (on) o.fav = true; else delete o.fav; return { fav: !!on }; }, r => r.data);
    if (res.ok) toast(`${ic(on ? 'fav_on' : 'fav_off', { alt: '' })} ${esc(card(o.id)?.name)}`);
    renderCards(); if (byUid(u)) cardDetail(u);
  }
  // ----- 마이 덱 설정 화면 -----
  const deckName = (d, i) => (d?.name || '').trim() || `덱 ${i + 1}`;
  async function saveDecks(next, after) {
    const clean = next.slice(0, DECK_MAX).map(d => ({ name: String(d?.name || '').slice(0, 16), uids: [...new Set((d?.uids || []).filter(u => byUid(u)))].slice(0, DECK_CARDS) }));
    const res = await act('story_set_decks', { p_decks: clean }, () => { save.decks = clean; return { decks: clean }; }, r => r.data);
    if (res.ok) after?.();
    return res.ok;
  }
  function renderDecks() {
    save.owned.forEach(norm);
    const ds = decksOf(), slot = i => { const d = ds[i], list = (d?.uids || []).map(byUid).filter(Boolean);
      return `<button class="story-deck-slot ${list.length ? '' : 'empty'}" data-deck="${i}"><div class="story-deck-h"><b>${esc(deckName(d, i))}</b><small>${list.length}/${DECK_CARDS}</small></div>
        <div class="story-deck-row">${list.length ? list.map(o => { const c = shown(o); return c ? `<span class="story-deck-th ${rcls(c)}"><img src="${cardThumb(c.id)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.visibility='hidden'">${isLeader(o) ? `<span class="story-deck-crown" title="리더">${ic('crown', { alt: '리더' })}</span>` : ''}<i>Lv.${o.level}</i></span>` : ''; }).join('') : '<span class="story-deck-plus">＋</span>'}</div></button>`; };
    show(`${topBar('🗂 마이 덱', rosterFrom === 'mypage' ? 'mypage' : 'cards')}<div class="story-cards-meta">${ds.filter(d => d?.uids?.length).length}/${DECK_MAX} · 🔒 자동 잠금</div>
      <div class="story-decks">${Array.from({ length: DECK_MAX }, (_, i) => slot(i)).join('')}</div>`);
    bind({ cards: () => { if (rosterFrom === 'mypage') rosterFrom = 'mypage'; else if (rosterFrom === 'mypage-deck') rosterFrom = 'mypage'; renderCards(); }, mypage: backMyPage });
    root().querySelectorAll('[data-deck]').forEach(b => b.onclick = () => editDeck(+b.dataset.deck));
  }
  function editDeck(i) {
    const ds = decksOf().slice(); while (ds.length <= i) ds.push({ name: '', uids: [] });
    let name = ds[i].name || '', sel = (ds[i].uids || []).filter(u => byUid(u));
    const all = deckInstances();
    const deckPickTile = o => { const c = shown(o), on = sel.includes(o.uid); return c ? `<button class="story-pick-card ${on ? 'on' : ''}" data-dk="${o.uid}">${ownTile(o, c, (isFav(o) ? `<div class="story-favbadge">${ic('fav_on', { alt: '' })}</div>` : '') + skBadge(o.id))}${on ? `<i class="story-pick-check">${sel.indexOf(o.uid) + 1}</i>` : ''}</button>` : ''; };
    const draw = () => {
      const list = sortInst(all.filter(o => passFilter(o.id, [o])), new Set(sel));
      const p = popup(`<div class="story-pop-title"><input id="dk-name" class="story-deck-name" maxlength="16" placeholder="덱 ${i + 1}" value="${esc(name)}"> <span class="text-emerald-300">${sel.length}/${DECK_CARDS}</span></div>
        ${sortBar()}${filterBar()}<div class="story-grid story-deckpick">${list.map(deckPickTile).join('') || '<div class="story-empty">없음</div>'}</div>
        <div class="flex gap-2 mt-3 story-pop-actions"><button class="story-back" id="dk-clear" ${ds[i].uids?.length || sel.length ? '' : 'disabled'}>비우기</button><button class="story-back flex-1" data-close-pop>취소</button><button class="story-btn flex-1" id="dk-ok">저장</button></div>`, renderDecks);
      const keep = () => { name = $('dk-name')?.value || name; };
      p.el.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { keep(); setSort(b.dataset.sort); p.close(true); draw(); });
      const bindPicks = () => p.el.querySelectorAll('[data-dk]').forEach(b => b.onclick = () => { keep(); const u = b.dataset.dk;
        if (sel.includes(u)) sel = sel.filter(x => x !== u); else if (sel.length < DECK_CARDS) sel.push(u); else return toast(`최대 ${DECK_CARDS}장`);
        p.close(true); draw(); });
      bindPicks();
      bindFilter(() => { keep(); p.close(true); draw(); }, () => {   // 이름 검색: 입력창은 그대로 두고 목록만 바꿈
        const grid = p.el.querySelector('.story-deckpick'); if (!grid) return;
        const now = sortInst(all.filter(o => passFilter(o.id, [o])), new Set(sel));
        grid.innerHTML = now.map(deckPickTile).join('') || '<div class="story-empty">없음</div>';
        bindPicks();
      });
      $('dk-clear').onclick = async () => { ds[i] = { name: '', uids: [] }; p.close(true); await saveDecks(ds, () => toast('🗑')); renderDecks(); };
      $('dk-ok').onclick = async () => { keep(); ds[i] = { name, uids: sel }; p.close(true); await saveDecks(ds, () => toast('✔ 저장')); renderDecks(); };
    };
    draw();
  }
  // ----- 리더 변경 (챕터 1 클리어 후, 서버 story_set_leader). 시작 캐릭터(starter)·루트는 그대로 -----
  function pickLeader() {
    if (!leaderUnlocked()) return toast('🔒 CH1');
    save.owned.forEach(norm);
    const list = sortInst(groups().map(gr => gr.list[0]).filter(Boolean));
    const p = popup(`<div class="text-lg font-black mb-1">${ic('crown', { alt: '' })} 리더 변경</div>${sortBar()}
      <details class="vr-tip"><summary>ⓘ 리더 스킬</summary><p>리더 스킬(속성 + 클래스)은 리더가 출전해 필드에 있는 동안 아군 전체에 적용돼요. 리더가 쓰러지면 해제되고 아군 진영 HP −${pc(D.leader?.deathPenalty ?? 0.3)}%.</p></details>
      <div class="story-target-list">${list.map(o => { const c = card(o.id), le = leaderEff(o.id);
        return `<button data-ld="${o.uid}" class="story-target ${isLeader(o) ? 'cur' : ''}" ${isLeader(o) ? 'disabled' : ''}><img src="${cardThumb(o.id)}" alt=""><div class="flex-1 min-w-0 text-left"><div class="text-sm font-bold truncate">${isLeader(o) ? ic('crown', { alt: '리더' }) + ' ' : ''}${esc(exName(o, c?.name))} <span class="text-[10px] text-zinc-400">${RAR[c?.grade] || 'N'} · Lv.${o.level}</span></div><div class="text-[11px] text-amber-200">${esc(le?.label || '')} · ${esc(le?.text || '')}</div></div><span class="text-emerald-300 text-sm">${isLeader(o) ? '현재' : '선택 ›'}</span></button>`; }).join('')}</div>
      <button data-close-pop class="w-full mt-3 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button>`, renderCards);
    p.el.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { p.close(true); confirmLeader(b.dataset.ld, pickLeader); });
    bindSort(p, pickLeader);
  }
  function confirmLeader(u, back) {
    const o = byUid(u), c = card(o?.id), le = leaderEff(o?.id); if (!o || isLeader(o) || isGuest(o)) return renderCards();
    const p = popup(`<div class="text-lg font-black mb-2">${esc(exName(o, c?.name))}을(를) 리더로 할까요?</div>
      <div class="story-leader-eff on">${ic('crown', { alt: '' })} <b>리더 스킬</b> <small>${esc(le?.label || '')}</small><div>${esc(le?.text || '')}</div></div>
      <div class="text-[11px] text-zinc-400 mt-2">🔒 자동 잠금 · 언제든 변경</div>
      <div class="flex gap-2 mt-4"><button id="ld-no" class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="ld-yes" class="flex-1 py-2.5 rounded-xl bg-amber-500 text-black font-bold">리더로 지정</button></div>`, renderCards);
    $('ld-no').onclick = () => { p.close(true); back ? back() : renderCards(); };
    $('ld-yes').onclick = async () => {
      $('ld-yes').disabled = true;
      const res = await act('story_set_leader', { p_uid: u }, () => { if (!leaderUnlocked() || !byUid(u)) return null; save.leader = u; return { leader: u }; }, r => r.data);
      p.close(true); renderCards();
      if (res.ok && save.leader === u) toast(`👑 리더 변경: ${c?.name} · ${le?.text || ''}`);
    };
  }
  // ----- 분해 (단계 E-3): 카드를 재화로 바꿈 (서버 story_dismantle, 전부 성공 또는 전부 취소). EXP 는 주지 않음 -----
  // 등급별 수익 (서버 _dismantle_yield 와 같음) + 누적 EXP 50% 를 순수한 피로 (EXP 10 = 피 1). 공용 포인트로 올린 강화는 환급
  const DIS_YIELD = { 'NORMAL': [20, 10, 0], 'RARE': [50, 30, 1], 'HIGH RARE': [120, 80, 3], 'SUPER RARE': [300, 200, 10], 'ULTRA RARE': [800, 500, 30], 'MYTHIC RARE': [2000, 1200, 80], 'LEGENDARY RARE': [5000, 3000, 200] };
  function disCalc(o) {
    const y = DIS_YIELD[card(o.id)?.grade] || DIS_YIELD.NORMAL;
    const refund = Math.max(0, Object.values(o.boost || {}).reduce((x, v) => x + (+v || 0), 0) - (o.spentCard | 0));
    return { gold: y[0], blood: y[1] + Math.floor((o.totalExp | 0) * 0.5 / 10) + Math.floor((o.bloodSpent | 0) * 0.5), soul: y[2], refund };
  }
  function bulkCalc(sel) {
    const f = { n: 0, gold: 0, blood: 0, soul: 0, refund: 0, ids: [] };
    for (const o of save.owned) { if (!sel.has(o.uid)) continue; const d = disCalc(o); f.gold += d.gold; f.blood += d.blood; f.soul += d.soul; f.refund += d.refund; f.n++; f.ids.push(o.uid); }
    return f;
  }
  const curTxt = c => window.VRPlayer?.curTxt?.(c) || `${CI('gold')} +${fmt(c.gold | 0)} · ${CI('blood')} +${fmt(c.blood | 0)}${c.soul ? ` · ${CI('soul')} +${fmt(c.soul)}` : ''}`;
  const disLocked = o => isLeader(o) || isLocked(o);
  async function doDismantle(ids, n, back) {
    const res = await act('story_dismantle', { p_uids: ids }, () => {
      const f = bulkCalc(new Set(ids)); save.owned = save.owned.filter(o => !ids.includes(o.uid)); save.points += f.refund;
      return { count: f.n, gold: 0, blood: 0, soul: 0, refund: f.refund, local: true };
    }, r => r.data);
    back();
    if (!res.ok) return;
    const r = res.r || {};
    if (res.local) { toast(`🗑️ ${n}장 분해 (재화는 서버 저장에서만 받아요)`); return; }
    showDisResult(r);
  }
  function showDisResult(r) {
    const p = popup(`<div class="text-center"><div class="text-lg font-black">🗑️ ${r.count | 0}장 분해 완료</div>
      <div class="story-drops mt-3">${curTxt(r)}</div>
      ${r.refund ? `<div class="text-xs text-emerald-300 mt-2">공용 포인트 ${r.refund} 돌려받음</div>` : ''}
      ${r.wallet ? `<div class="text-[11px] text-zinc-400 mt-2">보유: ${CI('gold')} ${fmt(r.wallet.gold)} · ${CI('blood')} ${fmt(r.wallet.blood)} · ${CI('soul')} ${fmt(r.wallet.soul)}</div>` : ''}
      <button data-close-pop class="w-full mt-4 py-2.5 rounded-xl bg-zinc-700 font-bold">확인</button></div>`, renderCards);
    try { window.TCG?.playSe?.(5); } catch {}
    return p;
  }
  function bulkDiscard(st = {}) {
    save.owned.forEach(norm);
    const sel = st.sel || new Set();
    for (const k of [...sel]) { const o = byUid(k); if (!o || disLocked(o)) sel.delete(k); }
    const f = bulkCalc(sel);
    const list = sortInst(save.owned);
    const grades = Object.keys(RAR).filter(gr => save.owned.some(o => !disLocked(o) && card(o.id)?.grade === gr));
    const spare = o => !disLocked(o) && copiesOf(o.id).length > 1 && repOf(o.id) !== o;
    popPage('story-pdis', '일괄 분해');
    const p = popup(`<div class="text-lg font-black mb-1">${ic('discard', { alt: '' })} 일괄 분해</div>
      <div class="text-xs text-zinc-400 mb-1">고른 카드를 모두 분해하고 <b class="text-amber-200">재화</b>(골드 · 순수한 피 · 각성자의 혼)를 받아요</div>
      <div class="flex flex-wrap gap-1.5 my-2"><button class="story-chip" data-q="all">전체 선택</button>${save.owned.some(spare) ? '<button class="story-chip" data-q="spare">출전 안 하는 중복만</button>' : ''}${grades.map(gr => `<button class="story-chip" data-q="${gr}">${RAR[gr]} 전체</button>`).join('')}<button class="story-chip" data-q="none">선택 해제</button></div>
      ${sortBar()}<div class="story-bulk-list" id="bulk-list">${list.map(o => { const c = card(o.id), lk = disLocked(o), on = sel.has(o.uid), d = disCalc(o);
        return `<div class="story-bulk-row ${lk ? 'lock' : ''} ${on ? 'on' : ''}" ${lk ? '' : `data-row="${o.uid}"`}><input type="checkbox" ${on ? 'checked' : ''} ${lk ? 'disabled' : ''}><img src="${cardThumb(o.id)}" alt=""><div class="flex-1 min-w-0"><div class="text-sm font-bold truncate">${esc(exName(o, c?.name))} <span class="text-[10px] text-zinc-400">${RAR[c?.grade] || 'N'} · Lv.${o.level}</span></div><div class="text-[10px] text-zinc-500">${lk ? (isLeader(o) ? '리더 · 분해 불가' : '🔒 잠금 · 분해 불가') : `${repOf(o.id) === o ? '⚔️ 출전 카드 · ' : ''}${curTxt(d)}`}</div></div></div>`; }).join('')}</div>
      <div class="story-bulk-sum">${f.n ? `<b>${f.n}장</b> 선택 · <span class="story-drops">${curTxt(f)}</span>${f.refund ? `<br><span class="text-emerald-300 text-[11px]">공용 포인트 ${f.refund} 돌려받음</span>` : ''}` : '<span class="text-zinc-500">분해할 카드를 골라 주세요</span>'}</div>
      
      <div class="flex gap-2 mt-3"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="bulk-ok" class="flex-1 py-2.5 rounded-xl bg-red-500 font-bold" ${f.n ? '' : 'disabled'}>${f.n ? `${f.n}장 분해` : '분해할 카드를 골라 주세요'}</button></div>`, renderCards);
    const box = $('bulk-list'); box.scrollTop = st.scroll || 0;
    const re = () => bulkDiscard({ sel, scroll: box.scrollTop });
    p.el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = b.dataset.q;
      if (q === 'none') sel.clear(); else for (const o of save.owned) if (!disLocked(o) && (q === 'all' || (q === 'spare' ? spare(o) : card(o.id)?.grade === q))) sel.add(o.uid);
      re(); });
    p.el.querySelectorAll('[data-row]').forEach(r => r.onclick = () => { const k = r.dataset.row; sel.has(k) ? sel.delete(k) : sel.add(k); re(); });
    $('bulk-ok').onclick = () => { if (f.n) { p.close(true); confirmBulk(sel, f, box.scrollTop); } };
    bindSort(p, () => bulkDiscard({ sel, scroll: 0 }));
  }
  const canMergeAny = o => copiesOf(o.id).length > 1 && exOf(o) < maxEx(o);
  function confirmBulk(sel, f, scroll) {
    const names = save.owned.filter(o => sel.has(o.uid)).map(o => `${esc(exName(o, card(o.id)?.name))} Lv.${o.level}`);
    const p = popup(`<div class="text-lg font-black mb-2">정말 분해할까요?</div>
      <div class="text-sm"><b>${f.n}장</b>을 분해하고 받아요: <span class="story-drops">${curTxt(f)}</span></div>
      <div class="text-[11px] text-zinc-400 mt-1 max-h-24 overflow-y-auto">${names.join(', ')}</div>
      ${f.refund ? `<div class="text-xs text-emerald-300 mt-1">공용 포인트 ${f.refund} 돌려받음</div>` : ''}
      <div class="text-[11px] text-red-300 mt-2">분해한 카드는 되돌릴 수 없어요.</div>
      <div class="flex gap-2 mt-4"><button id="bulk-no" class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="bulk-yes" class="flex-1 py-2.5 rounded-xl bg-red-500 font-bold">${f.n}장 분해</button></div>`, renderCards);
    $('bulk-no').onclick = () => { p.close(true); bulkDiscard({ sel, scroll }); };
    $('bulk-yes').onclick = async () => { $('bulk-yes').disabled = true; p.close(true); await doDismantle(f.ids, f.n, renderCards); };
  }
  // ----- 1장 분해 (대상 카드 없음) -----
  /** Y/N 확인 뒤 실행 (main-menu.js 확인창, 없으면 브라우저 confirm) */
  const askYN = (msg, fn) => Promise.resolve(window.VRConfirm ? window.VRConfirm(esc(msg)) : confirm(msg)).then(ok => { if (ok) fn(); });
  function pickTarget(su) { confirmDiscard(su); }
  function confirmDiscard(su) {
    const src = byUid(su), sc = card(src.id), d = disCalc(src);
    if (disLocked(src)) { toast(isLeader(src) ? '리더 카드는 분해할 수 없어요.' : '🔒 잠긴 카드는 분해할 수 없어요.'); return; }
    const p = popup(`<div class="text-lg font-black mb-2">정말 분해할까요?</div>
      <div class="text-sm"><b>${esc(exName(src, sc?.name))}</b> Lv.${src.level} 분해 → <span class="story-drops">${curTxt(d)}</span></div>
      ${d.refund ? `<div class="text-xs text-emerald-300 mt-1">이 카드에 쓴 공용 포인트 ${d.refund}은 돌려받아요.</div>` : ''}
      
      ${src.cpts || src.spentCard ? '<div class="text-[11px] text-zinc-400 mt-1">카드 전용 포인트와 그걸로 올린 스탯은 함께 사라져요.</div>' : ''}
      <div class="text-[11px] text-red-300 mt-2">분해한 카드는 되돌릴 수 없어요.</div>
      <div class="flex gap-2 mt-4"><button data-close-pop class="flex-1 py-2.5 rounded-xl bg-zinc-700 font-bold">취소</button><button id="story-disc-ok" class="flex-1 py-2.5 rounded-xl bg-red-500 font-bold">분해</button></div>`, renderCards);
    $('story-disc-ok').onclick = async () => { $('story-disc-ok').disabled = true; p.close(true); await doDismantle([su], 1, renderCards); };
  }

  // ----- 일일 카드 뽑기 (하루 1회, KST 자정 초기화) -----
  const KST = 9 * 3600e3;
  const kstDay = (t = Date.now()) => new Date(t + KST).toISOString().slice(0, 10);
  const msToReset = () => { const t = Date.now() + KST; return 86400e3 - (t % 86400e3); };
  const canDraw = () => !!save && save.gachaLast !== kstDay();
  const hms = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [s / 3600 | 0, (s / 60 | 0) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':'); };
  const GLOW = { 'NORMAL': 'n', 'RARE': 'r', 'HIGH RARE': 'hr', 'SUPER RARE': 'sr', 'ULTRA RARE': 'ur', 'MYTHIC RARE': 'mr', 'LEGENDARY RARE': 'lr' };
  function addOwned(id, n = 1) {
    for (let k = 0; k < n; k++) save.owned.push(newCard(id));   // 뽑을 때마다 새 카드 1장
    return copiesOf(id).length;
  }
  // 서버 RPC(story_daily_draw)로 추첨. 함수가 아직 없으면(SQL 미실행) 브라우저에서 추첨 (이 경우는 새로고침 방지가 약함)
  async function drawOnce() {
    const day = kstDay();
    if (save.gachaLast === day) return { ok: false, reason: 'already' };
    const sb = cloud()?.sb, u = cloud()?.user;
    let res = null;
    if (window.__GACHA_MOCK) res = await window.__GACHA_MOCK();
    else if (sb && u) {
      const { data, error } = await sb.rpc('story_daily_draw');
      if (!error) res = data;
      else if (!/story_daily_draw|PGRST202|42883|Could not find/i.test(`${error.code} ${error.message}`)) return { ok: false, reason: 'error', msg: error.message };
    }
    if (!res) { const g = window.rollGachaRarity(); const c = rand(pool().filter(x => x.grade === g)); res = { ok: true, card_id: String(c.id), grade: g, local: true }; }
    if (!res.ok) { if (res.reason === 'already') { save.gachaLast = day; await persist(); } return res; }
    if (serverMode && !res.local && !window.__GACHA_MOCK) { try { window.dispatchEvent(new CustomEvent('vr:gacha')); } catch {} await reload(); res.count = copiesOf(res.card_id).length || res.count || 1; return res; }
    res.count = addOwned(res.card_id);
    save.gachaLast = day;
    await persist();
    return res;
  }
  // ----- 프리미엄 소환권 (특수 뽑기): 챕터 첫 클리어마다 +10. 서버 모드는 서버(story_tickets / story_ticket_draw)가 기준 -----
  const G = () => D.gacha;
  let tickets = null, ticketSrv = null, ticketMisses = null, ticketPity = 50;   // ticketSrv: 서버 함수 사용 여부 (null = 아직 모름). ticketMisses: 프리미엄 UR 천장(50) 카운터, 서버만
  const takePity = r => { if (r && r.misses != null) { ticketMisses = r.misses | 0; if (r.pity != null) ticketPity = r.pity | 0; } };
  const premPityLine = () => { if (ticketMisses == null) return ''; const left = Math.max(0, (ticketPity || 50) - (ticketMisses | 0)); return `<br><small id="gr-pity">${left <= 1 ? '다음 소환은 UR 확정' : `UR 확정까지 ${left}회`}</small>`; };
  const ticketMissing = e => /story_ticket|PGRST202|42883|Could not find/i.test(`${e?.code} ${e?.message}`);
  function localTicketSync() {   // 브라우저 저장 모드: 다 깬 챕터마다 한 번 +10
    const got = new Set(save.ticketChs || []); let added = 0;
    for (const c of D.chapters) if (chapterDone(c) && !got.has(c.id)) { got.add(c.id); added += G().ticketsPerChapter; }
    if (added) { save.tickets = (save.tickets | 0) + added; save.ticketChs = [...got]; persist(); }
    return { tickets: save.tickets | 0, added };
  }
  /** 프리미엄 소환권 개수 갱신 (+ 새로 받은 양). 반환 { tickets, added } */
  async function syncTickets() {
    const sb = cloud()?.sb, u = cloud()?.user;
    if (window.__TICKET_MOCK) { const r = await window.__TICKET_MOCK.sync(); tickets = r.tickets; takePity(r); return r; }
    if (serverMode && sb && u && ticketSrv !== false) {
      const { data, error } = await sb.rpc('story_tickets');
      if (!error) { ticketSrv = true; tickets = data.tickets | 0; takePity(data); return data; }
      if (!ticketMissing(error)) return { tickets: tickets | 0, added: 0, error: error.message };
      ticketSrv = false;
    }
    const r = localTicketSync(); tickets = r.tickets; return r;
  }
  // ----- UR 확정권 (우편으로 받음 · supabase/ur_ticket_mail_staging.sql): 1장 = 고급 소환 UR 11명 중 1명 (서버가 무작위) -----
  let urTickets = null;   // null = 모름(로그아웃·서버 함수 없음) → 버튼 숨김
  let urSrv = null, urBusy = null;   // urSrv false = 서버 함수 없음(PGRST202/404)
  async function syncUrTickets() {
    const sb = cloud()?.sb, u = cloud()?.user;
    if (window.__TICKET_MOCK?.ur) { urTickets = (await window.__TICKET_MOCK.ur()) | 0; return urTickets; }
    if (!serverMode || !sb || !u) { urTickets = null; return null; }
    if (urSrv === false) { urTickets = null; return null; }   // 서버에 함수 없음 → 이번 접속 동안 다시 부르지 않음 (404 반복 방지)
    if (urBusy) return urBusy;   // 화면이 여러 번 그려져도 요청은 한 번만
    urBusy = (async () => {
      try {
        const { data, error } = await sb.rpc('story_ur_tickets');
        if (error) { urTickets = null; if (ticketMissing(error) || /story_ur_tickets/.test(error.message || '') || error.status === 404) urSrv = false; }
        else { urSrv = true; urTickets = data?.ur_tickets | 0; }
      } catch { urTickets = null; }
      return urTickets;
    })();
    try { return await urBusy; } finally { urBusy = null; }
  }
  const noDraw = x => x.dataset.sp ? !window.VRSpecial?.banner().open || (window.VRSpecial.tickets | 0) < +x.dataset.draw : x.dataset.ur ? (urTickets | 0) < 1 : (tickets | 0) < +x.dataset.draw;
  /** 특수 뽑기 n회 (1 또는 10). ur = UR 확정권 1장. 반환 { ok, cards:[{card_id, grade}], tickets } */
  async function drawTickets(n, ur = false, sp = false) {
    const sb = cloud()?.sb, u = cloud()?.user;
    let res = null;
    if (sp) {   // 스페셜 소환 (픽업 배너 · js/special-summon.js): 스페셜 소환권만 사용
      res = window.VRSpecial ? await window.VRSpecial.draw(n) : { ok: false, reason: 'preparing' };
      if (res?.ok) { try { window.dispatchEvent(new CustomEvent('vr:gacha')); } catch {} if (!window.__SPECIAL_MOCK) await reload(); else for (const c of res.cards) addOwned(c.card_id); }
      return res || { ok: false, reason: 'error' };
    }
    if (ur) {
      if (window.__TICKET_MOCK?.urDraw) res = await window.__TICKET_MOCK.urDraw();
      else if (serverMode && sb && u) { const { data, error } = await sb.rpc('story_ur_ticket_draw'); if (error) return { ok: false, reason: 'error', msg: error.message }; res = data; }
      else return { ok: false, reason: 'error', msg: '로그인이 필요해요' };
      if (res?.ur_tickets != null) urTickets = res.ur_tickets | 0;
      if (res?.ok) { try { window.dispatchEvent(new CustomEvent('vr:gacha')); } catch {} if (!window.__TICKET_MOCK) await reload(); else for (const c of res.cards) addOwned(c.card_id); }
      return res || { ok: false, reason: 'error' };
    }
    if (window.__TICKET_MOCK) res = await window.__TICKET_MOCK.draw(n);
    else if (serverMode && sb && u && ticketSrv !== false) {
      const { data, error } = await sb.rpc('story_ticket_draw', { p_count: n });
      if (!error) res = data; else if (!ticketMissing(error)) return { ok: false, reason: 'error', msg: error.message }; else ticketSrv = false;
    }
    if (res) {
      if (res.ok) { tickets = res.tickets | 0; takePity(res); try { window.dispatchEvent(new CustomEvent('vr:gacha')); } catch {} if (!window.__TICKET_MOCK) await reload(); else for (const c of res.cards) addOwned(c.card_id); }
      return res;
    }
    // 브라우저 저장 모드 (서버 함수 없음)
    localTicketSync();
    if ((save.tickets | 0) < n) return { ok: false, reason: 'tickets', tickets: save.tickets | 0 };
    const cards = []; let hr = false;
    const js = forcedPullOn && n === 10 && !save.ch0Jieun ? Math.floor(Math.random() * 10) : -1;   // 챕0 강제 영입: 하지은 확정 (서버: story_ch0_jieun.sql)
    if (js >= 0) save.ch0Jieun = true;
    for (let i = 0; i < n; i++) {
      if (i === js) { addOwned('10439'); cards.push({ card_id: '10439', grade: 'SUPER RARE' }); hr = true; continue; }
      let r = Math.random(); if (n === 10 && i === 9 && !hr) r = 0.8 + Math.random() * 0.2;   // 10회 HR 이상 보장
      const g = window.rollGachaRarity(r, G().special); if (!['NORMAL', 'RARE'].includes(g)) hr = true;
      const c = rand(pool().filter(x => x.grade === g)); addOwned(c.id); cards.push({ card_id: String(c.id), grade: g });
    }
    save.tickets -= n; tickets = save.tickets; await persist();
    return { ok: true, cards, tickets, local: true };
  }

  let gachaTimer = 0, shopTab = 'daily';
  // ----- 카드 뽑기방: 어비스 게이트 (배경 img/gacha/bg_*, 연출 fx_open → 등급 fx). 뽑기 로직·확률은 그대로 -----
  const GFX = { 'NORMAL': 'fx_n_hr', 'RARE': 'fx_n_hr', 'HIGH RARE': 'fx_n_hr', 'SUPER RARE': 'fx_sr', 'ULTRA RARE': 'fx_ur', 'MYTHIC RARE': 'fx_mr', 'LEGENDARY RARE': 'fx_mr' };
  const GORDER = ['NORMAL', 'RARE', 'HIGH RARE', 'SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'];
  const GDIR = 'img/gacha/';
  // 균열 위치 (배경 원본 좌표) · fx 원본(1920x1080)의 균열 기준점 990,800. 세로 배경은 골목 균열에 맞춰 직접 지정
  const GATE = { land: { w: 1920, h: 1080, x: 990, y: 800, fx: 1 }, port: { w: 1080, h: 1920, x: 550, y: 1250, fx: 0.95 } };
  const portrait = () => matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)').matches;
  const ICN = (n, fb, alt = '') => window.VRIcon?.icon(n, { alt }) || fb;
  /** 균열(화면 좌표)과 fx 크기 계산 */
  function gateGeom() {
    const g = portrait() ? GATE.port : GATE.land, W = innerWidth, H = innerHeight, sc = Math.max(W / g.w, H / g.h);
    const cx = (W - g.w * sc) / 2 + g.x * sc, cy = (H - g.h * sc) / 2 + g.y * sc, fw = 1920 * sc * g.fx;
    return { cx, cy, fw, fh: fw * 1080 / 1920 };
  }
  function placeFx(img) { const q = gateGeom(); Object.assign(img.style, { width: `${q.fw}px`, height: `${q.fh}px`, left: `${q.cx - q.fw * 990 / 1920}px`, top: `${q.cy - q.fh * 800 / 1080}px`, transformOrigin: `${990 / 19.2}% ${800 / 10.8}%` }); }
  function gateLayout() {
    const room = $('gr-room'); if (!room) return;
    room.querySelectorAll('.gr-fx-img').forEach(placeFx);
    const q = gateGeom(); room.style.setProperty('--gate-x', `${q.cx}px`); room.style.setProperty('--gate-y', `${q.cy}px`);
  }
  addEventListener('resize', gateLayout);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /** 게이트 열림 → 등급 연출. grade = 이번 뽑기 최고 등급 */
  async function playGate(grade) {
    const room = $('gr-room'); if (!room) return;
    room.querySelectorAll('.gr-fx-img').forEach(x => x.remove());
    const add = (name, cls) => { const im = new Image(); im.src = `${GDIR}${name}.webp`; im.alt = ''; im.className = `gr-fx-img ${cls}`; placeFx(im); room.appendChild(im); return im; };
    room.classList.add('busy');
    const op = add('fx_open', 'gr-open'); await wait(750);
    const g = GLOW[grade] || 'n', fx = add(GFX[grade] || 'fx_n_hr', `gr-rar gr-rar-${g}`);
    room.classList.add(`flash-${g}`); op.classList.add('out');
    const sting = g === 'sr' ? 'gacha_sr' : ['ur', 'mr'].includes(g) ? 'gacha_ur' : null;   // 등급 연출과 동시에 (MR 도 UR 음)
    if (sting) window.TCG?.playStinger?.(`audio/${sting}.mp3`);
    await wait(['ur', 'mr'].includes(g) ? 1300 : g === 'sr' ? 1050 : 800);
    room.classList.remove('busy'); fx.classList.add('settle');
  }
  // 카드 소환 배경 루프 영상. 화면을 열 때만 받고, 실패·동작 줄이기면 기존 그림만.
  const GBVDIR = 'video/summon/';
  let gbVid = null, gbHooked = false;
  const gbOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData || !!window.TCG_FAST;
  let gbKind = 'card';
  const gbMissing = new Set();   // 파일이 없던 영상 이름 (증표 소환 영상이 아직 없으면 카드 소환 영상으로 대신)
  const gbName = (kind = gbKind) => `${kind === 'sigil' ? 'sigil_bg_' : 'summon_bg_'}${portrait() ? 'mobile' : 'pc'}`;
  const gachaBgActive = () => !!($('gr-room') && !root()?.classList.contains('hidden') && !document.hidden);
  function parkGachaBgVideo() {
    window.VRSummonNpc?.pauseAll?.();
    if (!gbVid) return;
    try { gbVid.pause(); } catch {}
    gbVid.remove();
  }
  function syncGachaBgVideo(room, kind = 'card') {
    gbKind = kind;
    if (!room || gbOff()) { parkGachaBgVideo(); return; }
    if (!gbVid) {
      const v = document.createElement('video');
      v.id = 'gr-bg-video'; v.className = 'gr-bg-video';
      v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true;
      v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
      v.setAttribute('muted', ''); v.setAttribute('autoplay', '');
      v.preload = 'auto'; v.controls = false; v.disablePictureInPicture = true;
      v.setAttribute('aria-hidden', 'true');
      v.addEventListener('error', () => { v.classList.add('off'); });
      v.addEventListener('playing', () => { v.classList.remove('off'); });
      gbVid = v;
    }
    let name = gbName();
    if (gbMissing.has(name)) name = gbName('card');
    if (gbVid.dataset.loaded !== name) {
      const load = n => {
        gbVid.dataset.loaded = n;
        gbVid.classList.remove('off');
        gbVid.poster = `${GBVDIR}${n}.webp`;
        gbVid.innerHTML = `<source src="${GBVDIR}${n}.mp4" type="video/mp4">`;
        gbVid.querySelector('source').addEventListener('error', () => {
          gbMissing.add(n);
          const fb = gbName('card');
          if (n !== fb) { load(fb); gbVid.play().catch(() => gbVid.classList.add('off')); } else gbVid.classList.add('off');
        });
        gbVid.load();
      };
      load(name);
    }
    if (gbVid.parentNode !== room) {
      const pick = room.querySelector('.gr-bg-pick');
      const bg = room.querySelector('.gr-bg');
      if (pick) room.insertBefore(gbVid, pick);
      else if (bg?.nextSibling) room.insertBefore(gbVid, bg.nextSibling);
      else room.appendChild(gbVid);
    }
    if (gachaBgActive()) gbVid.play().catch(() => { gbVid.classList.add('off'); });
    else try { gbVid.pause(); } catch {}
    if (!gbHooked) {
      gbHooked = true;
      matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)').addEventListener?.('change', () => {
        const r = $('gr-room'); if (r) syncGachaBgVideo(r, gbKind);
      });
      document.addEventListener('visibilitychange', () => {
        if (!gbVid) return;
        if (gachaBgActive()) gbVid.play().catch(() => {});
        else try { gbVid.pause(); } catch {}
      });
      const scr = root();
      if (scr) new MutationObserver(() => {
        if (!gbVid) return;
        if (gachaBgActive()) gbVid.play().catch(() => {});
        else try { gbVid.pause(); } catch {}
      }).observe(scr, { attributes: true, attributeFilter: ['class'] });
    }
  }
  // SR 이상 영입 공개 연출: 배경 영상 위 · 카드 UI 아래. 여러 장이면 가장 높은 등급 한 번.
  const GREV = 'img/gacha/reveal/';
  const GREV_OK = { 'SUPER RARE': 'sr', 'ULTRA RARE': 'ur', 'MYTHIC RARE': 'mr', 'LEGENDARY RARE': 'lr' };
  function preloadRarityReveal() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ['fx_pillar', 'fx_magic_circle', 'fx_shockwave_01', 'fx_shockwave_02', 'fx_sparkle_01', 'fx_sparkle_02', 'fx_sparkle_03']
      .forEach(n => { const i = new Image(); i.src = `${GREV}${n}.webp`; });
  }
  function playRarityReveal(grade) {
    const k = GREV_OK[grade];
    if (k) window.VRAnnouncer?.play?.('summon_' + k);
    const room = $('gr-room');
    if (!room || !k) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('vrTcgSkipFx') === '1' || window.TCG_FAST) return;
    room.querySelectorAll('.gr-reveal').forEach(x => x.remove());
    const ev = document.createElement('div');
    ev.className = `gr-reveal gr-reveal-${k}`;
    ev.setAttribute('aria-hidden', 'true');
    ev.innerHTML = '<div class="gr-rev gr-rev-pillar"></div><div class="gr-rev gr-rev-circle"></div><div class="gr-rev gr-rev-wave gr-rev-w1"></div><div class="gr-rev gr-rev-wave gr-rev-w2"></div><div class="gr-rev gr-rev-spark gr-rev-s1"></div><div class="gr-rev gr-rev-spark gr-rev-s2"></div><div class="gr-rev gr-rev-spark gr-rev-s3"></div>';
    room.appendChild(ev);
    setTimeout(() => ev.remove(), 2000);
  }
  /** 카드 소환 문 열림 영상은 제거. 바로 카드 공개(+ SR 이상 공개 연출). 증표 소환은 playGate 유지. */
  async function playSummonFx(grade) {
    return false;
  }
  /** SR 이상(SR·UR·MR·LR) 크게 공개: 한 장씩 큰 카드 · 탭 = 닫기 · SKIP = 남은 확대 전부 건너뜀.
   *  연출 스킵·움직임 줄이기여도 큰 카드는 보여주고 애니메이션만 뺌. 보이스는 그 카드가 크게 뜰 때 한 번. */
  const isUrPlus = g => GORDER.indexOf(g) >= GORDER.indexOf('ULTRA RARE');
  const isBig = g => GORDER.indexOf(g) >= GORDER.indexOf('SUPER RARE');
  const TONES = ['sr', 'ur', 'mr', 'lr'];
  /** 소환 방 배경이 등급 색으로 바뀜 (SR 보라 · UR 금 · MR 적 · LR 무지개). g 가 없거나 SR 미만이면 원래대로 */
  function setRoomTone(g) {
    const room = $('gr-room'); if (!room) return;
    TONES.forEach(t => room.classList.remove(`tone-${t}`));
    if (g && isBig(g)) room.classList.add(`tone-${GLOW[g]}`);
  }
  let zoomClosedAt = 0;
  /** 큰 카드 한 장. 돌려주는 값: 'next'(탭) | 'skip'(SKIP·Esc). 오버레이가 사라진 뒤에 돌아옴 */
  async function zoomOne({ grade, body, meta, hint = '', cls = '', voice = null }) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('vrTcgSkipFx') === '1';
    if (voice) window.TCG?.gachaVoice?.(voice);
    setRoomTone(grade);
    const k = GLOW[grade] || 'ur';
    const ov = document.createElement('div');
    ov.id = 'gr-ur-zoom'; ov.className = `gr-ur-zoom tone-${k}${cls ? ` ${cls}` : ''}${reduce ? ' reduce' : ''}`;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `${RAR[grade] || grade} 소환`);
    const sk = document.createElement('button'); sk.type = 'button'; sk.className = 'gr-ur-zoom-skip'; sk.setAttribute('data-noemoji', ''); sk.textContent = 'SKIP ▶▶';
    const stage = document.createElement('div'); stage.className = 'gr-ur-zoom-stage';
    stage.innerHTML = `<div class="gr-ur-zoom-card g-${k}">${body}<span class="story-rar">${RAR[grade] || grade}</span></div><div class="gr-ur-zoom-meta">${meta}</div>`;
    const hintEl = document.createElement('div'); hintEl.className = 'gr-ur-zoom-hint'; hintEl.textContent = hint;
    ov.append(sk, stage, hintEl); document.body.appendChild(ov);
    const how = await new Promise(res => {
      let over = false;
      const end = h => { if (over) return; over = true; document.removeEventListener('keydown', onKey, true); ov.removeEventListener('pointerdown', onPtr, true); res(h); };
      const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); end('skip'); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); end('next'); } };
      const onPtr = e => { e.preventDefault(); e.stopPropagation(); end(e.target.closest('.gr-ur-zoom-skip') ? 'skip' : 'next'); };
      document.addEventListener('keydown', onKey, true);
      ov.addEventListener('pointerdown', onPtr, true);
    });
    zoomClosedAt = Date.now();
    ov.classList.add('out');
    await wait(reduce ? 0 : 220);
    ov.remove(); zoomClosedAt = Date.now();
    return how;
  }
  const cardZoomArgs = (x, c, voice) => ({ grade: x.grade, voice, hint: '탭',
    body: `<img src="${IMG}${c.id}.webp" alt="${esc(c.name)}">`,
    meta: `<b class="g-text-${GLOW[x.grade] || 'ur'}">${RAR[x.grade] || x.grade}</b> ${esc(c.name)}` });
  const voiceId = x => { const c = card(x.card_id); return c && window.TCG?.hasVoice?.(`${c.id}_g`) ? c.id : null; };
  /** 1장 뽑기(일반·프리미엄 1회): SR 이상이면 크게 한 번. 크게 보여 줬으면 true */
  async function playBigReveal(x) {
    if (!x || !isBig(x.grade)) return false;
    const c = card(x.card_id) || { id: x.card_id, name: x.card_id, grade: x.grade };
    await zoomOne(cardZoomArgs(x, c, voiceId(x)));
    return true;
  }
  /** 여러 장(10회·증표) 순서 공개: 낮은 등급부터 한 장씩 뒤집음. SR 이상 차례가 오면 그 카드를 크게 먼저 보여 주고,
   *  탭해서 닫으면 그 카드가 뒤집힘 → 다음 장. 중간에 화면을 탭하면 작은 카드는 빠르게, SKIP 이면 남은 카드를 한꺼번에.
   *  items[i] = { el, grade, big, zoom (zoomOne 인자 | null), voice (큰 카드가 뜰 때 재생할 보이스 id | 없음), polish () } */
  async function revealSequence(box, items, fxOff) {
    let skipZoom = false, quick = !!fxOff, revealed = false, voiced = false;
    const vItem = items.find(o => o.voice);
    const open = (it, fx) => { it.el.classList.add('open'); if (fx && it.big && !revealed) { revealed = true; playRarityReveal(it.grade); } try { it.polish?.(); } catch {} };
    const onTap = e => { if (document.getElementById('gr-ur-zoom') || Date.now() - zoomClosedAt < 500) return; e.stopPropagation(); e.preventDefault(); quick = true; };
    document.addEventListener('click', onTap, true);
    try {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!box.isConnected) return false;
        if (it.zoom && !skipZoom) {
          if (it.voice) { window.TCG?.gachaVoice?.(it.voice); voiced = true; }
          const how = await zoomOne(it.zoom);
          if (!box.isConnected) return false;
          if (how === 'skip') skipZoom = true;
        }
        revealed = false; open(it, true);
        if (skipZoom) { box.classList.add('tk-skip'); items.slice(i + 1).forEach(o => open(o, false)); if (vItem && !voiced) window.TCG?.gachaVoice?.(vItem.voice); break; }
        await wait(it.big ? (quick ? 160 : 700) : (quick ? 70 : 320));
      }
      await wait(skipZoom || quick ? 350 : 700);
    } finally { document.removeEventListener('click', onTap, true); }
    setTimeout(() => setRoomTone(null), 1200);
    return box.isConnected;
  }
  const ticketBadge = n => `<span class="story-ticket" title="프리미엄 소환권">${ICN('ticket', '🎟️', '프리미엄 소환권')} <b>${n ?? '…'}</b></span>`;
  const pct = p => `${+(p * 100).toFixed(1)}%`;
  function showRates() {
    const row = (t, rs, note) => `<div class="mb-3"><div class="font-bold mb-1">${t}</div><div class="story-rates">${rs.map(([g, p]) => `<span class="g-text-${GLOW[g]}">${RAR[g]}</span><b>${pct(p)}</b>`).join('')}</div>${note ? `<div class="text-[11px] text-zinc-400 mt-1">${note}</div>` : ''}</div>`;
    popup(`<div class="sp-rates-head"><div class="text-lg font-black">📊 소환 확률</div><button type="button" class="sp-rates-x" data-close-pop aria-label="닫기">✕</button></div>${row('일반 소환 (하루 1회 무료)', G().rates, '매일 자정(KST, 한국 시간 00:00) 초기화')}${row('특수 소환 (프리미엄 소환권 1장 = 1회)', G().special, `10회 소환은 HR 이상 1장 보장 · UR 없이 50회째는 UR 확정(프리미엄 UR 목록에서 무작위, 어떤 UR이든 나오면 초기화) · 프리미엄 소환권은 챕터를 처음 다 깰 때마다 +${G().ticketsPerChapter}`)}<div class="sp-rates-foot"><button data-close-pop class="w-full py-2.5 rounded-xl bg-white/15 font-bold">닫기</button></div>`);
  }
  // ----- 심연석 🔮 으로 프리미엄 소환권 사기 (js/gem.js · gem.sql): 1장 150 · 10회 1500 (사서 바로 10회 뽑기 → 기존 HR 이상 보장) -----
  const gemRow = () => window.VRShop?.enabled ? `<button type="button" class="gem-buy" data-gr-shop><span class="gem-buy-get">${window.VRGem?.ICON || '🔮'} <b>심연석 상점</b></span></button>` : window.VRGem?.now ? `${window.VRGem.priceBtn('ticket')}${window.VRGem.priceBtn('pull10', 'gem-buy10', `<b>10회</b>`)}` : '';
  function bindGem() {
    root().querySelectorAll('#gr-gem [data-gr-shop]').forEach(b => b.onclick = () => window.VRShop?.open?.('gem'));   // 새 상점 (예전 즉시 구매 버튼은 새 상점 환경에서 없음)
    root().querySelectorAll('#gr-gem [data-gem-buy]').forEach(b => b.onclick = async () => {
      const k = b.dataset.gemBuy, it = window.VRGem.item(k);
      if (!it || !await window.VRAsk(`${window.VRGem.ICON} ${it.price.toLocaleString('ko-KR')} 을 써서 ${k === 'pull10' ? '10회 뽑을까요?' : '프리미엄 소환권 1장을 살까요?'}`)) return;
      b.disabled = true;
      const r = await window.VRGem.buy(k); if (!r) { b.disabled = false; return; }
      tickets = r.tickets | 0;
      renderShop('special');
      if (k === 'pull10') root().querySelector('[data-draw="10"]')?.click();
    });
  }
  // ----- 상점 (카드 뽑기) 화면: 일반 뽑기(하루 1회 무료) · 특수 뽑기(프리미엄 소환권) -----
  /** 카드 소환 배너: 일반 · 프리미엄 (+ 나중에 특정 캐릭터 배너를 여기에 추가: { key, label, sub }, 그림 img/ui/gacha/banner_<key>.webp) */
  // ----- 뽑기 결과 탭: 카드 → 보유 카드 상세 · 빈 곳 → 결과 지우고 영입 첫 화면. 연출 중(resultOn=false)·강제 영입 중엔 무시 -----
  let resultOn = false;
  /** 이번 뽑기로 새로 생긴 인스턴스 uid (뽑은 순서대로). 없으면(서버가 합친 경우 등) '' → 탭 시 대표 인스턴스 */
  function newUids(before, ids) {
    const fresh = save.owned.filter(o => !before.has(o.uid)), used = new Set();
    return ids.map(id => { const o = fresh.find(x => x.id === String(id) && !used.has(x.uid)); if (o) used.add(o.uid); return o?.uid || ''; });
  }
  function openPulled(u, id) {
    const o = (u && byUid(u)) || repOf(id); if (!o) return toast('카드를 찾지 못했어요');
    clearInterval(gachaTimer); renderCards(); cardDetail(o.uid);
  }
  function bindResultTap() {
    const sh = root().querySelector('.story-shop'), room = $('gr-room');
    const onTap = e => {
      if (!resultOn || forcedPullOn || $('gr-room')?.classList.contains('busy')) return;
      const t = e.target.closest('[data-pulled]');
      if (t) { e.stopPropagation(); return openPulled(t.dataset.pulled, t.dataset.pid); }
      if (e.target.closest('button, a, input, select, .gr-banners, .gr-bn-wrap, .gr-gem, .story-top, .gr-actions')) return;
      renderShop(shopTab);
    };
    sh?.addEventListener('click', onTap); room?.addEventListener('click', onTap);
    sh?.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-pulled]')) { e.preventDefault(); onTap(e); } });
  }
  const GACHA_BANNERS = [{ key: 'daily', label: '일반' }, { key: 'special', label: '프리미엄' }, { key: 'pickup', label: '스페셜', img: 'special' }];   // pickup = 스페셜 소환 (이벤트 픽업)
  const spBadge = () => `<span class="story-ticket sp-ticket" title="스페셜 소환권"><img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권"> <b>${window.VRSpecial?.tickets ?? '…'}</b></span>`;
  /** 스페셜 소환 보유·천장 줄 */
  const spPick = () => { const S = window.VRSpecial, k = S.ursToPickup, nm = esc(S.banner().pickup_name || ''); return k <= 1 ? `다음 UR은 ${nm} 확정` : `${nm} 확정까지 UR ${k}번`; };
  function spOwn() {
    const S = window.VRSpecial, b = S?.banner();
    if (!S || !b?.open) return `<div class="gr-own sp-own" id="gr-own">스페셜 소환 <b class="sp-prep">준비 중</b></div>`;
    return `<div class="gr-own sp-own" id="gr-own">보유 <span class="tk-name sp">스페셜 소환권</span> <img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권"> <b id="sp-own-n">${S.tickets ?? '…'}</b><br><small id="sp-pick">${spPick()}</small> <button type="button" class="sp-help" data-sp-help aria-label="천장 안내">?</button></div>`;
  }
  // ----- 소환 종류: 카드 소환 / 증표 소환 (증표 소환 = js/sigil-summon.js · 서버 ssum_*) -----
  let summonKind = 'card', sigTab = 'prem';
  let sigBusy = false;   // 증표 소환 진행·연출 중에는 배너 드래그 전환 막음
  const SIG_BANNERS = [{ key: 'prem', label: '프리미엄' }, { key: 'spec', label: '스페셜' }];
  const kindBar = () => `<div class="gr-kind" role="tablist">${[['card', '카드 소환'], ['sigil', '증표 소환']].map(([k, t]) => `<button type="button" role="tab" data-kind="${k}" class="${summonKind === k ? 'on' : ''}" aria-selected="${summonKind === k}">${t}</button>`).join('')}</div>`;
  const gemIc = () => window.VRIcon?.cur?.('gem') || window.VRGem?.ICON || '🔮';
  const SWAP_GEM = 150;   // 프리미엄·스페셜 소환권 1장 = 심연석 150 (서버 sigil_gacha_config.ss_gem 과 같게)
  /** 카드 프리미엄·스페셜 소환권 모자람 → 심연석으로 그 자리 교환 (서버 summon_ticket_exchange). 반환 true = 교환됨 */
  async function swapTickets(kind, need) {
    const nm = kind === 'special' ? '스페셜 소환권' : '프리미엄 소환권';
    if (!await window.VRAsk(`${window.VRGem?.ICON || '🔮'} ${(SWAP_GEM * need).toLocaleString('ko-KR')} → ${nm} ${need}장`)) return false;
    const sb = cloud()?.sb; if (!sb || !cloud()?.user) { toast('로그인이 필요해요'); return false; }
    const { data, error } = await sb.rpc('summon_ticket_exchange', { p_kind: kind, p_n: need });
    if (error) { toast(/not enough gem/.test(error.message || '') ? '🔮 심연석이 부족해요' : `⚠️ ${String(error.message || '').slice(0, 60)}`); return false; }
    if (kind === 'premium') tickets = data.tickets | 0; else await window.VRSpecial?.refresh?.();
    window.VRGem?.status?.(true);
    return true;
  }
  const canSwap = () => serverMode && !!cloud()?.user && !forcedPullOn && !window.__TICKET_MOCK;
  /** 프리미엄/스페셜 1회·10회 버튼: 프리미엄·스페셜 소환권이 있으면 그것, 모자라면 심연석 교환 표시 */
  function drawLabel(x) {
    if (x.dataset.ur) { x.disabled = (urTickets | 0) < 1; return; }
    const sp = !!x.dataset.sp, n = +x.dataset.draw, have = sp ? (window.VRSpecial?.tickets | 0) : (tickets | 0), open = !sp || !!window.VRSpecial?.banner().open;
    const swap = open && have < n && canSwap(), sm = x.querySelector('small');
    if (swap) { x.dataset.swap = sp ? 'special' : 'premium'; if (sm) sm.innerHTML = `${gemIc()}${(SWAP_GEM * (n - have)).toLocaleString('ko-KR')}`; }
    else { delete x.dataset.swap; if (sm) sm.innerHTML = sp ? `<img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권">${n}` : `${ICN('ticket', '🎟️')}${n}`; }
    x.disabled = !open || (have < n && !swap);
  }
  /** 증표 소환 화면: 프리미엄 / 스페셜 (카드 소환과 같은 틀 · 추첨은 서버 ssum_pull) */
  function renderSigilShop(tab) {
    if (tab) sigTab = tab;
    clearInterval(gachaTimer);
    const SS = window.VRSigilSummon, S = SS?.status, b = sigTab, keys = SIG_BANNERS.map(k => k.key), cur = Math.max(0, keys.indexOf(b));
    const closed = b === 'spec' && S && !S.target, tgt = S?.target?.id;
    const bg = `<picture class="gr-bg"><source media="(orientation: portrait), (max-aspect-ratio: 4/5)" srcset="${GDIR}bg_portrait_720.webp 720w, ${GDIR}bg_portrait.webp 1080w" sizes="100vw"><img src="${GDIR}bg_landscape.webp" srcset="${GDIR}bg_landscape_1280.webp 1280w, ${GDIR}bg_landscape.webp 1920w" sizes="100vw" alt=""></picture>`;
    const btn = n => { const have = SS?.tickets(b) | 0, gem = have < n, cost = (SS?.price() || SWAP_GEM) * (n - have);
      return `<button class="gr-go${n === 10 ? ' gr-go10' : ''}" data-ss="${n}" data-mode="${gem ? 'gem' : 'ticket'}" ${!S || closed ? 'disabled' : ''}>${n}회 <small>${gem ? `${gemIc()}${cost.toLocaleString('ko-KR')}` : `${SS.tkIcon(b)}${n}`}</small></button>`; };
    sigBusy = false;
    show(`<div class="gr-room" id="gr-room">${bg}</div>${topBar(`${ICN('gacha', '🎴')} 증표 소환`, 'hub', false)}<div class="story-shop gr-ui gr-sig">
      ${kindBar()}<div class="gr-bn-wrap"><button type="button" class="gr-bn-arrow gr-bn-l" data-bn-move="-1" aria-label="이전 배너" ${cur <= 0 ? 'disabled' : ''}>‹</button><div class="gr-banners"><div class="gr-bn-track" role="tablist" style="transform:translateX(-${cur * 100}%)">${SIG_BANNERS.map(k => { const on = k.key === b;
        return `<button class="gr-bn gr-bn-sig gr-bn-${k.key} ${on ? 'on' : ''}" data-stab="${k.key}" role="tab" aria-selected="${on}"><img src="img/ui/gacha/banner_special.webp" alt="" onerror="this.remove()">${k.key === 'spec' && tgt ? `<img class="gr-bn-pick gr-bn-sigil" src="${esc(SS.info(tgt).icon)}" alt="" onerror="this.remove()">` : ''}<b>${k.label}</b><small>증표</small></button>`; }).join('')}</div></div><button type="button" class="gr-bn-arrow gr-bn-r" data-bn-move="1" aria-label="다음 배너" ${cur >= keys.length - 1 ? 'disabled' : ''}>›</button>
        <button class="gr-ic gr-rates gr-rates-txt" id="gacha-rates" title="확률 안내" aria-label="확률 안내">확률</button></div>
      <div class="gr-stage"><div id="tk-result" class="story-tk-result ss-result"></div></div>
      <div id="gacha-msg" class="gr-msg"></div>
      ${SS ? SS.ownHtml(b) : ''}
      <div class="gr-actions">${SS ? `${btn(1)}${btn(10)}${b === 'prem' && S?.free_ready ? '<button class="gr-go gr-go-free" data-ss-free>무료 1회</button>' : ''}` : ''}</div></div>`, 'gacha');
    gateLayout(); preloadRarityReveal(); syncGachaBgVideo($('gr-room'), 'sigil');   // 증표 소환 배경 영상 (video/summon/sigil_bg_*.mp4 · 없으면 카드 소환 영상)
    root().querySelectorAll('[data-kind]').forEach(x => x.onclick = () => { summonKind = x.dataset.kind; renderShop(); });
    root().querySelectorAll('[data-stab]').forEach(x => x.onclick = () => renderSigilShop(x.dataset.stab));
    { // 배너(증표 소환): 카드 소환과 같은 방식 — 한 번에 1개 (줄 전체), 화살표·밀기로 한 칸씩 · 0.3초 밀리는 효과 (움직임 줄이기 설정이면 바로)
      const vp = root().querySelector('.gr-banners'), tr = vp?.querySelector('.gr-bn-track'), keys = SIG_BANNERS.map(k => k.key), cur = Math.max(0, keys.indexOf(sigTab));
      const l = root().querySelector('.gr-bn-l'), r = root().querySelector('.gr-bn-r'); if (l) l.disabled = cur <= 0; if (r) r.disabled = cur >= keys.length - 1;
      const popOpen = () => [...document.querySelectorAll('#gr-ur-zoom, #ss-rates-pop, [aria-modal="true"]')].some(el => !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');   // 연출·확률·확인 창 등 떠 있는 창이 있으면 전환 안 함 (숨어 있는 창은 제외)
      let moving = false;
      const go = d => { if (sigBusy || popOpen()) d = 0; const i = cur + d; if (moving || !d || i < 0 || i >= keys.length) { if (tr) { tr.classList.add('anim'); tr.style.transform = `translateX(-${cur * 100}%)`; } return; }
        moving = true; const done = () => renderSigilShop(keys[i]);
        if (!tr || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
        tr.classList.add('anim'); tr.style.transform = `translateX(-${i * 100}%)`; let fired = false; const fin = () => { if (!fired) { fired = true; done(); } };
        tr.addEventListener('transitionend', fin, { once: true }); setTimeout(fin, 420); };
      root().querySelectorAll('[data-bn-move]').forEach(b => b.onclick = () => go(+b.dataset.bnMove));
      if (vp && tr) { let x0 = null, y0 = 0, dx = 0, drag = false;
        vp.addEventListener('pointerdown', e => { if (moving || sigBusy || popOpen()) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; }, { passive: true });
        vp.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (!drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { drag = true; tr.classList.remove('anim'); }
          if (drag) tr.style.transform = `translateX(calc(-${cur * 100}% + ${dx}px))`; }, { passive: true });
        const end = () => { if (x0 == null) return; x0 = null; if (!drag) return; const w = vp.clientWidth || 1; go(Math.abs(dx) > Math.min(60, w * .18) ? (dx < 0 ? 1 : -1) : 0); };
        vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end); vp.addEventListener('pointerleave', end);
        vp.addEventListener('click', e => { if (drag) { e.stopPropagation(); e.preventDefault(); drag = false; } }, true); } }
    $('gacha-rates').onclick = () => SS?.showRates();
    const busy = on => { sigBusy = on; root().querySelectorAll('[data-ss], [data-ss-free]').forEach(x => x.disabled = on); };
    // 증표 결과: 카드 소환 10회와 같은 순서 공개 (낮은 등급부터 한 장씩 · SR 이상 차례엔 크게 먼저 · 탭하면 그 칸이 열림)
    const SG_ORDER = ['N', 'R', 'HR', 'SR', 'UR'];
    const rarOf = x => x.rarity || SS.info(x.id).rarity;
    const gradeOf = x => SS.GL[rarOf(x)] || 'NORMAL';
    const sigilZoom = x => { const d = SS.info(x.id), g = gradeOf(x), k = GLOW[g] || 'sr';
      return { grade: g, hint: '탭', cls: 'gr-ur-zoom-sigil',
        body: `<img class="gr-sig-rev" src="img/gacha/sigil/reveal_${k}.webp" alt="" onerror="this.onerror=null;this.src='img/gacha/reveal/fx_magic_circle.webp'"><img class="gr-sig-big" src="${esc(d.icon)}" alt="${esc(d.name)}" onerror="this.onerror=null;this.src='img/gear/sigil_0_1.webp'">`,
        meta: `<b class="g-text-${k}">${esc(rarOf(x))}</b> ${esc(d.name)}` + (x.full ? '' : ` <small>조각 ×${+x.n}</small>`) }; };
    const showRes = async r => {
      renderSigilShop(); busy(true);
      const box = $('tk-result'); if (!box) return;
      const rows = (r.results || []).slice(), multi = rows.length > 1, fxOff = localStorage.getItem('vrTcgSkipFx') === '1';
      if (multi) rows.sort((a, b) => SG_ORDER.indexOf(rarOf(a)) - SG_ORDER.indexOf(rarOf(b)));
      const isBigS = x => !!x.full && isBig(gradeOf(x));   // 조각은 큰 공개 없음 — 완제(완성품)를 뽑았을 때만 (디버그 81)
      box.className = `story-tk-result ss-result n${rows.length === 1 ? 1 : 10}${multi ? ' tk-seq' : ''}${multi && fxOff ? ' tk-skip' : ''}`;
      const full = rows.filter(x => x.full).length;
      if (!multi) {
        if (rows[0] && isBigS(rows[0])) { await zoomOne(sigilZoom(rows[0])); setTimeout(() => setRoomTone(null), 1600); }
        if (!$('tk-result')) return;
        box.innerHTML = rows.map(SS.tile).join('');
      } else {
        const back = x => rarOf(x) === 'UR' ? ' tkb-ur' : rarOf(x) === 'SR' ? ' tkb-sr' : '';
        box.innerHTML = rows.map(x => `<div class="ss-flip tk-flip g-${GLOW[gradeOf(x)]}"><div class="tk-in"><div class="tk-back${back(x)}"></div><div class="tk-front">${SS.tile(x)}</div></div></div>`).join('');
        const els = [...box.children];
        const items = rows.map((x, i) => ({ el: els[i], grade: gradeOf(x), big: isBigS(x), zoom: isBigS(x) ? sigilZoom(x) : null, voice: null }));
        if (!await revealSequence(box, items, fxOff)) return;
      }
      $('gacha-msg').textContent = full ? `완제 ${full}` : '';
      busy(false);
    };
    root().querySelectorAll('[data-ss]').forEach(x => x.onclick = async () => {
      const n = +x.dataset.ss, mode = x.dataset.mode;
      if (mode === 'gem') { const need = n - (SS.tickets(b) | 0); if (!await window.VRAsk(`${window.VRGem?.ICON || '🔮'} ${(SS.price() * need).toLocaleString('ko-KR')} → ${SS.NAME[b]} ${need}장 · ${n}회 소환`)) return; }
      busy(true); $('gacha-msg').textContent = '';
      const r = await SS.pull(b, n, mode);
      if (!r?.ok) { $('gacha-msg').textContent = r?.msg || '소환하지 못했어요'; busy(false); return; }
      await showRes(r);
    });
    root().querySelector('[data-ss-free]')?.addEventListener('click', async () => { busy(true); const r = await SS.free(); if (!r?.ok) { $('gacha-msg').textContent = r?.msg || ''; busy(false); return; } await showRes(r); });
    if (SS && !S) SS.refresh().then(() => { if (summonKind === 'sigil' && root().querySelector('.gr-sig') && !$('tk-result')?.children.length) renderSigilShop(); });
  }
  /** 소환 전용 구도: NPC(움직이는 2D 캐릭터)가 등록된 소환 탭이면 layout('tarot' | 'side')에 맞게 배치한다.
      - tarot: 캐릭터 뒤 + 아래 타로 테이블
      - side: 왼쪽 카드 배치판·버튼 + 오른쪽 캐릭터 (일반·프리미엄·스페셜 픽업, framing 'bust'는 상반신) */
  function applyTarotLayout() {
    const shop = root().querySelector('.story-shop.gr-ui'); if (!shop || shop.classList.contains('gr-sig')) return;
    const stage = shop.querySelector('.gr-stage'), npc = stage?.querySelector('.gr-npc');
    const layout = npc ? (npc.getAttribute('data-npc-layout') || 'tarot') : null;
    const room = root().querySelector('#gr-room');
    shop.classList.toggle('gr-tarot-mode', layout === 'tarot');
    const npcTheme = npc ? window.VRSummonNpc?.CONFIG?.[npc.getAttribute('data-npc-tab')]?.theme : null;
    shop.classList.toggle('gr-trade-mode', layout === 'tarot' && npcTheme === 'trade');   // 일반 소환: 다크 우드·브론즈 거래 테이블
    shop.classList.toggle('gr-side-mode', layout === 'side');
    if (room) room.classList.toggle('gr-room-side', layout === 'side');
    if (!npc) return;
    if (layout === 'side') {
      let body = shop.querySelector(':scope > .gr-side-body');
      if (!body) {
        body = document.createElement('div'); body.className = 'gr-side-body';
        body.innerHTML = '<div class="gr-side-left"><div class="gr-side-board"></div></div><div class="gr-side-right"></div>';
        shop.appendChild(body);
      }
      const left = body.querySelector('.gr-side-left');
      const board = body.querySelector('.gr-side-board');
      const right = body.querySelector('.gr-side-right');
      const own = shop.querySelector('.gr-own'); if (own) board.appendChild(own);
      const res = stage.querySelector('#tk-result') || stage.querySelector('#gacha-stage'); if (res) board.appendChild(res);   // 일반 소환은 결과 카드(#gacha-stage) 1장
      const msg = shop.querySelector(':scope > #gacha-msg'); if (msg) board.appendChild(msg);
      const acts = shop.querySelector(':scope > .gr-actions'); if (acts) left.appendChild(acts);
      const gem = shop.querySelector(':scope > .gr-gem'); if (gem && acts) acts.appendChild(gem);   // 프리미엄: 심연석 상점 버튼은 하단 1회·10회 버튼 오른쪽
      right.appendChild(stage);
      return;
    }
    let table = shop.querySelector(':scope > .gr-tarot-table');
    if (!table) {
      table = document.createElement('div'); table.className = 'gr-tarot-table';
      table.innerHTML = `<div class="gr-tarot-rim" aria-hidden="true"></div><div class="gr-tarot-top"><svg class="gr-tarot-sigil" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="84" stroke-dasharray="2 5"/><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="30"/></g><polygon points="100,16 172.7,142 27.3,142" fill="none" stroke="currentColor" stroke-width="1.2"/><polygon points="100,184 27.3,58 172.7,58" fill="none" stroke="currentColor" stroke-width="1.2"/><g fill="currentColor"><circle cx="100" cy="8" r="2.4"/><circle cx="192" cy="100" r="2.4"/><circle cx="100" cy="192" r="2.4"/><circle cx="8" cy="100" r="2.4"/><circle cx="165" cy="35" r="1.8"/><circle cx="35" cy="35" r="1.8"/><circle cx="165" cy="165" r="1.8"/><circle cx="35" cy="165" r="1.8"/></g></svg><div class="gr-tarot-slot"></div></div>`;
      shop.appendChild(table);
    }
    const slot = table.querySelector('.gr-tarot-slot');
    const res = stage.querySelector('#tk-result') || stage.querySelector('#gacha-stage'); if (res) slot.appendChild(res);   // 일반 소환은 결과 카드(#gacha-stage) 1장
    const msg = shop.querySelector(':scope > #gacha-msg'); if (msg) slot.appendChild(msg);
    const own = shop.querySelector('.gr-own'), bn = shop.querySelector('.gr-bn-wrap');
    if (own && bn && own.parentElement !== bn) bn.appendChild(own);
  }
  function renderShop(tab) {
    if (tab) { shopTab = tab; summonKind = 'card'; }
    if (summonKind === 'sigil' && !forcedPullOn) return renderSigilShop();
    clearInterval(gachaTimer);
    const avail = canDraw(), daily = shopTab === 'daily', pickup = shopTab === 'pickup', spOpen = !!window.VRSpecial?.banner().open;
    const bg = `<picture class="gr-bg"><source media="(orientation: portrait), (max-aspect-ratio: 4/5)" srcset="${GDIR}bg_portrait_720.webp 720w, ${GDIR}bg_portrait.webp 1080w" sizes="100vw"><img src="${GDIR}bg_landscape.webp" srcset="${GDIR}bg_landscape_1280.webp 1280w, ${GDIR}bg_landscape.webp 1920w" sizes="100vw" alt=""></picture>`;
    // 스페셜(픽업) 배너: 배너별 배경 (세로·가로 · js/special-summon.js BANNER_UI). 못 열면 기본 배경이 그대로 보임
    const pbg = pickup ? window.VRSpecial?.bgOf?.() : null;
    const pickBg = pbg ? `<picture class="gr-bg gr-bg-pick${pbg.art ? ' gr-bg-art' : ''}" style="--focus:${esc(pbg.focus || '50% 30%')};--bg-top-v:${+pbg.top?.portrait || 0}px;--bg-top-h:${+pbg.top?.landscape || 0}px"><source media="(orientation: portrait), (max-aspect-ratio: 4/5)" srcset="${esc(pbg.portrait || pbg.landscape)}"><img src="${esc(pbg.landscape || pbg.portrait)}" alt="" onerror="this.closest('picture').remove()"></picture>` : '';
    show(`<div class="gr-room${pickBg ? ' gr-room-pick' : ''}" id="gr-room">${bg}${pickBg}</div>${topBar(`${ICN('gacha', '🎴')} 소환`, 'hub', false)}<div class="story-shop gr-ui">
      ${forcedPullOn ? '' : kindBar()}<div class="gr-bn-wrap"><button type="button" class="gr-bn-arrow gr-bn-l" data-bn-move="-1" aria-label="이전 배너">‹</button><div class="gr-banners"><div class="gr-bn-track" role="tablist" style="transform:translateX(-${Math.max(0, GACHA_BANNERS.findIndex(k => k.key === shopTab)) * 100}%)">${GACHA_BANNERS.map(k => { const on = k.key === shopTab;
        const sub = k.key === 'daily' ? (avail ? '오늘 1회' : '⏳') : esc(k.sub || '');   // 프리미엄 소환권 수는 아래 '보유 …'에만 (배너에는 안 보임)
        return `<button class="gr-bn gr-bn-${k.key} ${on ? 'on' : ''}" data-tab="${k.key}" role="tab" aria-selected="${on}"><img src="img/ui/gacha/banner_${k.img || k.key}.webp" alt="" onerror="this.remove()">${k.key === 'pickup' ? `<img class="gr-bn-pick" src="${IMG}${esc(window.VRSpecial?.banner().pickup_id || '10440')}.webp" alt="" onerror="this.remove()">` : ''}<b>${k.label}</b>${sub ? `<small>${sub}</small>` : ''}${k.key === 'pickup' ? '<span class="gr-bn-info" role="button" tabindex="0" data-sp-info aria-label="픽업 카드 소개">i</span>' : ''}${k.key === 'daily' && avail ? '<i class="story-badge">1</i>' : ''}</button>`; }).join('')}</div></div><button type="button" class="gr-bn-arrow gr-bn-r" data-bn-move="1" aria-label="다음 배너">›</button>
        <button class="gr-ic gr-rates gr-rates-txt" id="gacha-rates" title="확률 안내" aria-label="확률 안내">확률</button></div>
      <div class="gr-stage">${daily
        ? `<div class="gacha-stage gr-card" id="gacha-stage"><div class="gacha-card" id="gacha-card"><div class="gacha-face gacha-back"></div><div class="gacha-face gacha-front" id="gacha-front"></div></div></div>`
        : `<div id="tk-result" class="story-tk-result"></div>`}</div>
      <div id="gacha-msg" class="gr-msg"></div>
      ${pickup ? spOwn() : daily ? `<div class="gr-own gr-own-daily" id="gr-own">${avail ? '오늘 일반 소환 <b>가능</b>' : `다음 일반 소환까지 <b id="gr-own-next">${hms(msToReset())}</b>`}</div>` : `<div class="gr-own" id="gr-own">보유 프리미엄 소환권 ${ICN('ticket', '🎟️', '프리미엄 소환권')} <b>${tickets ?? '…'}</b>${urTickets ? `<span class="gr-own-ur"> · UR 확정권 🎫 <b id="gr-own-ur">${urTickets}</b></span>` : ''}${premPityLine()}</div>`}
      <div class="gr-actions">${daily
        ? `${avail ? `<button id="gacha-go" class="gr-go">${ICN('gacha', '🎴')} 뽑기</button>` : ''}<div id="gacha-next" class="gr-next"></div>`
        : pickup ? `<button class="gr-go" data-draw="1" data-sp="1" ${spOpen && (window.VRSpecial.tickets | 0) >= 1 ? '' : 'disabled'}>1회 <small><img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권">1</small></button><button class="gr-go gr-go10" data-draw="10" data-sp="1" ${spOpen && (window.VRSpecial.tickets | 0) >= 10 ? '' : 'disabled'}>10회 <small><img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권">10</small></button>`
        : `<button class="gr-go" data-draw="1" ${(tickets | 0) >= 1 ? '' : 'disabled'}>1회 <small>${ICN('ticket', '🎟️')}1</small></button><button class="gr-go gr-go10" data-draw="10" ${(tickets | 0) >= 10 ? '' : 'disabled'} title="HR 이상 1장 보장">10회 <small>${ICN('ticket', '🎟️')}10</small></button>${urTickets ? `<button class="gr-go gr-go-ur" data-draw="1" data-ur="1" title="고급 소환 UR 11장 중 1장 확정">UR 확정 <small>🎫1</small></button>` : ''}`}</div>
      ${daily || pickup ? '' : `<div class="gr-gem" id="gr-gem">${gemRow()}</div>`}</div>`, 'gacha');
    gateLayout(); preloadRarityReveal(); syncGachaBgVideo($('gr-room'));
    window.VRSummonNpc?.mount?.(root().querySelector('.gr-stage'), shopTab, { bannerId: pickup ? (window.VRSpecial?.banner?.()?.banner_id || window.VRSpecial?.banner?.()?.id) : null });
    applyTarotLayout();
    if (forcedPullOn) root().querySelector('.story-shop')?.classList.add('gr-forced');   // 강제 영입: 나가기·탭·1회·젬 숨김
    bind(); resultOn = false; bindResultTap();
    root().querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { summonKind = b.dataset.kind; renderShop(); });
    if (!daily) root().querySelectorAll('[data-draw]').forEach(drawLabel);
    root().querySelectorAll('[data-tab]').forEach(b => b.onclick = e => { if (e.target.closest('[data-sp-info]')) return; renderShop(b.dataset.tab); });
    { // 배너: 한 번에 1개 (줄 전체), 화살표·밀기로 한 칸씩 · 0.3초 밀리는 효과 (움직임 줄이기 설정이면 바로)
      const vp = root().querySelector('.gr-banners'), tr = vp?.querySelector('.gr-bn-track'), keys = GACHA_BANNERS.map(k => k.key), cur = Math.max(0, keys.indexOf(shopTab));
      const l = root().querySelector('.gr-bn-l'), r = root().querySelector('.gr-bn-r'); if (l) l.disabled = cur <= 0; if (r) r.disabled = cur >= keys.length - 1;
      let moving = false;
      const go = d => { const i = cur + d; if (moving || !d || i < 0 || i >= keys.length) { if (tr) { tr.classList.add('anim'); tr.style.transform = `translateX(-${cur * 100}%)`; } return; }
        moving = true; const done = () => renderShop(keys[i]);
        if (!tr || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
        tr.classList.add('anim'); tr.style.transform = `translateX(-${i * 100}%)`; let fired = false; const fin = () => { if (!fired) { fired = true; done(); } };
        tr.addEventListener('transitionend', fin, { once: true }); setTimeout(fin, 420); };
      root().querySelectorAll('[data-bn-move]').forEach(b => b.onclick = () => go(+b.dataset.bnMove));
      if (vp && tr) { let x0 = null, y0 = 0, dx = 0, drag = false;
        vp.addEventListener('pointerdown', e => { if (moving) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; }, { passive: true });
        vp.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (!drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { drag = true; tr.classList.remove('anim'); }
          if (drag) tr.style.transform = `translateX(calc(-${cur * 100}% + ${dx}px))`; }, { passive: true });
        const end = () => { if (x0 == null) return; x0 = null; if (!drag) return; const w = vp.clientWidth || 1; go(Math.abs(dx) > Math.min(60, w * .18) ? (dx < 0 ? 1 : -1) : 0); };
        vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end); vp.addEventListener('pointerleave', end);
        vp.addEventListener('click', e => { if (drag) { e.stopPropagation(); e.preventDefault(); drag = false; } }, true); } }
    root().querySelectorAll('[data-sp-info]').forEach(x => { const go = e => { e.stopPropagation(); e.preventDefault(); window.VRSpecial?.showIntro?.(); }; x.onclick = go; x.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') go(e); }; });
    root().querySelector('[data-sp-help]')?.addEventListener('click', e => { e.stopPropagation(); window.VRSpecial?.showPity?.(); });
    $('gacha-rates').onclick = () => window.VRSpecial ? window.VRSpecial.showRates() : showRates();
    if (pickup && window.VRSpecial && !window.__TICKET_MOCK?.noSpecial) { const was = JSON.stringify([window.VRSpecial.tickets, window.VRSpecial.misses, window.VRSpecial.offUrs, spOpen]);
      window.VRSpecial.refresh().then(() => { if (shopTab === 'pickup' && root().querySelector('.story-shop') && !root().querySelector('#tk-result')?.children.length && JSON.stringify([window.VRSpecial.tickets, window.VRSpecial.misses, window.VRSpecial.offUrs, window.VRSpecial.banner().open]) !== was) renderShop(); }); }
    if (tickets == null) syncTickets().then(r => { if (root().querySelector('.story-shop')) { if (r.added) toast(`🎟️ 프리미엄 소환권 +${r.added} (챕터 클리어 보상)`); if (r.special_added) toastSpecial(r.special_added); renderShop(); } });
    if (!daily && !forcedPullOn) { const was = urTickets; syncUrTickets().then(n => { if ((n | 0) !== (was | 0) && shopTab === 'special' && root().querySelector('.story-shop') && !root().querySelector('#tk-result')?.children.length) renderShop(); }); }
    if (!daily) {
      if (!pickup) bindGem();
      if (window.VRGem && !window.VRGem.now) window.VRGem.status().then(() => { const g = $('gr-gem'); if (g) { g.innerHTML = gemRow(); bindGem(); } });
      root().querySelectorAll('[data-draw]').forEach(b => b.onclick = async () => {
        if (b.dataset.swap) {   // 프리미엄·스페셜 소환권 모자람: 심연석으로 그 자리 교환 후 소환
          const sp = b.dataset.swap === 'special', need = +b.dataset.draw - (sp ? (window.VRSpecial?.tickets | 0) : (tickets | 0));
          if (need > 0 && !await swapTickets(b.dataset.swap, need)) return;
        }
        root().querySelectorAll('[data-draw]').forEach(x => x.disabled = true); $('gacha-msg').textContent = ''; $('tk-result').innerHTML = ''; resultOn = false;
        const npcStage = root().querySelector('.gr-stage');
        const keepNpc = !!root().querySelector('.story-shop.gr-tarot-mode, .story-shop.gr-side-mode');
        const castWait = window.VRSummonNpc?.playCast?.(npcStage, { hold: true, holdMs: keepNpc ? 800 : 1300, autoReturn: false }) || Promise.resolve();
        const before = new Set(save.owned.map(o => o.uid));
        const r = await drawTickets(+b.dataset.draw, !!b.dataset.ur, !!b.dataset.sp);
        const spSync = () => { const S = window.VRSpecial; if (!pickup || !S) return; const n = $('sp-own-n'), p = $('sp-pity'); if (n) n.textContent = S.tickets | 0; if (p) p.textContent = `${S.misses}/${S.banner().pity}`; { const k = $('sp-pick'); if (k) k.innerHTML = spPick(); } root().querySelectorAll('.sp-ticket b').forEach(x => x.textContent = S.tickets | 0); };
        spSync();
        { const ou = $('gr-own-ur'); if (ou) ou.textContent = urTickets | 0; }
        if (!pickup) { const ob = $('gr-own')?.querySelector('b'); if (ob) ob.textContent = tickets | 0; }
        if (!r.ok && forcedPullOn && r.reason === 'tickets') { forcedPullOn = false; await markPullDone(); toast('프리미엄 소환권이 부족해 강제 소환을 건너뛰어요.'); return enter(); }   // 막힘 방지
        if (!r.ok && forcedPullOn) root().querySelector('.story-shop')?.classList.remove('gr-forced');   // 다른 오류: 나가기 허용 (다음 접속 때 다시 안내)
        if (!r.ok) { window.VRSummonNpc?.playIdle?.(npcStage); $('gacha-msg').textContent = r.reason === 'tickets' ? '프리미엄 소환권이 부족해요.' : r.reason === 'ur_tickets' ? 'UR 확정권이 없어요.' : r.reason === 'special_tickets' ? '스페셜 소환권이 부족해요.' : r.reason === 'preparing' ? '스페셜 소환은 준비 중이에요.' : r.reason === 'closed' ? '스페셜 소환 기간이 아니에요.' : `뽑기에 실패했어요: ${r.msg || ''}`; root().querySelectorAll('[data-draw]').forEach(drawLabel); return; }
        await castWait;
        if (!keepNpc) window.VRSummonNpc?.setHidden?.(npcStage, true);   // 타로·좌우 전용 구도: 결과가 분리된 영역에 깔리므로 캐릭터는 계속 보임
        const bestG = r.cards.reduce((a, c) => GORDER.indexOf(c.grade) > GORDER.indexOf(a) ? c.grade : a, 'NORMAL');
        root().querySelectorAll('.story-ticket b').forEach(x => x.textContent = tickets);
        const vid = await playSummonFx(bestG);
        const multi = r.cards.length > 1;
        if (!multi) await playBigReveal(r.cards[0]);   // 1회: SR 이상이면 크게 한 번 (10회는 아래에서 한 장씩 차례로)
        if (!$('tk-result')) return;
        const uids0 = newUids(before, r.cards.map(x => x.card_id));
        // 10회: 낮은 등급부터 한 장씩 열림 (N → R → HR → SR → UR → MR/LR). SR 이상 차례엔 크게 먼저 보여 주고, 탭해서 닫으면 그 카드가 뒤집힘. 뒷면: SR 자주 반짝 · UR 이상 금색 반짝 · 나머지 무지
        const gi = g => { const k = GORDER.indexOf(g); return k < 0 ? 0 : k; };
        const rows = r.cards.map((x, i) => ({ x, u: uids0[i] })); if (multi) rows.sort((a, b) => gi(a.x.grade) - gi(b.x.grade));
        const fxOff = localStorage.getItem('vrTcgSkipFx') === '1';
        const backCls = g => gi(g) >= gi('ULTRA RARE') ? ' tkb-ur' : g === 'SUPER RARE' ? ' tkb-sr' : '';
        $('tk-result').innerHTML = rows.map(({ x, u }) => { const c = card(x.card_id);
          const face = `<img src="${IMG}${c.id}.webp" alt="${esc(c.name)}"><span class="story-rar">${RAR[x.grade]}</span><div>${esc(c.name)}</div>`;
          if (!multi) return `<div class="story-tk-card g-${GLOW[x.grade]}" data-pulled="${esc(u || '')}" data-pid="${esc(c.id)}" data-suid="${esc(x.uid || '')}" role="button" tabindex="0">${face}</div>`;
          return `<div class="story-tk-card tk-flip g-${GLOW[x.grade]}" data-pulled="${esc(u || '')}" data-pid="${esc(c.id)}" data-suid="${esc(x.uid || '')}" role="button" tabindex="0"><div class="tk-in"><div class="tk-back${backCls(x.grade)}"></div><div class="tk-front">${face}</div></div></div>`; }).join('');
        window.VRSoulstone?.decorate?.($('tk-result'));   // 최대 EX 중복 → "영혼석 +N" (서버 soulstone_pulls)
        $('tk-result').className = `story-tk-result n${r.cards.length}${multi ? ' tk-seq' : ''}${multi && fxOff ? ' tk-skip' : ''}`;
        if (!multi) {
          playRarityReveal(bestG);
          window.VRPolish?.summon?.(bestG, $('tk-result').children[0], 80, { noScreen: vid });
        } else {
          rows.filter(({ x }) => isBig(x.grade)).forEach(({ x }) => { const i = new Image(); i.src = `${IMG}${x.card_id}.webp`; });   // 큰 카드 그림 미리 받기
          const cardsEl = [...$('tk-result').children], best = gi(bestG);
          let flashed = false, voiceAt = -1, voiceG = -1;
          rows.forEach(({ x }, i) => { if (isBig(x.grade) && voiceId(x) && gi(x.grade) > voiceG) { voiceG = gi(x.grade); voiceAt = i; } });   // 보이스: 큰 카드 중 가장 높은 등급 1명, 그 카드가 크게 뜰 때 한 번
          const items = rows.map(({ x }, i) => {
            const big = isBig(x.grade), c = card(x.card_id) || { id: x.card_id, name: x.card_id, grade: x.grade };
            const top = gi(x.grade) === best && gi(x.grade) >= gi('ULTRA RARE') && !flashed; if (top) flashed = true;
            const pg = gi(x.grade) >= gi('ULTRA RARE') && !top ? 'SUPER RARE' : x.grade;   // 폴리시4: 카드가 열리는 순간 등급별 빛 (UR 이상 화면 섬광은 가장 높은 등급 첫 장만)
            return { el: cardsEl[i], grade: x.grade, big, zoom: big ? cardZoomArgs(x, c, null) : null, voice: i === voiceAt ? c.id : null,
              polish: () => window.VRPolish?.summon?.(pg, cardsEl[i], 300, { noScreen: vid }) };   // 영상 뒤엔 화면 섬광 빼고 카드 빛만
          });
          const okSeq = await revealSequence($('tk-result'), items, fxOff);
          if (!okSeq || !$('tk-result')) return;
        }
        $('gacha-msg').innerHTML = `+${r.cards.length} · <span class="g-text-${GLOW[bestG]}">최고 ${RAR[bestG]}</span>`;
        if (forcedPullOn && r.cards.length === 10) { forcedPullOn = false; await markPullDone();
          const nb = document.createElement('button'); nb.className = 'gr-go gr-forced-next'; nb.id = 'forced-pull-next'; nb.textContent = '챕터1 시작하기';
          nb.onclick = () => beginChapter1(); root().querySelector('.gr-actions')?.replaceChildren(nb); return; }   // 강제 영입 결과: 허브 대신 챕터 1 시작
        root().querySelectorAll('[data-draw]').forEach(drawLabel); spSync(); if (!pickup) { const ob = $('gr-own')?.querySelector('b'); if (ob) ob.textContent = tickets | 0; } { const ou = $('gr-own-ur'); if (ou) ou.textContent = urTickets | 0; }   // 보유 프리미엄 소환권 갱신
        if (!forcedPullOn) resultOn = true;
      });
      return;
    }
    const tick = () => { const od = root().querySelector('.gr-own-daily'); if (od) { if (canDraw()) { if (!od.querySelector('b') || od.querySelector('#gr-own-next')) od.innerHTML = '오늘 일반 소환 <b>가능</b>'; } else if (!$('gr-own-next')) od.innerHTML = '다음 일반 소환까지 <b id="gr-own-next"></b>'; const o = $('gr-own-next'); if (o) o.textContent = hms(msToReset()); } const n = $('gacha-next'); if (!n) return clearInterval(gachaTimer); n.innerHTML = canDraw() ? '' : `<span title="다음 무료 뽑기 (한국 시간 자정)">⏳ ${hms(msToReset())}</span>`; };
    tick(); gachaTimer = setInterval(tick, 1000);
    const go = $('gacha-go'); if (!go) return;
    go.onclick = async () => {
      go.disabled = true; resultOn = false;
      const npcStage = root().querySelector('.gr-stage');
      const tradeOn = !!root().querySelector('.story-shop.gr-tarot-mode .gr-npc, .story-shop.gr-side-mode .gr-npc');
      const castWait = tradeOn ? (window.VRSummonNpc?.playCast?.(npcStage, { hold: true, holdMs: 800, autoReturn: false }) || Promise.resolve()) : Promise.resolve();
      const before = new Set(save.owned.map(o => o.uid));
      const r = await drawOnce();
      if (!r.ok) { if (tradeOn) window.VRSummonNpc?.playIdle?.(npcStage); go.remove(); $('gacha-msg').textContent = r.reason === 'already' ? '오늘은 이미 뽑았어요.' : `뽑기에 실패했어요: ${r.msg || ''}`; tick(); return; }
      const c = card(r.card_id), g = GLOW[r.grade] || 'n';
      go.remove();
      if (tradeOn) { await castWait; if (!$('gacha-front')) return; }   // 거래 테이블 구도: 이혜경이 카드를 건네는 모션 뒤 결과
      root().querySelectorAll('.story-gacha-btn .story-badge, [data-tab="daily"] .story-badge').forEach(x => x.remove());
      const vid = await playSummonFx(r.grade);
      await playBigReveal({ card_id: r.card_id, grade: r.grade });
      if (!$('gacha-front')) return;
      $('gacha-front').innerHTML = `<img src="${IMG}${c.id}.webp" alt="${esc(c.name)}"><span class="story-rar">${RAR[c.grade]}</span><div class="gacha-name">${esc(c.name)}</div>`;
      const el = $('gacha-card'); $('gacha-stage').className = `gacha-stage gr-card g-${g}`;
      el.dataset.pulled = newUids(before, [r.card_id])[0] || ''; el.dataset.pid = c.id; el.dataset.suid = r.uid || '';
      window.VRSoulstone?.decorate?.($('gacha-stage'));   // 최대 EX 중복 → "영혼석 +N"
      requestAnimationFrame(() => el.classList.add('flip'));
      playRarityReveal(r.grade);
      window.VRPolish?.summon?.(r.grade, $('gacha-stage'), 450, { noScreen: vid });   // 폴리시4: 뒤집히는 순간 등급별 빛
      setTimeout(() => setRoomTone(null), 1600);
      setTimeout(() => { const m = $('gacha-msg'); if (tradeOn) window.VRSummonNpc?.playIdle?.(npcStage); if (m) m.innerHTML = `<b class="g-text-${g}">${RAR[c.grade]} · ${esc(c.name)}</b>${r.count > 1 ? ` <span class="story-dup-inline">x${r.count}</span>` : ''}`; tick(); if ($('gacha-card') === el) resultOn = true; }, 900);
    };
  }

  // 허브 추가 섹션 훅 (예: 이벤트 스토리). 함수가 HTML 문자열을 돌려주면 챕터 목록 위에 표시, 빈 문자열이면 아무것도 안 그림
  const HUB_SECTIONS = [];
  function mountButton() {
    const ex = $('story-btn');
    if (ex) { ex.disabled = !window.TCG?.ready; ex.onclick = () => enter('go'); window.addEventListener('tcg:ready', () => { ex.disabled = false; }); }
    const hb = $('story-hub-btn');
    if (hb && !hb.dataset.bound) {
      hb.dataset.bound = '1';
      const go = e => { e.stopPropagation(); e.preventDefault(); if (window.TCG?.ready) enter('hub'); };   // 'hub' = 챕터 목록 (챕터 0 중이면 바로 시작 대신 안내)
      hb.addEventListener('click', go); hb.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    }
    if (ex) return;   // 메인 4버튼(index.html)
    const start = $('start-btn'); if (!start || $('story-btn')) return;
    const b = document.createElement('button'); b.id = 'story-btn'; b.type = 'button'; b.className = 'main-banner banner-story'; b.title = '스토리 모드 · 캐릭터별 챕터 · 카드 수집';
    b.innerHTML = '<img src="img/ui/main/banner_story.webp" srcset="img/ui/main/banner_story_600.webp 600w, img/ui/main/banner_story.webp 1200w" sizes="(max-width: 520px) 92vw, 460px" alt="" class="main-banner-img" width="1200" height="360" decoding="async"><span class="main-banner-text"><b class="main-banner-title">스토리 모드</b></span>';
    b.disabled = !window.TCG?.ready; b.onclick = enter; start.after(b);
    window.addEventListener('tcg:ready', () => { b.disabled = false; });
  }
  mountButton();
  const openGacha = renderShop;
  /** 마이페이지용 요약 (화면 없이 데이터만). 반환 { ok, serverMode, owned:[{uid,id,name,grade,level,ex,power,locked,leader}], leaderUid, deckUids, tickets, chapters:[{id,title,done,total}] } */
  async function summary() {
    if (!user()) return { ok: false, reason: 'login' };
    await load(); if (!save) return { ok: false, reason: 'load' };
    await checkChapters();
    let tk = null; try { const r = await syncTickets(); tk = r?.tickets ?? tickets; } catch {}
    const inst = deckInstances(), byUid = new Map(save.owned.map(o => [o.uid, o]));
    let deck = []; try { deck = JSON.parse(pickKeyRead('story') || '[]').filter(u => byUid.has(u)); } catch {}
    if (!deck.length) deck = inst.slice().sort((a, b) => (b.uid === save.leader) - (a.uid === save.leader) || (shown(b)?.power || 0) - (shown(a)?.power || 0)).slice(0, MAX_PICK()).map(o => o.uid);
    const lead = leaderUidNow();
    const view = o => { const b = shown(o) || {}; return { uid: o.uid, id: o.id, name: b.name || card(o.id)?.name || o.id, grade: b.grade || card(o.id)?.grade, level: o.level | 0, ex: o.ex | 0, power: b.power || 0, locked: isLocked(o), fav: isFav(o), leader: uidEq(o.uid, lead) }; };
    return {
      ok: true, serverMode, leaderUid: lead, deckUids: deck, tickets: tk, decks: decksOf().map((d, i) => ({ name: deckName(d, i), uids: (d?.uids || []).filter(u => byUid.has(u)) })),
      owned: save.owned.map(view), uniq: inst.length,
      chapters: D.chapters.map((base, i) => {
        const ch = chapterFor(base), done = (save.cleared?.[base.id] || []).filter(no => ch.phases.some(p => p.no === no)).length, open = chapterOpen(i);
        let lockWhy = '';
        if (!open) lockWhy = (i && D.chapters[i - 1] && !chapterDone(D.chapters[i - 1])) ? '이전 챕터를 클리어하면 열려요' : (chLvLock(base) ? `Lv ${chNeedLv(base)}이 되면 열려요` : '아직 열리지 않은 챕터예요');
        return { i, id: base.id, title: base.title, subtitle: ch.subtitle || base.subtitle || base.title, done, total: ch.phases.length, open, lockWhy, bg: bgKey(base), variant: base.byStarter ? (save?.starter || null) : routeOf(base) };
      }),
      current: (() => { try { const i = hubCurIdx(), base = D.chapters[i], ch = chapterFor(base), nx = nextPlay(), n = clearedOf(ch).length, cv = chCover(base);
        return { i, id: base.id, bg: bgKey(base), title: base.title, subtitle: ch.subtitle || base.title, phase: nx && nx.i === i ? nx.ph.no : null, boss: nx && nx.i === i && nx.ph.type === 'boss', done: n, total: ch.phases.length, cover: coverId(cv) ? `${IMG}${coverId(cv)}.webp` : null, variant: base.byStarter ? (save?.starter || null) : routeOf(base) }; } catch { return null; } })(),
    };
  }
  /** 다른 모드(퀘스트)용 내부 도구 */
  const api = {
    load: async () => { if (!user()) return false; await load(); return !!save; }, get save() { return save; }, user, show, home, popup, toast, bgm, tile, esc, IMG, card,
    pickDeck: (enemies, onGo, onCancel, note, party, extra) => pickDeck({}, party ? { party } : {}, enemies, { onGo, onCancel, note, ...(extra || {}) }),   // extra.noLend: 대여 카드 빼기 (소탕)
    instances: () => deckInstances(),
    gearReady: () => gearReady(),
    statsOf: o => { const b = o && boosted(o); return b && { ...b, cap: lvCap(o), maxEx: maxEx(o) }; },   // 거래소 글 상세: 남의 카드(장비 빼고 기본·레벨·EX)
    battleCards: (list, mode = 'tower') => list.slice(0, MAX_PICK()).map(o => gearOn({ ...boosted(o), uid: o.uid }, mode)).filter(x => x.id),
    leaderFor: me => { const lo = me.find(c => c.uid === save.leader), le = lo && leaderEff(lo.id); return le ? { ...le, uid: lo.uid } : undefined; },
    ownedCount: () => deckInstances().length, syncTickets,
    /** 마지막으로 고른 출전 카드 (없으면 빈 배열). 보유 카드가 출전 수 이하면 전부 */
    lastDeck: (mode = 'tower') => { const all = deckInstances(); if (all.length <= MAX_PICK()) return all; let last = []; try { last = JSON.parse(pickKeyRead(mode) || '[]'); } catch {} const by = new Map(all.map(o => [o.uid, o])); return last.map(u => by.get(u)).filter(Boolean).slice(0, MAX_PICK()); },
  };
  const openPage = async (fn, quiet) => { if ((await enter(quiet ? 'quiet' : undefined)) === 'gate') return; if (save?.starter) fn(); };   // 오프닝·챕터 0·강제 영입·캐릭터 고르기 중이면 그 화면 유지 (위에 다른 화면 덮지 않음)
  // 하단 소환 탭. enter()는 챕터 0이 안 끝났으면 autoCh0(사냥)을 quiet 보다 먼저 연다. 소환은 그 사냥 화면을 타면 안 되고 뽑기로 바로 간다.
  async function openSummon(kind) {
    if (kind === 'sigil' || kind === 'card') summonKind = kind;
    if (!user()) {
      popup(`<div class="text-xl font-black mb-2">🎴 카드 소환</div>
        <button id="story-login" class="w-full py-3 rounded-xl bg-amber-400 text-black font-bold">${ic('login', { alt: '' })} 로그인</button><button data-close-pop class="w-full mt-2 py-2 rounded-xl bg-white/10">닫기</button>`);
      $('story-login').onclick = () => window.VRCloud?.login?.();
      return;
    }
    if (!window.TCG?.ready) return;
    await load();
    if (!save) return;
    if (serverMode) { try { await window.VRGear?.load?.(); } catch {} }
    await checkChapters(); curCh = null; tickets = null;
    if (pullPending()) return forcedPull();   // 챕터 0 클리어 보상 10연차는 뽑기 화면 자체
    renderShop();
  }
  // 보유 카드·덱은 챕터 0 이어하기(autoCh0)를 타면 안 됨. enter()는 ch0이 안 끝났으면 사냥 같은 다음 페이즈를 바로 연다.
  async function openRoster(fn) {
    if (!user()) {
      popup(`<div class="text-xl font-black mb-2">보유 카드</div>
        <button id="story-login" class="w-full py-3 rounded-xl bg-amber-400 text-black font-bold">${ic('login', { alt: '' })} 로그인</button><button data-close-pop class="w-full mt-2 py-2 rounded-xl bg-white/10">닫기</button>`);
      $('story-login').onclick = () => window.VRCloud?.login?.();
      return;
    }
    if (!window.TCG?.ready) return;
    await load();
    if (!save) return;
    if (serverMode) { try { await window.VRGear?.load?.(); } catch {} }
    fn();
  }
  /** 조직 대여 등록용: 내 카드 목록 (카드마다 1장) */
  async function lendCards() { if (!user()) return []; if (!save) await load(); return (save ? deckInstances() : []).map(o => ({ uid: o.uid, id: o.id, name: card(o.id)?.name || o.id, level: o.level | 0, grade: card(o.id)?.grade, _i: save.owned.indexOf(o) })); }
  /** 다른 창(조직 대여)용 정렬 탭: 상태 st = { k, desc } 를 따로 들고 (스토리 저장 정렬은 안 바꿈) */
  const sortTool = {
    bar: st => { const k0 = cardSort; cardSort = st; try { return sortBar(); } finally { cardSort = k0; } },
    sort: (list, st) => { const k0 = cardSort; cardSort = st; try { return sortInst(list); } finally { cardSort = k0; } },
    next: (st, k) => st.k === k ? { k, desc: !st.desc } : { k, desc: true },
  };
  window.VRStory = { hubSections: HUB_SECTIONS, play: () => enter('go'), canDraw: () => canDraw(), trainCard, canMergeUid, sortTool, skBadge, lendCards, reloadLend: () => loadLend(true), partyOf, pickDeck, openMap: i => openPage(() => renderMap(i), true), /* quiet: 로비 바로가기는 허브를 건너뛰고, renderMap이 잠긴 챕터는 열린 챕터로 되돌림 */ playCurrent, goContinue, openCards: from => openRoster(() => { rosterFrom = from === 'mypage' ? 'mypage' : null; renderCards(); }), openDecks: from => openRoster(() => { rosterFrom = from === 'mypage' ? 'mypage' : null; renderDecks(); }), openShop: kind => openSummon(kind), api, bgm, BGM, endingVideo, videoOf, conditionsOf, battleRules, summary, enter, openGacha, renderHub, renderShop, drawOnce, kstDay, chapterArt, get save() { return save; }, renderMap, renderCards, openStats, renderSelect, playLines };
})();
