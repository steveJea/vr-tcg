// ===== 아케이드 입장 로딩바: 아케이드 전투를 준비하는 동안(서버 응답 대기 등) 뒤의 메인 화면이 비치지 않게 전체 화면 로딩바를 덮음 =====
// 시작: 아케이드 허브 [시작] 확인 직후(허브를 닫기 전) · 아케이드 설정의 [시작] · 결과 화면 [다시하기] · TCG.startGame()
// 끝: 전투 화면(#game)이 그려진 뒤 페이드아웃. 실패·취소·예외 때는 바로 걷고, 그래도 남으면 안전 시간(최대 30초) 뒤 스스로 걷힘.
(() => {
  const MAX_MS = 30000, FADE_MS = 280;
  let el = null, bar = null, pctEl = null, shown = 0, target = 0, raf = 0, creep = 0, guard = 0, token = 0, active = false;
  const now = () => performance.now();

  function build() {
    if (el) return;
    el = document.createElement('div'); el.id = 'vr-arcade-load'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-label', '아케이드 전투 준비 중');
    el.innerHTML = '<style>'
      + '#vr-arcade-load{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;padding:max(24px,env(safe-area-inset-top)) max(24px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left));background:radial-gradient(ellipse at 50% 40%,#2a0d1a 0,#09060c 70%);color:#fde7b0;font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;opacity:1;transition:opacity .28s ease;touch-action:none;-webkit-user-select:none;user-select:none}'
      + '#vr-arcade-load.val-out{opacity:0;pointer-events:none}'
      + '#vr-arcade-load .val-logo{width:min(60vw,340px);height:auto;filter:drop-shadow(0 6px 24px rgba(0,0,0,.7))}'
      + '#vr-arcade-load .val-bar{width:min(70vw,360px);height:8px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;border:1px solid rgba(251,191,36,.35)}'
      + '#vr-arcade-load .val-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#b45309,#fbbf24,#fde68a)}'
      + '#vr-arcade-load .val-txt{font-size:12px;font-weight:800;letter-spacing:3px;opacity:.85}#vr-arcade-load .val-pct{color:#fbbf24;margin-left:8px;letter-spacing:0}'
      + '@media (orientation:portrait){#vr-arcade-load .val-logo{width:min(66vw,300px)}}'
      + '@media (prefers-reduced-motion:reduce){#vr-arcade-load{transition:none}}'
      + '</style>'
      + '<img class="val-logo" src="img/ui/main/logo_boot.webp" alt="" width="600" height="298" decoding="async">'
      + '<div class="val-bar" aria-hidden="true"><i></i></div>'
      + '<div class="val-txt">LOADING<span class="val-pct">0%</span></div>';
    bar = el.querySelector('.val-bar i'); pctEl = el.querySelector('.val-pct');
  }
  function paint() {
    const p = Math.round(Math.max(0, Math.min(100, shown)));
    if (bar) bar.style.width = p + '%';
    if (pctEl) pctEl.textContent = p + '%';
  }
  // 목표치까지 부드럽게 따라가고, 기다리는 동안에는 목표치보다 조금 앞까지만 천천히 차오름
  let last = 0, soft = 0;
  function tick() {
    raf = 0; if (!active || !el) return;
    const t = now(), dt = Math.min(100, t - last); last = t;
    soft = Math.min(target + 8, Math.max(soft, shown) + dt * 0.004);
    const goal = Math.max(target, Math.min(soft, 96));
    shown += (goal - shown) * Math.min(1, dt / 140);
    if (goal - shown < 0.15) shown = goal;
    paint();
    raf = requestAnimationFrame(tick);
  }
  function show() {
    if (active) return token;   // 이미 떠 있으면 그대로 (허브에서 먼저 띄운 경우)
    build(); active = true; token++;
    shown = 0; soft = 0; target = 6; last = now();
    el.classList.remove('val-out'); paint();
    if (el.parentNode !== document.body) document.body.appendChild(el);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    clearTimeout(guard); const my = token;
    guard = setTimeout(() => { if (active && token === my) hide(true); }, MAX_MS);   // 안전장치: 어떤 경우에도 영원히 남지 않음
    return token;
  }
  function step(p) { if (!active) return; target = Math.max(target, Math.min(99, +p || 0)); }
  function remove() { if (el && el.parentNode) el.parentNode.removeChild(el); }
  function hide(now_) {
    if (!active) { if (now_) remove(); return; }
    active = false; clearTimeout(guard); cancelAnimationFrame(raf); raf = 0;
    if (!el) return;
    if (now_) { remove(); return; }
    shown = 100; paint();
    const my = token;
    setTimeout(() => { if (active || token !== my || !el) return; el.classList.add('val-out'); setTimeout(() => { if (!active && token === my) remove(); }, FADE_MS + 40); }, 120);
  }
  // 전투 화면이 실제로 그려질 때까지(최대 1.5초) 기다린 뒤 100% → 페이드아웃
  function finish() {
    if (!active) return;
    const my = token, t0 = now(); target = Math.max(target, 90);
    const ready = () => {
      const g = document.getElementById('game');
      if (!g || g.classList.contains('hidden')) return false;
      const r = g.getBoundingClientRect(); return r.width > 0 && r.height > 0;
    };
    const wait = () => {
      if (!active || token !== my) return;
      if ((ready() && now() - t0 > 60) || now() - t0 > 1500) {
        target = 100;
        const settle = () => { if (!active || token !== my) return; if (shown >= 99 || now() - t0 > 2600) hide(false); else requestAnimationFrame(settle); };
        settle(); return;
      }
      requestAnimationFrame(wait);
    };
    requestAnimationFrame(() => requestAnimationFrame(wait));
  }
  // startGame 한 번을 감싸는 도구: 끝나면(성공이든 실패든) 반드시 정리
  function track() {
    const my = show();
    return {
      step,
      done() { if (active && token === my) finish(); },
      fail() { if (active && token === my) hide(true); },
    };
  }
  window.VRArcadeLoad = { show, step, finish, hide: () => hide(true), track, get active() { return active; } };
})();
