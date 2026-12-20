/* 모바일 세로 고정 (2026-12-20)
   - 설치된 앱(PWA)·전체화면 등 지원 환경에서만 세로 고정을 조용히 시도 (일반 브라우저에서는 실패해도 무시)
   - 일반 모바일 브라우저는 회전을 막을 수 없으므로 가로로 돌리면 CSS(#vr-rotate-lock)가 안내 화면을 덮음 */
(() => {
  const o = screen.orientation;
  if (!o || typeof o.lock !== 'function') return;
  const standalone = () => {
    try {
      return !!(document.fullscreenElement || navigator.standalone ||
        matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches);
    } catch { return false; }
  };
  const lock = () => {
    if (!standalone()) return;
    try { const p = o.lock('portrait-primary'); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch {}
  };
  lock();
  document.addEventListener('fullscreenchange', lock);
  // 일부 환경은 사용자 조작 뒤에야 허용 → 첫 터치 때 한 번 더 시도
  document.addEventListener('pointerdown', lock, { once: true, passive: true, capture: true });
})();
