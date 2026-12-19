// ===== 게임물 등급 표시 (GCRB 청소년이용불가, 등급분류번호 제 GC-CC-NP-261218-018 호, 2026-12-18) =====
// 1) 시작 전 경고문 3초 이상  2) 초기화면·이후 1시간마다 우측 상단에 이용등급+폭력성 3초 이상  3) 설정의 이용등급 → 등급표
(() => {
  const WARN_MS = 3200, BADGE_MS = 3500, HOUR_MS = 3600 * 1000;
  const warn = document.getElementById('vr-rating-warn');

  // 우측 상단 표시 크기: 이용등급 ≥ 화면 넓이(폭×높이)의 15%, 내용정보 포함 ≥ 25% (여유 있게 16% / 27%)
  function sizeBadge(b) {
    const W = innerWidth, H = innerHeight, A = W * H, PAD = 6, GAP = 6, M = 8;
    let gw = Math.sqrt(A * 0.16 * 56 / 66), gh = gw * 66 / 56;     // 이용등급 16%
    let dw = Math.sqrt(A * 0.115 * 61 / 70), dh = dw * 70 / 61;    // 내용정보 포함 27.5%
    const rowW = gw + dw + GAP + PAD * 2 + M * 2, rowH = Math.max(gh, dh) + PAD * 2 + M * 2;
    const colW = Math.max(gw, dw) + PAD * 2 + M * 2, colH = gh + dh + GAP + PAD * 2 + M * 2;
    let col = false, k = 1;
    if (rowW <= W && rowH <= H) col = false;
    else if (colW <= W && colH <= H) col = true;
    else { const kr = Math.min(1, W / rowW, H / rowH), kc = Math.min(1, W / colW, H / colH); col = kc > kr; k = Math.max(kr, kc); }
    b.classList.toggle('rb-col', col);
    b.style.setProperty('--rb-g', Math.floor(gw * k) + 'px');
    b.style.setProperty('--rb-d', Math.floor(dw * k) + 'px');
  }
  const badge = document.createElement('div');
  badge.id = 'vr-rating-badge'; badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', '이용등급 청소년이용불가, 내용정보 폭력성');
  badge.innerHTML = '<img class="rb-grade" src="img/rating/rating-19.svg" alt="청소년이용불가"><img class="rb-desc" src="img/rating/desc-violence.svg" alt="폭력성">';
  document.body.appendChild(badge);
  let hideT = 0;
  function showBadge() {
    sizeBadge(badge); badge.classList.add('on');
    clearTimeout(hideT); hideT = setTimeout(() => badge.classList.remove('on'), BADGE_MS);
  }
  addEventListener('resize', () => { if (badge.classList.contains('on')) sizeBadge(badge); });

  // 1시간마다: 페이지를 연 뒤 흐른 시간 기준. 탭이 숨어 있다가 돌아오면 바로 확인
  const t0 = Date.now(); let shown = 0;
  function checkHour() {
    const n = Math.floor((Date.now() - t0) / HOUR_MS);
    if (n > shown) { shown = n; if (!warn || !warn.isConnected) showBadge(); }
  }
  setInterval(checkHour, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkHour(); });

  // 시작 전 경고문 → 끝나면 초기화면 표시
  function afterWarn() {
    if (warn) { warn.classList.add('rw-out'); setTimeout(() => warn.remove(), 320); }
    showBadge();
  }
  if (warn) {
    const left = Math.max(0, WARN_MS - performance.now());   // 경고문이 처음 그려진 때부터 3.2초
    setTimeout(afterWarn, left);
  } else showBadge();

  // 설정 → 이용등급
  const pop = document.getElementById('vr-rating-pop');
  const openBtn = document.getElementById('set-rating-open');
  if (pop && openBtn) {
    const close = () => { pop.classList.add('hidden'); openBtn.focus?.(); };
    openBtn.addEventListener('click', () => pop.classList.remove('hidden'));
    pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('[data-close-rating]')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.classList.contains('hidden')) close(); });
  }
  window.VRRating = { showBadge, checkHour };
})();
