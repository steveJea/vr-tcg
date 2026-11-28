// 공개 연령 확인 페이지 (age.html). 실제 다날·포트원 연동은 계약 후 게임 안(age-gate.js → identity-verify.js)에서 한다.
// 이 파일은 SDK·서버·DB·저장소를 전혀 건드리지 않는다. ?demo=... 화면은 제출용 미리보기일 뿐 성인 인증을 주지 않는다.
(function () {
  var STATES = ['start', 'pending', 'success', 'fail', 'cancel', 'minor'];
  var DEMO = ['pending', 'success', 'fail', 'cancel', 'minor'];
  var btn = document.getElementById('age-verify-btn');
  if (!btn) return;
  var demo = '';
  try { demo = new URLSearchParams(location.search).get('demo') || ''; } catch (e) {}
  if (DEMO.indexOf(demo) < 0) demo = '';
  // &clean=1 : 제출용 캡처 전용. 미리보기 띠와 결과 미리보기 링크만 숨긴다(동작은 같음, 네트워크·저장소 없음).
  var clean = false;
  try { clean = new URLSearchParams(location.search).get('clean') === '1'; } catch (e) {}

  function show(state) {
    for (var i = 0; i < STATES.length; i++) {
      var el = document.getElementById('idv-' + STATES[i]);
      if (el) el.hidden = STATES[i] !== state;
    }
    btn.setAttribute('aria-expanded', state === 'start' ? 'false' : 'true');
    var target = document.getElementById('idv-' + state);
    if (target && state !== 'start' && target.focus) target.focus();
  }

  if (demo && !clean) {
    var banner = document.getElementById('idv-preview');
    if (banner) banner.hidden = false;
    var links = document.querySelectorAll('.idv-demo-only');
    for (var j = 0; j < links.length; j++) links[j].hidden = false;
    document.body.classList.add('idv-demo');
  }
  if (clean) document.body.classList.add('idv-clean');

  btn.addEventListener('click', function () { show('pending'); });
  var cancel = document.getElementById('idv-cancel-btn');
  if (cancel) cancel.addEventListener('click', function () { show(demo ? 'cancel' : 'start'); });
  var retry = document.querySelectorAll('.idv-retry');
  for (var k = 0; k < retry.length; k++) retry[k].addEventListener('click', function () { show('start'); });

  if (demo) show(demo);
})();
