// 범용 증표 아이콘 (화면 전용 · 엔진 sigil-v2.js 는 그대로 두어 해시 불변): gsNN → img/gear/sigil_gen/gsNN.webp
window.VRGenIcons = window.VRGenIcons || (src => { if (!src) return src; if (!src.__gi) { for (const k of Object.keys(src)) if (/^gs\d\d$/.test(k) && src[k]) src[k].icon = `img/gear/sigil_gen/${k}.webp`; Object.defineProperty(src, '__gi', { value: 1 }); } return src; });
// ===== 장비 (PR2: 화면) — supabase/gear_v1.sql 의 gear_status / gear_equip / gear_unequip / gear_lock / gear_expand 사용 =====
// 카드 정보에 2×2 칸(무기·방어구·액세서리·증표). 증표 칸은 SR 이상만. 가방(100~200칸). 팝업은 바깥 누르면 닫힘
// 아이콘: img/gear/{weapon|armor|accessory}_{tier}_{n}.webp (1~7등급 전부 있음, 심연 방어구는 armor_7_1·7_2만), 없으면 {slot}_0_1 실루엣. 증표: sigil_1_1~3, 없으면 sigil_0_1
(() => {
  const SLOTS = [['weapon', '무기'], ['armor', '방어구'], ['acc', '액세서리']];
  const TIER = ['', '낡은', '일반', '고급', '희귀', '영웅', '전설', '심연'];
  const STAT = { atk: '공격력', hp: '체력', def: '방어력', crit: '치명타', evade: '회피', mp: '시작 MP' };
  const OPT = { crit_dmg: '치명 피해', elem_dmg: '속성 피해', crit: '치명타', dmg_reduce: '피해 감소', debuff_resist: '디버프 저항', evade: '회피', mp_regen: 'MP 회복', kill_mp: '처치 시 MP', cooldown: '쿨타임' };
  const V2 = () => window.VRGearCore?.SIGIL_V2 || {}, GEN = () => window.VRGenIcons?.(window.VRGearCore?.SIGIL_GEN) || {};   // 증표 v2 (js/sigil-v2.js): 전용 40종 · 범용
  const SR_UP = ['SUPER RARE', 'ULTRA RARE', 'MYTHIC RARE', 'LEGENDARY RARE'];
  const file = s => s === 'acc' ? 'accessory' : s;
  const iconOf = d => d ? `img/gear/${file(d.slot)}_${d.tier}_${d.id.split('_')[2]}.webp` : '';
  const sil = s => `img/gear/${s === 'sigil' ? 'sigil' : file(s)}_0_1.webp`;
  const img = (src, slot, cls = '') => `<img class="${cls}" src="${src || sil(slot)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${sil(slot)}'">`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sb = () => window.VRCloud?.sb;
  let sigCtx = null, sigDirty = false;   // 카드 화면의 증표 칸으로 연 팝업: 증표가 바뀌고 팝업이 다 닫히면 그 카드 화면을 다시 그림 (칸이 예전 상태로 남던 것)
  let st = null, defs = null, sigils = null, off = false, cost = { enh: {}, salv: {}, rr: {}, sig: {}, src: [], xr: 3, storyOn: false };

  async function load(force) {
    if (off || !sb() || !window.VRCloud?.user) return null;
    if (st && !force) return st;
    try {
      if (!defs) {
        const [a, b] = await Promise.all([sb().from('gear_defs').select('*'), sb().from('sigil_defs').select('*')]);
        if (a.error) throw a.error;
        defs = Object.fromEntries((a.data || []).map(d => [d.id, d])); sigils = Object.fromEntries((b.data || []).map(d => [d.card_id, d]));
        const [e, s2, r] = await Promise.all(['gear_enhance_cost', 'gear_salvage', 'gear_reroll_cost'].map(t => sb().from(t).select('*')));   // PR5 표 (없으면 버튼 숨김)
        const [sc, ss, sx] = await Promise.all(['sigil_cost', 'sigil_sources', 'sigil_drop_config'].map(t => sb().from(t).select('*')));   // PR6
        cost = { enh: Object.fromEntries((e.data || []).map(x => [x.plus, x])), salv: Object.fromEntries((s2.data || []).map(x => [x.tier, x])), rr: Object.fromEntries((r.data || []).map(x => [x.tier, x])),
          sig: Object.fromEntries((sc.data || []).map(x => [x.plus, x.frags])), src: ss.data || [], xr: +((sx.data || []).find(x => x.key === 'exchange_rate')?.v || 3), storyOn: +((sx.data || []).find(x => x.key === 'story_boss_on')?.v ?? 0) === 1 };
      }
      const { data, error } = await sb().rpc('gear_status'); if (error) throw error;
      st = data;
      try { const g = await sb().from('player_gsigils').select('gid,plus,frags,equipped_card'); st.gsigils = g.error ? [] : (g.data || []); } catch { st.gsigils = []; }   // 범용 증표 (sigil_v2_staging.sql 전이면 빈 목록)
      try { const g = await sb().rpc('sgrow_status'); st.grow = g.error ? null : g.data; } catch { st.grow = null; }   // 증표 성장 (sigil_grow_staging.sql 전이면 null = 예전 방식)
      return st;
    } catch (e) { if (/PGRST20[25]|42883|42P01|does not exist|Could not find/i.test(`${e?.code} ${e?.message}`)) off = true; console.warn('[gear]', e?.message); return null; }
  }
  const mine = cardId => (st?.gear || []).filter(g => g.card === String(cardId));
  const slotOf = g => g.def.split('_')[0];
  const mainTxt = d => `${STAT[d.main_stat] || d.main_stat} +${+d.main_pct}%`;
  const toast = m => (window.VRGem?.toast || window.alert)(m);

  function pop(html, cls = '') {
    const m = document.createElement('div'); m.className = 'gear-pop-bg';
    m.innerHTML = `<div class="gear-pop ${cls}">${html}</div>`;
    let down = false;
    m.onpointerdown = e => { down = e.target === m; };
    m.onclick = e => { if (down && e.target === m && !m.classList.contains('vr-in-page')) m.remove(); down = false; };   // 바깥 누르면 닫힘 (페이지일 땐 X)
    const onKey = e => { if (e.key === 'Escape' && m.isConnected && !m.classList.contains('vr-in-page') && !m.hasAttribute('data-vr-under')) { const all = [...document.querySelectorAll('.gear-pop-bg:not(.vr-in-page):not([data-vr-under])')]; if (all[all.length - 1] === m) { e.stopPropagation(); document.removeEventListener('keydown', onKey); m.remove(); } } };
    document.addEventListener('keydown', onKey);
    const rm = m.remove.bind(m); m.remove = () => { document.removeEventListener('keydown', onKey); rm(); };
    document.body.appendChild(m); return m;
  }
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  // 확인 팝업 (바깥 누르면 취소)
  function ask(html, danger) {
    return new Promise(res => { let done = false; const fin = v => { if (done) return; done = true; o.disconnect(); m.remove(); res(v); };
      const m = pop(`${html}<div class="gear-acts"><button class="gear-btn" data-n>취소</button><button class="gear-btn main ${danger ? 'danger' : ''}" data-y>확인</button></div>`, 'item');
      const o = new MutationObserver(() => { if (!m.isConnected) fin(false); }); o.observe(document.body, { childList: true });
      m.querySelector('[data-y]').onclick = () => fin(true); m.querySelector('[data-n]').onclick = () => fin(false); });
  }
  async function rpc(fn, args) {
    const { data, error } = await sb().rpc(fn, args);
    if (error) { const m = error.message || ''; toast(/not enough gold/.test(m) ? '🪙 골드가 부족해요' : /not enough dust/.test(m) ? '✨ 장비 가루가 부족해요' : `⚠️ ${String(m).replaceAll('인재', '카드')}`); return null; }
    if (data && data.ok === false) { toast(`⚠️ ${({ 'card not owned': '서버에 없는 카드예요', exclusive: '전용 증표 장착 중', 'not crafted': '미제작', 'not enough': '재료가 부족해요', 'no dup': '완제가 더 필요해요', 'max level': '최대 레벨', gem: `보석이 부족해요 (${data.need})`, max: '가방이 최대예요', 'not found': '장비를 찾을 수 없어요', 'bag full': '🎒 가방이 꽉 찼어요. 정리한 뒤 받아 주세요', 'locked or equipped': '🔒 잠금·장착 중인 장비는 팔거나 분해할 수 없어요', 'max plus': '이미 LV6예요', 'not enough frags': '조각이 부족해요', 'already crafted': '이미 만든 증표예요', 'not crafted': '먼저 증표를 만들어 주세요', 'not selectable': '이 카드는 고를 수 없어요', 'no exchange': '교환할 수 없는 카드예요', 'no options': '부옵션이 없는 장비예요', 'event only': '이벤트 전용이에요', unsupported: '아직 받을 수 없는 우편이에요' })[data.reason] || data.reason}`); return null; }
    if (/sigil/.test(fn)) sigDirty = true;
    await load(true); return data || {};
  }

  // 카드 정보의 4칸
  function slotsHTML(cardId, grade) {
    if (!st) return '';
    const eq = mine(cardId), sr = true;   // 증표 칸: 모든 등급
    const t = (slot, label, g) => { const d = g && defs[g.def]; return `<button class="gear-slot ${d ? 'gt' + d.tier : 'empty'}" data-gslot="${slot}" title="${esc(d ? d.name : label)}">${img(d && iconOf(d), slot)}${g?.plus ? `<i>+${g.plus}</i>` : ''}<span>${esc(d ? d.name : label)}</span></button>`; };
    const sg = sigils[cardId] && V2()[String(cardId)], own = (st.sigils || []).find(s => s.card === String(cardId)), made = !!sg && own?.plus != null, ex = made && !own.off;
    const gs = !ex && (st.gsigils || []).find(x => x.equipped_card === String(cardId) && x.plus != null), gd = gs && GEN()[gs.gid];
    const on = ex || gd, offOnly = made && !on;   // offOnly = 만든 전용 증표를 빼 둔 상태 (흐린 그림 + OFF)
    const sigTile = `<button class="gear-slot sigil ${on ? 'on' : 'empty'}${offOnly ? ' off' : ''}" data-gslot="sigil" title="증표">${img(ex ? sg.icon : gd ? gd.icon : offOnly ? sg.icon : '', 'sigil')}${on ? `<i>LV${(ex ? own.plus : gs.plus) + 1}</i>` : offOnly ? '<i class="off">OFF</i>' : ''}<span>증표</span></button>`;
    return `<div class="gear-slots ${sr ? 'four' : 'three'}">${SLOTS.map(([s, l]) => t(s, l, eq.find(g => slotOf(g) === s))).join('')}${sigTile}</div>`;
  }
  function bind(root, cardId, grade, reopen) {
    root.querySelectorAll('[data-gslot]').forEach(b => b.onclick = e => { e.stopPropagation(); const s = b.dataset.gslot;
      if (s === 'sigil') { sigCtx = { reopen }; sigDirty = false; return sigilPop(cardId); }
      if (window.VRUnlocks && !window.VRUnlocks.guard('gear')) return;
      const cur = mine(cardId).find(g => slotOf(g) === s);
      cur ? itemPop(cur, { cardId, reopen }) : bag({ slot: s, cardId, reopen }); });
  }

  // 증표: 조각 → 제작(+0) → 강화(+1~+5). 교환: 다른 카드 조각 3개 → 1개
  const CHAR = new Proxy({}, { get: (_, c) => V2()[String(c)]?.char || '' });
  const SRC_TXT = { story_boss: '스토리 보스 소탕', raid_select: '조직 토벌 순위', guild_shop: '조직 상점', pvp_shop: 'PvP 상점', event: '이벤트', exchange: '조각 교환', gacha: '증표 뽑기' };
  const sigIcon = c => V2()[String(c)]?.icon || '';
  const pctTxt = o => [['atk', '공'], ['def', '방'], ['hp', '체']].filter(([k]) => o[k]).map(([k, l]) => `${l} +${o[k]}%`).join(' · ');
  const GC = () => window.VRGearCore || {};
  const sum = (d, lv) => GC().sigilStats ? GC().sigilStats(d, lv) : { atk: 0, def: 0, hp: 0 };
  /** 지금 단계 합계: 공·방·체 (전용 = LV1~지금 더함 · 범용 = 그 단계 값 + 부가효과) + 범용 부가효과 누적 */
  const totTxt = (d, lv) => [pctTxt(sum(d, lv)), ...(d.abs && GC().genFxText ? GC().genFxText(d, lv).filter(t => !/^(공|방|체) \+/.test(t)) : [])].filter(Boolean).join(' · ') || '-';
  /** 단계표: LV 탭 (지금 단계가 먼저 열림). 칸 높이는 고정 — 효과 글이 길면 칸 안에서만 스크롤 */
  const stepsHTML = (d, cur) => { const sel = Math.min(cur ?? 0, d.steps.length - 1);
    return `<div class="sig-tabs" role="tablist">${d.steps.map((_, i) => `<button type="button" role="tab" data-t="${i}" class="${i === sel ? 'on' : ''}${cur != null && i <= cur ? ' got' : ''}">LV${i + 1}</button>`).join('')}</div>
      <div class="sig-panel">${d.steps.map((x, i) => `<div data-p="${i}"${i === sel ? '' : ' hidden'}><b>${pctTxt(x) || '-'}</b>${x.txt ? `<div>${esc(x.txt)}</div>` : ''}</div>`).join('')}</div>`; };
  const bindTabs = m => m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); m.querySelectorAll('[data-p]').forEach(p => { p.hidden = p.dataset.p !== b.dataset.t; }); });
  // ===== 증표 성장 (supabase/sigil_grow_staging.sql): 조각 → 완제(등급별) · 성급 = 완제 중복 합성 · 레벨 (골드·선혈·각인) =====
  const GR = () => st?.grow, stars = n => `<span class="sig-stars">${'★'.repeat(n)}</span>`;
  const craftNeed = (rar, nx) => GR()?.grade?.[rar]?.craft ?? cost.sig[nx];
  const lvCost = (lv, n) => { const t = { gold: 0, blood: 0, seal: 0 }; for (const c of GR()?.cost || []) if (c[0] >= lv && c[0] < lv + n) { t.gold += c[1]; t.blood += c[2]; t.seal += c[3]; } return t; };
  const costTxt = t => `<img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(t.gold)} · 선혈 ${fmt(t.blood)}${t.seal ? ` · 각인 ${t.seal}` : ''}`;
  /** 레벨 줄 + 레벨업 버튼 (+1 · +10). 보너스 = js/gear-core.js sigilLvBonus */
  function growHTML(key, rar, cur) {
    const g = GR(); if (!g || cur == null) return '';
    const lv = g.lv?.[key] ?? 1, mx = g.grade?.[rar]?.lv_max || 1, b = GC().sigilLvBonus ? GC().sigilLvBonus(lv, rar) : null, m = g.mats || {};
    const bt = b ? [pctTxt(b), b.crit ? `치확 +${b.crit}%` : '', b.acc ? `명중 +${b.acc}%` : '', b.evade ? `회피 +${b.evade}%` : ''].filter(Boolean).join(' · ') : '';
    const btn = n => { const k = Math.min(n, mx - lv); if (k < 1) return ''; const t = lvCost(lv, k);
      return `<button class="gear-btn" data-lv="${k}" ${(m.blood || 0) >= t.blood && (m.seal || 0) >= t.seal ? '' : 'disabled'}>Lv ${lv + k}<small>${costTxt(t)}</small></button>`; };
    return `<div class="sig-lv"><b>Lv ${lv}</b> / ${mx}${bt ? ` <span class="gear-dim">${esc(bt)}</span>` : ''}</div>
      <div class="gear-dim">선혈 ${fmt(m.blood || 0)} · 각인 ${fmt(m.seal || 0)}</div>${lv < mx ? `<div class="gear-acts">${btn(1)}${btn(10)}</div>` : ''}`;
  }
  /** 레벨 줄 · 공/방/체 막대 (최대 레벨 보너스 대비) · 레벨업 버튼 2개. 처음부터 다 보이고 못 누를 땐 회색 */
  function growParts(key, rar, cur) {
    const g = GR(), on = cur != null, lv = g.lv?.[key] ?? 1, mx = g.grade?.[rar]?.lv_max || 1, core = GC(), m = g.mats || {};
    const b = core.sigilLvBonus ? core.sigilLvBonus(lv, rar) : null, M = core.sigilLvBonus ? core.sigilLvBonus(mx, rar) : null, f1 = v => +(+v || 0).toFixed(1);
    const bars = [['atk', '공'], ['def', '방'], ['hp', '체']].map(([k, l]) => `<div class="sig-st"><em>${l}</em><span><i style="width:${b && M?.[k] ? Math.min(100, b[k] / M[k] * 100) : 0}%"></i></span><b>+${f1(b?.[k])}%</b></div>`).join('');
    const xt = b ? [b.crit ? `치확 +${f1(b.crit)}%` : '', b.acc ? `명중 +${f1(b.acc)}%` : '', b.evade ? `회피 +${f1(b.evade)}%` : ''].filter(Boolean).join(' · ') : '';
    const btn = n => { const k = Math.max(0, Math.min(n, mx - lv)), t = k ? lvCost(lv, k) : null, can = on && t && (m.blood || 0) >= t.blood && (m.seal || 0) >= t.seal;
      return `<button class="gear-btn main" data-lv="${k || 1}" ${can ? '' : 'disabled'}>Lv ${lv + k}<small>${t ? costTxt(t) : 'MAX'}</small></button>`; };
    return { info: `<div class="sig-lv"><b>Lv ${lv}</b> / ${mx}<span class="gear-dim">선혈 ${fmt(m.blood || 0)} · 각인 ${fmt(m.seal || 0)}</span></div><div class="sig-sts${on ? '' : ' dim'}">${bars}</div>${xt ? `<div class="gear-dim sig-xt">${esc(xt)}</div>` : ''}`,
      btns: `<div class="sig-acts">${btn(1)}${btn(10)}</div>` };
  }
  function bindGrow(m, kind, id, again) {
    m.querySelectorAll('[data-lv]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true; const r = await rpc('sigil_levelup', { p_kind: kind, p_id: id, p_n: +b.dataset.lv });
      if (r) { if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); window.VRAnnouncer?.play?.('sigil_up'); m.remove(); deckNote(); again(); } else b.disabled = false; }));
  }
  function sigilPop(cardId) {
    if (window.VRUnlocks && !window.VRUnlocks.guard('sigil')) return;
    cardId = String(cardId);
    const sg = sigils[cardId], v2 = V2()[cardId];
    // 디버그 92-2: 범용 증표를 착용 중이면 (전용 증표 유무와 상관없이) 그 범용 증표 상세를 바로 엶
    const worn = (st?.gsigils || []).find(x => x.equipped_card === cardId && x.plus != null && GEN()[x.gid]);
    if (worn) return genPop(worn.gid, cardId);
    if (!sg || !v2) return genList(cardId);   // 전용 증표가 없는 카드 → 범용 증표
    return GR() ? sigilPopNew(cardId) : sigilPopOld(cardId);
  }
  /** 전용 증표 팝업: 크기 고정 · 버튼은 처음부터 다 있음 (못 누르면 회색, 누를 수 있으면 노랑) · LV 탭 · 공/방/체 막대 · 해제/장착 */
  function sigilPopNew(cardId) {
    const v2 = V2()[cardId], rar = v2.rarity, own = (st.sigils || []).find(s => s.card === cardId), dups = GR().dups?.['ex:' + cardId] || 0;
    const cur = own?.plus ?? null, fr = own?.frags || 0, nx = cur == null ? 0 : cur + 1, need = craftNeed(rar, nx), max = cur === 5, equipped = cur != null && !own.off;
    const srcs = cost.src.filter(x => x.card_id === cardId && (x.source !== 'story_boss' || cost.storyOn)).map(x => SRC_TXT[x.source] || x.source);
    const gp = growParts('ex:' + cardId, rar, cur);
    const m = pop(`<div class="sig-top"><div class="gear-big sm">${img(sigIcon(cardId), 'sigil', equipped ? '' : 'dim')}</div>
      <div class="sig-nm"><b>${esc(v2.name)}</b> <span class="gear-plus">${esc(rar)}</span>${cur != null ? ` ${stars(cur + 1)}` : ''}</div>
      <div class="gear-dim sig-sub">${esc(CHAR[cardId] || '')}${cur != null ? ` · ${esc(totTxt(v2, cur))}` : ''}</div></div>
      ${stepsHTML(v2, cur)}${gp.info}${gp.btns}
      <div class="sig-bar" title="${esc(srcs.join(' · '))}"><i style="width:${Math.min(100, fr / need * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>
      <div class="sig-acts"><button class="gear-btn main" data-s="craft" ${fr >= need ? '' : 'disabled'}>🔨 완제<small>조각 ${need}</small></button><button class="gear-btn main" data-s="star" ${cur != null && !max && dups ? '' : 'disabled'}>${stars((cur ?? 0) + 2)}<small>완제 ${dups} / 1</small></button></div>
      <div class="sig-acts sm"><button class="gear-btn${equipped ? ' main' : ''}" data-s="off" ${cur != null ? '' : 'disabled'}>${equipped ? '해제' : '장착'}</button><button class="gear-btn" data-s="ex">🔄 교환</button><button class="gear-btn" data-s="gen" ${cur == null || own.off ? '' : 'disabled'}>범용</button><button class="gear-btn" data-s="gacha">뽑기</button></div>`, 'item sig');
    bindTabs(m);
    m.querySelector('[data-s="craft"]').onclick = async e => { const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(sigIcon(cardId), 'sigil')}</div><div>조각 ${need} → <b>${esc(v2.name)}</b></div>`)) return;
      b.disabled = true; const r = await rpc('sigil_craft', { p_card: cardId }); if (r) { m.remove(); toast(`🔨 ${v2.name}${r.dup ? ' +1' : ''}`); sigilPop(cardId); } else b.disabled = false; };
    m.querySelector('[data-s="star"]').onclick = async e => { const b = e.currentTarget;
      b.disabled = true; const r = await rpc('sigil_enhance', { p_card: cardId }); if (r) { m.remove(); deckNote(); sigilPop(cardId); } else b.disabled = false; };
    m.querySelector('[data-s="off"]').onclick = async e => { const b = e.currentTarget;
      b.disabled = true; const r = await rpc('sigil_off', { p_card: cardId, p_off: equipped }); if (r) { m.remove(); deckNote(); sigilPop(cardId); } else b.disabled = false; };
    bindGrow(m, 'ex', cardId, () => sigilPop(cardId));
    m.querySelector('[data-s="ex"]').onclick = () => { m.remove(); exchangePop(cardId); };
    m.querySelector('[data-s="gen"]').onclick = () => { m.remove(); genList(cardId); };
    m.querySelector('[data-s="gacha"]').onclick = () => { m.remove(); sigilGacha(); };
  }
  function sigilPopOld(cardId) {
    const sg = sigils[cardId], own = (st.sigils || []).find(s => s.card === cardId), v2 = V2()[cardId];
    const g = GR(), rar = v2.rarity, dups = g?.dups?.['ex:' + cardId] || 0;
    const cur = own?.plus ?? null, fr = own?.frags || 0, step = (sg.steps || [])[cur ?? 0], nx = cur == null ? 0 : cur + 1, need = craftNeed(rar, nx), max = cur === 5;
    const srcs = cost.src.filter(x => x.card_id === cardId && (x.source !== 'story_boss' || cost.storyOn)).map(x => SRC_TXT[x.source] || x.source);
    const m = g ? pop(`<div class="gear-big">${img(sigIcon(cardId), 'sigil', cur == null ? 'dim' : '')}</div><b>${esc(v2.name)}</b> <span class="gear-plus">${esc(rar)}</span>${cur != null ? ` ${stars(cur + 1)}` : ''}
      <div class="gear-dim">${esc(CHAR[cardId] || '')}</div>
      ${stepsHTML(v2, cur)}${growHTML('ex:' + cardId, rar, cur)}
      <div class="sig-bar"><i style="width:${Math.min(100, fr / need * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>
      <div class="gear-acts"><button class="gear-btn main" data-s="craft" ${fr >= need ? '' : 'disabled'}>🔨 완제<small>조각 ${need}</small></button>${cur != null && !max ? `<button class="gear-btn main" data-s="star" ${dups ? '' : 'disabled'}>${stars(cur + 2)}<small>완제 ${dups} / 1</small></button>` : ''}
        <button class="gear-btn" data-s="ex">🔄 조각 교환</button>${cur == null ? '<button class="gear-btn" data-s="gen">범용</button>' : ''}<button class="gear-btn" data-s="gacha">뽑기</button></div>
      ${srcs.length ? `<div class="gear-dim">얻는 곳: ${srcs.join(' · ')}</div>` : ''}`, 'item') : pop(`<div class="gear-big">${img(sigIcon(cardId), 'sigil', cur == null ? 'dim' : '')}</div><b>${esc(v2.name)}</b> ${cur != null ? `<span class="gear-plus">LV${cur + 1}</span>` : ''}
      <div class="gear-dim">${esc(CHAR[cardId] || '')}</div>
      ${stepsHTML(v2, cur)}
      ${max ? '<div class="gear-dim">LV6</div>' : `<div class="sig-bar"><i style="width:${Math.min(100, fr / need * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>`}
      <div class="gear-acts">${max ? '' : `<button class="gear-btn main" data-s="up" ${fr >= need ? '' : 'disabled'}>${cur == null ? '🔨 만들기' : `⬆️ LV${nx + 1}`}<small>조각 ${need}</small></button>`}
        <button class="gear-btn" data-s="ex">🔄 조각 교환</button>${cur == null ? '<button class="gear-btn" data-s="gen">범용</button>' : ''}<button class="gear-btn" data-s="gacha">뽑기</button></div>
      ${srcs.length ? `<div class="gear-dim">얻는 곳: ${srcs.join(' · ')}</div>` : ''}`, 'item');
    bindTabs(m);
    m.querySelector('[data-s="up"]')?.addEventListener('click', async e => {
      const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(sigIcon(cardId), 'sigil')}</div><div>${cur == null ? `조각 ${need}개로 <b>${esc(v2.name)}</b> 제작` : `조각 ${need}개 · LV${cur + 1} → LV${nx + 1}`}</div>`)) return;
      b.disabled = true; const r = await rpc(cur == null ? 'sigil_craft' : 'sigil_enhance', { p_card: cardId });
      if (r) { m.remove(); toast(cur == null ? `🔨 ${v2.name}` : `⬆️ ${v2.name} LV${nx + 1}`); sigilPop(cardId); } else b.disabled = false; });
    m.querySelector('[data-s="craft"]')?.addEventListener('click', async e => { const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(sigIcon(cardId), 'sigil')}</div><div>조각 ${need} → <b>${esc(v2.name)}</b></div>`)) return;
      b.disabled = true; const r = await rpc('sigil_craft', { p_card: cardId }); if (r) { m.remove(); toast(`🔨 ${v2.name}${r.dup ? ' +1' : ''}`); sigilPop(cardId); } else b.disabled = false; });
    m.querySelector('[data-s="star"]')?.addEventListener('click', async e => { const b = e.currentTarget;
      b.disabled = true; const r = await rpc('sigil_enhance', { p_card: cardId }); if (r) { m.remove(); deckNote(); sigilPop(cardId); } else b.disabled = false; });
    bindGrow(m, 'ex', cardId, () => sigilPop(cardId));
    m.querySelector('[data-s="ex"]').onclick = () => { m.remove(); exchangePop(cardId); };
    m.querySelector('[data-s="gen"]')?.addEventListener('click', () => { m.remove(); genList(cardId); });
    m.querySelector('[data-s="gacha"]').onclick = () => { m.remove(); sigilGacha(); };
  }
  // 범용 증표: 목록 → 상세 (제작·강화·이 카드에 장착/해제)
  function genList(cardId, tab) {
    const G = GEN(), mineG = id => (st.gsigils || []).find(x => x.gid === id), ORD = ['N', 'R', 'HR', 'SR', 'UR'];
    const rars = [...ORD.filter(r => Object.values(G).some(d => d.rarity === r)), ...new Set(Object.values(G).map(d => d.rarity).filter(r => !ORD.includes(r)))];
    const here = Object.entries(G).find(([id]) => mineG(id)?.equipped_card === cardId)?.[1]?.rarity;   // 이 카드가 낀 것의 등급 탭이 먼저 열림
    let cur = rars.includes(tab) ? tab : rars.includes(here) ? here : rars.at(-1);
    const m = pop(`<b>범용 증표</b><div class="sig-tabs gl-tabs" role="tablist">${rars.map(r => `<button type="button" role="tab" data-r="${r}">${esc(r)}</button>`).join('')}</div><div class="gl-scroll"><div class="gear-drops"></div></div><div class="gear-acts"><button class="gear-btn" data-s="gacha">뽑기</button></div>`, 'item gl');
    const draw = () => {
      m.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === cur));
      m.querySelector('.gear-drops').innerHTML = Object.entries(G).filter(([, d]) => d.rarity === cur).map(([id, d]) => { const o = mineG(id);
        const canCraft = (o?.frags || 0) >= craftNeed(d.rarity, o?.plus == null ? 0 : o.plus + 1) && !(o?.plus === 5);
        return `<button class="gear-drop${o?.equipped_card === cardId ? ' gl-worn' : ''}" data-g="${id}">${canCraft ? '<b class="gl-craft">[합성가능]</b>' : ''}${img(d.icon, 'sigil', o?.plus != null ? '' : 'dim')}<span>${esc(d.name)}${o?.plus != null ? (GR() ? ` ${'★'.repeat(o.plus + 1)}` : ` LV${o.plus + 1}`) : ''}</span></button>`; }).join('');
      m.querySelector('.gl-scroll').scrollTop = 0;
      m.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { m.remove(); genPop(b.dataset.g, cardId); });
    };
    m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { cur = b.dataset.r; draw(); });
    m.querySelector('[data-s="gacha"]').onclick = () => { m.remove(); sigilGacha(); };
    draw();
  }
  function genPop(id, cardId) {
    if (!GEN()[id]) return;
    return GR() ? genPopNew(id, cardId) : genPopOld(id, cardId);
  }
  /** 범용 증표 팝업: 전용과 같은 고정 틀. 이 카드가 전용 증표를 끼고 있으면 장착 버튼이 회색 (전용을 먼저 해제) */
  function genPopNew(id, cardId) {
    const d = GEN()[id], dups = GR().dups?.['gen:' + id] || 0;
    const o = (st.gsigils || []).find(x => x.gid === id), cur = o?.plus ?? null, fr = o?.frags || 0, nx = cur == null ? 0 : cur + 1, need = craftNeed(d.rarity, nx), max = cur === 5;
    const exOn = (st.sigils || []).some(s => s.card === cardId && s.plus != null && !s.off), here = o?.equipped_card === cardId;
    const who = o?.equipped_card && !here ? (window.TCG?.cardById?.(o.equipped_card)?.name || '') : '';
    const gp = growParts('gen:' + id, d.rarity, cur);
    const m = pop(`<div class="sig-top"><div class="gear-big sm">${img(d.icon, 'sigil', cur == null ? 'dim' : '')}</div>
      <div class="sig-nm"><b>${esc(d.name)}</b> <span class="gear-plus">${esc(d.rarity)}</span>${cur != null ? ` ${stars(cur + 1)}` : ''}</div>
      <div class="gear-dim sig-sub">${who ? esc(who) : ''}${who && cur != null ? ' · ' : ''}${cur != null ? esc(totTxt(d, cur)) : ''}&nbsp;</div></div>
      ${stepsHTML(d, cur)}${gp.info}${gp.btns}
      <div class="sig-bar"><i style="width:${Math.min(100, fr / (need || 1) * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>
      <div class="sig-acts"><button class="gear-btn main" data-s="craft" ${fr >= need ? '' : 'disabled'}>🔨 완제<small>조각 ${need}</small></button><button class="gear-btn main" data-s="star" ${cur != null && !max && dups ? '' : 'disabled'}>${stars((cur ?? 0) + 2)}<small>완제 ${dups} / 1</small></button></div>
      <div class="sig-acts sm"><button class="gear-btn${here ? ' main' : ''}" data-s="eq" ${cur != null && cardId && !exOn ? '' : 'disabled'}>${here ? '해제' : '장착'}</button><button class="gear-btn" data-s="swap">교체</button><button class="gear-btn" data-s="ex">🔄 교환</button><button class="gear-btn" data-s="gacha">뽑기</button></div>`, 'item sig');
    bindTabs(m);
    m.querySelector('[data-s="swap"]').onclick = () => { m.remove(); genList(cardId, d.rarity); };   // 디버그 92-3: 교체 → 범용 증표 목록 (조각 교환 '교환'은 그대로)
    m.querySelector('[data-s="craft"]').onclick = async e => { const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(d.icon, 'sigil')}</div><div>조각 ${need} → <b>${esc(d.name)}</b></div>`)) return;
      b.disabled = true; const r = await rpc('gsigil_craft', { p_gid: id }); if (r) { m.remove(); toast(`🔨 ${d.name}${r.dup ? ' +1' : ''}`); genPop(id, cardId); } else b.disabled = false; };
    m.querySelector('[data-s="star"]').onclick = async e => { const b = e.currentTarget;
      b.disabled = true; const r = await rpc('gsigil_enhance', { p_gid: id }); if (r) { m.remove(); deckNote(); genPop(id, cardId); } else b.disabled = false; };
    bindGrow(m, 'gen', id, () => genPop(id, cardId));
    m.querySelector('[data-s="ex"]').onclick = () => { m.remove(); exchangePop(id, cardId); };
    m.querySelector('[data-s="gacha"]').onclick = () => { m.remove(); sigilGacha(); };
    m.querySelector('[data-s="eq"]').onclick = async () => { const r = await rpc('gsigil_equip', { p_gid: id, p_card: here ? null : cardId }); if (r) { m.remove(); deckNote(); genPop(id, cardId); } };
  }
  function genPopOld(id, cardId) {
    const d = GEN()[id];
    const g = GR(), dups = g?.dups?.['gen:' + id] || 0;
    const o = (st.gsigils || []).find(x => x.gid === id), cur = o?.plus ?? null, fr = o?.frags || 0, nx = cur == null ? 0 : cur + 1, need = craftNeed(d.rarity, nx), max = cur === 5;
    const exOn = (st.sigils || []).some(s => s.card === cardId && s.plus != null && !s.off), here = o?.equipped_card === cardId;
    const who = o?.equipped_card && !here ? (window.TCG?.cardById?.(o.equipped_card)?.name || '') : '';
    const m = g ? pop(`<div class="gear-big">${img(d.icon, 'sigil', cur == null ? 'dim' : '')}</div><b>${esc(d.name)}</b> <span class="gear-plus">${esc(d.rarity)}</span>${cur != null ? ` ${stars(cur + 1)}` : ''}
      ${who ? `<div class="gear-dim">${esc(who)}</div>` : ''}${stepsHTML(d, cur)}${growHTML('gen:' + id, d.rarity, cur)}
      <div class="sig-bar"><i style="width:${Math.min(100, fr / (need || 1) * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>
      <div class="gear-acts"><button class="gear-btn main" data-s="craft" ${fr >= need ? '' : 'disabled'}>🔨 완제<small>조각 ${need}</small></button>${cur != null && !max ? `<button class="gear-btn main" data-s="star" ${dups ? '' : 'disabled'}>${stars(cur + 2)}<small>완제 ${dups} / 1</small></button>` : ''}
        ${cur != null && cardId && !exOn ? `<button class="gear-btn" data-s="eq">${here ? '해제' : '장착'}</button>` : ''}
        <button class="gear-btn" data-s="ex">🔄</button><button class="gear-btn" data-s="gacha">뽑기</button></div>`, 'item') : pop(`<div class="gear-big">${img(d.icon, 'sigil', cur == null ? 'dim' : '')}</div><b>${esc(d.name)}</b> <span class="gear-plus">${esc(d.rarity)}${cur != null ? ` · LV${cur + 1}` : ''}</span>
      ${who ? `<div class="gear-dim">${esc(who)}</div>` : ''}${stepsHTML(d, cur)}
      ${max ? '<div class="gear-dim">LV6</div>' : `<div class="sig-bar"><i style="width:${Math.min(100, fr / (need || 1) * 100)}%"></i><span>조각 ${fr} / ${need}</span></div>`}
      <div class="gear-acts">${max ? '' : `<button class="gear-btn main" data-s="up" ${fr >= need ? '' : 'disabled'}>${cur == null ? '🔨 만들기' : `⬆️ LV${nx + 1}`}<small>조각 ${need}</small></button>`}
        ${cur != null && cardId && !exOn ? `<button class="gear-btn" data-s="eq">${here ? '해제' : '장착'}</button>` : ''}
        <button class="gear-btn" data-s="ex">🔄</button><button class="gear-btn" data-s="gacha">뽑기</button></div>`, 'item');
    bindTabs(m);
    m.querySelector('[data-s="craft"]')?.addEventListener('click', async e => { const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(d.icon, 'sigil')}</div><div>조각 ${need} → <b>${esc(d.name)}</b></div>`)) return;
      b.disabled = true; const r = await rpc('gsigil_craft', { p_gid: id }); if (r) { m.remove(); toast(`🔨 ${d.name}${r.dup ? ' +1' : ''}`); genPop(id, cardId); } else b.disabled = false; });
    m.querySelector('[data-s="star"]')?.addEventListener('click', async e => { const b = e.currentTarget;
      b.disabled = true; const r = await rpc('gsigil_enhance', { p_gid: id }); if (r) { m.remove(); deckNote(); genPop(id, cardId); } else b.disabled = false; });
    bindGrow(m, 'gen', id, () => genPop(id, cardId));
    m.querySelector('[data-s="ex"]').onclick = () => { m.remove(); exchangePop(id, cardId); };
    m.querySelector('[data-s="gacha"]').onclick = () => { m.remove(); sigilGacha(); };
    m.querySelector('[data-s="up"]')?.addEventListener('click', async e => { const b = e.currentTarget;
      if (!await ask(`<div class="gear-big">${img(d.icon, 'sigil')}</div><div>${cur == null ? `조각 ${need}개로 <b>${esc(d.name)}</b> 제작` : `조각 ${need}개 · LV${cur + 1} → LV${nx + 1}`}</div>`)) return;
      b.disabled = true; const r = await rpc(cur == null ? 'gsigil_craft' : 'gsigil_enhance', { p_gid: id }); if (r) { m.remove(); genPop(id, cardId); } else b.disabled = false; });
    m.querySelector('[data-s="eq"]')?.addEventListener('click', async () => { const r = await rpc('gsigil_equip', { p_gid: id, p_card: here ? null : cardId }); if (r) { m.remove(); deckNote(); genPop(id, cardId); } });
  }

  // ===== 증표 뽑기 (서버: supabase/sigil_gacha_staging.sql — 추첨·천장·지급은 전부 서버) =====
  const RC = { N: 'n', R: 'r', HR: 'hr', SR: 'sr', UR: 'ur', MR: 'mr' };
  const gemI = '<img class="ui-ic" src="img/ui/guild/cur_gem.webp" alt="">';
  async function gstatus() {
    const { data, error } = await sb().rpc('sgacha_status');
    if (error) { toast(/sgacha|schema cache|Could not find|does not exist/.test(error.message) ? '🔒 증표 뽑기' : `⚠️ ${String(error.message || '').replaceAll('인재', '카드')}`); return null; }
    return data;
  }
  async function grpc(fn, args) {
    const { data, error } = await sb().rpc(fn, args);
    if (error) { const m = error.message || ''; toast(/not enough gem/.test(m) ? '🔮 심연석이 부족해요' : /not enough ticket/.test(m) ? '뽑기권이 부족해요' : /already claimed|not done|not ready/.test(m) ? '지금은 받을 수 없어요' : `⚠️ ${String(m).replaceAll('인재', '카드')}`); return null; }
    await load(true); window.VRGem?.status?.(true); return data;
  }
  const PUZZLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h4.5a2.5 2.5 0 1 1 5 0H18v4.5a2.5 2.5 0 1 1 0 5V22H4z" fill="currentColor"/></svg>';   // 조각 표시 (직소 퍼즐)
  const rTile = r => `<div class="gear-drop sg-${RC[r.rarity] || 'sr'}"><b class="sg-pz" title="조각">${PUZZLE}</b><div class="sg-ic">${img(icn(r.id), 'sigil')}<em>×${+r.n}</em></div><span>${esc(lbl(r.id))}</span></div>`;
  function gachaRates(S) {
    const pc = x => `${+(+x).toFixed(4)}%`, cfg = S.cfg || {};
    const rows = S.rates.map(c => { const per = c.pct / c.items.length;
      return `<div class="sg-rate"><b>${esc(c.label)} ${pc(c.pct)}</b><small>${c.items.length}종 · 각 ${pc(per)}${c.cat === 'ex' || c.cat === 'mr_ex' ? ' (보유 카드 우선)' : ''}</small></div>`; }).join('');
    const sum = S.rates.filter(c => c.forced_w > 0).reduce((a, c) => a + +c.forced_w, 0);
    pop(`<b>증표 뽑기 확률</b><div class="gear-dim">1회 조각 ${cfg.frags}개 · ${gemI}${fmt(cfg.price_1)} · 10회 ${gemI}${fmt(cfg.price_10)}</div>${rows}
      <div class="gear-dim">천장 ${cfg.pity_ur}회 UR 이상 확정: ${S.rates.filter(c => c.forced_w > 0).map(c => `${esc(c.label)} ${pc(c.forced_w / sum * 100)}`).join(' · ')}</div>
      <div class="gear-dim">누적 ${cfg.pity_pick}회마다 전용 증표 선택 조각 ${cfg.pick_frags}개</div>`, 'item');
  }
  async function sigilGacha() {
    if (window.VRStory?.openShop && window.VRSigilSummon) { document.querySelectorAll('.gear-pop-bg:not(.vr-in-page)').forEach(x => x.remove()); return window.VRStory.openShop('sigil'); }   // 12/5 증표 소환 개편: 카드 소환 화면의 '증표 소환'으로
    if (window.VRUnlocks && !window.VRUnlocks.guard('sigil')) return;
    if (!sb() || !window.VRCloud?.user) return toast('로그인이 필요해요');
    await load(); let S = await gstatus(); if (!S) return;
    await window.VRGem?.status?.(true);
    const m = pop('', 'item'); let busy = false;
    const draw = () => {
      const c = S.cfg, gem = window.VRGem?.now?.gem ?? 0, pp = S.pulls % c.pity_pick, tk = S.tickets;
      m.querySelector('.gear-pop').innerHTML = `<div class="gear-bag-top"><b>증표 뽑기</b><span>${gemI} <b>${fmt(gem)}</b> · 🎟 <b>${tk}</b></span></div>
        <div class="sig-bar"><i style="width:${pp / c.pity_pick * 100}%"></i><span>${pp} / ${c.pity_pick}</span></div>
        <div class="gear-acts"><button class="gear-btn main" data-p="1:gem">1회<small>${gemI}${fmt(c.price_1)}</small></button><button class="gear-btn main" data-p="10:gem">10회<small>${gemI}${fmt(c.price_10)}</small></button></div>
        ${tk ? `<div class="gear-acts"><button class="gear-btn" data-p="1:ticket">🎟 1회</button>${tk >= 10 ? '<button class="gear-btn" data-p="10:ticket">🎟 10회</button>' : ''}</div>` : ''}
        <div class="gear-acts">${S.free_ready ? '<button class="gear-btn main" data-free>무료 1회</button>' : ''}${S.pity_ready ? `<button class="gear-btn main" data-pity>선택 ${S.pity_ready}</button>` : ''}<button class="gear-btn" data-rates>확률</button></div>`;
      m.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { if (busy) return; const [n, mode] = b.dataset.p.split(':'), k = +n;
        if (mode === 'gem' && !await ask(`<div>${gemI} ${fmt(k === 10 ? c.price_10 : c.price_1)}</div><div>${k}회 뽑기</div>`)) return;
        busy = true; const r = await grpc('sgacha_pull', { p_n: k, p_mode: mode }); busy = false; if (!r) return;
        S = { ...S, ...r }; shown(r.results); });
      m.querySelector('[data-free]')?.addEventListener('click', async () => { if (busy) return; busy = true; const r = await grpc('sgacha_free'); busy = false; if (!r) return; S = { ...S, ...r }; shown(r.results); });
      m.querySelector('[data-pity]')?.addEventListener('click', () => pityPick());
      m.querySelector('[data-rates]').onclick = () => gachaRates(S);
    };
    const shown = list => { const q = pop(`<div class="gear-drops">${list.map(rTile).join('')}</div><div class="gear-acts"><button class="gear-btn main" data-ok>확인</button></div>`, 'item');
      q.querySelector('[data-ok]').onclick = () => { q.remove(); if (m.isConnected) draw(); }; };
    const pityPick = () => { const q = pop(`<b>전용 증표 선택</b><div class="gear-dim">조각 ${S.cfg.pick_frags}개</div><div class="gear-drops">${Object.keys(V2()).map(c => `<button class="gear-drop" data-c="${c}">${img(icn(c), 'sigil')}<span>${esc(CHAR[c])}</span></button>`).join('')}</div>`, 'item');
      q.querySelectorAll('[data-c]').forEach(x => x.onclick = async () => { const c = x.dataset.c;
        if (!await ask(`<div class="gear-big">${img(icn(c), 'sigil')}</div><div>${esc(CHAR[c])} 조각 ${S.cfg.pick_frags}개</div>`)) return;
        const r = await grpc('sgacha_pity_claim', { p_card: c }); if (!r) return; q.remove(); S = { ...S, ...r }; toast(`${CHAR[c]} 조각 +${r.n}`); if (m.isConnected) draw(); }); };
    window.VRPages?.host?.('sigilgacha', '증표 뽑기', m);
    draw();
  }
  // 교환: 다른 증표 조각 (rate) → 이 증표 1 (전용·범용 모두)
  const lbl = id => GEN()[id]?.name || CHAR[id] || id, icn = id => GEN()[id]?.icon || sigIcon(id);
  function exchangePop(to, ctx = to) {
    const xr = cost.xr, gen = !!GEN()[to];
    const from = [...(st.sigils || []).filter(s => s.card !== to && s.frags >= xr && sigils[s.card]).map(s => ({ id: s.card, frags: s.frags })),
      ...(st.gsigils || []).filter(x => x.gid !== to && x.frags >= xr && GEN()[x.gid]).map(x => ({ id: x.gid, frags: x.frags }))];
    const m = pop(`<div class="gear-big">${img(icn(to), 'sigil')}</div><b>${esc(lbl(to))} 조각 받기</b><div class="gear-dim">${xr}개 → 1개</div>
      <div class="gear-drops">${from.map(s => `<button class="gear-drop" data-f="${s.id}">${img(icn(s.id), 'sigil')}<span>${esc(lbl(s.id))} ${s.frags}</span></button>`).join('') || '<div class="gear-dim">교환할 조각이 없어요</div>'}</div>`, 'item');
    m.querySelectorAll('[data-f]').forEach(b => b.onclick = async () => { const f = from.find(s => s.id === b.dataset.f), mx = Math.floor(f.frags / xr);
      const n = await new Promise(res => { const q = pop(`<b>몇 개 받을까요?</b><div class="gear-dim">${esc(lbl(f.id))} 조각 ${xr}개당 1개 · 최대 ${mx}</div>
        <div class="gear-acts">${[...new Set([1, 5, 10, mx])].filter(k => k >= 1 && k <= mx).map(k => `<button class="gear-btn" data-k="${k}">${k === mx ? `최대 ${k}` : k}개</button>`).join('')}</div>`, 'item');
        const o = new MutationObserver(() => { if (!q.isConnected) { o.disconnect(); res(0); } }); o.observe(document.body, { childList: true });
        q.querySelectorAll('[data-k]').forEach(k => k.onclick = () => { o.disconnect(); q.remove(); res(+k.dataset.k); }); });
      if (!n) return;
      if (!await ask(`<div class="gear-drops"><div class="gear-drop">${img(icn(f.id), 'sigil')}<span>−${n * xr}</span></div><div class="gear-drop">${img(icn(to), 'sigil')}<span>+${n}</span></div></div><div>${esc(lbl(f.id))} 조각 ${n * xr}개를 ${esc(lbl(to))} 조각 ${n}개로 바꿀까요?</div>`)) return;
      const r = await rpc('sigil_exchange', { p_from: f.id, p_to: to, p_n: n }); if (r) { m.remove(); if (gen) genPop(to, ctx); else sigilPop(to); } });
  }

  const MOD = { hit_pct: v => `타격 ${v}%`, hits: v => `${v}회`, bleed_pct: v => `출혈 ${v}%`, cooldown: v => `쿨타임 ${v}`, mp: v => `MP ${v}`, fallback_hp_pct: v => `대체 대상 HP -${v}%`, targets: v => `대상 ${v}명`, duration: v => `${v}턴`,
    vs_bleed_dmg_pct: v => `출혈 대상 피해 +${v}%`, on_kill_extra_hits: v => `처치 시 추가 ${v}회`, bleed_dmg_pct: v => `출혈 피해 ${v}%`, hp_pct: v => `HP -${v.join('%·')}%`, cap: v => `상한 ${v.join('·')}`, cc_pct: v => `혼란·교란 ${v}%`, cc_then_bleed: () => '혼란 뒤 출혈' };
  const modTxt = o => Object.entries(o).filter(([k]) => MOD[k]).map(([k, v]) => MOD[k](v)).join(' · ');
  const sigTxt = s => !s ? '' : ['a', 'b', 'also', null].map(k => { const o = k ? s[k] : s; if (!o) return ''; const t = modTxt(o); return t ? `<div>${o.skill ? `<b>${esc(o.skill)}</b> ` : ''}${t}</div>` : ''; }).join('');

  // 장비 상세
  // 장착한 카드: 작은 썸네일만 (테두리 = 그 카드 등급 색, 이름은 title/alt)
  const RSHORT = { 'NORMAL': 'n', 'RARE': 'r', 'HIGH RARE': 'hr', 'SUPER RARE': 'sr', 'ULTRA RARE': 'ur', 'MYTHIC RARE': 'mr', 'LEGENDARY RARE': 'lr' };
  function whoHTML(cardId) {
    if (!cardId) return ''; const c = window.TCG?.cardById?.(cardId);
    const src = window.cardThumb ? window.cardThumb(cardId) : `/img/bt_img/${cardId}.webp`;
    return `<span class="gear-who rar-${RSHORT[c?.grade] || 'n'}" title="장착: ${esc(c?.name || '')}"><img src="${src}" alt="${esc(c?.name || '장착한 카드')}" loading="lazy"></span>`;
  }
  function itemPop(g, ctx = {}) {
    const d = defs?.[g?.def]; if (!d) return; const slot = slotOf(g);
    const m = pop(`<div class="gear-big gt${d.tier}">${img(iconOf(d), slot)}${whoHTML(g.card)}</div>
      <div class="gear-name gt${d.tier}"><small>${TIER[d.tier]}</small> ${esc(d.name)}${g.plus || ctx.readOnly ? ` <span class="gear-plus">+${g.plus || 0}</span>` : ''}</div>
      <div class="gear-main">${mainTxt(d)}</div>
      ${(g.opts || []).map(o => `<div class="gear-opt">${esc(OPT[o.opt] || o.opt)} +${o.v}${o.opt === 'cooldown' ? '' : '%'}</div>`).join('')}
      ${ctx.readOnly ? `<div class="gear-dim">현재 연마 +${g.plus || 0} · 보기 전용</div>` : `<div class="gear-acts">
        ${ctx.cardId && g.card !== String(ctx.cardId) ? '<button data-a="equip" class="gear-btn main">장착</button>' : ''}
        ${g.card ? '<button data-a="unequip" class="gear-btn">해제</button>' : ''}
        ${ctx.cardId && g.card === String(ctx.cardId) ? '<button data-a="swap" class="gear-btn">바꾸기</button>' : ''}
        <button data-a="lock" class="gear-btn">${g.locked ? '<img class="ui-ic" src="img/ui/unlock.webp" alt="">잠금 해제' : '<img class="ui-ic" src="img/ui/lock.webp" alt="">잠금'}</button></div>
      <div class="gear-acts">
        ${cost.enh[g.plus + 1] ? `<button data-a="enh" class="gear-btn">⬆️ 강화 +${g.plus + 1}<small><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(cost.enh[g.plus + 1].gold)} <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">${cost.enh[g.plus + 1].dust}</small></button>` : ''}
        ${d.opt_count && cost.rr[d.tier] ? `<button data-a="rr" class="gear-btn"><img class="ui-ic" src="img/ui/reroll.webp" alt="">재설정<small><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(cost.rr[d.tier].gold)} <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">${cost.rr[d.tier].dust}</small></button>` : ''}
        ${!g.locked && !g.card && cost.salv[d.tier] ? `<button data-a="dis" class="gear-btn">🔨 분해<small><img class="ui-ic" src="img/ui/cur_dust.webp" alt="">+${cost.salv[d.tier].dust}</small></button><button data-a="sell" class="gear-btn"><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">매각<small>+${fmt(cost.salv[d.tier].gold)}</small></button>` : ''}</div>
      <div class="gear-dim"><img class="ui-ic" src="img/ui/cur_dust.webp" alt="">장비 가루 ${fmt(st.dust || 0)}</div>`}`, 'item');
    const done = () => { m.remove(); ctx.reopen?.(); ctx.back?.(); };
    m.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { b.disabled = true; const a = b.dataset.a;
      if (a === 'swap') { m.remove(); return bag({ slot, cardId: ctx.cardId, reopen: ctx.reopen }); }
      if (['enh', 'rr', 'dis', 'sell'].includes(a)) {
        const c = a === 'enh' ? cost.enh[g.plus + 1] : a === 'rr' ? cost.rr[d.tier] : cost.salv[d.tier];
        const q = a === 'enh' ? `+${g.plus} → <b>+${g.plus + 1}</b> (확정 성공)<br><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(c.gold)} · <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">${c.dust} 사용` : a === 'rr' ? `부옵션을 다시 굴려요 (지금 값은 사라져요)<br><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(c.gold)} · <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">${c.dust} 사용`
          : a === 'dis' ? `분해하면 <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">장비 가루 ${c.dust}개를 받아요` : `매각하면 <img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(c.gold)} 골드를 받아요`;
        if (!await ask(`<div class="gear-big gt${d.tier}">${img(iconOf(d), slot)}</div>${d.tier >= 6 && a === 'dis' ? '<div class="gear-warn">⚠️ 이벤트 장비예요. 다시 얻기 어려워요</div>' : ''}<div>${q}</div>`, a === 'dis' || a === 'sell')) { b.disabled = false; return; }
        if (d.tier >= 6 && (a === 'dis' || a === 'sell') && !await ask(`<div class="gear-warn">⚠️ 정말 ${TIER[d.tier]} 장비를 ${a === 'dis' ? '분해' : '매각'}할까요?</div>`, true)) { b.disabled = false; return; }
        const r = await rpc(a === 'enh' ? 'gear_enhance' : a === 'rr' ? 'gear_reroll' : a === 'dis' ? 'gear_dismantle' : 'gear_sell', a === 'enh' || a === 'rr' ? { p_gear: g.id } : { p_ids: [g.id] });
        if (!r) { b.disabled = false; return; }
        if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); else window.VRPlayer?.wallet?.(true);
        m.remove(); ctx.reopen?.(); ctx.back?.();
        if (a === 'enh' || a === 'rr') { const ng = st.gear.find(x => x.id === g.id); if (ng) itemPop(ng, ctx); }
        return;
      }
      const r = a === 'equip' ? await rpc('gear_equip', { p_gear: g.id, p_card: String(ctx.cardId) }) : a === 'unequip' ? await rpc('gear_unequip', { p_gear: g.id }) : await rpc('gear_lock', { p_gear: g.id, p_locked: !g.locked });
      if (r) done(); else b.disabled = false; });
  }

  // 가방 (slot 지정 시 그 슬롯만, cardId 있으면 고르면 장착)
  async function bag(ctx = {}) {
    if (window.VRUnlocks && !window.VRUnlocks.guard('gear')) return;
    if (!await load()) return toast('장비를 불러오지 못했어요');
    let filt = ctx.slot || 'all', pick = null;   // pick: 여러 개 선택 모드 (Set)
    const m = pop('', 'bag');
    if (!ctx.cardId) window.VRPages?.host?.('gearbag', '🎒 장비 가방', m);   // 가방 메뉴 = 페이지 (카드 장착 칸에서 열 땐 예전처럼 작은 창)
    const draw = () => {
      const list = (st.gear || []).filter(g => filt === 'all' || slotOf(g) === filt).sort((a, b) => (defs[b.def]?.tier || 0) - (defs[a.def]?.tier || 0) || b.plus - a.plus);
      const nx = st.next_expand;
      m.querySelector('.gear-pop').innerHTML = `<div class="gear-bag-top"><b><img class="ui-ic" src="img/ui/bag.webp" alt="">${st.count}/${st.slots}</b>${nx ? `<button class="gear-btn" data-x>+10칸 ${window.VRIcon?.cur?.('gem') || window.VRGem?.ICON || '🔮'} ${nx.gem}</button>` : '<small>최대</small>'}</div>
        <div class="gear-tabs">${[['all', '전체'], ...SLOTS].map(([k, l]) => `<button data-f="${k}" class="${filt === k ? 'on' : ''}">${k === 'all' ? '' : img(sil(k), k)}${l}</button>`).join('')}</div>
        ${ctx.cardId ? '' : `<div class="gear-sel">${pick ? `${[1, 2, 3, 4, 5].map(t => `<button data-t="${t}" class="gt${t}">${TIER[t]}</button>`).join('')}<button data-pk>취소</button>` : `<small><img class="ui-ic" src="img/ui/cur_dust.webp" alt="">가루 ${fmt(st.dust || 0)}</small><button class="gear-btn" data-pk>☑️ 여러 개 정리</button>`}</div>`}
        <div class="gear-grid">${list.map(g => { const d = defs[g.def]; return `<button class="gear-cell gt${d.tier} ${pick?.has(g.id) ? 'pick' : ''} ${pick && (g.locked || g.card) ? 'nopick' : ''}" data-g="${g.id}" title="${esc(d.name)}">${img(iconOf(d), slotOf(g))}${g.plus ? `<i>+${g.plus}</i>` : ''}${g.card ? '<b class="gear-eq">E</b>' : ''}${g.locked ? '<b class="gear-lk"><img class="ui-ic" src="img/ui/lock.webp" alt=""></b>' : ''}<span class="gear-cell-name">${esc(d.name)}</span></button>`; }).join('') || '<div class="gear-dim">ℹ️ 장비 없음</div>'}</div>`;
      if (pick) { const sel = st.gear.filter(g => pick.has(g.id)), sum = k => sel.reduce((a, g) => a + (cost.salv[defs[g.def].tier]?.[k] || 0), 0);
        m.querySelector('.gear-pop').insertAdjacentHTML('beforeend', `<div class="gear-acts gear-bulk"><b>${sel.length}개 선택</b><button class="gear-btn" data-bk="dis" ${sel.length ? '' : 'disabled'}>🔨 분해 <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">+${sum('dust')}</button><button class="gear-btn main" data-bk="sell" ${sel.length ? '' : 'disabled'}><img class="ui-ic" src="img/ui/cur_gold.webp" alt="">매각 +${fmt(sum('gold'))}</button></div>`);
        m.querySelectorAll('[data-bk]').forEach(b => b.onclick = async () => { const dis = b.dataset.bk === 'dis', hi = sel.some(g => defs[g.def].tier >= 5);
          if (!await ask(`<div class="gear-drops">${sel.slice(0, 15).map(g => `<div class="gear-drop gt${defs[g.def].tier}">${img(iconOf(defs[g.def]), slotOf(g))}</div>`).join('')}${sel.length > 15 ? `<div class="gear-dim">외 ${sel.length - 15}개</div>` : ''}</div>
            ${hi ? '<div class="gear-warn">⚠️ 영웅 이상 장비가 섞여 있어요</div>' : ''}<div>${sel.length}개를 ${dis ? `분해해서 <img class="ui-ic" src="img/ui/cur_dust.webp" alt="">가루 ${sum('dust')}개` : `매각해서 <img class="ui-ic" src="img/ui/cur_gold.webp" alt="">${fmt(sum('gold'))} 골드`}를 받을까요?</div>`, true)) return;
          b.disabled = true; const r = await rpc(dis ? 'gear_dismantle' : 'gear_sell', { p_ids: sel.map(g => g.id) });
          if (r) { if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); toast(dis ? `✨ 장비 가루 +${r.dust_got}` : `🪙 골드 +${fmt(r.gold)}`); pick = null; } if (m.isConnected) draw(); });
      }
      m.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { pick = pick ? null : new Set(); draw(); });
      m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = +b.dataset.t, ids = list.filter(g => defs[g.def].tier === t && !g.locked && !g.card).map(g => g.id);
        const all = ids.length && ids.every(i => pick.has(i)); ids.forEach(i => all ? pick.delete(i) : pick.add(i)); draw(); });
      m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filt = b.dataset.f; draw(); });
      m.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = st.gear.find(x => String(x.id) === b.dataset.g);
        if (pick) { if (g.locked || g.card) return toast('🔒 잠금·장착 중인 장비는 고를 수 없어요'); pick.has(g.id) ? pick.delete(g.id) : pick.add(g.id); return draw(); }
        if (ctx.cardId && !g.card) { rpc('gear_equip', { p_gear: g.id, p_card: String(ctx.cardId) }).then(r => { if (r) { m.remove(); ctx.reopen?.(); } }); return; }
        itemPop(g, { cardId: ctx.cardId, back: () => { if (m.isConnected) draw(); } }); });
      const x = m.querySelector('[data-x]'); if (x) x.onclick = async () => { if (!await window.VRAsk(`가방을 10칸 늘릴까요? (보석 ${nx.gem})`)) return; x.disabled = true; const r = await rpc('gear_expand', {}); if (r) { window.VRGem?.status?.(true); } if (m.isConnected) draw(); };
    };
    draw();
  }

  // 획득 장비 (결과 화면): 서버 gear_drops_take → 그림 위주 팝업. 상자·우편행은 표시만
  const SRC = { story_sweep: '소탕', tower: '탑', raid: '토벌', raid_clear: '토벌 처치 상자', raid_rank: '토벌 순위 상자' };
  const tileOf = x => { const d = defs?.[x.def_id];
    if (x.kind === 'sigil') return `<div class="gear-drop">${img(sigIcon(x.def_id), 'sigil')}${x.mail ? '<b><img class="ui-ic" src="img/ui/mailbox.webp" alt=""></b>' : ''}<span>${x.def_id === 'sigilpick' ? '증표 조각 (선택)' : `${esc(CHAR[x.def_id] || '')} 조각`}</span></div>`;
    if (x.kind === 'box') return `<div class="gear-drop box gt${x.tier}"><span class="gear-box"><img class="ui-ic" src="img/ui/gear_box.webp" alt=""></span><span>${TIER[x.tier] || ''} 상자</span></div>`;
    return d ? `<div class="gear-drop gt${d.tier}">${img(iconOf(d), d.slot)}${x.mail ? '<b><img class="ui-ic" src="img/ui/mailbox.webp" alt=""></b>' : ''}<span>${esc(d.name)}</span></div>` : ''; };
  async function showDrops() {
    if (off || !sb() || !window.VRCloud?.user) return [];
    const { data, error } = await sb().rpc('gear_drops_take'); if (error || !data?.length) return [];
    if (!defs) await load(true); else load(true);
    const mail = data.some(x => x.mail || x.kind === 'box');
    if (mail) refreshUnread(true);   // 우편함으로 간 장비·상자 → 뱃지 바로 갱신
    const m = pop(`<div class="gear-drops-h"><img class="ui-ic" src="img/ui/cur_dust.webp" alt="">장비 획득</div><div class="gear-drops">${data.map(tileOf).join('')}</div>
      ${mail ? '<div class="gear-dim">📬 일부 우편함</div><button class="gear-btn main" data-mb><img class="ui-ic" src="img/ui/mailbox.webp" alt="">우편함</button>' : ''}<div class="gear-acts"><button class="gear-btn main" data-ok>확인</button></div>`, 'drops');
    m.querySelector('[data-mb]')?.addEventListener('click', e => { e.target.closest('.gear-pop-bg').remove(); mailbox(); });
    m.querySelector('[data-ok]')?.addEventListener('click', () => m.remove());
    await new Promise(res => {
      if (!m.isConnected) return res();
      const o = new MutationObserver(() => { if (!m.isConnected) { o.disconnect(); res(); } });
      o.observe(document.body, { childList: true });
    });
    return data;
  }
  // 우편함: 장비는 받기, 상자는 슬롯 골라 열기
  // --- 메시지 우편 (supabase/mail_v2.sql) ---
  // 안 읽은 우편 수: mail_unread 는 서버에서 전체우편·시즌패스·상점 우편 동기화까지 돌려서 무거움 →
  // 15초 안에 다시 부르면 저장해 둔 값을 다시 알리기만 하고, 동시에 여러 번 불러도 요청은 1번만. 받기·읽기 뒤에는 force.
  // 우편함 목록(mail_list)을 받았으면 그 목록으로 직접 셈 (서버 mail_unread 와 같은 조건)
  let unread = null, unreadAt = 0, unreadUid = null, unreadP = null, unreadSeq = 0, lastList = null;
  const UNREAD_TTL = 15000;
  const curUid = () => window.VRCloud?.user?.id || null;
  const unreadOf = list => (list || []).filter(x => x.kind !== 'msg' || !x.read || hasAtt(x.payload)).length;
  const emitUnread = () => { document.dispatchEvent(new CustomEvent('vr-mail-unread', { detail: unread })); return unread; };
  const setUnread = n => { unreadSeq++; unread = n; unreadAt = n == null ? 0 : Date.now(); unreadUid = curUid(); return emitUnread(); };
  function refreshUnread(force) {
    if (!force && unread != null && unreadUid === curUid() && Date.now() - unreadAt < UNREAD_TTL) return Promise.resolve(emitUnread());
    if (!force && unreadP) return unreadP;
    const seq = unreadSeq;
    let p = null;   // 로그인 전 sb()가 없으면 await 전에 바로 실패해 p 초기화 전에 p를 읽던 오류(Cannot access 'p' before initialization) 방지
    p = (async () => { let n = null; try { const { data, error } = await sb().rpc('mail_unread'); n = error ? null : (data | 0); } catch { n = null; }
      if (unreadP === p) unreadP = null; return seq === unreadSeq ? setUnread(n) : emitUnread(); })();
    unreadP = p; return p;
  }
  const CURN = { gold: '🪙 골드', blood: '🩸 순수한 피', shard: '💠 이상한 조각', soul: '🔥 각성자의 혼' };
  const hasAtt = p => !!p && Object.keys(p).length > 0;
  const attTxt = p => { p = p || {}; const a = [];
    if (p.gem) a.push(`${window.VRIcon?.cur?.('gem') || window.VRGem?.ICON || '🔮'} 심연석 ${fmt(p.gem)}`); if (p.gem_paid) a.push(`${window.VRIcon?.cur?.('gem') || window.VRGem?.ICON || '🔮'} 유료 심연석 ${fmt(p.gem_paid)}`); if (p.tickets) a.push(`<img class="ui-ic tk-ic prem" src="img/ui/ticket.webp" alt="프리미엄 소환권"><span class="tk-name prem">프리미엄 소환권</span> ${p.tickets}`); if (p.special_tickets) a.push(`<img class="ui-ic tk-ic sp" src="img/ui/ticket_special.webp" alt="스페셜 소환권"><span class="tk-name sp">스페셜 소환권</span> ${p.special_tickets}`); if (p.sigil_tickets) a.push(`<img class="ui-ic tk-ic tk-sig" src="img/ui/ticket.webp" alt="">프리미엄 증표 소환권 ${p.sigil_tickets}`); if (p.sigil_sp_tickets) a.push(`<img class="ui-ic tk-ic tk-sig sp" src="img/ui/ticket_special.webp" alt="">스페셜 증표 소환권 ${p.sigil_sp_tickets}`); if (p.ur_tickets) a.push(`🎫 UR 확정권 ${p.ur_tickets}장`); if (p.stamina) a.push(`${window.VRIcon?.cur?.('stamina') || '⚡'} 행동력 ${fmt(p.stamina)}`);
    if (p.drink) a.push(`<img class="ui-ic drk-ic paid" src="img/ui/cur_drink_paid.webp" alt="유료 드링크"><span class="drk-name paid">유료 드링크</span> ${fmt(p.drink)}`); if (p.drink_bound) a.push(`<img class="ui-ic drk-ic free" src="img/ui/cur_drink_free.webp" alt="무료 드링크"><span class="drk-name free">무료 드링크</span> ${fmt(p.drink_bound)}`); if (p.card) a.push(`🎴 ${esc((window.VRStory?.api?.card?.(p.card) || window.TCG?.cardById?.(p.card))?.name || '카드')} 1장`); if (typeof p.cards === 'number') a.push(`🎴 카드 ${p.cards}장`);
    Object.entries(p.cur || {}).forEach(([k, v]) => a.push(`${CURN[k] || k} ${fmt(v)}`)); if (p.gear) a.push(`🛡️ ${esc(defs[p.gear]?.name || '장비')}`); return a.join(' · '); };
  const forever = t => !t || /infinity/i.test(String(t)) || !Number.isFinite(new Date(t).getTime()) || new Date(t).getFullYear() > 9000;
  const fmtExp = t => { if (forever(t)) return '기한 없음'; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function msgPop(ml, after) {
    if (!ml) return; const att = hasAtt(ml.payload);
    if (!ml.read) sb().rpc('mail_read', { p_id: ml.id }).then(() => { ml.read = true; if (lastList?.includes(ml)) setUnread(unreadOf(lastList)); else refreshUnread(true); });
    const q = pop(`<b class="gear-msg-t" data-clarity-mask="true">${esc(ml.title || '알림')}</b><div class="gear-msg-b" data-clarity-mask="true">${esc(ml.body || '').replace(/\n/g, '<br>')}</div>
      ${att ? `<div class="gear-msg-a">${attTxt(ml.payload)}</div>` : ''}<div class="gear-dim">${forever(ml.expires_at) ? '보관 기한 없음' : `기한 ${esc(fmtExp(ml.expires_at))}까지`}</div>
      <div class="gear-acts"><button class="gear-btn main" data-c>${att ? '받기' : '확인 (삭제)'}</button></div>`, 'item');
    q.querySelector('[data-c]').onclick = async e => { e.target.disabled = true; const r = await rpc('mail_msg_claim', { p_id: ml.id }); q.remove();
      if (r) { if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); if (r.got?.gem || r.got?.gem_paid) window.VRGem?.status?.(true); if (r.got?.stamina || r.got?.tickets) window.VRPlayer?.status?.(true); if (r.got?.special_tickets) window.VRSpecial?.refresh?.(); if (r.got?.sigil_tickets || r.got?.sigil_sp_tickets) window.VRSigilSummon?.refresh?.(); if (r.got?.drink || r.got?.drink_bound) window.VRDrink?.status?.(true); if (att) toast(`📬 받았어요: ${attTxt(ml.payload)}`.replace(/<[^>]+>/g, '')); }
      if (after) after(); else await refreshUnread(true); };
  }

  async function mailbox(ctx = {}) {
    if (!await load()) return toast('장비를 불러오지 못했어요');
    const m = pop('', 'bag');
    if (!ctx.back) window.VRPages?.host?.('mailbox', '📮 우편함', m);   // 우편함 = 페이지 (다른 창에서 이어 열 땐 작은 창)
    const close = () => { ctx.back?.(); };
    const draw = async () => {
      const { data: list, error } = await sb().rpc('mail_list'); if (error) { m.remove(); refreshUnread(true); return toast(`⚠️ ${error.message}`); }
      lastList = list || []; setUnread(unreadOf(lastList));
      const claimable = list.filter(x => x.kind === 'msg' && hasAtt(x.payload)).length;
      m.querySelector('.gear-pop').innerHTML = `<div class="gear-bag-top"><b><img class="ui-ic" src="img/ui/mailbox.webp" alt="">우편함</b>${window.VRCoupon ? '<button type="button" class="gear-coupon" data-coupon>🎁 쿠폰 입력</button>' : ''}<small><img class="ui-ic" src="img/ui/bag.webp" alt="">${st.count}/${st.slots}</small></div>
        ${claimable > 1 ? `<button type="button" class="gear-btn main gear-claim-all" data-claim-all>🎁 모두 받기 (${claimable})</button>` : ''}
        ${list.filter(x => x.kind === 'msg').map(ml => `<button class="gear-msg ${ml.read && !hasAtt(ml.payload) ? 'read' : ''}" data-msg="${ml.id}" data-clarity-mask="true"><b>${ml.read ? '' : '<i class="gear-badge">N</i> '}${esc(ml.title || '알림')}</b><span>${attTxt(ml.payload) || '메시지'}</span><small>${forever(ml.expires_at) ? '기한 없음' : `~${esc(fmtExp(ml.expires_at))}`}</small></button>`).join('')}
        <div class="gear-grid">${list.filter(x => x.kind !== 'msg').map(ml => { const p = ml.payload || {}, d = defs[p.def_id];
          if (ml.kind === 'sigil_frag') return `<button class="gear-cell" data-m="${ml.id}">${img('', 'sigil')}<i>×${p.n}</i></button>`;
          return ml.kind === 'box' ? `<button class="gear-cell gt${p.tier}" data-m="${ml.id}"><span class="gear-box"><img class="ui-ic" src="img/ui/gear_box.webp" alt=""></span></button>`
            : d ? `<button class="gear-cell gt${d.tier}" data-m="${ml.id}">${img(iconOf(d), d.slot)}</button>` : ''; }).join('') || (list.length ? '' : '<div class="gear-dim">우편이 없어요</div>')}</div>
        <details class="vr-tip"><summary>ⓘ</summary><p>보관 7일 · 상자 14일 · 메시지는 적힌 기한까지 · 시즌패스 보상은 기한 없음</p></details>`;
      m.querySelector('[data-coupon]')?.addEventListener('click', () => window.VRCoupon?.open({ after: () => { if (m.isConnected) draw(); else refreshUnread(true); } }));
      m.querySelector('[data-claim-all]')?.addEventListener('click', async e => { e.currentTarget.disabled = true; const r = await rpc('mail_claim_all');
        if (r) { if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); else window.VRPlayer?.wallet?.(true); window.VRGem?.status?.(true); window.VRPlayer?.status?.(true); if (r.got?.special_tickets) window.VRSpecial?.refresh?.(); if (r.got?.sigil_tickets || r.got?.sigil_sp_tickets) window.VRSigilSummon?.refresh?.(); if (r.got?.drink || r.got?.drink_bound) window.VRDrink?.status?.(true);
          toast(r.claimed ? `📬 ${r.claimed}통 받았어요${attTxt(r.got) ? ': ' + attTxt(r.got) : ''}${r.skipped ? ` · ${r.skipped}통은 남았어요 (가방 확인)` : ''}`.replace(/<[^>]+>/g, '') : '받을 우편이 없어요'); }
        if (m.isConnected) draw(); else refreshUnread(true); });
      m.querySelectorAll('[data-msg]').forEach(b => b.onclick = () => msgPop(list.find(x => String(x.id) === b.dataset.msg), () => { if (m.isConnected) draw(); else refreshUnread(true); }));
      m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const ml = list.find(x => String(x.id) === b.dataset.m), p = ml.payload || {};
        if (ml.kind === 'sigil_frag') {
          const ok = p.pick === 'gen' ? Object.keys(GEN()) : cost.src.filter(x => x.source === (p.pick || 'raid_select')).map(x => x.card_id);
          const q = pop(`<div class="gear-big">${img('', 'sigil')}</div><b>${p.pick === 'gen' ? '범용 ' : ''}증표 조각 ×${p.n}</b><div class="gear-dim">${p.pick === 'gen' ? '받을 증표를 고르세요' : '받을 카드를 고르세요'}</div>
            <div class="gear-drops">${ok.map(c => `<button class="gear-drop" data-c="${c}">${img(icn(c), 'sigil')}<span>${esc(lbl(c))}</span></button>`).join('')}</div>`, 'item');
          q.querySelectorAll('[data-c]').forEach(x => x.onclick = async () => { const c = x.dataset.c;
            if (!await ask(`<div class="gear-big">${img(icn(c), 'sigil')}</div><div>${esc(lbl(c))} 조각 ${p.n}개를 받을까요?</div>`)) return;
            const r = await rpc('sigil_mail_claim', { p_id: ml.id, p_card: c }); q.remove(); if (r) toast(`${lbl(c)} 조각 +${r.n}`); if (m.isConnected) draw(); });
          return;
        }
        if (ml.kind === 'box') {
          const q = pop(`<div class="gear-big gt${p.tier}"><span class="gear-box big"><img class="ui-ic" src="img/ui/gear_box.webp" alt=""></span></div><b><img class="ui-ic" src="img/ui/gear_box.webp" alt="">${TIER[p.tier]} 상자</b>
            ${p.up_tier ? `<div class="gear-dim">${p.up_pct}% 확률로 ${TIER[p.up_tier]}</div>` : ''}<div class="gear-dim">받을 칸을 고르세요</div>
            <div class="gear-tabs">${SLOTS.map(([k, l]) => `<button data-s="${k}">${img(sil(k), k)}${l}</button>`).join('')}</div>`, 'item');
          q.querySelectorAll('[data-s]').forEach(x => x.onclick = async () => { q.querySelectorAll('[data-s]').forEach(y => y.disabled = true);
            const r = await rpc('gear_box_open', { p_id: ml.id, p_slot: x.dataset.s }); q.remove();
            if (r?.gear_id) { const g = st.gear.find(y => y.id === r.gear_id); if (g) itemPop(g, {}); }
            if (m.isConnected) draw(); });
        } else {
          const d = defs[p.def_id]; const q = pop(`<div class="gear-big gt${d.tier}">${img(iconOf(d), d.slot)}</div><div class="gear-name gt${d.tier}"><small>${TIER[d.tier]}</small> ${esc(d.name)}</div>
            <div class="gear-main">${mainTxt(d)}</div>${(p.opts || []).map(o => `<div class="gear-opt">${esc(OPT[o.opt] || o.opt)} +${o.v}${o.opt === 'cooldown' ? '' : '%'}</div>`).join('')}
            <div class="gear-acts"><button class="gear-btn main" data-c>받기</button></div>`, 'item');
          q.querySelector('[data-c]').onclick = async e => { e.target.disabled = true; const r = await rpc('mail_claim', { p_id: ml.id }); q.remove(); if (r && m.isConnected) draw(); };
        } });
    };
    const o = new MutationObserver(() => { if (!m.isConnected) { o.disconnect(); close(); } }); o.observe(document.body, { childList: true });
    draw();
  }

  // 상점 상품 그림 (조직·PvP 공용): 증표 조각 · 장비 상자 · 가루
  function shopIcon(g) {
    if (g?.sigil) return g.sigil.card ? img(sigIcon(g.sigil.card), 'sigil') : img('', 'sigil');   // 선택 조각 (pick) 은 아이콘 없이 기본 그림
    if (g?.gear_box) return `<span class="gear-box"><img class="ui-ic" src="img/ui/gear_box.webp" alt=""></span>`;
    if (g?.dust) return '<span class="gear-box"><img class="ui-ic" src="img/ui/cur_dust.webp" alt=""></span>';
    return '';
  }
  const shopName = g => g?.sigil ? (g.sigil.card ? `${CHAR[g.sigil.card] || ''} 증표 조각 ×${g.sigil.n}` : `${g.sigil.pick === 'gen' ? '범용 ' : ''}증표 조각 선택 ×${g.sigil.n}`)
    : g?.gear_box ? `${TIER[g.gear_box.tier]} 장비 상자${g.gear_box.up_tier ? ` (${TIER[g.gear_box.up_tier]} ${g.gear_box.up_pct}%)` : ''}` : g?.dust ? `장비 가루 ×${g.dust}` : '';
  const LIM = { day: '오늘', week: '이번 주', month: '이번 달' };
  // PvP 상점 (혼). 구매 전 확인, 상자·선택 조각은 우편함
  async function pvpShop() {
    if (!sb() || !window.VRCloud?.user) return toast('로그인이 필요해요');
    await load();
    const m = pop('<div class="gear-dim">불러오는 중…</div>', 'bag');
    window.VRPages?.host?.('pvpshop', '🛒 PvP 상점', m);   // 페이지 시스템
    const draw = async () => {
      const { data: S, error } = await sb().rpc('pvp_shop_status'); if (error) { m.remove(); return toast(/pvp_shop|schema cache|Could not find/.test(error.message) ? '🔒 PvP 상점' : `⚠️ ${error.message}`); }
      const shown = new Set();
      m.querySelector('.gear-pop').innerHTML = `<div class="gear-bag-top"><b>🛒 PvP 상점</b><span>🔥 혼 <b>${fmt(S.soul)}</b></span></div>
        <div class="shop-grid">${S.items.map(it => { const first = !shown.has(it.grp); shown.add(it.grp);
          return `<button class="shop-it ${it.left === 0 ? 'done' : ''}" data-i="${it.item}" ${it.left === 0 ? 'disabled' : ''}><span class="shop-ic">${shopIcon(it.gives)}</span><span class="shop-nm">${esc(shopName(it.gives))}</span>
            <span class="shop-p">🔥 ${fmt(it.price)}</span>${it.limit_kind ? `<small>${LIM[it.limit_kind]} ${it.left}/${it.limit_n}${it.grp !== it.item ? ' (묶음)' : ''}</small>` : ''}</button>`; }).join('')}</div>
        <div class="gear-dim">증표 조각은 민홍기·최윤희 주 3개 (함께 셈) · 상자·선택 조각은 <img class="ui-ic" src="img/ui/mailbox.webp" alt="">우편함으로</div>`;
      m.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { const it = S.items.find(x => x.item === b.dataset.i);
        if (S.soul < it.price) return toast('🔥 혼이 부족해요');
        if (!await ask(`<div class="gear-big">${shopIcon(it.gives)}</div><b>${esc(shopName(it.gives))}</b><div>🔥 혼 ${fmt(it.price)}개로 살까요?</div>`)) return;
        b.disabled = true; const { data: r, error: e } = await sb().rpc('pvp_shop_buy', { p_item: it.item });
        if (e) toast(/limit reached/.test(e.message) ? '구매 한도를 다 썼어요' : /not enough soul/.test(e.message) ? '🔥 혼이 부족해요' : `⚠️ ${e.message}`);
        else { if (r.wallet) window.VRPlayer?.setWallet?.(r.wallet); toast(r.box_mail || r.sigil_mail ? '📬 우편함으로 보냈어요' : '구매 완료'); await load(true); }
        if (m.isConnected) draw(); });
    };
    draw();
  }

  /** 전투용: 이 카드에 낀 장비·증표 단계 (gear-core.js applyGear 입력) */
  function forCard(cardId) {
    const gear = mine(cardId).map(g => { const d = defs?.[g.def]; return d && { stat: d.main_stat, pct: +d.main_pct, plus: g.plus | 0, opts: g.opts || [] }; }).filter(Boolean);
    const sg0 = (st?.sigils || []).find(s => s.card === String(cardId)), sg = sg0 && !sg0.off ? sg0 : null;   // 해제(off)한 전용 증표는 없는 것으로
    const gs = (st?.gsigils || []).find(x => x.equipped_card === String(cardId) && x.plus != null);
    const lv = k => st?.grow?.lv?.[k] ?? null, gl = gs && lv('gen:' + gs.gid);
    return { gear, sigil: sg?.plus ?? null, sigLv: sg?.plus != null ? lv('ex:' + cardId) : null, gsig: gs ? { id: gs.gid, plus: gs.plus, ...(gl != null ? { lv: gl } : {}) } : null };
  }
  // 장비 바뀜 → PvP 방어 덱·구역 전쟁 덱은 저장할 때 서버가 장비를 담아 둠 (supabase/gear_snap.sql) → 다시 저장 안내
  let lastNote = 0;
  const deckNote = () => { const n = Date.now(); if (n - lastNote < 2500) return; lastNote = n; toast('⚠️ PvP 방어·구역 전쟁 덱 재저장'); };
  // 증표 팝업이 다 닫히면 (바뀐 게 있을 때만) 카드 화면을 다시 그려서 증표 칸에 지금 상태가 보이게 함
  new MutationObserver(() => { if (sigDirty && sigCtx && !document.querySelector('.gear-pop-bg')) { const f = sigCtx.reopen; sigDirty = false; sigCtx = null; setTimeout(() => { try { f?.(); } catch (e) { console.warn('[gear]', e?.message); } }, 0); } })
    .observe(document.body, { childList: true });
  // 로그인하면 장비 미리 불러오기 (전투·카드 화면에 바로 장비 반영)
  const pre = () => { if (window.VRCloud?.user) load().catch(() => {}); };
  let lastU = null; window.addEventListener('vr:user', () => { const u = window.VRCloud?.user?.id || null; if (u !== lastU) { lastU = u; st = null; pre(); } }); setTimeout(pre, 1500);
  window.VRGear = { myGear: () => st?.gear || [], inspect: g => itemPop(g, { readOnly: true }), iconHTML: g => img(iconOf(defs?.[g?.def]), slotOf(g)), txt: { main: d => d ? mainTxt(d) : '', opt: o => `${OPT[o.opt] || o.opt} +${o.v}${o.opt === 'cooldown' ? '' : '%'}`, tier: t => TIER[t] || '' }, deckNote, sigilGacha, sigilPop, genPop, unread: force => refreshUnread(force === true), load, forCard, slotsHTML, bind, bag, mailbox, showDrops, pvpShop, ask, shopIcon, shopName, get ready() { return !!st; }, get off() { return off; }, _defs: () => defs };
})();
