// ===== 게임물 등급 표시 (GCRB 청소년이용불가, 등급분류번호 제 GC-CC-NP-261218-018 호, 2026-12-18) =====
// 1) 시작 전 경고문 3초 이상  2) 초기화면·이후 1시간마다 우측 상단에 이용등급+폭력성 3초 이상  3) 설정의 이용등급 → 등급표
(() => {
  const WARN_MS = 3200, BADGE_MS = 3500, HOUR_MS = 3600 * 1000;
  const warn = document.getElementById('vr-rating-warn');

  const badge = document.createElement('div');
  badge.id = 'vr-rating-badge'; badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', '이용등급 청소년이용불가, 내용정보 폭력성');
  badge.innerHTML = '<img class="rb-grade" src="img/rating/rating-19.svg" alt="청소년이용불가"><img class="rb-desc" src="img/rating/desc-violence.svg" alt="폭력성">';
  document.body.appendChild(badge);
  let hideT = 0;
  function showBadge() {
    badge.classList.add('on');
    clearTimeout(hideT); hideT = setTimeout(() => badge.classList.remove('on'), BADGE_MS);
  }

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
