// ===== 설정 → 문의하기 =====
// 로그인한 사람만 보낼 수 있음 (서버 RPC support_inquiry_submit 에서도 다시 확인 · 1시간 5건 / 하루 20건).
// 내 문의 목록은 support_inquiry_mine (본인 것만, 관리자 메모는 안 보임). SQL: supabase/support_inquiry_admin2fa_staging.sql
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = () => window.__INQ_MOCK;
  const cloud = () => M()?.cloud || window.VRCloud;
  const user = () => { const u = cloud()?.user; return u && !u.is_anonymous ? u : null; };
  const rpc = async (name, args) => {
    if (M()?.rpc) return M().rpc(name, args);
    const sb = cloud()?.sb; if (!sb) throw new Error('login required');
    const { data, error } = await sb.rpc(name, args || {}); if (error) throw error; return data;
  };
  const toast = t => { if (window.VRGem?.toast) return window.VRGem.toast(t); const el = document.createElement('div'); el.className = 'gem-toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600); };
  const CATS = ['결제관련', '게임관련', '제휴관련', '기타'];
  const LIM = { name: 30, phone: 20, email: 120, body: 2000, bodyMin: 10 };
  const fmt = t => t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  // 입력 검사 (서버 규칙과 같음). 문제 있으면 { field, msg }
  function validate(v) {
    if (!CATS.includes(v.category)) return { field: 'cat', msg: '문의 분류를 골라 주세요.' };
    if (!v.name) return { field: 'name', msg: '이름을 적어 주세요.' };
    if (v.name.length > LIM.name) return { field: 'name', msg: `이름은 ${LIM.name}자까지예요.` };
    const digits = v.phone.replace(/[^0-9]/g, '').length;
    if (!/^[0-9+() -]{8,20}$/.test(v.phone) || digits < 8 || digits > 15) return { field: 'phone', msg: '연락처를 숫자로 정확히 적어 주세요. (예: 010-1234-5678)' };
    if (v.email.length > LIM.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { field: 'email', msg: '메일 주소를 정확히 적어 주세요.' };
    if (v.body.length < LIM.bodyMin) return { field: 'body', msg: `문의 내용을 ${LIM.bodyMin}자 이상 적어 주세요.` };
    if (v.body.length > LIM.body) return { field: 'body', msg: `문의 내용은 ${LIM.body}자까지예요.` };
    if (!v.agree) return { field: 'agree', msg: '개인정보 수집·이용에 동의해 주세요.' };
    return null;
  }
  function serverMsg(e) {
    const m = String(e?.message || e || '');
    if (/rate limit hour/.test(m)) return '문의는 1시간에 5건까지 보낼 수 있어요. 잠시 후 다시 보내 주세요.';
    if (/rate limit day/.test(m)) return '문의는 하루 20건까지 보낼 수 있어요. 내일 다시 보내 주세요.';
    if (/login required|42501/.test(m)) return '로그인한 뒤 문의할 수 있어요.';
    if (/bad phone/.test(m)) return '연락처를 정확히 적어 주세요.';
    if (/bad email/.test(m)) return '메일 주소를 정확히 적어 주세요.';
    if (/bad/.test(m)) return '입력한 내용을 다시 확인해 주세요.';
    if (/could not find|schema cache|PGRST202|404/i.test(m)) return '문의 기능을 준비 중이에요. 잠시 후 다시 시도해 주세요.';
    return '문의를 보내지 못했어요. 잠시 후 다시 시도해 주세요.';
  }

  function close() { $('iq-ov')?.remove(); }
  function shell(inner) {
    close();
    const ov = document.createElement('div');
    ov.id = 'iq-ov'; ov.className = 'wd-ov iq-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'iq-title');
    ov.innerHTML = `<div class="wd-card iq-card" data-clarity-mask="true"><button type="button" class="iq-x" data-iq-close aria-label="닫기">✕</button>${inner}</div>`;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-iq-close]')) close(); });
    document.body.append(ov);
    return ov;
  }

  function open(view = 'form') {
    const u = user();
    if (!u) {
      shell(`<h2 class="wd-title" id="iq-title">💬 문의하기</h2><p class="wd-p">문의는 <b>로그인한 뒤</b> 보낼 수 있어요.</p><p class="wd-p">답변을 드릴 계정을 확인하기 위해서예요.</p>
        <div class="wd-row"><button type="button" class="wd-no" data-iq-close>닫기</button><button type="button" class="main-btn" id="iq-login">로그인</button></div>`);
      $('iq-login').onclick = () => { close(); cloud()?.login?.(); };
      return;
    }
    const tabs = `<div class="iq-tabs" role="tablist"><button type="button" role="tab" class="iq-tab ${view === 'form' ? 'on' : ''}" data-iq-view="form" aria-selected="${view === 'form'}">문의하기</button><button type="button" role="tab" class="iq-tab ${view === 'mine' ? 'on' : ''}" data-iq-view="mine" aria-selected="${view === 'mine'}">내 문의</button></div>`;
    if (view === 'mine') return openMine(tabs);
    const ov = shell(`<h2 class="wd-title" id="iq-title">💬 문의하기</h2>${tabs}
      <form id="iq-form" novalidate>
        <label class="wd-lab" for="iq-cat">문의 분류</label>
        <div class="iq-cats" id="iq-cat" role="radiogroup" aria-label="문의 분류">${CATS.map((c, i) => `<button type="button" role="radio" class="iq-chip ${i === 1 ? 'on' : ''}" aria-checked="${i === 1}" data-cat="${c}">${c}</button>`).join('')}</div>
        <label class="wd-lab" for="iq-name">이름</label><input id="iq-name" class="wd-inp" maxlength="${LIM.name}" autocomplete="name" placeholder="홍길동">
        <label class="wd-lab" for="iq-phone">연락처</label><input id="iq-phone" class="wd-inp" maxlength="${LIM.phone}" inputmode="tel" autocomplete="tel" placeholder="010-1234-5678">
        <label class="wd-lab" for="iq-email">메일 주소</label><input id="iq-email" class="wd-inp" type="email" maxlength="${LIM.email}" autocomplete="email" placeholder="답변 받을 메일" value="${esc(u.email || '')}">
        <label class="wd-lab" for="iq-body">문의 내용 <small id="iq-cnt" class="iq-cnt">0 / ${LIM.body}</small></label><textarea id="iq-body" class="wd-inp iq-body" maxlength="${LIM.body}" rows="6" placeholder="문의하실 내용을 자세히 적어 주세요. (${LIM.bodyMin}자 이상)"></textarea>
        <label class="iq-agree"><input type="checkbox" id="iq-agree"> <span>문의 답변을 위해 이름·연락처·메일 주소를 수집하며, 처리 후 관련 법령에 따라 보관·파기해요. 자세한 내용은 <a href="/privacy.html" target="_blank" rel="noopener noreferrer">개인정보처리방침</a>을 확인해 주세요. (동의)</span></label>
        <p class="iq-err" id="iq-err" role="alert"></p>
        <div class="wd-row"><button type="button" class="wd-no" data-iq-close>닫기</button><button type="submit" class="main-btn" id="iq-send">보내기</button></div>
      </form>`);
    ov.querySelectorAll('[data-iq-view]').forEach(b => b.onclick = () => open(b.dataset.iqView));
    let cat = CATS[1];
    ov.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; ov.querySelectorAll('[data-cat]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); });
    const body = $('iq-body'); body.oninput = () => { $('iq-cnt').textContent = `${body.value.length} / ${LIM.body}`; };
    $('iq-form').onsubmit = async e => {
      e.preventDefault();
      const v = { category: cat, name: $('iq-name').value.trim(), phone: $('iq-phone').value.trim(), email: $('iq-email').value.trim(), body: body.value.trim(), agree: $('iq-agree').checked };
      const bad = validate(v);
      ov.querySelectorAll('.iq-bad').forEach(x => x.classList.remove('iq-bad'));
      if (bad) { $('iq-err').textContent = bad.msg; const f = $('iq-' + bad.field); f?.classList.add('iq-bad'); f?.focus?.(); return; }
      $('iq-err').textContent = '';
      const btn = $('iq-send'); btn.disabled = true; btn.textContent = '보내는 중...';
      try {
        await rpc('support_inquiry_submit', { p_category: v.category, p_name: v.name, p_phone: v.phone, p_email: v.email, p_body: v.body });
        toast('문의를 보냈어요. 답변은 메일로 드릴게요.');
        open('mine');
      } catch (err) { $('iq-err').textContent = serverMsg(err); btn.disabled = false; btn.textContent = '보내기'; }
    };
  }

  async function openMine(tabs) {
    const ov = shell(`<h2 class="wd-title" id="iq-title">💬 문의하기</h2>${tabs}<div id="iq-mine" class="iq-mine"><p class="wd-p">불러오는 중...</p></div><div class="wd-row"><button type="button" class="wd-no" data-iq-close>닫기</button></div>`);
    ov.querySelectorAll('[data-iq-view]').forEach(b => b.onclick = () => open(b.dataset.iqView));
    const box = $('iq-mine');
    try {
      const rows = await rpc('support_inquiry_mine', { p_limit: 20 }) || [];
      if (!$('iq-mine')) return;
      box.innerHTML = rows.length ? rows.map(r => `<div class="iq-item"><div class="iq-item-top"><span class="iq-cat-b">${esc(r.category)}</span><span class="iq-st iq-st-${['접수', '처리중', '완료'].indexOf(r.status)}">${esc(r.status)}</span><small>${fmt(r.created_at)}</small></div><div class="iq-item-body">${esc(String(r.body || '').slice(0, 120))}${String(r.body || '').length > 120 ? '…' : ''}</div></div>`).join('')
        : '<p class="wd-p">아직 보낸 문의가 없어요.</p>';
    } catch (e) { box.innerHTML = `<p class="wd-p">${esc(serverMsg(e).replace('보내지 못했어요', '불러오지 못했어요'))}</p>`; }
  }

  function paint() {
    const pop = $('main-settings-pop'); if (!pop) return;
    let row = $('inquiry-settings');
    if (!row) {
      row = document.createElement('div'); row.id = 'inquiry-settings';
      const anchor = $('consent-settings') || $('withdraw-settings');
      anchor ? anchor.before(row) : pop.querySelector('.main-pop-card')?.append(row);
    }
    const u = user();
    row.innerHTML = `<div class="set-row"><span class="set-label">💬 문의하기<small class="as-sum">${u ? '결제 · 게임 · 제휴 · 기타' : '로그인하면 문의할 수 있어요'}</small></span><button id="main-inquiry" class="set-toggle as-btn" type="button">문의</button></div>`;
    $('main-inquiry').onclick = e => { e.stopPropagation(); open(); };
  }

  // 게임설정 메뉴의 '문의하기' 타일 (메뉴는 main-menu.js 가 닫음 → 다음 틱에 문의 창)
  function bindTile() { const b = $('main-inquiry-open'); if (b && !b.dataset.iqBound) { b.dataset.iqBound = '1'; b.addEventListener('click', () => setTimeout(() => open(), 0)); } }
  window.VRInquiry = { open, paint, validate, _close: close };
  window.addEventListener('vr:user', paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { paint(); bindTile(); }); else { paint(); bindTile(); }
})();
