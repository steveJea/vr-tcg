// ===== 메인: 로그인 게이트 · 게임설정 메뉴 · 공지 한 줄 · 튜토리얼(계정 Lv5 미만) =====
// 플레이는 로그인과(서버 플래그가 켜져 있으면) 본인인증이 끝난 뒤에만. 예전 방문 기록으로는 로비에 들어가지 않음.
(() => {
  const $ = id => document.getElementById(id);
  const TUT_LV = 5;
  const user = () => window.VRCloud?.user;
  const playReady = () => window.VRCloud?.playReady === true;

  // --- Y/N 확인창 (바깥 클릭 = N) ---
  // opt: { y: 'Y 글자', n: 'N 글자', cls: '창에 붙일 class' } (없으면 Y / N)
  function confirmYN(html, opt = {}) {
    return new Promise(res => {
      const m = $('vr-confirm'), by = m.querySelector('[data-yn="y"]'), bn = m.querySelector('[data-yn="n"]');
      $('vr-confirm-msg').innerHTML = html; by.textContent = opt.y || 'Y'; bn.textContent = opt.n || 'N';
      if (opt.cls) m.classList.add(opt.cls); m.classList.remove('hidden');
      const done = v => { m.classList.add('hidden'); if (opt.cls) m.classList.remove(opt.cls); by.textContent = 'Y'; bn.textContent = 'N'; m.onclick = null; res(v); };
      m.onclick = e => { const yn = e.target.closest('[data-yn]')?.dataset.yn; if (yn) done(yn === 'y'); else if (e.target === m) done(false); };
    });
  }
  window.VRConfirm = confirmYN;   // 다른 화면에서도 같은 Y/N 확인창 (예: 카드 상세 버튼)
  const login = provider => window.VRCloud?.login ? window.VRCloud.login(provider) : (window.VRGem?.toast || alert)('⏳ 연결 중…');

  // --- 로그인 게이트: 입장이 허용되기 전에는 이 화면만 ---
  const intro = $('intro');
  let introVideoOn = false;
  function paintGateChrome() {
    const pending = !!user() && !playReady();
    const box = intro?.querySelector('.intro-login-box');
    if (box) box.hidden = pending;
    const out = $('intro-logout');
    if (out) out.hidden = !pending;
  }
  async function showIntro() {
    document.documentElement?.classList.add('vr-gated');
    intro?.classList.remove('hidden');
    paintGateChrome();
    clearLoginOfBanner();
    if (introVideoOn || !intro) return;
    introVideoOn = true;
    try {   // 영상 슬롯 (data/intro.json: pc 16:9 · mobile 9:16 mp4, 비우면 이미지)
      const cfg = await (await fetch('data/intro.json', { cache: 'no-cache' })).json();
      const mq = matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)');
      const v = $('intro-video');
      if (!v) return;
      v.muted = true; v.loop = true; v.playsInline = true;
      const pick = () => { const src = mq.matches ? cfg.mobile : cfg.pc, poster = mq.matches ? cfg.mobilePoster : cfg.pcPoster;
        if (!src) { v.classList.add('hidden'); v.removeAttribute('src'); return; }
        if (v.getAttribute('src') !== src) {
          if (poster) { v.poster = poster; v.classList.remove('hidden'); }   // 포스터 먼저 → 영상. 실패하면 배경 이미지
          v.preload = 'metadata'; v.onerror = () => { v.classList.add('hidden'); v.removeAttribute('src'); }; v.oncanplay = () => v.classList.remove('hidden'); v.src = src; v.play().catch(() => {}); } };
      pick(); mq.addEventListener?.('change', pick);
    } catch {}
  }
  const hideIntro = () => {
    introVideoOn = false;
    document.documentElement?.classList.remove('vr-gated');
    intro?.classList.add('hidden');
    try { $('intro-video')?.pause(); } catch {}
    paintGateChrome();
  };
  function applyGate() { if (playReady()) hideIntro(); else showIntro(); }
  // 통계 배너는 화면 아래를 덮음. 로그인 버튼 중심이 배너 위에 남게 본문 아래 여백을 배너 높이에 맞춘다.
  function clearLoginOfBanner() {
    const body = intro?.querySelector('.intro-body');
    if (!body) return;
    const b = document.getElementById('ga-consent-banner');
    if (!b) { body.style.paddingBottom = ''; return; }
    const top = b.getBoundingClientRect().top;
    if (!(top > 0)) return;
    body.style.paddingBottom = Math.ceil(window.innerHeight - top + 16) + 'px';
  }
  window.addEventListener('resize', clearLoginOfBanner);
  if (document.body && typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(clearLoginOfBanner);
      else clearLoginOfBanner();
    }).observe(document.body, { childList: true });
  }
  // SNS 버튼을 눌렀을 때는 입장 완료로 미리 표시하지 않음. 로그인 실패 후 로비로 들어가면 안 됨.
  $('intro-login').onclick = () => { login('google'); };
  $('intro-login-kakao').onclick = () => { login('kakao'); };
  $('intro-login-x').onclick = () => { login('x'); };
  $('intro-login-naver').onclick = () => { login('naver'); };
  $('intro-logout')?.addEventListener('click', () => window.VRCloud?.logout?.());
  document.addEventListener('click', e => {
    if (playReady()) return;
    if (e.target.closest('#intro, #ga-consent-banner, #age-gate-ov, #consent-ov, #nick-ov, #withdraw-ov, #vr-maint, .mt-ov, .oauth-overlay, #vr-rating-pop, #review-login-ov')) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  // 클라우드가 입장 허용(vr:play-ready)을 알리기 전에는 로그인 화면만.
  window.addEventListener('vr:play-ready', () => { applyGate(); if (playReady()) { paintLocks(); paintTut(); paintHome(); } });
  {
    let n = 0;
    const wait = () => {
      applyGate();
      if (playReady() || n++ > 40) return;
      setTimeout(wait, 100);
    };
    wait();
  }

  // 로그인 전 로비 버튼은 눌러도 게임이 열리지 않음 (게이트가 먼저).
  const paintLocks = () => {
    const guest = !user();
    document.querySelectorAll('#start-screen [data-auth]').forEach(b => b.classList.toggle('guest-lock', guest));
  };
  document.querySelectorAll('#start-screen [data-auth]').forEach(b => b.addEventListener('click', e => {
    if (user() && playReady()) return;
    e.stopImmediatePropagation(); e.preventDefault();
  }, true));
  window.addEventListener('vr:user', () => {
    paintLocks(); paintTut(); paintHome();
    if (!playReady()) applyGate();
  });

  // --- 게임설정 메뉴 = 모든 톱니(홈 · 상단바 · 전투)가 여는 하나뿐인 설정 창 (window.VRMenu) ---
  // 홈이 아닌 곳(페이지·스토리·탑·PvP 화면)에서는 #start-screen 이 숨어 있으니 body 로 옮겨 띄우고, 닫히면 제자리로.
  // 전투 중: 전투 설정(#bset-pop: 효과음·스킬 보이스·음량·연출 스킵·속성 상성)을 이 창 맨 위로 옮겨 그대로 쓰고,
  //   전투를 떠나게 만드는 항목(튜토리얼·아케이드 설정·랭킹·갤러리·계정 연결·로그아웃)은 숨김 → 싸움 중 이탈/로그아웃 없음.
  // 홈 밖(전투 아님): 새 판을 바로 시작하는 튜토리얼·아케이드 설정만 숨김 (홈 톱니에서는 그대로).
  const gear = $('main-settings'), pop = $('main-menu-pop');
  const popHome = { p: pop.parentNode, n: pop.nextSibling };
  const bset = $('bset-pop'), bsetHome = bset && { p: bset.parentNode, n: bset.nextSibling };
  const slot = document.createElement('div'); slot.className = 'gm-battle'; slot.setAttribute('aria-label', '전투 설정');
  pop.querySelector('.gm-grid')?.before(slot);
  slot.addEventListener('click', e => { if (e.target.closest('#help-btn')) setTimeout(close, 0); }, true);   // 속성 상성 창은 이 창 위로 뜨게 먼저 닫음
  const visible = el => !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0;
  const inBattle = () => visible($('game'));
  const restore = () => {
    pop.classList.remove('gm-in-battle', 'gm-away');
    if (bset && bset.parentNode === slot) { bset.classList.add('hidden'); bsetHome.p.insertBefore(bset, bsetHome.n?.parentNode === bsetHome.p ? bsetHome.n : null); }
    if (pop.parentNode !== popHome.p) popHome.p.insertBefore(pop, popHome.n?.parentNode === popHome.p ? popHome.n : null);
    gear.setAttribute('aria-expanded', 'false'); $('bset-btn')?.setAttribute('aria-expanded', 'false');
  };
  const close = () => { pop.classList.add('hidden'); restore(); };
  const open = () => {
    const battle = inBattle(), ss = $('start-screen');
    // 아케이드 창(body 바로 아래 z55)이 열려 있어도 body 로 옮겨야 그 위에 뜸
    const away = !battle && (!visible(ss) || document.body.classList.contains('vr-page-on') || !!$('arcade-hub'));
    restore();
    if (battle || away) document.body.appendChild(pop);
    pop.classList.toggle('gm-in-battle', battle); pop.classList.toggle('gm-away', away);
    if (battle && bset) { slot.appendChild(bset); bset.classList.remove('hidden'); $('bset-btn')?.setAttribute('aria-expanded', 'true'); }
    pop.classList.remove('hidden'); gear.setAttribute('aria-expanded', 'true'); paintTut();
  };
  const toggle = () => pop.classList.contains('hidden') ? open() : close();
  // 다른 곳(뒤로가기 가드 등)이 hidden 만 붙여 닫아도 제자리 복귀
  new MutationObserver(() => { if (pop.classList.contains('hidden') && (pop.parentNode !== popHome.p || bset?.parentNode === slot)) restore(); })
    .observe(pop, { attributes: true, attributeFilter: ['class'] });
  window.VRMenu = { open, close, toggle, get isOpen() { return !pop.classList.contains('hidden'); } };
  gear.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('[data-close-menu]')) return close(); if (e.target.closest('.gm-btn')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.classList.contains('hidden')) close(); });
  $('main-settings-open').addEventListener('click', () => setTimeout(() => window.VRSettings?.open({ fromMenu: true }), 0));
  $('main-tutorial').addEventListener('click', () => { const go = (n = 0) => window.TCG?.POOL?.length ? window.HowTo?.Tutorial.start() : n < 50 && setTimeout(() => go(n + 1), 200); go(); });

  // --- 튜토리얼: 계정 레벨 5 미만 ---
  async function paintTut() {
    let lv = 0; try { lv = user() ? ((await window.VRPlayer?.status?.())?.level ?? 0) : 0; } catch {}
    $('main-tutorial').classList.toggle('hidden', lv >= TUT_LV);
  }

  // --- 공지 한 줄: 관리자 게시판(notices 테이블, 고정 먼저)에 쓴 글만 흐르는 글자로. 없으면 공지 줄 숨김 ---
  let dbItems = [];
  const paintNotice = () => {
    const items = dbItems.filter(Boolean); if (!items.length) { $('notice-line').classList.add('hidden'); return; }
    const t = $('notice-text'); t.textContent = items.join('   ·   ');
    t.style.animationDuration = `${Math.max(10, t.textContent.length * 0.28)}s`;
    $('notice-line').classList.remove('hidden');
  };
  const loadBoard = async () => {
    try {
      const rows = window.__NOTICE_MOCK ? await window.__NOTICE_MOCK() : (await window.VRCloud.sb.from('notices').select('body,pinned,created_at').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(20)).data;
      dbItems = (rows || []).map(r => (r.pinned ? '📌 ' : '') + r.body); paintNotice();
    } catch {}
  };
  { let n = 0; const w = setInterval(() => { if (window.__NOTICE_MOCK || window.VRCloud?.sb) { clearInterval(w); loadBoard(); } else if (++n > 40) clearInterval(w); }, 250); }

  paintLocks(); paintTut(); paintHome();
  let tries = 0; const poll = setInterval(() => { paintLocks(); if (window.VRCloud?.ready || ++tries > 40) clearInterval(poll); }, 250);
  // --- 개편 A: 상단 재화·레벨, 스토리 이어하기 카드, 하단 탭, 설정 안 푸터·로그아웃 ---
  const escTxt = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 이어하기 타일·바로가기 칸 공통: 루트 배너 → 챕터 배너 → 맵 배경(PC/모바일) → 기본 그림. 파일만 추가되면 자동으로 첫 장이 쓰임.
  function chBannerSrcs(ch) {
    const n = ch.i | 0, bg = ch.bg, id = ch.id;
    const urls = [
      ch.variant && `img/ui/main/story_banner_ch${n}_${ch.variant}.webp`,
      `img/ui/main/story_banner_ch${n}.webp`,
      bg && `img/story/ch_bg_pc_${bg}.webp`,
      bg && `img/story/ch_bg_${bg}.webp`,
      id != null && String(bg) !== String(id) && `img/story/ch_bg_pc_${id}.webp`,
      id != null && String(bg) !== String(id) && `img/story/ch_bg_${id}.webp`,
      'img/ui/main/story_banner.webp',
    ].filter(Boolean);
    return [...new Set(urls)];
  }
  function hideChShortcuts() {
    const row = $('ch-shortcuts'); if (!row) return;
    const track = $('ch-shortcuts-track'); if (track) track.innerHTML = '';
    row.hidden = true; row.classList.add('hidden');
  }
  function paintChShortcuts(sm) {
    const row = $('ch-shortcuts'); if (!row) return;
    const track = $('ch-shortcuts-track') || row;
    const list = sm?.ok && Array.isArray(sm.chapters) ? sm.chapters : [];
    if (!list.length) return hideChShortcuts();
    const curI = sm.current?.i, curInfo = sm.current || {};
    track.innerHTML = list.map(ch => {
      const open = !!ch.open, cur = ch.i === curI;
      const sub = ch.subtitle || '', ident = ch.id ?? ch.i;
      const title = sub && !new RegExp('^\\s*(CHAPTER|CH\\.?|챕터)\\s*0*' + ident + '\\s*$', 'i').test(sub) ? sub : (ch.title || '');
      const phase = cur && curInfo.phase ? ` · PHASE ${curInfo.phase}` : (cur && curInfo.done != null && curInfo.total ? ` · ${curInfo.done}/${curInfo.total}` : '');
      const label = `CHAPTER ${ident}${phase}`;
      const go = cur && open ? (curInfo.phase || (curInfo.done < curInfo.total) ? '▶ 이어하기' : '✔ 클리어 · 다시 하기') : '';
      const urls = chBannerSrcs(ch);
      const why = ch.lockWhy || '아직 열리지 않은 챕터예요';
      const aria = label + (title ? ' · ' + title : '') + (go ? ' · ' + go : '') + (open ? '' : ' (잠김)');
      return `<button type="button" class="ch-short${open ? '' : ' locked'}${cur ? ' cur' : ''}" data-ch="${ch.i | 0}" ${cur && open ? 'data-continue="1"' : ''} ${open ? '' : `aria-disabled="true" data-lock="${escTxt(why)}"`} aria-label="${escTxt(aria)}">
        <img class="ch-short-img" alt="" width="1080" height="420" loading="lazy" decoding="async" src="${escTxt(urls[0])}" data-alts="${escTxt(urls.slice(1).join('|'))}">
        <span class="ch-short-t"><small>${escTxt(label)}</small><b>${escTxt(title)}</b>${go ? `<span class="ch-short-go">${escTxt(go)}</span>` : ''}</span>
        ${open ? '' : '<i class="ch-short-lock" aria-hidden="true">🔒</i>'}</button>`;
    }).join('');
    row.hidden = false; row.classList.remove('hidden');
    track.querySelectorAll('.ch-short-img').forEach(img => {
      const urls = [img.getAttribute('src'), ...(img.dataset.alts || '').split('|')].filter(Boolean);
      let k = 0; img.onerror = () => { if (++k < urls.length) img.src = urls[k]; };
    });
    row.onclick = e => {
      if (e.target.closest('#story-hub-btn, .main-story-hub, .ch-short-arrow, [data-ch-move]')) return;
      const b = e.target.closest('.ch-short'); if (!b || !row.contains(b)) return;
      const i = +b.dataset.ch;
      if (b.classList.contains('locked') || b.getAttribute('aria-disabled') === 'true') {
        // 잠금 표시가 예전 진행으로 그려졌을 수 있음 → 최신 진행으로 다시 그린 뒤, 그래도 잠겨 있을 때만 안내
        const msg = b.dataset.lock || '아직 열리지 않은 챕터예요';
        paintHome().then(() => {
          const nb = track.querySelector(`.ch-short[data-ch="${i}"]`);
          if (nb && !nb.classList.contains('locked')) { if (nb.dataset.continue === '1') window.VRStory?.playCurrent?.(); else window.VRStory?.openMap?.(i); return; }
          (window.VRStory?.api?.toast || window.VRGem?.toast || (t => alert(t)))(nb?.dataset.lock || msg);
        });
        return;
      }
      if (b.dataset.continue === '1') { window.VRStory?.playCurrent?.(); return; }
      if (Number.isFinite(i)) window.VRStory?.openMap?.(i);
    };
    bindChSlider(row, Math.max(0, [...track.querySelectorAll('.ch-short')].findIndex(b => b.classList.contains('cur'))), track.querySelectorAll('.ch-short').length);
  }
  /** 소환 배너와 같이 한 장씩 · 화살표/밀기 · 0.3초 슬라이드. 첫 장은 왼쪽, 마지막은 오른쪽 화살표를 숨김 */
  function bindChSlider(row, startIdx, n) {
    const vp = $('ch-shortcuts-vp'), tr = $('ch-shortcuts-track');
    const l = row.querySelector('.ch-short-l'), r = row.querySelector('.ch-short-r');
    const st = row._chSlide || (row._chSlide = {});
    st.n = n | 0; st.cur = Math.max(0, Math.min((n | 0) - 1, startIdx | 0)); st.moving = false;
    const setArrows = () => { if (l) l.disabled = st.cur <= 0 || st.n <= 1; if (r) r.disabled = st.cur >= st.n - 1 || st.n <= 1; };
    const setX = (i, anim) => { if (!tr) return; tr.classList.toggle('anim', !!anim); tr.style.transform = 'translateX(' + (-i * 100) + '%)'; };
    const warm = i => { tr?.querySelectorAll('.ch-short-img').forEach((img, k) => { if (Math.abs(k - i) <= 1) img.loading = 'eager'; }); };
    const reduce = () => !!(window.matchMedia || matchMedia)?.('(prefers-reduced-motion: reduce)')?.matches;
    const go = d => {
      const i = st.cur + d;
      if (st.moving || !d || i < 0 || i >= st.n) { setX(st.cur, true); return; }
      st.moving = true; st.cur = i; setArrows();
      if (!tr || reduce()) { setX(i, false); st.moving = false; warm(i); return; }
      setX(i, true);
      let fired = false; const fin = ev => { if (ev && ev.propertyName && ev.propertyName !== 'transform') return; if (!fired) { fired = true; st.moving = false; warm(st.cur); } };
      tr.addEventListener('transitionend', fin, { once: true }); setTimeout(fin, 420);
    };
    st.go = go;
    setX(st.cur, false); setArrows(); warm(st.cur);
    if (row.dataset.slideBound) return;
    row.dataset.slideBound = '1';
    row.querySelectorAll('[data-ch-move]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); st.go(+b.dataset.chMove); }));
    if (!vp || !tr) return;
    let x0 = null, y0 = 0, dx = 0, drag = false;
    vp.addEventListener('pointerdown', e => { if (st.moving) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; }, { passive: true });
    vp.addEventListener('pointermove', e => {
      if (x0 == null) return; dx = e.clientX - x0;
      if (!drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { drag = true; tr.classList.remove('anim'); }
      if (drag) tr.style.transform = 'translateX(calc(-' + (st.cur * 100) + '% + ' + dx + 'px))';
    }, { passive: true });
    const end = () => { if (x0 == null) return; x0 = null; if (!drag) return; const w = vp.clientWidth || 1; st.go(Math.abs(dx) > Math.min(60, w * .18) ? (dx < 0 ? 1 : -1) : 0); };
    vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end); vp.addEventListener('pointerleave', end);
    vp.addEventListener('click', e => { if (drag) { e.stopPropagation(); e.preventDefault(); drag = false; } }, true);
  }
  // 진행이 바뀐 뒤(스토리·탑 등에서 로비로 돌아옴) 다시 그림. 늦게 끝난 예전 요청이 새 결과를 덮지 않게 순번 확인
  async function paintHome() {
    const seq = paintHome.seq = (paintHome.seq | 0) + 1, stale = () => seq !== paintHome.seq;
    const scr = $('start-screen'), u = user();
    scr.classList.toggle('is-guest', !u);
    $('main-logout').classList.toggle('hidden', !u);
    const cur = $('main-cur'); if (!u) { cur.innerHTML = ''; hideChShortcuts(); return; }
    try {
      const showLv = st => { if (st?.level != null) { const c = document.querySelector('#acct-box .acct-chip'); if (c) { const lv = c.querySelector('.acct-lv'); if (lv) lv.textContent = `Lv.${st.level | 0}`; else c.insertAdjacentHTML('beforeend', `<b class="acct-lv">Lv.${st.level | 0}</b>`); } } };
      const stP = Promise.resolve(window.VRPlayer?.status?.());
      stP.then(st => { if (!stale()) showLv(st); }).catch(() => {});   // 레벨은 재화·심연석을 기다리지 않고 먼저 표시
      const [st, w, g] = await Promise.all([stP, window.VRPlayer?.wallet?.(), window.VRGem?.status?.()]);
      const n = v => (v | 0) >= 100000 ? Math.floor(v / 1000) + 'k' : (v | 0).toLocaleString();
      showLv(st);
      if (stale()) return;
      cur.innerHTML = [g && `<span title="심연석">🔮 ${n(g.gem)}</span>`, w && `<span title="골드">🪙 ${n(w.gold)}</span>`].filter(Boolean).join('');
    } catch {}
    try {
      const sm = await window.VRStory?.summary?.(), c = sm?.current;
      if (stale()) return;
      // 배너: 고른 시작 캐릭터/루트별(story_banner_ch{N}_{variant}) → 챕터(story_banner_ch{N}) → 기본 그림
      if (c) { const im = document.querySelector('#story-btn [data-alt]'); if (im) { const i = new Image(); const urls = [c.variant && `img/ui/main/story_banner_ch${c.i | 0}_${c.variant}.webp`, `img/ui/main/story_banner_ch${c.i | 0}.webp`].filter(Boolean); let k = 0; i.onload = () => { im.src = i.src; }; i.onerror = () => { if (++k < urls.length) i.src = urls[k]; }; i.src = urls[0]; } }
      if (c) $('main-cta-sub').textContent = `CHAPTER ${c.i} · ${c.phase ? 'PHASE ' + c.phase : `${c.done}/${c.total}`}${c.title && !new RegExp('^\\s*(CHAPTER|CH\\.?|챕터)\\s*0*' + c.i + '\\s*$', 'i').test(c.title) ? ' · ' + c.title : ''}`;
      paintChShortcuts(sm);
    } catch { hideChShortcuts(); }
  }
  $('tab-talent').addEventListener('click', () => { if (user()) window.VRStory?.openCards?.(); });
  $('tab-home').addEventListener('click', () => document.querySelectorAll('.main-pop:not(.hidden)').forEach(p => p.classList.add('hidden')));
  $('main-logout').addEventListener('click', () => $('acct-logout')?.click());
  // 그림순이 에셋이 있으면 자동 교체 (없으면 이모지/기존 그림 유지)
  const tryImg = (src, ok) => { const i = new Image(); i.onload = () => ok(src); i.src = src; };
  document.querySelectorAll('.main-tab [data-ic]').forEach(el => tryImg(`img/ui/main/tab_${el.dataset.ic}.webp`, s => { el.innerHTML = `<img src="${s}" alt="">`; }));
  { const im = document.querySelector('#story-btn [data-alt]'); if (im) tryImg(im.dataset.alt, s => { im.src = s; }); }
  // 패밀리 링크·저작권 → 설정 팝업 안으로
  { let k = 0; const mv = () => { const f = $('mbbs-footer'); if (f) $('gm-foot').appendChild(f); else if (++k < 40) setTimeout(mv, 150); }; mv(); }
  window.addEventListener('tcg:ready', paintHome);
  // 로비가 다시 보일 때마다 (스토리 처음으로·뒤로가기·다른 모드 종료) 챕터 바로가기를 최신 진행으로
  { const scr = $('start-screen');
    if (scr && typeof MutationObserver === 'function') {
      let was = !scr.classList.contains('hidden'), t = 0;
      new MutationObserver(() => { const vis = !scr.classList.contains('hidden'); if (vis && !was) { clearTimeout(t); t = setTimeout(paintHome, 60); } was = vis; }).observe(scr, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('pageshow', e => { if (e.persisted) paintHome(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && scr && !scr.classList.contains('hidden')) paintHome(); });
  }
  window.VRMainMenu = { confirmYN, showIntro, hideIntro, paintHome, paintChShortcuts, chBannerSrcs, slideChShortcuts: d => { const row = $("ch-shortcuts"); row?._chSlide?.go?.(d); } };
})();
