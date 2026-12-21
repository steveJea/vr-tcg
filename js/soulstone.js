// ===== 영혼석 (서버: supabase/soulstone_shop_staging.sql) =====
// · 상점 안 '영혼석 상점' 탭: 영혼석으로 혼·재화 구매(soulstone_buy) + 혼 결합(soul_combine)
// · 뽑기 결과: 최대 EX 카드가 또 나와 영혼석으로 바뀐 카드 밑에 "영혼석 +N" (soulstone_pulls)
// · 메인·스토리 허브 작은 배너 → 상점 영혼석 탭
// SQL 실행 전(함수 없음)에는 탭·배너가 숨고 결과 화면도 그대로.
(() => {
  const DIR = 'img/ui/soulstone/';
  const CUR = { blood: 'img/ui/cur_blood.webp', shard: 'img/ui/cur_shard.webp', soul: 'img/ui/cur_soul.webp', dust: 'img/ui/cur_dust.webp' };
  const icon = k => CUR[k] || `${DIR}${k}.webp`;
  const SS = `<img class="ui-ic ss-ic" src="${DIR}soulstone.webp" alt="영혼석">`;
  const n = v => Number(v || 0).toLocaleString('ko-KR');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMissing = e => /PGRST202|PGRST205|42883|42P01|Could not find|does not exist/i.test(`${e?.code} ${e?.message}`);
  const ERR = { 'not enough soulstone': '영혼석이 부족해요', 'not enough souls': '혼이 부족해요', 'weekly limit': '이번 주 구매 횟수를 다 썼어요', 'monthly limit': '이번 달 구매 횟수를 다 썼어요',
    'rate limited': '잠시 후 다시 시도해 주세요', 'invalid item': '없는 상품이에요', 'login required': '로그인이 필요해요' };
  const errText = e => { const m = String(e?.message || e).replaceAll('인재', '카드'); const k = Object.keys(ERR).find(x => m.includes(x)); return k ? ERR[k] : m.slice(0, 80); };
  const toast = t => window.VRGem?.toast?.(t) || 0;
  const ask = t => window.VRAsk ? window.VRAsk(t) : Promise.resolve(confirm(t));
  const req = () => (crypto?.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  let cache = null, missing = null, busy = false, host = null;

  async function call(name, args) {
    const m = window.__SOULSTONE_MOCK; if (m) return m(name, args);
    const c = window.VRCloud, sb = c?.sb; if (!sb || !c?.user) return null;
    const { data, error } = await sb.rpc(name, args || {});
    if (error) throw error;
    return data;
  }
  async function rpc(name, args) {
    try { return await call(name, args); } catch (e) { if (isMissing(e)) missing = true; throw e; }
  }
  async function status() {
    try { const r = await rpc('soulstone_status'); if (r?.ok) { cache = r; missing = false; } return cache; }
    catch { return null; }
  }
  const enabled = () => !!(window.__SOULSTONE_MOCK || (window.VRShop?.enabled && window.VRCloud?.user)) && missing !== true;

  // ----- 상점 탭 -----
  function limitText(it) {
    const l = it.limit; if (!l) return '';
    return `<small class="ss-lim${l.used >= l.max ? ' done' : ''}">${l.period === 'week' ? '이번 주' : '이번 달'} ${l.used | 0}/${l.max | 0}</small>`;
  }
  function html() {
    if (!cache) return `<div class="shop-empty">${missing ? '🔒' : '불러오는 중…'}</div>`;
    const inv = cache.inv || {}, stone = cache.soulstone | 0;
    const rows = (cache.items || []).map(it => {
      const full = it.limit && (it.limit.used | 0) >= (it.limit.max | 0), short = stone < it.price;
      return `<div class="shop-qrow ss-row"><img class="ss-item" src="${icon(it.item)}" alt="" onerror="this.style.visibility='hidden'"><div class="shop-qmeta"><b>${esc(it.name)} ×${n(it.qty)}</b>${limitText(it)}</div>
        <button type="button" class="shop-go ss-buy" data-ss-buy="${esc(it.sku)}" ${full || short ? 'disabled' : ''}>${SS}${n(it.price)}</button></div>`;
    }).join('');
    const comb = (cache.combines || []).map(c => {
      const have = Number(inv[c.item] || 0), ok = have >= c.need, pct = Math.min(100, Math.round(have / c.need * 100));
      return `<div class="ss-comb${ok ? ' ok' : ''}"><img class="ss-item" src="${icon(c.item)}" alt="" onerror="this.style.visibility='hidden'"><div class="ss-comb-m"><b>${esc(c.name)}</b>
        <span class="ss-bar"><i style="width:${pct}%"></i></span><small>${n(have)} / ${n(c.need)}</small></div>
        <button type="button" class="shop-go ss-go" data-ss-comb="${esc(c.item)}" ${ok ? '' : 'disabled'}>결합</button></div>`;
    }).join('');
    return `<div class="ss-bal">${SS}<b>${n(stone)}</b></div><div class="shop-qlist">${rows}</div>
      <h3 class="shop-sub">결합</h3><div class="ss-combs">${comb}</div>`;
  }
  function paint() {
    if (!host || !host.isConnected) return;
    host.innerHTML = html();
    host.querySelectorAll('[data-ss-buy]').forEach(b => b.onclick = () => buy(b.dataset.ssBuy));
    host.querySelectorAll('[data-ss-comb]').forEach(b => b.onclick = () => combine(b.dataset.ssComb));
  }
  function mount(el) { host = el; paint(); status().then(paint); }
  async function buy(sku) {
    const it = (cache?.items || []).find(x => x.sku === sku); if (!it || busy) return;
    if (!await ask(`${it.name} ×${it.qty}\n영혼석 ${n(it.price)}`)) return;
    busy = true;
    try { const r = await rpc('soulstone_buy', { p_sku: sku, p_req: req() }); if (r?.ok) cache = r; toast(`${it.name} +${n(it.qty)}`); if (['blood', 'shard', 'soul'].includes(it.item)) window.VRPlayer?.wallet?.(true); }
    catch (e) { toast(errText(e)); } finally { busy = false; }
    paint();
  }
  const cardOf = id => window.TCG?.cardById?.(id) || null;
  const GRADE = { 'NORMAL': 'N', 'RARE': 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR' };
  function showGot(g) {
    const m = document.createElement('div'); m.className = 'ss-got-pop';
    let body;
    if (g.type === 'card') {
      const c = cardOf(g.card_id);
      body = `<img class="ss-got-card" src="/img/bt_img/${esc(g.card_id)}.webp" alt=""><b>${esc(GRADE[g.grade] || '')} ${esc(c?.name || g.card_id)}</b>${g.soulstone ? `<small class="ss-plus">${SS}영혼석 +${n(g.soulstone)}</small>` : ''}`;
    } else {
      const parts = String(g.def_id || '').split('_'), slot = parts[0] === 'acc' ? 'accessory' : parts[0];
      body = `<img class="ss-got-gear" src="img/gear/${esc(slot)}_${esc(parts[1])}_${esc(parts[2] || 1)}.webp" alt="" onerror="this.style.visibility='hidden'"><b>${esc(g.name || g.def_id)}</b>${g.mail ? '<small>📮</small>' : ''}`;
    }
    m.innerHTML = `<div class="ss-got">${body}<button type="button" class="shop-go">확인</button></div>`;
    m.onclick = e => { if (e.target === m || e.target.closest('button')) m.remove(); };
    document.body.appendChild(m);
  }
  async function combine(item) {
    const c = (cache?.combines || []).find(x => x.item === item); if (!c || busy) return;
    if (!await ask(`${c.name} ${n(c.need)}개 결합`)) return;
    busy = true;
    try { const r = await rpc('soul_combine', { p_item: item, p_req: req() }); if (r?.ok) cache = r; if (r?.got) showGot(r.got);
      if (r?.got?.type === 'card') { try { window.dispatchEvent(new CustomEvent('vr:gacha')); } catch {} }
      if (r?.got?.type === 'gear') window.VRGear?.unread?.(true); }
    catch (e) { toast(errText(e)); } finally { busy = false; }
    paint();
  }

  // ----- 뽑기 결과: 바뀐 카드 밑에 "영혼석 +N" -----
  async function decorate(box) {
    if (!box || missing === true) return;
    const els = [...box.querySelectorAll('[data-suid]')].filter(x => x.dataset.suid);
    if (!els.length) return;
    let r = null;
    try { r = await rpc('soulstone_pulls', { p_uids: els.map(x => x.dataset.suid) }); } catch { return; }
    if (!r || typeof r !== 'object') return;
    let any = false;
    for (const el of els) {
      const v = r[el.dataset.suid] | 0; if (!v || el.querySelector('.ss-plus')) continue;
      any = true; const s = document.createElement('small'); s.className = 'ss-plus'; s.innerHTML = `${SS}영혼석 +${n(v)}`;
      (el.querySelector('.tk-front, #gacha-front') || el).appendChild(s);
    }
    if (any && cache) status();
  }

  // ----- 배너 (메인 · 스토리 허브) -----
  const bannerHtml = where => `<button type="button" class="ss-banner ss-banner-${where}" data-ss-open aria-label="영혼석 상점"><img src="${DIR}banner.webp" alt="" decoding="async" onerror="this.remove()"><b>${SS}영혼석 상점</b></button>`;
  const open = () => window.VRShop?.open?.('soul');
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ss-open]'); if (b) { e.preventDefault(); open(); } });
  function mainBanner() {
    const grid = document.querySelector('#start-screen .main-grid') || document.querySelector('.main-grid');
    let b = document.getElementById('main-ss-banner');
    const show = enabled() && !document.getElementById('start-screen')?.classList.contains('is-guest');
    if (!grid) return;
    if (!show) { if (b) b.hidden = true; return; }
    if (!b) { const t = document.createElement('div'); t.innerHTML = bannerHtml('main'); b = t.firstElementChild; b.id = 'main-ss-banner'; grid.appendChild(b); }
    b.hidden = false;
  }
  window.VRStory?.hubSections?.push?.(() => enabled() ? bannerHtml('hub') : '');
  async function boot() { if (!(window.VRShop?.enabled && window.VRCloud?.user) && !window.__SOULSTONE_MOCK) { mainBanner(); return; } if (missing === null) await status(); mainBanner(); }
  window.addEventListener('vr:user', boot);
  window.addEventListener('vr:gacha', () => { if (cache) status(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);

  window.VRSoulstone = { mount, status, decorate, bannerHtml, open, icon, get now() { return cache; }, get missing() { return missing === true; }, get enabled() { return enabled(); } };
})();
