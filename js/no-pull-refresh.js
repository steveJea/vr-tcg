// 모바일 '당겨서 새로고침'(pull-to-refresh) 보조 차단.
// 1차로 CSS(html, body { overscroll-behavior-y: none })가 막고, 이 파일은 CSS 가 먹지 않는 구형 WebView·iOS 를 위한 가벼운 보조 장치.
// 규칙: 손가락 하나가 아래로 움직이고, 문서와 그 지점의 모든 세로 스크롤 부모가 '맨 위'일 때만 기본 동작(새로고침)을 막는다.
// - 목록·모달·시트를 아래로 내려 둔 상태에서 다시 위로 올리는 동작(scrollTop > 0)은 절대 막지 않는다.
// - 위로 올리기·가로 방향·두 손가락(확대) 동작은 건드리지 않는다.
// - 카드 드래그처럼 이미 다른 처리기가 기본 동작을 막았거나(defaultPrevented) 브라우저가 스크롤하지 않는 곳(touch-action: none)은 건드리지 않는다.
(function () {
  'use strict';
  if (window.__vrNoPullRefresh) return;
  window.__vrNoPullRefresh = true;

  var startX = 0, startY = 0, active = false;
  var doc = document;

  function docTop() {
    var y = window.scrollY || window.pageYOffset || 0;
    var de = doc.documentElement ? doc.documentElement.scrollTop : 0;
    var b = doc.body ? doc.body.scrollTop : 0;
    return y <= 0 && de <= 0 && b <= 0;
  }

  // 타깃에서 위로 올라가며 확인:
  // - 세로로 스크롤되는 부모(overflow-y: auto|scroll|overlay 이고 내용이 넘침)가 조금이라도 내려가 있으면(scrollTop > 0) false → 막지 않음
  // - touch-action 이 none 인 곳(카드 드래그 등)은 브라우저가 원래 스크롤·새로고침을 하지 않으므로 false → 게임 조작을 건드리지 않음
  function chainAtTop(target) {
    var el = target;
    if (el && el.nodeType !== 1) el = el.parentElement;
    while (el && el.nodeType === 1) {
      var cs = null;
      try { cs = window.getComputedStyle(el); } catch (e) { cs = null; }
      if (cs) {
        if (cs.touchAction === 'none') return false;
        var oy = cs.overflowY;
        if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 0) return false;
      }
      if (el === doc.body || el === doc.documentElement) break;
      el = el.parentElement;
    }
    return true;
  }

  function onStart(e) {
    if (!e.touches || e.touches.length !== 1) { active = false; return; }
    active = true;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }

  function onMove(e) {
    if (!active || e.defaultPrevented || e.cancelable === false) return;
    if (!e.touches || e.touches.length !== 1) { active = false; return; }
    var dx = e.touches[0].clientX - startX;
    var dy = e.touches[0].clientY - startY;
    if (!(dy > 0 && Math.abs(dy) > Math.abs(dx))) return;   // 아래로 끄는 세로 동작만
    if (!docTop()) return;
    if (!chainAtTop(e.target)) return;
    e.preventDefault();
  }

  function onEnd() { active = false; }

  var opts = { passive: true, capture: true };
  doc.addEventListener('touchstart', onStart, opts);
  doc.addEventListener('touchmove', onMove, { passive: false });   // 버블 단계: 게임 쪽 처리기가 먼저 처리한 뒤(defaultPrevented) 판단
  doc.addEventListener('touchend', onEnd, opts);
  doc.addEventListener('touchcancel', onEnd, opts);
})();
