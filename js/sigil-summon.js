// 증표 소환 (프리미엄 · 스페셜 픽업): 서버 supabase/sigil_summon_staging.sql (ssum_status / ssum_pull). 화면 틀은 js/story.js 카드 소환의 '증표 소환'
// 추첨·천장·지급은 전부 서버. 여기는 상태·표시·확률 안내만.
(() => {
  const RC = { N: 'n', R: 'r', HR: 'hr', SR: 'sr', UR: 'ur' };
  const GL = { N: 'NORMAL', R: 'RARE', HR: 'HIGH RARE', SR: 'SUPER RARE', UR: 'ULTRA RARE', TGT: '대상 UR' };
  const ORDER = ['N', 'R', 'HR', 'SR', 'UR'];
  const NAME = { prem: '프리미엄 증표 소환권', spec: '스페셜 증표 소환권' };
  let S = null, missing = false;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMissing = e => /could not find|does not exist|PGRST202|schema cache|404/i.test(`${e?.code || ''} ${e?.message || ''}`);
  const core = () => window.VRGearCore || {};
  const FALLBACK = 'img/gear/sigil_0_1.webp';
  /** 증표 정보 (범용 gsNN · 전용 = 카드 id) */
  function info(id) {
    const g = (window.VRGenIcons ? window.VRGenIcons(core().SIGIL_GEN) : core().SIGIL_GEN)?.[id]; if (g) return { name: g.name, icon: g.icon, rarity: g.rarity };
    const v = core().SIGIL_V2?.[id]; if (v) return { name: v.name, icon: v.icon, rarity: v.rarity, char: v.char };
    return { name: String(id), icon: FALLBACK, rarity: '' };
  }
  const tkIcon = b => `<img class="ui-ic tk-ic tk-sig${b === 'spec' ? ' sp' : ''}" src="img/ui/${b === 'spec' ? 'ticket_special' : 'ticket'}.webp" alt="${NAME[b]}">`;
  async function refresh() {
    if (window.__SSUM_MOCK) { S = await window.__SSUM_MOCK.status(); missing = !S?.ok; return S; }
    const sb = window.VRCloud?.sb, u = window.VRCloud?.user;
    if (!sb || !u) { S = null; return null; }
    try {
      const { data, error } = await sb.rpc('ssum_status');
      if (error) { missing = isMissing(error); S = null; return null; }
      missing = false; S = data?.ok ? data : null; return S;
    } catch { S = null; return null; }
  }
  const ERR = [[/not enough gem/, '🔮 심연석이 부족해요'], [/not enough ticket/, '증표 소환권이 부족해요'], [/special closed/, '스페셜 증표 소환 준비 중'], [/login/, '로그인이 필요해요']];
  /** 소환: banner 'prem' | 'spec', n 1 | 10, mode 'ticket' | 'gem'(모자란 증표 소환권을 심연석으로) */
  async function pull(banner, n, mode) {
    let data, error;
    if (window.__SSUM_MOCK) ({ data, error } = await window.__SSUM_MOCK.pull(banner, n, mode));
    else {
      const sb = window.VRCloud?.sb; if (!sb || !window.VRCloud?.user) return { ok: false, msg: '로그인이 필요해요' };
      ({ data, error } = await sb.rpc('ssum_pull', { p_banner: banner, p_n: n, p_mode: mode }));
    }
    if (error) { const m = String(error.message || ''); return { ok: false, msg: (ERR.find(([re]) => re.test(m)) || [0, m.slice(0, 60)])[1] }; }
    if (data?.ok && S) Object.assign(S, { tickets: data.tickets, sp_tickets: data.sp_tickets, p_cnt: data.p_cnt, s_cnt: data.s_cnt, s_off: data.s_off, free_ready: data.free_ready, pulls: data.pulls });
    for (const r of data?.results || []) if (r.full && r.dup && S) { S.dups = S.dups || {}; S.dups[r.id] = (S.dups[r.id] | 0) + 1; }
    try { window.VRGem?.status?.(true); window.VRGear?.load?.(true); } catch {}
    return data || { ok: false };
  }
  async function free() {
    const sb = window.VRCloud?.sb; if (!sb) return { ok: false, msg: '로그인이 필요해요' };
    const { data, error } = await sb.rpc('sgacha_free');
    if (error) return { ok: false, msg: /already|not done/.test(error.message || '') ? '지금은 받을 수 없어요' : String(error.message || '').slice(0, 60) };
    if (data?.ok && S) Object.assign(S, { tickets: data.tickets, p_cnt: data.p_cnt, free_ready: false });
    try { window.VRGear?.load?.(true); } catch {}
    return data;
  }
  const tickets = b => S ? ((b === 'spec' ? S.sp_tickets : S.tickets) | 0) : null;
  const price = () => +(S?.cfg?.ss_gem || 150);
  const ceil = () => +(S?.cfg?.ss_ceil || 50);
  /** 다음 천장까지 남은 회수 (1 = 다음 소환이 천장) */
  const left = b => ceil() - ((b === 'spec' ? S?.s_cnt : S?.p_cnt) | 0);
  function ownHtml(b) {
    if (b === 'spec' && S && !S.target) return `<div class="gr-own" id="gr-own">스페셜 증표 소환 <b class="sp-prep">준비 중</b></div>`;
    const tg = b === 'spec' && S?.target ? Math.max(1, +(S.cfg?.ss_pick_after ?? 2) + 1 - (S.s_off | 0)) : 0;
    const line = !S ? '' : `UR 완제 확정까지 ${left(b)}회${b === 'spec' ? ` · ${tg <= 1 ? '다음 UR 완제는 대상' : `대상까지 UR 완제 ${tg}번`}` : ''}`;
    return `<div class="gr-own" id="gr-own">보유 <span class="tk-name${b === 'spec' ? ' sp' : ' prem'}">${NAME[b]}</span> ${tkIcon(b)} <b>${S ? tickets(b) : '…'}</b>${line ? `<br><small>${line}</small>` : ''}</div>`;
  }
  const PUZZLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h4.5a2.5 2.5 0 1 1 5 0H18v4.5a2.5 2.5 0 1 1 0 5V22H4z" fill="currentColor"/></svg>';
  /** 결과 한 칸: 조각 ×10 (퍼즐 표시) · 완제 (NEW / 중복) */
  function tile(r) {
    const d = info(r.id), ra = r.rarity || d.rarity, c = RC[ra] || 'n';
    const badge = r.full ? `<i class="ss-full">${r.dup ? '중복' : 'NEW'}</i>` : `<b class="sg-pz" title="조각">${PUZZLE}</b>`;
    return `<div class="gear-drop ss-tile sg-${c}${r.full ? ' ss-is-full' : ''}${r.tgt ? ' ss-tgt' : ''}">${badge}<div class="sg-ic"><img src="${esc(d.icon || FALLBACK)}" alt="" onerror="this.onerror=null;this.src='${FALLBACK}'">${r.full ? '' : `<em>×${+r.n}</em>`}</div><span><small class="g-text-${c}">${esc(ra)}</small> ${esc(d.name)}</span></div>`;
  }
  /** 이번 결과 최고 등급 (연출용, 카드 등급 이름) */
  const best = list => GL[(list || []).reduce((a, r) => ORDER.indexOf(r.rarity) > ORDER.indexOf(a) ? r.rarity : a, 'N')] || 'NORMAL';
  // ---- 확률 안내 (유료 뽑기 확률 공개): 등급별 조각/완제 · 증표별 확률 · 천장 ----
  function table(b) {
    const rows = (S?.rates || []).filter(x => x.banner === b), pool = S?.pool || [], tgt = S?.target?.id;
    const grades = [...new Set(rows.map(x => x.grade))];
    const cnt = g => g === 'TGT' ? (tgt ? 1 : 0) : pool.filter(p => p.rarity === g && !(b === 'spec' && p.id === tgt)).length;
    const pc = x => `${+(+x).toFixed(4)}%`;
    const tr = grades.map(g => { const f = rows.find(x => x.grade === g && x.kind === 'frag')?.pct || 0, c = rows.find(x => x.grade === g && x.kind === 'full')?.pct || 0, n = cnt(g);
      const items = g === 'TGT' ? (tgt ? [{ id: tgt }] : []) : pool.filter(p => p.rarity === g && !(b === 'spec' && p.id === tgt));
      const list = items.length ? `<details class="ss-items"><summary>${n}종</summary>${items.map(p => `<div>${esc(info(p.id).name)} <small>조각 ${pc(f / n)} · 완제 ${pc(c / n)}</small></div>`).join('')}</details>` : '-';
      return `<tr><td class="g-text-${RC[g === 'TGT' ? 'UR' : g] || 'n'}">${g === 'TGT' ? `대상 UR${tgt ? ` <small>${esc(info(tgt).name)}</small>` : ''}` : GL[g]}</td><td>${pc(f)}</td><td>${pc(c)}</td><td>${list}</td></tr>`; }).join('');
    return `<table class="ss-rates"><thead><tr><th>등급</th><th>조각 ${+(S?.cfg?.ss_frags || 10)}개</th><th>완제</th><th></th></tr></thead><tbody>${tr}</tbody></table>`;
  }
  function ratesHtml() {
    if (!S) return `<div class="sp-rates-head"><div class="text-lg font-black">증표 소환 확률</div><button type="button" class="sp-rates-x" data-ss-close aria-label="닫기">✕</button></div><div class="sp-rate-note">로그인하면 보여요.</div><div class="sp-rates-foot"><button data-ss-close class="w-full py-2.5 rounded-xl bg-white/15 font-bold">닫기</button></div>`;
    const c = ceil(), k = +(S.cfg?.ss_pick_after ?? 2);
    return `<div class="sp-rates-head"><div class="text-lg font-black">증표 소환 확률</div><button type="button" class="sp-rates-x" data-ss-close aria-label="닫기">✕</button></div>
      <div class="font-bold mt-1">프리미엄</div>${table('prem')}<div class="sp-rate-note">천장: UR 완제 없이 ${c}회째 = 랜덤 UR 완제</div>
      <div class="font-bold mt-2">스페셜</div>${table('spec')}<div class="sp-rate-note">천장: UR 완제 없이 ${c}회째 = UR 완제(대상·그 외 평소 비율) · 대상 아닌 UR 완제 ${k}번 뒤 다음 UR 완제 = 대상 (최대 ${c * (k + 1)}회)</div>
      <div class="sp-rate-note">1회 = 증표 소환권 1장 또는 심연석 ${price()} · 전용 MR 증표 없음</div>
      <div class="sp-rates-foot"><button data-ss-close class="w-full py-2.5 rounded-xl bg-white/15 font-bold">닫기</button></div>`;
  }
  async function showRates() {
    if (!S) await refresh().catch(() => {});
    let m = document.getElementById('ss-rates-pop');
    if (!m) { m = document.createElement('div'); m.id = 'ss-rates-pop'; document.body.appendChild(m); }
    m.className = 'sp-rates-pop';
    m.innerHTML = `<div class="story-pop-panel sp-rates-panel" role="dialog" aria-label="증표 소환 확률">${ratesHtml()}</div>`;
    const close = () => { document.removeEventListener('keydown', onKey); m.remove(); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey);
    m.onclick = e => { if (e.target === m || e.target.closest('[data-ss-close]')) close(); };
  }
  window.VRSigilSummon = { NAME, GL, info, tkIcon, refresh, pull, free, tickets, price, ceil, left, ownHtml, tile, best, ratesHtml, showRates,
    get status() { return S; }, get missing() { return missing; } };
})();
