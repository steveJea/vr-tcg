// ===== 퀘스트 모드: 시련의 탑 =====
// 스토리 보유 카드 5장으로 층마다 적 5장(data/quest.json + js/quest-gen.js, 층 번호 시드로 고정)과 싸움.
// 진영 없음: 적 카드를 모두 쓰러뜨리면 승리 · 내 카드 전멸 또는 40턴 초과면 패배. 재도전 무제한.
// 진행·보상은 서버(supabase/tower_v2.sql: tower_status / tower_start / tower_complete / tower_sweep_*, p_tower='normal'). 첫 클리어만 보상 (10층마다 프리미엄 소환권 5, 50층마다 10)
// 하루 30층(소탕 포함, KST 자정 초기화)·유저 레벨 5 이상. tower_v2 리셋 후 1층부터 첫 클리어 보상 다시
// 확장 훅: 층 rewards(골드 등), 층 enemies/boss 고정, stamina(도전 비용) — QUEST_HOOKS
(() => {
  const $ = id => document.getElementById(id);
  const A = () => window.VRStory?.api;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SHORT = { 'NORMAL': 'N', 'RARE': 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR' };
  const IMG = '/img/bt_img/';
  const SW = () => window.VRIcon?.icon('sweep', { alt: '소탕' }) || '⚡';
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  /** 확장 훅: canChallenge(floor) → { ok, reason } (스태미나 등), onReward(reward) */
  const QUEST_HOOKS = { canChallenge: () => ({ ok: true }), onReward: () => {} };
  let cfg = null, status = null, sel = null;
  const genCache = new Map();

  const M = () => window.__QUEST_MOCK;
  // 탑 v2 (supabase/tower_v2.sql): tower_* RPC + p_tower. 서버에 아직 없으면 예전 quest_* 로 (legacy)
  let TOWER = 'normal', legacy = false, hub = null;   // hub = tower_status 전체 응답
  // 탑 6종 (허브). 속성 탑: 적 = 그 속성 카드·NPC (시드 탑+층, 중복 가능, Lv = 시련의 탑 공식 + 10), 내 출전도 그 속성만
  const TOWERS = [
    { id: 'normal', name: '시련의 탑', ready: true }, { id: 'wind', name: '바람의 계곡', cls: 'WIND', ready: true }, { id: 'ice', name: '얼음의 숲', cls: 'ICE', ready: true },
    { id: 'fire', name: '불의 절벽', cls: 'FIRE', ready: true }, { id: 'light', name: '빛의 섬', cls: 'LIGHT', ready: true }, { id: 'dark', name: '어둠의 늪', cls: 'DARK', ready: true }];
  const EL = { WIND: '🍃 바람', ICE: '❄️ 얼음', FIRE: '🔥 불', LIGHT: '☀️ 빛', DARK: '🌑 어둠' };
  const tCls = () => TOWERS.find(t => t.id === TOWER)?.cls || null;
  const DOW = ['', '월', '화', '수', '목', '금', '토', '일'];
  const tName = () => TOWERS.find(t => t.id === TOWER)?.name || '시련의 탑';
  const NEW = { quest_status: 'tower_status', quest_start: 'tower_start', quest_complete: 'tower_complete', quest_sweep_start: 'tower_sweep_start', quest_sweep_complete: 'tower_sweep_complete', quest_sweep_info: 'tower_sweep_info' };
  async function trpc(name, args = {}) {
    if (M()?.rpc && !M().tower) legacy = true;   // 예전 목업(quest_* 만 응답)
    if (!legacy) {
      try { const d = await rpc(NEW[name], name === 'quest_status' ? {} : { p_tower: TOWER, ...args }); if (name === 'quest_status') { hub = d; return { ...(d?.towers?.[TOWER] || {}), level: d?.level }; } return d; }
      catch (e) { if (!/tower_|function|schema cache/.test(String(e?.message || ''))) throw e; legacy = true; }
    }
    return rpc(name, Object.keys(args).length ? args : undefined);
  }
  const ERR = m => /서버가 다시 계산|확인해 주세요|확인하지 못했어요/.test(m) ? m : /bag full/.test(m) ? '🎒 장비 가방이 꽉 찼어요. 가방을 정리하거나 칸을 늘린 뒤 도전해 주세요' : /daily limit/.test(m) ? `오늘 도전 가능한 층을 다 썼어요 (하루 ${status?.daily ?? 30}층, 한국 시간 자정에 초기화)` : /level too low/.test(m) ? `유저 레벨 ${status?.min_level ?? 5} 이상부터 도전할 수 있어요` : /closed today/.test(m) ? '오늘은 열리지 않는 탑이에요' : /direct replay required/.test(m) ? '전투 결과를 서버가 확인하지 못했어요. 다시 도전해 주세요.' : null;
  async function rpc(name, args) {
    if (M()?.rpc) return M().rpc(name, args);
    const sb = window.VRCloud?.sb; if (!sb) throw new Error('서버에 연결할 수 없어요');
    const { data, error } = await sb.rpc(name, args); if (error) throw error; return data;
  }
  async function loadCfg() { if (!cfg) cfg = await (await fetch('data/quest.json')).json(); return cfg; }
  const floorOf = n => cfg.floors[n - 1];
  // ===== 10층마다 보스 층: 고정 보스 카드(진영 칸) + 부하 5명, 진영 HP 0 = 승리 =====
  // 탑별 50층 단위 7단계 보스 카드 id (1~50, 51~100, … 301~350). 바꾸려면 여기만 고치면 됨
  const TOWER_BOSS = {
    normal: ['10439', '10331', '10324', '10358', '10062', '10060', '10311'],   // 하지은 · 임혜리 · 임예리 · 정석윤 · 김신현 · 김성진 · 이지영
    wind:   ['10392', '10399', '10465', '10439', '10440', '10358', '10358'],   // 주예린 · 진하린 · 황예영 · 하지은 · 하지혜 · 정석윤 ×2
    ice:    ['10024', '10317', '10255', '10341', '10045', '10322', '10359'],   // 고세린 · 이혜경 · 오설화 · 장초롱 · 금어진 · 임규리 · 정아람
    fire:   ['10118', '10117', '10189', '10051', '10435', '10323', '10058'],   // 민홍기 · 민지은 · 선우민철 · 김기림 · 하승진 · 임나리 · 김백중
    light:  ['10108', '10127', '10127', '10176', '10176', '10331', '10331'],   // 문유선 · 박인영 ×2 · 서성민 ×2 · 임혜리 ×2
    dark:   ['10415', '10054', '10325', '10304', '10324', '10291', '10326'],   // 최윤희 · 김동욱 · 임유리 · 이성호 · 임예리 · [각성]윤진아 · [각성]임유리
  };
  const isBossFloor = n => n % 10 === 0;
  // 배경: 탑마다 50층 구간 그림 img/tower/bg/{탑id}_t{구간}.webp (시련의 탑 normal = t1~t7). 파일이 없으면 밑에 깔린 공용 t{구간}이 보임 (css/story.css .q-tier-*)
  const tierOf = n => Math.min(7, Math.max(1, Math.ceil(n / 50)));
  /** 보스 진영 HP: 10층 500 → 10층마다 +50 (350층 2200) */
  const towerBossHp = n => 500 + 50 * (n / 10 - 1);
  function towerBoss(n, L) {
    const ids = TOWER_BOSS[TOWER] || TOWER_BOSS.normal, id = ids[tierOf(n) - 1];
    const c = window.TCG?.cardById?.(id); if (!c) return null;
    return window.VRQuestGen.leveled(c, L + 5);   // 부하보다 5레벨 위
  }
  /** 보스 층 부하 5명: 보스 인연 조합 멤버 → 보스와 같은 속성 카드 우선, 50층마다 1명씩 한 등급 위 (층 시드 고정) */
  function bossMinions(n, boss, g) {
    const G = window.VRQuestGen, O = G.ORDER, pool = window.TCG?.POOL || [], r = G.rngOf((n * 7919 + 13) >>> 0);
    const L = g.level || g.leader?.qLevel || 1, gi = Math.max(0, O.indexOf(g.grade || floorOf(n).grade));
    const used = new Set([String(boss.id)]), out = [];
    const take = (c, up) => { if (!c || used.has(String(c.id))) return false; used.add(String(c.id)); out.push(G.leveled(c, L)); return true; };
    const from = (gr, sameCls) => pool.filter(c => !used.has(String(c.id)) && O.indexOf(c.grade) === gr && (!sameCls || c.class === boss.class));
    const pickOne = gr => { for (const same of tCls() ? [true] : [true, false]) { const l = from(gr, same); if (l.length) return l[Math.floor(r() * l.length)]; } return null; };
    const ups = Math.min(5, Math.floor(n / 50));
    for (let i = 0; i < ups; i++) take(pickOne(Math.min(O.length - 2, gi + 1)) || pickOne(gi));
    const combo = (window.TCG?.combos?.() || []).find(cb => cb.cards.map(String).includes(String(boss.id)));
    for (const id of combo?.cards || []) { if (out.length >= 5) break; const c = pool.find(x => String(x.id) === String(id)); if (c && O.indexOf(c.grade) <= gi + 1) take(c); }
    const keep = g.enemies.filter(c => !used.has(String(c.id)));
    while (out.length < 5) { const c = pickOne(gi) || keep.shift(); if (!c) break; if (!take(c)) continue; }
    return out.slice(0, 5);
  }
  function enemiesOf(n) {
    const key = TOWER + ':' + n; if (genCache.has(key)) return genCache.get(key);
    const cls = tCls(), G = window.VRQuestGen;
    const g = cls ? G.generateAttr(cfg, floorOf(n), window.TCG?.POOL || [], { tower: TOWER, cls, npc: window.TCG?.NPC || [], levelOffset: 10 })
                  : G.generate(cfg, floorOf(n), window.TCG?.POOL || [], window.TCG?.combos?.() || []);
    if (isBossFloor(n) && g.enemies.length) {
      const b = towerBoss(n, g.level || g.leader?.qLevel || 1);
      if (b) { g.bossCard = b; const m = bossMinions(n, b, g); g.enemies = [b, ...(m.length === 5 ? m : g.enemies)]; }   // 보스(진영 칸) + 부하 5명
    }
    genCache.set(key, g); return g;
  }
  const rewardOf = n => { const r = window.VRQuestGen.rewardOf(cfg, floorOf(n)); return tCls() ? null : r; };   // 속성 탑: 프리미엄 소환권 없음 (골드·피·조각은 서버 재화)
  const rewardTxt = r => r ? [r.tickets ? `🎟️ 프리미엄 소환권 ${r.tickets}` : '', r.gold ? `🪙 골드 ${fmt(r.gold)}` : ''].filter(Boolean).join(' · ') : '';
  const best = () => status?.best_floor | 0;
  const maxF = () => Math.min(cfg.floors.length, status?.max_floor || cfg.floors.length);
  const unlocked = n => n <= Math.min(best() + 1, maxF());

  // ----- 페이지 시스템: 탑 화면(#story-screen)을 페이지 몸통으로 옮김. 전투 중엔 페이지가 숨고(css), 끝나면 결과 화면으로 다시 보임 -----
  let view = null, ssHome = null;   // view: hub | tower | result
  const inPage = () => window.VRPages?.current === 'quest';
  const goHome = () => inPage() ? window.VRPages.back() : A().home();
  if (window.VRPages) window.VRPages.register('quest', {
    title: '🗼 시련의 탑',
    render: body => { const ss = $('story-screen'); if (!ss) return; if (!ssHome) ssHome = { p: ss.parentNode, n: ss.nextSibling }; body.classList.add('vr-quest-body'); body.appendChild(ss); },
    leave: body => { body?.classList.remove('vr-quest-body'); const ss = $('story-screen'); if (ss && ssHome) { ssHome.p.insertBefore(ss, ssHome.n?.parentNode === ssHome.p ? ssHome.n : null); ssHome = null; } view = null; cancelBattleWait(); if (window.VRPages?.inStack?.('quest')) return;   // 출전 고르기 등 위 페이지가 덮은 것뿐이면 탑은 아직 열린 것 → 로비·메인 BGM 으로 가지 않음
      if (!ss?.classList.contains('hidden')) A()?.home(); },
    onBack: () => { if (view === 'result') { render(); return true; } if (view === 'tower' && hub?.towers && !legacy) { backToHub(); return true; } return false; },
  });
  const enterPage = () => { try { if (window.VRPages && !inPage()) window.VRPages.open('quest'); } catch (e) { console.error('[quest] page', e); } };

  async function open() {
    if (window.VRUnlocks && !window.VRUnlocks.guard('tower')) return;
    const api = A();
    if (!api || !window.TCG?.ready) return;
    if (!api.user()) {
      const p = api.popup(`<div class="text-xl font-black mb-2">🗼 시련의 탑</div><div class="text-sm text-zinc-300 mb-4">🔑 로그인 필요</div>
        <button id="quest-login" class="w-full py-3 rounded-xl bg-amber-400 text-black font-bold">로그인</button><button data-close-pop class="w-full mt-2 py-2 rounded-xl bg-zinc-700">닫기</button>`);
      $('quest-login').onclick = () => { p.close(true); window.VRCloud?.login?.(); };
      return;
    }
    await api.load(); await loadCfg();
    if (!api.ownedCount()) { api.popup(`<div class="text-lg font-black mb-2">🗼 시련의 탑</div><div class="text-sm text-zinc-300 mb-4">보유 카드가 없어요. 스토리 모드에서 먼저 카드를 골라 주세요.</div><button data-close-pop class="w-full py-2 rounded-xl bg-zinc-700">닫기</button>`); return; }
    try { status = await trpc('quest_status'); }
    catch (e) { status = null; api.popup(`<div class="text-lg font-black mb-2">🗼 시련의 탑</div><div class="text-sm text-zinc-300 mb-4">${/quest_status|function/.test(e?.message || '') ? '🔒 탑 준비 중' : '진행 상황을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'}</div><button data-close-pop class="w-full py-2 rounded-xl bg-zinc-700">닫기</button>`); return; }
    enterPage();   // 실패하면 예전처럼 전체 화면
    if (legacy || !hub?.towers) { TOWER = 'normal'; sel = Math.min(best() + 1, maxF()); return render(); }
    renderHub();
  }
  /** 잠김 이유: 준비중 · 유저 레벨 · 요일 (KST). 없으면 null */
  function lockOf(t) {
    const s = hub?.towers?.[t.id]; if (!s) return '준비중';
    const why = [];
    // need() 가 표에 없으면 Infinity 를 돌려 준다. Infinity 는 참이라 || 가 min_level 로 안 떨어진다.
    const req = window.VRUnlocks?.need?.(t.id === 'normal' ? 'tower' : 'tower_' + t.id);
    const needLv = Number.isFinite(req) ? req : s.min_level;
    if ((hub?.level || 1) < needLv) return `Lv${needLv}`;
    if (!s.open_today) why.push(`${(s.days || []).map(d => DOW[d]).join('·')} 오픈`);
    if (!t.ready) why.unshift('준비중');
    return why.length ? why.join(' · ') : null;
  }
  function renderHub() { cancelBattleWait();
    const api = A();
    const cards = TOWERS.map(t => { const s = hub?.towers?.[t.id] || {}, lock = lockOf(t), full = !lock && (s.today | 0) >= (s.daily | 0);
      return `<button class="th-card ${lock ? 'locked' : ''} ${full ? 'full' : ''}" data-tower="${t.id}" style="background-image:url('img/tower/${t.id}.webp')">
        <div class="th-shade"></div>
        ${lock ? `<div class="th-lock"><span>🔒</span>${lock.split(' · ').map((x, i) => i ? `<small>${esc(x)}</small>` : `<b>${esc(x)}</b>`).join('')}</div>` : ''}
        <div class="th-info"><div class="th-name">${esc(t.name)}</div>
          <div class="th-meta"><span title="최고 층">🏔 ${s.best_floor | 0}층</span><span title="오늘 이긴 층 / 하루 제한">오늘 ${s.today | 0}/${s.daily | 0}</span></div></div></button>`; }).join('');
    api.show(`<div class="story-top"><button class="story-back" id="q-home">← 처음으로</button><div class="story-top-title">🗼 탑</div><span class="th-lv">Lv.${hub?.level | 0}</span></div>
      <div class="th-grid">${cards}</div><div class="th-foot">⏱ 남은 시간 ${(() => { const ms = 86400e3 - ((Date.now() + 9 * 3600e3) % 86400e3); const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 6e4); return h + ':' + String(m).padStart(2, '0'); })()}</div>`, 'tower');
    $('q-home').onclick = goHome; view = 'hub';
    document.querySelectorAll('.th-card').forEach(b => b.onclick = () => enterTower(b.dataset.tower));
  }
  async function enterTower(id) {
    const api = A(), t = TOWERS.find(x => x.id === id), lock = t && lockOf(t);
    if (!t) return;
    if (lock) { api.toast(/준비중/.test(lock) ? `${t.name}은(는) 준비 중이에요` : `${t.name}: ${lock}${/Lv\./.test(lock) ? ` (지금 Lv.${hub?.level | 0})` : ''}${/오픈/.test(lock) ? ' (한국 시간)' : ''}`); return; }
    TOWER = id; genCache.clear();
    status = { ...(hub.towers[id] || {}), level: hub.level };
    sel = Math.min(best() + 1, maxF()); render();
  }
  async function backToHub() { try { status = await trpc('quest_status'); } catch {} renderHub(); }

  function enemyTile(c, lead) {
    return `<div class="q-enemy rar-${SHORT[c.grade]}" title="${esc(c.name)}"><img src="${cardThumb(c.id)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="q-rar">${SHORT[c.grade]}</span>${lead ? '<span class="q-lead">👑</span>' : ''}<span class="q-lv">Lv.${c.qLevel}</span></div>`;
  }
  function render() { cancelBattleWait();
    if (sel == null) sel = Math.min(best() + 1, maxF());
    const api = A(), n = sel, f = floorOf(n), g = enemiesOf(n), rw = rewardOf(n), cleared = n <= best(), unpaid = (status?.unpaid_floors || []).includes(n), open_ = unlocked(n);
    const dailyOut = !!status?.daily && (status.today | 0) >= status.daily, canGo = open_ && !dailyOut;
    const top = Math.min(best() + 10, maxF()), lo = 1;
    const panel = `<div class="q-cur" id="q-cur-top"><div class="q-fl">${n}<small>층</small>${isBossFloor(n) ? '<span class="q-fl-boss">👑 BOSS</span>' : ''}</div>
        <div class="q-enemies${g.bossCard ? ' boss' : ''}" id="q-enemies">${g.enemies.map((c, i) => enemyTile(c, i === 0)).join('')}</div>
        ${rw ? `<div class="q-reward">${cleared && !unpaid ? `<span class="got">✔ 첫 클리어 보상 받음 (${rewardTxt(rw)})</span>` : `${unpaid ? '미지급 · 다시 클리어하면 정산해요. ' : ''}🎁 첫 클리어 보상: <b>${rewardTxt(rw)}</b>`}</div>` : ''}
        ${unpaid && !rw ? '<div class="q-reward">미지급 · 다시 클리어하면 첫 보상을 정산해요.</div>' : ''}
        <button class="story-btn q-go" id="q-go" ${canGo ? '' : 'disabled'}>${cleared ? '다시 도전' : '도전'} (${n}층)</button>
        ${sweepBtn()}</div>`;
    const rows = [];
    for (let k = top; k >= lo; k--) {
      const r = rewardOf(k), st = k <= best() ? 'done' : unlocked(k) ? 'next' : 'lock', e = enemiesOf(k), face = e.bossCard || e.leader || e.enemies[0];
      rows.push(`<button class="q-row ${st} ${isBossFloor(k) ? 'boss' : ''} ${k === n ? 'on' : ''}" data-floor="${k}"><span class="q-win"></span>${face ? `<img class="q-face" src="${cardThumb(face.id)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="q-face"></span>'}<span class="q-no">${k}층${isBossFloor(k) ? ' 👑' : ''}</span>${r ? `<span class="q-rw">${r.tickets ? `🎟️${r.tickets}` : ''}${r.gold ? '🪙' : ''}</span>` : '<span class="q-rw"></span>'}<span class="q-st">${st === 'next' ? '▶' : st === 'done' ? ((status?.unpaid_floors || []).includes(k) ? '미지급' : '✔') : '🔒'}</span></button>`);
      if (k === n) rows.push(panel);
    }
    api.show(`<div class="q-tower q-tier-${tierOf(n)}"${TOWER !== 'normal' && /^[a-z]+$/.test(TOWER) ? ` style="--q-own:url('${new URL(`img/tower/bg/${TOWER}_t${tierOf(n)}.webp`, location.href).href}')"` : ''}><div class="story-top"><button class="story-back" id="q-home">${hub?.towers && !legacy ? '← 탑 목록' : '← 처음으로'}</button><div class="story-top-title">🗼 ${esc(tName())}</div><span></span></div>
      <div class="q-wrap"><div class="q-spire"></div><div class="q-list" id="q-list">${rows.join('')}</div><div class="q-base"></div></div></div>`, 'tower');
    $('q-home').onclick = () => hub?.towers && !legacy ? backToHub() : goHome(); view = 'tower';
    $('q-go').onclick = () => { if (canGo) challenge(n); };
    const sw = $('q-sweep'); if (sw) sw.onclick = () => sweep();
    $('q-list').querySelectorAll('[data-floor]').forEach(b => b.onclick = () => { sel = +b.dataset.floor; render(); });
    const on = $('q-list').querySelector('.q-row.on'); if (on) on.scrollIntoView({ block: 'center' });
  }

  /** 속성 탑 출전 제한: 그 속성 카드만 */
  const party = () => tCls() ? { onlyClass: tCls() } : null;
  const myCls = () => { const api = A(), c = tCls(); return (api.instances?.() || []).filter(o => !c || api.card(o.id)?.class === c); };
  function deckOk() {
    const c = tCls(); if (!c) return true;
    const n = myCls().length;
    if (!n) { A().popup(`<div class="text-lg font-black mb-2">${EL[c]} 속성 카드 필요</div><button data-close-pop class="w-full py-2 rounded-xl bg-zinc-700">닫기</button>`); return false; }
    if (n <= 5) A().toast(`${EL[c]} 속성 카드 ${n}장이 모두 출전해요 (${esc(tName())}은 ${EL[c]} 속성만)`);
    return true;
  }
  function challenge(n) {
    const api = A(), g = enemiesOf(n);
    if (!unlocked(n)) return;
    const can = QUEST_HOOKS.canChallenge(n); if (!can.ok) { api.toast(can.reason || '지금은 도전할 수 없어요'); return; }
    if (!deckOk()) return;
    api.pickDeck(g.enemies, list => battle(n, list), () => render(), `🗼 ${esc(tName())} ${n}층 · ${g.bossCard ? `👑 보스 ${esc(g.bossCard.name)} + 부하 5장 (진영 HP ${fmt(towerBossHp(n))})` : `적 5장 (리더 ${window.VRIcon?.icon('power', { alt: '전투력' }) || '⚡'} ${fmt(g.leader?.power)})`}${tCls() ? `<br><b class="text-amber-300">${EL[tCls()]} 속성 카드만 출전할 수 있어요</b>` : ''}`, party(), { mode: 'tower' });
  }
// AUTO·X2 로 빨리 끝나도 서버 최소 전투 시간(_quest_min_secs 5초)을 채운 뒤 기록 → 'too fast' 방지. 서버 검사는 그대로
  const MIN_BATTLE_MS = 5600; let startedAt = 0, towerSession = null;
  function clearTowerPane() {
    const s = $('story-screen');
    if (s) s.innerHTML = '<div class="text-center py-10 text-zinc-400">전투를 준비하고 있어요.</div>';
  }
  // 탑 화면을 바로 숨기면, 전투 화면(#game)이 뜨기 전(장비 불러오기·점검 확인을 기다리는 동안) #vr-page 가 숨겨져 뒤의 메인 화면이 잠깐 보였다 (보스 층 포함 모든 층).
  // 그래서 전투 화면이 실제로 보일 때 탑 화면을 숨긴다. 그동안은 '전투를 준비하고 있어요.' 화면이 그대로 덮고 있는다.
  let battleMo = null;
  const cancelBattleWait = () => { battleMo?.disconnect(); battleMo = null; };
  function hideTowerWhenBattleShown() {
    cancelBattleWait();
    const ss = $('story-screen'), g = $('game');
    if (!ss) return;
    if (!g || typeof MutationObserver !== 'function') { ss.classList.add('hidden'); return; }
    if (!g.classList.contains('hidden')) { ss.classList.add('hidden'); return; }
    battleMo = new MutationObserver(() => { if (!g.classList.contains('hidden')) { cancelBattleWait(); ss.classList.add('hidden'); } });
    battleMo.observe(g, { attributes: true, attributeFilter: ['class'] });
  }
  async function battle(n, list) {
    const api = A(), g = enemiesOf(n);
    clearTowerPane();
    try { towerSession = M() ? null : await window.VRBattleSession.start('tower', `${TOWER}:${n}`, list.map(o => o.uid)); if (M()) await trpc('quest_start', { p_floor: n }); }
    catch (e) { const m = String(e?.message || ''); api.toast(ERR(m) || (/locked/.test(m) ? '아직 열리지 않은 층이에요' : `⚠️ 시작 실패: ${m}`)); return render(); }
    startedAt = Date.now();
    hideTowerWhenBattleShown(); api.bgm(n === cfg.floors.length ? 'crisis' : n % 10 === 0 ? 'boss' : 'tower');  // 최상층(350) = crisis
    await api.gearReady?.();
    const me = api.battleCards(list);
    const B = g.bossCard;
    window.TCG.startStory({ me, ai: g.enemies.map(c => ({ ...c })), leader: api.leaderFor(me), win: B ? 'ko' : 'wipe', bgKey: B ? 'tower_boss' : 'tower', aiHp: B ? towerBossHp(n) : undefined, bossId: B ? String(B.id) : undefined, heroGuard: B ? 5 : undefined, aiName: `${n}층`, quest: true, seed: towerSession?.seed,
      dailyMode: 'tower', onEnd: (win, reason, st) => result(n, win, reason, st) });
    api.toast(B ? `👑 ${n}층 보스 ${B.name}: 적 진영을 무너뜨리세요!` : `🗼 ${n}층: 적 카드 5장을 모두 쓰러뜨리세요!`);
  }
  async function result(n, win, reason, st = {}) { cancelBattleWait();
    const api = A(); view = 'result';
    if (!win) {
      if (towerSession) { try { await window.VRBattleSession.finish(towerSession, window.VRBattleSession.report(false, reason, st)); } catch (e) { api.toast(`⚠️ 패배 기록 저장 실패: ${e?.message || e}`); } }
      api.show(`<div class="text-center py-10"><div class="story-chapter-big text-red-400">DEFEAT</div><div class="text-zinc-300 mt-2">${n}층 · ${reason === 'giveup' ? '도전을 포기했어요.' : reason === 'timeout' ? `${cfg.maxTurns || 40}턴 안에 적을 모두 쓰러뜨리지 못했어요.` : '내 카드가 모두 쓰러졌어요.'}</div>
        <div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="q-retry">다시 도전</button><button class="story-back" id="q-back">탑으로</button></div></div>`, 'tower');
      $('q-retry').onclick = () => { clearTowerPane(); challenge(n); }; $('q-back').onclick = render; return;
    }
    { const wait = startedAt + MIN_BATTLE_MS - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); }
    let res;
    try { res = M() ? await trpc('quest_complete', { p_floor: n, p_stats: { turns: Math.max(1, Math.min(40, st.turns | 0 || 1)) } }) : await window.VRBattleSession.finish(towerSession, window.VRBattleSession.report(win, reason, st)); }
    catch (e) {
      const m = String(e?.message || ''), why = /too fast/.test(m) ? '전투가 너무 빨리 끝나서 기록이 인정되지 않았어요.' : ERR(m) ? ERR(m) : /battle not started/.test(m) ? '전투 시작 기록이 없어요. (다른 기기에서 전투를 시작했을 수 있어요)' : `기록 실패: ${m}`;
      api.show(`<div class="text-center py-10"><div class="story-chapter-big text-amber-300">!</div><div class="text-zinc-300 mt-2">${esc(why)}<br>다시 도전해 주세요.</div><div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="q-retry">다시 도전</button><button class="story-back" id="q-back">탑으로</button></div></div>`, 'tower');
      $('q-retry').textContent = '결과 다시 저장'; $('q-retry').onclick = () => result(n, win, reason, st); $('q-back').onclick = render; return;
    }
    if (res && res.cleared === false) {
      api.show(`<div class="text-center py-10"><div class="story-chapter-big text-red-400">DEFEAT</div><div class="text-zinc-300 mt-2">${n}층 · 서버가 이 전투를 다시 계산한 결과는 패배예요. 보상은 없어요.</div>
        <div class="flex flex-col gap-2 max-w-xs mx-auto mt-6"><button class="story-btn" id="q-retry">다시 도전</button><button class="story-back" id="q-back">탑으로</button></div></div>`, 'tower');
      $('q-retry').onclick = () => { clearTowerPane(); challenge(n); }; $('q-back').onclick = render; return;
    }
    status = { ...status, best_floor: res.best_floor ?? Math.max(best(), n), today: res.today ?? status?.today, unpaid_floors: (status?.unpaid_floors || []).filter(f => f !== n) };
    const rw = res.first ? res.reward : null, got = rw && (rw.tickets || rw.gold);
    if (got) { QUEST_HOOKS.onReward(rw); try { await api.syncTickets(); } catch {} }
    const next = n + 1 <= maxF() ? n + 1 : null;
    if (isBoss(n)) window.VRAnnouncer?.play?.('tower_boss_clear');
    const bossSw = !!next && isBoss(n) && best() === n;   // 보스 층 클리어 직후: 바로 소탕 (기존 소탕과 같은 규칙·서버)
    api.show(`<div class="text-center py-6"><div class="story-chapter-sub">${n}층 CLEAR</div><div class="story-chapter-big text-emerald-300">VICTORY</div>
      ${res.first && res.currency ? `<div class="mt-4 story-drops">🎁 첫 클리어 ${window.VRPlayer?.curTxt?.(res.currency) || ''}</div>` : ''}${got ? `<div class="mt-2 text-amber-200 font-bold">🎁 첫 클리어 보상: ${rewardTxt(rw)}</div>` : ''}
      <div class="mt-2 text-sm text-zinc-300">최고 기록 ${best()}층${status?.daily ? ` · 오늘 ${status.today | 0}/${status.daily}층` : ''}</div>
      <div class="flex flex-col gap-2 max-w-xs mx-auto mt-5">${next ? `<div class="q-win-row"><button class="story-btn" id="q-next">다음 층 (${next}층)</button>${bossSw ? `<button class="story-btn q-sweep" id="q-win-sweep" title="내 덱으로 자동 전투 · 패배 또는 보스 층에서 멈춤">${SW()} 소탕하기</button>` : ''}</div>` : ''}<button class="story-back" id="q-back">탑으로</button></div></div>`, 'tower');
    if (next) $('q-next').onclick = () => { sel = next; challenge(next); };
    if (bossSw) $('q-win-sweep').onclick = () => { sel = next; sweep(); };
    $('q-back').onclick = () => { sel = next || n; render(); };
    window.VRGear?.showDrops?.();   // 장비 PR4: 층 드롭
  }

  // ----- 소탕: 다음 층부터 연속된 일반 층을 내 덱으로 자동 전투 (supabase/quest_sweep.sql). 보스 층(10의 배수)에서 멈춤. 행동력 없음 -----
  const SWEEP_SECS = 1.1;   // 서버 최소 1초/층 + 여유
  const SWEEP_V6 = '33749cacbbf0033ea3c3734009fbb77a136f0c4abf63d4f5ee8641aed71a14c0';
  const isBoss = k => k % 10 === 0;
  function sweepBtn() {
    const f = best() + 1; if (f > maxF()) return '';
    if (isBoss(f)) return `<div class="q-sweep-note">👑 ${f}층 보스는 직접 도전</div>`;
    const left = status?.daily ? Math.max(0, status.daily - (status.today | 0)) : Infinity;
    if (!left) return '';
    const last = Math.min(Math.ceil(f / 10) * 10 - 1, maxF(), f - 1 + left);
    return `<button class="story-btn q-sweep" id="q-sweep" title="내 덱으로 자동 전투 · 패배 또는 보스 층에서 멈춤">${SW()} 소탕 ${f}~${last}층${Number.isFinite(left) ? ` <small>· 오늘 ${left}층 남음</small>` : ''}</button>`;
  }
  async function sweep() {
    if (!deckOk()) return;
    const api = A(), c = tCls(), deck = (api.lastDeck?.() || []).filter(o => !c || api.card(o.id)?.class === c);
    if (!deck.length) { api.toast('출전 카드를 먼저 골라 주세요'); return api.pickDeck([], list => runSweep(list), () => render(), `${SW()} 소탕에 쓸 덱${tCls() ? ` · ${EL[tCls()]} 속성만` : ''}`, party(), { noLend: true, mode: 'tower' }); }
    runSweep(deck);
  }
  async function settleSweep(session) {
    const c = window.VRCloud;
    if (!c?.sb || !session?.session) throw new Error('전투 시작 기록이 없어요');
    const body = { op: 'sweep', id: session.session, version: SWEEP_V6 };
    let last;
    for (let n = 0; n < 2; n++) {
      const { data, error } = await c.sb.functions.invoke('story-tower-verify-v6', { body });
      if (!error && data?.ok) return data;
      let message = data?.error || '';
      if (error) { try { message = (await error.context?.json())?.error || error.message; } catch { message = error.message; } }
      last = new Error(message || '소탕 결과를 서버가 확인하지 못했어요');
      last.replayNotReady = /verifier unavailable|Failed to send a request to the Edge Function|Function not found|404 Not Found/i.test(last.message);
      if (n === 0) {
        const again = await c.sb.functions.invoke('story-tower-verify-v6', { body: { op: 'status', id: session.session } });
        if (!again.error && again.data?.settlement?.ok) return again.data.settlement;
      }
    }
    throw last;
  }
  async function runSweep(list) {
    const api = A();
    let st; try { st = M() ? await trpc('quest_sweep_start') : { from: best() + 1, last: Math.min(Math.ceil((best() + 1) / 10) * 10 - 1, maxF(), best() + Math.max(0, (status?.daily || 30) - (status?.today || 0))) }; if (st.from > st.last) throw new Error('boss floor or daily limit'); }
    catch (e) { const m = String(e?.message || ''); api.toast(ERR(m) || (/boss floor/.test(m) ? '보스 층은 직접 도전해야 해요' : /function|quest_sweep/.test(m) ? '🔒 소탕' : `⚠️ 소탕 실패: ${m}`)); return render(); }
    let sim; try { sim = window.__QUEST_SIM || await import(new URL('js/quest-sim.js', document.baseURI).href); } catch (e) { api.toast('⚠️ 전투 엔진을 불러오지 못했어요'); return render(); }
    await api.gearReady?.();
    const me = api.battleCards(list), lead = api.leaderFor(me), from = st.from, lastF = Math.min(st.last, maxF());
    const p = api.popup(`<div class="text-lg font-black text-center">${SW()} 소탕 중…</div><div class="q-sw-prog" id="q-sw-prog"></div><div class="text-xs text-zinc-400 text-center mt-2">내 덱: ${list.map(o => esc(api.card(o.id)?.name || '')).join(' · ')}</div>`);
    const prog = [], turns = []; const total = {}; let accepted = null, lastPaid = null; let to = from - 1, stop = null;
    window.VR_SWEEPING = true;   // 소탕 중 스킬 컷인·보이스·MR 영상 끔 (game.js)
    try {
    for (let k = from; k <= lastF; k++) {
      const session = M() ? null : await window.VRBattleSession.start('tower_sweep', `${TOWER}:${k}`, list.map(o => o.uid));
      const issued = Date.now();
      const r = await sim.simBattle(me.map(c => ({ ...c })), enemiesOf(k).enemies.map(c => ({ ...c })), cfg.maxTurns || 40, lead, session?.seed);
      // Pace from this floor's own session, not the sweep start. The old schedule
      // could settle a later floor less than one second after its session was issued.
      const wait = issued + SWEEP_SECS * 1000 - Date.now(); if (wait > 0) await new Promise(res => setTimeout(res, wait));
      let shown = r;
      if (session) {
        try { accepted = await settleSweep(session); }
        catch (e) {
          // Verifier not ready: a loss may be dropped, but a win is never paid without the server replay.
          if (!e.replayNotReady) throw e;
          if (!r.win) { await window.VRBattleSession.abort(session); stop = { floor: k, why: r.timeout ? 'timeout' : 'lose' }; }
          else throw new Error('소탕 결과를 서버가 확인하지 못했어요. 다시 시도해 주세요.');
        }
        if (!stop) {
          shown = accepted ? { win: !!accepted.win, turns: accepted.turns || r.turns, timeout: accepted.reason === 'timeout' } : r;
          if (!shown.win) stop = { floor: k, why: shown.timeout ? 'timeout' : 'lose' };
          else { lastPaid = accepted; for (const [key, value] of Object.entries({ ...(accepted.reward || {}), ...(accepted.currency || {}) })) total[key] = (total[key] || 0) + value; }
        }
      } else if (!r.win) stop = { floor: k, why: r.timeout ? 'timeout' : 'lose' };
      prog.push(`<div class="q-sw-row ${shown.win ? 'win' : 'lose'}"><b>${k}층</b><span>${shown.win ? `✔ 승리 · ${shown.turns}턴` : shown.timeout ? `✕ ${cfg.maxTurns || 40}턴 초과` : '✕ 패배'}</span></div>`);
      const el = $('q-sw-prog'); if (el) { el.innerHTML = prog.join(''); el.scrollTop = el.scrollHeight; }
      if (stop) break;
      to = k; turns.push(Math.max(1, Math.min(40, r.turns)));
    }
    } catch (e) { stop = { floor: to + 1, why: 'error', message: String(e?.message || e) }; } finally { window.VR_SWEEPING = false; }
    if (!stop) stop = to >= maxF() ? { floor: to, why: 'top' } : isBoss(to + 1) ? { floor: to + 1, why: 'boss' } : { floor: to + 1, why: 'daily' };
    let res; try { res = M() ? await trpc('quest_sweep_complete', { p_to: to, p_stats: { turns } }) : { ...(lastPaid || {}), cleared: to - from + 1, total, best_floor: lastPaid?.best_floor ?? best(), today: lastPaid?.today }; }
    catch (e) { p.close(true); api.toast(`⚠️ 소탕 기록 실패: ${e?.message || e}`); return render(); }
    p.close(true);
    status = { ...status, best_floor: res.best_floor ?? Math.max(best(), to), today: res.today ?? status?.today };
    const tot = res.total || {}, tk = tot.tickets | 0, cur = { ...tot }; delete cur.tickets;
    if (tk) { QUEST_HOOKS.onReward({ tickets: tk }); try { await api.syncTickets(); } catch {} }
    window.VRPlayer?.wallet?.(true);
    const why = stop.why === 'error' ? `⚠️ ${esc(stop.message)} · 보상 저장됨` : stop.why === 'daily' ? `⏳ 오늘 도전 가능한 층(하루 ${status?.daily ?? 30}층)을 다 썼어요.` : stop.why === 'boss' ? `👑 ${stop.floor}층은 보스 층이에요. 직접 도전해 주세요.` : stop.why === 'top' ? '🏁 마지막 층까지 올라갔어요.' : stop.why === 'timeout' ? `✕ ${stop.floor}층에서 ${cfg.maxTurns || 40}턴 안에 이기지 못했어요.` : `✕ ${stop.floor}층에서 패배했어요.`;
    sel = Math.min(best() + 1, maxF()); render();
    const rp = api.popup(`<div class="text-lg font-black text-center">${SW()} 소탕 결과</div>
      <div class="text-center mt-2 text-2xl font-black ${res.cleared ? 'text-emerald-300' : 'text-zinc-300'}">${res.cleared ? `${from}~${to}층 · ${res.cleared}층 클리어` : '클리어한 층 없음'}</div>
      ${res.cleared ? `<div class="mt-3 story-drops">🎁 첫 클리어 보상 ${window.VRPlayer?.curTxt?.(cur) || ''}${tk ? ` · 🎟️ 프리미엄 소환권 ${tk}` : ''}</div>` : ''}
      <div class="q-sw-stop">${why}</div>
      <div class="q-sw-prog small">${prog.join('')}</div>
      <div class="flex gap-2 mt-4">${stop.why === 'boss' ? `<button class="story-btn flex-1" id="q-sw-boss">👑 ${stop.floor}층 도전</button>` : ''}<button class="story-back flex-1" data-close-pop>닫기</button></div>`, () => window.VRGear?.showDrops?.());
    const bb = $('q-sw-boss'); if (bb) bb.onclick = async () => { rp.close(true); try { await window.VRGear?.showDrops?.(); } catch {} sel = stop.floor; challenge(stop.floor); };
  }

  function mount() {
    const s = $('story-btn'); if (!s || $('quest-btn')) return !!$('quest-btn');
    const b = document.createElement('button'); b.id = 'quest-btn'; b.type = 'button'; b.className = 'main-btn quest-btn';
    b.title = '시련의 탑 · 보유 카드로 한 층씩 도전'; b.innerHTML = `${window.VRIcon?.icon('tower', { alt: '' }) || '🗼'}<span>시련의 탑</span>`;
    b.disabled = !window.TCG?.ready; b.onclick = open; s.after(b);
    window.addEventListener('tcg:ready', () => { b.disabled = false; });
    return true;
  }
  // 메인 화면 탑 배너는 없앰: 시련의 탑은 스토리 허브 하단 메뉴에서 (메인은 4버튼)
  /** 마이페이지·관리자용 최고 층 */
  // 마이페이지 '시련의 탑' 기록: 지금 고른 탑(TOWER)이 아니라 항상 시련의 탑(normal) 최고 층 (불의 절벽에 들어갔다 오면 19층이 뜨던 문제)
  async function bestFloor() { try { const s = await trpc('quest_status'); return (hub?.towers ? hub.towers.normal?.best_floor : s?.best_floor) | 0; } catch { return null; } }
  window.VRQuest = { open, render, challenge, bestFloor, sweep, HOOKS: QUEST_HOOKS, _test: { result, enemiesOf, rewardOf, loadCfg, get status() { return status; }, set status(v) { status = v; } } };
})();
