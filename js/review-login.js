// ===== 심의용 로그인 (게임물관리위원회 등급분류 심사 위원 전용) =====
// 구글 같은 외부 로그인 없이 아이디·비밀번호로만 들어오는 길. 일반 화면에는 아무것도 보이지 않고,
// 주소 끝에 ?review=1 을 붙여 열었을 때만 작은 로그인 창이 뜬다. 게임 내용·기존 로그인은 건드리지 않는다.
// 계정은 서버(Supabase)에서 관리자가 미리 만든 것만 들어올 수 있고, 이 파일은 가입 기능을 쓰지 않는다.
const REVIEW_DOMAIN = 'violenceroyale.com'; // 아이디만 적으면 뒤에 붙는 주소. 계정은 이 주소로 만든다.

export function wantsReviewLogin(loc) {
  try { return new URLSearchParams(loc.search || '').get('review') === '1'; } catch { return false; }
}
export function reviewEmail(input) {
  const v = String(input ?? '').trim().toLowerCase();
  if (!v || /\s/.test(v)) return '';
  return v.includes('@') ? v : v + '@' + REVIEW_DOMAIN;
}
export function reviewLoginMessage(error) {
  const code = String(error?.code || error?.error_code || '');
  const text = String(error?.message || '');
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(text)) return '아이디 또는 비밀번호가 맞지 않아요.';
  if (code === 'email_not_confirmed' || /not confirmed/i.test(text)) return '이 계정은 아직 사용할 수 없어요.';
  if (/rate limit|too many/i.test(text) || code === 'over_request_rate_limit') return '잠시 후 다시 시도해 주세요.';
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export function mount(win, doc) {
  if (doc.getElementById('review-login-ov')) return;
  const style = doc.createElement('style');
  style.textContent = `
  #review-login-ov{position:fixed;inset:0;z-index:99900;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:16px}
  #review-login-box{width:100%;max-width:340px;background:linear-gradient(#1e1530,#0e0a18);border:1px solid rgba(251,191,36,.45);border-radius:16px;color:#fde68a;padding:18px 16px 14px;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  #review-login-box h2{margin:0 0 12px;font-size:18px}
  #review-login-box input{width:100%;box-sizing:border-box;margin:0 0 8px;padding:11px 12px;border-radius:10px;border:1px solid rgba(251,191,36,.45);background:rgba(0,0,0,.35);color:#fff;font-size:16px}
  #review-login-box .rl-msg{min-height:18px;margin:0 2px 8px;font-size:12px;color:#fca5a5}
  #review-login-box .rl-btns{display:flex;gap:8px}
  #review-login-box button{flex:1;padding:11px;border-radius:10px;border:1px solid rgba(251,191,36,.35);background:rgba(0,0,0,.3);color:#fde68a;font-weight:800;font-size:15px;cursor:pointer}
  #review-login-box button.rl-go{background:#f59e0b;color:#1a1200}
  #review-login-box button:disabled{opacity:.5;cursor:default}`;
  doc.head.appendChild(style);
  const ov = doc.createElement('div');
  ov.id = 'review-login-ov';
  ov.innerHTML = `<form id="review-login-box" data-clarity-mask="true" role="dialog" aria-modal="true" aria-labelledby="review-login-title" autocomplete="on">
    <h2 id="review-login-title">심의용 로그인</h2>
    <input name="username" type="text" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="100" placeholder="아이디" aria-label="아이디">
    <input name="password" type="password" autocomplete="current-password" maxlength="128" placeholder="비밀번호" aria-label="비밀번호">
    <div class="rl-msg" role="alert"></div>
    <div class="rl-btns"><button type="button" class="rl-no">닫기</button><button type="submit" class="rl-go" disabled>연결 중…</button></div></form>`;
  doc.body.appendChild(ov);
  const form = ov.querySelector('form'), msg = ov.querySelector('.rl-msg'), go = ov.querySelector('.rl-go');
  const idInput = form.querySelector('[name=username]'), pwInput = form.querySelector('[name=password]');
  let busy = false, ready = false;
  const close = () => ov.remove();
  ov.querySelector('.rl-no').onclick = close;
  const cloud = () => win.VRCloud;
  const poll = win.setInterval(() => {
    if (cloud()?.ready && cloud()?.sb) { ready = true; win.clearInterval(poll); win.clearTimeout(giveUp); go.disabled = false; go.textContent = '로그인'; }
  }, 250);
  const giveUp = win.setTimeout(() => {
    win.clearInterval(poll);
    if (!ready) { msg.textContent = '로그인 서버에 연결하지 못했어요. 새로고침해 주세요.'; go.textContent = '로그인'; }
  }, 20000);
  setTimeout(() => idInput.focus(), 50);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !ready) return;
    const email = reviewEmail(idInput.value), password = pwInput.value;
    if (!email || !password) { msg.textContent = '아이디와 비밀번호를 입력해 주세요.'; return; }
    busy = true; go.disabled = true; msg.textContent = '';
    try {
      const { error } = await cloud().sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      // 로그인 뒤의 동의·닉네임·입장 확인은 기존 cloud.js 흐름이 그대로 이어서 처리한다.
      // 로그인 직후 화면이 바로 바뀌지 않는 경우가 있어, 저장된 로그인으로 처음부터 다시 연다(새로고침).
      pwInput.value = '';
      let next = '/';
      try {
        const url = new URL(win.location.href); url.searchParams.delete('review');
        next = url.pathname + url.search + url.hash;
      } catch {}
      close();
      win.location.replace(next);
    } catch (err) {
      msg.textContent = reviewLoginMessage(err);
      busy = false; go.disabled = false; pwInput.value = ''; pwInput.focus();
    }
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && wantsReviewLogin(window.location)) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount(window, document), { once: true });
  else mount(window, document);
}
