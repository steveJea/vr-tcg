// 홈 화면에 추가: 이미 앱(standalone/fullscreen)으로 열린 경우 숨김.
// 안드로이드 크롬은 beforeinstallprompt, 아이폰은 공유 → 홈 화면에 추가 안내.
(function () {
  const btn = document.getElementById('main-pwa-install');
  if (!btn) return;
  const isApp = () => {
    try {
      return !!(navigator.standalone
        || matchMedia('(display-mode: fullscreen)').matches
        || matchMedia('(display-mode: standalone)').matches
        || matchMedia('(display-mode: minimal-ui)').matches);
    } catch { return false; }
  };
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const mobile = matchMedia('(pointer: coarse)').matches
    || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let deferred = null;

  const hide = () => { btn.hidden = true; };
  const show = () => { if (!isApp()) btn.hidden = false; };

  if (isApp() || !mobile) { hide(); return; }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    show();
  });
  window.addEventListener('appinstalled', () => { deferred = null; hide(); });

  if (ios) show();

  const tip = (msg) => {
    let el = document.getElementById('pwa-ios-tip');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwa-ios-tip';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(tip._t);
    tip._t = setTimeout(() => el.classList.remove('on'), 4000);
  };

  btn.addEventListener('click', async () => {
    if (deferred) {
      try {
        deferred.prompt();
        await deferred.userChoice;
      } catch {}
      deferred = null;
      if (isApp()) hide();
      return;
    }
    if (ios) tip('공유 → 홈 화면에 추가');
  });
})();
