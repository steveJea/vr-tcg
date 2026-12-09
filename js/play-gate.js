// 로그인 전에는 로비·전투·스토리를 열지 않음.
// 본인인증은 서버 플래그(age_gate_status)를 그대로 따른다. 플래그가 꺼져 있거나 조회가 실패하면
// 지금처럼 인증 없이 통과하고, 켜져 있고 미인증이면 cloud.js 가 기존 인증 창만 띄운 뒤 여기서 연다.
(() => {
  if (typeof document === 'undefined') return;
  let ok = false;
  const root = document.documentElement;
  function apply() {
    root.classList.toggle('vr-playable', ok);
    const intro = document.getElementById('intro');
    if (!intro) return;
    if (ok) {
      intro.classList.add('hidden');
      try { document.getElementById('intro-video')?.pause?.(); } catch {}
    } else intro.classList.remove('hidden');
  }
  function set(on) {
    ok = !!on;
    apply();
    try { window.dispatchEvent(new CustomEvent('vr:playable', { detail: { ok } })); } catch {}
  }
  // 인트로·동의·본인인증·탈퇴 확인·점검 창만 누를 수 있음. 그 밖(상단바·하단 탭·로비)은 막음.
  document.addEventListener('click', e => {
    if (ok) return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#intro, #age-gate-ov, #consent-ov, #nick-ov, #withdraw-ov, #oauth-choose, #vr-confirm, #vr-boot, #vr-maint, #ga-consent-banner')) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  window.VRPlay = {
    get ok() { return ok; },
    set,
    hold() { set(false); },
    canPlay() { return ok; },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
