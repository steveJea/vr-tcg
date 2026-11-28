// ===== 쿠폰 입력 (설정 · 게임 메뉴 · 우편함) =====
// 서버 RPC coupon_redeem 이 코드 확인(있음·사용 중·기간·수량·계정당 1번·틀린 코드 연속 입력 제한)까지 다 하고,
// 맞으면 보상을 우편(player_mail)으로 한 통 넣어 줌 → 유저는 우편함에서 받기. SQL: supabase/coupon_staging.sql
(() => {
  const $ = id => document.getElementById(id);
  const M = () => window.__COUPON_MOCK;
  const cloud = () => M()?.cloud || window.VRCloud;
  const user = () => { const u = cloud()?.user; return u && !u.is_anonymous ? u : null; };
  const rpc = async (name, args) => {
    if (M()?.rpc) return M().rpc(name, args);
    const sb = cloud()?.sb; if (!sb) throw new Error('login required');
    const { data, error } = await sb.rpc(name, args || {}); if (error) throw error; return data;
  };
  const toast = t => { if (window.VRGem?.toast) return window.VRGem.toast(t); const el = document.createElement('div'); el.className = 'gem-toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600); };
  const norm = s => String(s || '').replace(/[\s-]+/g, '').toUpperCase();
  const MSG = {
    invalid: '없는 쿠폰 코드예요. 코드를 다시 확인해 주세요.',
    used: '이미 사용한 쿠폰이에요. (계정당 1번)',
    expired: '사용 기간이 끝난 쿠폰이에요.',
    exhausted: '준비된 수량이 모두 소진된 쿠폰이에요.',
    inactive: '사용이 중지된 쿠폰이에요.',
    login: '로그인한 계정만 쿠폰을 사용할 수 있어요.',
  };
  function reasonMsg(r) {
    if (!r) return '쿠폰을 사용하지 못했어요. 잠시 후 다시 시도해 주세요.';
    if (r.reason === 'rate') return r.retry === 'day' ? '오늘은 쿠폰 코드를 너무 많이 틀렸어요. 내일 다시 시도해 주세요.' : '쿠폰 코드를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.';
    return MSG[r.reason] || '쿠폰을 사용하지 못했어요. 잠시 후 다시 시도해 주세요.';
  }
  function errMsg(e) {
    const m = String(e?.message || e || '');
    if (/could not find|schema cache|PGRST202|404/i.test(m)) return '쿠폰 기능을 준비 중이에요. 잠시 후 다시 시도해 주세요.';
    if (/login required|42501|JWT/i.test(m)) return MSG.login;
    return '쿠폰을 사용하지 못했어요. 잠시 후 다시 시도해 주세요.';
  }

  function close() { $('cp-ov')?.remove(); }
  function shell(inner) {
    close();
    const ov = document.createElement('div');
    ov.id = 'cp-ov'; ov.className = 'wd-ov cp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'cp-title');
    ov.innerHTML = `<div class="wd-card cp-card"><button type="button" class="iq-x" data-cp-close aria-label="닫기">✕</button>${inner}</div>`;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-cp-close]')) close(); });
    document.body.append(ov);
    return ov;
  }

  // ctx.after: 받은 뒤 부를 함수 (우편함에서 열었으면 우편함 다시 그리기)
  function open(ctx = {}) {
    if (!user()) {
      shell(`<h2 class="wd-title" id="cp-title">🎁 쿠폰 입력</h2><p class="wd-p">쿠폰은 <b>로그인한 계정</b>만 사용할 수 있어요.</p><p class="wd-p">게스트로 플레이 중이라면 먼저 계정을 연결해 주세요.</p>
        <div class="wd-row"><button type="button" class="wd-no" data-cp-close>닫기</button><button type="button" class="main-btn" id="cp-login">로그인</button></div>`);
      $('cp-login').onclick = () => { close(); cloud()?.login?.(); };
      return;
    }
    shell(`<h2 class="wd-title" id="cp-title">🎁 쿠폰 입력</h2>
      <form id="cp-form" novalidate>
        <label class="wd-lab" for="cp-code">쿠폰 코드</label>
        <input id="cp-code" class="wd-inp cp-code" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="코드를 입력하세요">
        <p class="cp-help">대소문자·띄어쓰기는 상관없어요. 보상은 <b>우편함</b>으로 보내 드려요.</p>
        <p class="iq-err" id="cp-err" role="alert"></p>
        <div class="wd-row"><button type="button" class="wd-no" data-cp-close>닫기</button><button type="submit" class="main-btn" id="cp-send">사용하기</button></div>
      </form>`);
    const inp = $('cp-code');
    setTimeout(() => inp?.focus(), 30);
    inp.oninput = () => { $('cp-err').textContent = ''; inp.classList.remove('iq-bad'); };
    $('cp-form').onsubmit = async e => {
      e.preventDefault();
      const code = norm(inp.value);
      if (!code) { $('cp-err').textContent = '쿠폰 코드를 입력해 주세요.'; inp.classList.add('iq-bad'); inp.focus(); return; }
      if (code.length < 4 || code.length > 30) { $('cp-err').textContent = MSG.invalid; inp.classList.add('iq-bad'); inp.focus(); return; }
      const btn = $('cp-send'); btn.disabled = true; btn.textContent = '확인 중...';
      let r;
      try { r = await rpc('coupon_redeem', { p_code: code }); }
      catch (err) { $('cp-err').textContent = errMsg(err); btn.disabled = false; btn.textContent = '사용하기'; return; }
      if (r?.ok) {
        close();
        toast('🎁 쿠폰 보상이 우편으로 지급됐어요');
        try { window.VRGear?.unread?.(true); } catch {}
        try { ctx.after?.(r); } catch {}
        return;
      }
      $('cp-err').textContent = reasonMsg(r); inp.classList.add('iq-bad'); btn.disabled = false; btn.textContent = '사용하기';
    };
  }

  // 설정 창 한 줄
  function paint() {
    const pop = $('main-settings-pop'); if (!pop) return;
    let row = $('coupon-settings');
    if (!row) {
      row = document.createElement('div'); row.id = 'coupon-settings';
      const anchor = $('inquiry-settings') || $('consent-settings') || $('withdraw-settings');
      anchor ? anchor.before(row) : pop.querySelector('.main-pop-card')?.append(row);
    }
    const u = user();
    row.innerHTML = `<div class="set-row"><span class="set-label">🎁 쿠폰 입력<small class="as-sum">${u ? '보상은 우편함으로 와요' : '로그인하면 사용할 수 있어요'}</small></span><button id="main-coupon" class="set-toggle as-btn" type="button">입력</button></div>`;
    $('main-coupon').onclick = e => { e.stopPropagation(); open(); };
  }
  // 게임설정 메뉴의 '쿠폰 입력' 타일 (메뉴는 main-menu.js 가 닫음 → 다음 틱에 창)
  function bindTile() { const b = $('main-coupon-open'); if (b && !b.dataset.cpBound) { b.dataset.cpBound = '1'; b.addEventListener('click', () => setTimeout(() => open(), 0)); } }
  window.VRCoupon = { open, paint, norm, reasonMsg, _close: close };
  window.addEventListener('vr:user', () => setTimeout(paint, 0));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { paint(); bindTile(); }); else { paint(); bindTile(); }
})();
