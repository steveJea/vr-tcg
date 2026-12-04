// ===== 관리자 페이지 (admin.html) =====
// 권한 판정은 서버(supabase/admin.sql 의 security definer RPC)가 함. 이 화면은 결과만 보여 줌:
// admin_check() 가 admin:false 면 '접근 거부'. 다른 RPC 도 관리자가 아니면 서버가 'forbidden' 으로 거부.
// anon 키 + 로그인 세션만 사용 (js/cloud.js). service_role 키 없음.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = () => window.__ADMIN_MOCK;
  const cloud = () => M()?.cloud || window.VRCloud;
  const rpc = async (name, args) => {
    if (M()?.rpc) return M().rpc(name, args);
    const { data, error } = await cloud().sb.rpc(name, args);
    if (error) throw error; return data;
  };
  const fmt = t => t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false }) + ' KST' : '-';
  const root = () => $('ad-root');
  let names = new Map(), users = [], tab = 'users';

  async function loadNames() {
    try { const t = await (await fetch('data/cards.csv')).text(); const [h, ...r] = t.trim().split(/\r?\n/); const H = h.split(',');
      const iI = H.indexOf('id'), iN = H.indexOf('name'), iG = H.indexOf('grade');
      names = new Map(r.map(x => { const v = x.split(','); return [v[iI], { name: v[iN], grade: v[iG] }]; })); } catch {}
  }
  const SHORT = { 'NORMAL': 'N', 'RARE': 'R', 'HIGH RARE': 'HR', 'SUPER RARE': 'SR', 'ULTRA RARE': 'UR', 'MYTHIC RARE': 'MR', 'LEGENDARY RARE': 'LR' };
  const CUR = [['gold', '🪙', '골드'], ['blood', '🩸', '순수한 피'], ['shard', '💠', '이상한 조각'], ['soul', '🔥', '각성자의 혼']];
  const ACT = { reset_account: '계정 초기화', trade_void_listing: '거래 글 강제 내림', trade_refund_offer: '거래 제안 강제 환불', grant_drink: '드링크 지급', grant_tickets: '프리미엄 소환권 지급', grant_gold: '골드 지급', grant_blood: '순수한 피 지급', grant_shard: '이상한 조각 지급', grant_soul: '각성자의 혼 지급', mail_send: '📮 우편 보내기', mail_broadcast: '📮 전체 우편', flag_set: '기능 플래그', memo_hide: '쪽지 숨김', memo_delete: '쪽지 삭제', chat_mute: '쪽지 뮤트', chat_suspend: '쪽지 정지', chat_lift: '쪽지 제재 해제', inquiry_update: '💬 문의 처리', coupon_create: '🎁 쿠폰 발급', coupon_active: '🎁 쿠폰 사용 중지/재개', maintenance_set: '점검/곧 오픈 설정' };
  const cname = id => names.get(String(id))?.name || id;

  async function waitCloud() {
    for (let i = 0; i < 100; i++) { const c = cloud(); if (c && (c.ready || c.sb === null && i > 60)) return c; await new Promise(r => setTimeout(r, 100)); }
    return cloud();
  }
  function denied(msg) { root().innerHTML = `<div class="ad-denied" id="ad-denied"><b>접근 거부 (Access denied)</b>${esc(msg || '이 페이지는 관리자만 볼 수 있어요.')}</div>`; }

  async function boot() {
    const c = await waitCloud();
    if (!c?.sb && !M()) return denied('로그인 서버에 연결할 수 없어요.');
    const u = c.user;
    if (!u) {
      root().innerHTML = `<div class="ad-denied" id="ad-denied"><b>접근 거부 (Access denied)</b>관리자 계정으로 로그인해 주세요.<br><br><button class="ad-btn" id="ad-login">구글 로그인</button><br><small>로그인 후 메인 화면으로 이동하면 이 주소(admin.html)로 다시 들어오세요.</small></div>`;
      $('ad-login').onclick = () => c.login(); return;
    }
    $('ad-who').textContent = u.email || '';
    let chk = null; try { chk = await rpc('admin_check'); } catch (e) { return denied(/admin_check/.test(e?.message || '') ? '서버에 관리자 함수(supabase/admin.sql)가 아직 없어요.' : '권한을 확인하지 못했어요.'); }
    if (chk?.need_google) {
      root().innerHTML = `<div class="ad-denied" id="ad-denied"><b>접근 거부 (Access denied)</b>관리자는 구글 로그인으로 접속해주세요.<br><small>관리자 명단에 있는 계정이지만, 지금은 구글이 아닌 방법으로 로그인되어 있어요. 로그아웃한 뒤 구글로 다시 로그인하세요.</small><br><br><button class="ad-btn" id="ad-relogin">로그아웃 후 구글 로그인</button></div>`;
      $('ad-relogin').onclick = async () => { try { await c.logout?.(); } catch {} c.login?.('google'); };
      return;
    }
    if (!chk?.admin) return denied();
    await loadNames();
    render();
  }

  function render() {
    root().innerHTML = `<div class="ad-tabs"><button class="ad-btn sub ${tab === 'users' ? 'on' : ''}" data-tab="users">가입 유저</button><button class="ad-btn sub ${tab === 'logs' ? 'on' : ''}" data-tab="logs">관리자 기록</button><button class="ad-btn sub ${tab === 'notices' ? 'on' : ''}" data-tab="notices">공지</button><button class="ad-btn sub ${tab === 'trade' ? 'on' : ''}" data-tab="trade">거래</button><button class="ad-btn sub ${tab === 'mail' ? 'on' : ''}" data-tab="mail">📮 전체 우편</button><button class="ad-btn sub ${tab === 'coupon' ? 'on' : ''}" data-tab="coupon">🎁 쿠폰</button><button class="ad-btn sub ${tab === 'memos' ? 'on' : ''}" data-tab="memos">✉️ 쪽지</button><button class="ad-btn sub ${tab === 'maint' ? 'on' : ''}" data-tab="maint">점검</button><button class="ad-btn sub ${tab === 'inq' ? 'on' : ''}" data-tab="inq">💬 문의</button></div><div id="ad-view"></div>`;
    root().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    tab === 'users' ? renderUsers() : tab === 'mail' ? renderMail() : tab === 'coupon' ? renderCoupons() : tab === 'notices' ? renderNotices() : tab === 'trade' ? renderTrade() : tab === 'memos' ? renderMemos() : tab === 'maint' ? renderMaint() : tab === 'inq' ? renderInquiries() : renderLogs();
  }
  async function renderUsers(q = '') {
    const v = $('ad-view');
    v.innerHTML = `<div class="ad-bar"><input id="ad-q" placeholder="이메일 · 이름 · 닉네임 검색" value="${esc(q)}"><button class="ad-btn" id="ad-search">검색</button></div><div id="ad-list" class="ad-msg">불러오는 중...</div>`;
    $('ad-search').onclick = () => renderUsers($('ad-q').value.trim());
    $('ad-q').onkeydown = e => { if (e.key === 'Enter') renderUsers($('ad-q').value.trim()); };
    try { users = await rpc('admin_list_users', { p_search: q || null, p_limit: 200, p_offset: 0 }) || []; }
    catch (e) { $('ad-list').innerHTML = `<span class="ad-err">${/forbidden/.test(e?.message) ? '접근 거부 (Access denied)' : esc(e?.message || '불러오기 실패')}</span>`; return; }
    $('ad-list').className = 'ad-wrap';
    $('ad-list').innerHTML = `<div style="margin-bottom:6px;opacity:.75">${users.length}명</div><table class="ad-table"><thead><tr><th>이메일</th><th>이름</th><th>닉네임</th><th>가입</th><th>마지막 로그인</th><th>🎟️</th><th>카드</th><th>아케이드</th></tr></thead><tbody>
      ${users.map(u => `<tr data-uid="${esc(u.id)}"><td>${esc(u.email)}</td><td>${esc(u.name)}</td><td>${esc(u.nickname)}</td><td>${fmt(u.created_at)}</td><td>${fmt(u.last_sign_in_at)}</td><td>${u.tickets}</td><td>${u.cards}</td><td>${u.wins}승 ${u.losses}패${u.draws ? ` ${u.draws}무` : ''}</td></tr>`).join('')}</tbody></table>`;
    $('ad-list').querySelectorAll('[data-uid]').forEach(tr => tr.onclick = () => openUser(tr.dataset.uid));
  }
  async function renderLogs() {
    const v = $('ad-view'); v.innerHTML = '<div class="ad-msg">불러오는 중...</div>';
    try {
      const rows = await rpc('admin_logs', { p_limit: 200 }) || [];
      v.innerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>관리자</th><th>작업</th><th>대상</th><th>수량</th><th>전→후</th><th>사유</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${fmt(r.created_at)}</td><td>${esc(r.admin_email)}</td><td>${(ACT[r.action] || esc(r.action))}</td><td>${esc(r.target_email || r.target_user)}</td><td>${r.amount ?? ''}</td><td>${r.before_val ?? ''} → ${r.after_val ?? ''}</td><td>${esc(r.reason)}</td></tr>`).join('') || '<tr><td colspan="7">기록 없음</td></tr>'}</tbody></table></div>`;
    } catch (e) { v.innerHTML = `<div class="ad-err">${esc(e?.message)}</div>`; }
  }

  // --- 거래 (supabase/trade_admin.sql): 의심 거래 · 같은 상대 반복 · 거래 기록 · 열린 글(강제 내림·제안 환불) · 조절표 ---
  const FLAG = { repeat_pair: '같은 상대 반복', band_edge: '가격 범위 끝', new_account: '새 계정', lopsided: '한쪽으로 기운 거래' };
  const tItems = x => [...(x?.cards || []).map(c => { const id = (c.card || c).id; return `${esc(cname(id))}(${SHORT[names.get(String(id))?.grade] || '?'})`; }), ...(x?.gear || []).map(g => `🛡${esc((g.row || g).def_id)}${(g.row || g).plus ? '+' + (g.row || g).plus : ''}`),
    x?.drinks ? `🥤${x.drinks}` : '', x?.gold ? `🪙${Number(x.gold).toLocaleString('ko-KR')}` : ''].filter(Boolean).join(', ') || '-';
  const askReason = t => { const r = prompt(`${t}\n사유 (필수):`); return r && r.trim() ? r.trim() : null; };
  let tsub = 'flags';
  async function renderTrade() {
    const v = $('ad-view');
    const SUB = [['flags', '의심 거래'], ['pairs', '같은 상대 반복'], ['log', '거래 기록'], ['open', '열린 글'], ['cfg', '조절표']];
    v.innerHTML = `<div class="ad-tabs">${SUB.map(([k, l]) => `<button class="ad-btn sub ${tsub === k ? 'on' : ''}" data-ts="${k}">${l}</button>`).join('')}</div><div id="ad-tv"><div class="ad-msg">불러오는 중...</div></div>`;
    v.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { tsub = b.dataset.ts; renderTrade(); });
    const w = $('ad-tv'), fail = e => { w.innerHTML = `<div class="ad-err">${/admin_trade|Could not find/.test(e?.message || '') ? '서버에 거래 관리자 함수(supabase/trade_admin.sql)가 아직 없어요.' : esc(e?.message)}</div>`; };
    try {
      if (tsub === 'flags') {
        const rows = await rpc('admin_trade_flags', { p_open_only: true, p_limit: 200 }) || [];
        w.innerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>종류</th><th>판매자</th><th>제안자</th><th>판매자가 줌</th><th>제안자가 줌</th><th>내용</th><th></th></tr></thead><tbody>
          ${rows.map(r => `<tr><td>${fmt(r.at)}</td><td>${FLAG[r.kind] || esc(r.kind)}</td><td>${esc(r.seller_email)}</td><td>${esc(r.buyer_email)}</td><td>${tItems(r.seller_gave)}</td><td>${tItems(r.buyer_gave)}</td><td><small>${esc(JSON.stringify(r.detail))}</small></td>
            <td><button class="ad-btn sub" data-rv="${r.id}">확인</button></td></tr>`).join('') || '<tr><td colspan="8">확인할 의심 거래가 없어요</td></tr>'}</tbody></table></div>`;
        w.querySelectorAll('[data-rv]').forEach(b => b.onclick = async () => { const note = prompt('메모 (선택):') ?? null; if (note === null) return; try { await rpc('admin_trade_flag_review', { p_id: +b.dataset.rv, p_note: note }); renderTrade(); } catch (e) { alert(e.message); } });
      } else if (tsub === 'pairs') {
        const rows = await rpc('admin_trade_pairs', { p_days: 7, p_limit: 50 }) || [];
        w.innerHTML = `<div class="ad-msg">최근 7일, 2번 이상 거래한 상대</div><div class="ad-wrap"><table class="ad-table"><thead><tr><th>A</th><th>B</th><th>거래</th><th>🥤 드링크</th><th>🪙 골드</th><th>마지막</th></tr></thead><tbody>
          ${rows.map(r => `<tr><td>${esc(r.a_email)}</td><td>${esc(r.b_email)}</td><td>${r.trades}</td><td>${r.drinks}</td><td>${Number(r.gold).toLocaleString('ko-KR')}</td><td>${fmt(r.last)}</td></tr>`).join('') || '<tr><td colspan="6">없음</td></tr>'}</tbody></table></div>`;
      } else if (tsub === 'log') {
        w.innerHTML = `<div class="ad-msg"><input id="ad-tu" class="ad-in" placeholder="유저 id (비우면 전체)" style="width:320px"> <button class="ad-btn" id="ad-tgo">조회</button></div><div id="ad-tl"></div>`;
        const go = async () => { const u = $('ad-tu').value.trim() || null; const rows = await rpc('admin_trade_log', { p_user: u, p_limit: 200 }) || [];
          $('ad-tl').innerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>판매자</th><th>판매자가 줌</th><th>제안자</th><th>제안자가 줌</th><th>소각</th><th>의심</th></tr></thead><tbody>
            ${rows.map(r => `<tr><td>${fmt(r.at)}</td><td>${esc(r.seller_email)}</td><td>${tItems(r.seller_gave)}</td><td>${esc(r.buyer_email)}</td><td>${tItems(r.buyer_gave)}</td>
              <td>🥤${r.fees?.drinks || 0} 🪙${(+r.fees?.gold || 0) + (+r.fees?.fix_buyer || 0) + (+r.fees?.fix_seller || 0)}</td><td>${(r.flags || []).map(f => FLAG[f] || f).join(', ')}</td></tr>`).join('') || '<tr><td colspan="7">기록 없음</td></tr>'}</tbody></table></div>`; };
        $('ad-tgo').onclick = () => go().catch(fail); await go();
      } else if (tsub === 'open') {
        const rows = await rpc('admin_trade_listings', { p_user: null, p_status: 'open', p_limit: 200 }) || [];
        w.innerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>글</th><th>판매자</th><th>물건</th><th>만료</th><th>대기 제안</th><th></th></tr></thead><tbody>
          ${rows.map(l => `<tr><td>#${l.id}</td><td>${esc(l.seller_email)}</td><td>${tItems(l)}</td><td>${fmt(l.expires_at)}</td>
            <td>${l.offers.filter(o => o.status === 'pending').map(o => `<div>${esc(o.email)}: ${tItems(o)} <button class="ad-btn sub" data-rf="${o.id}">환불</button></div>`).join('') || '-'}</td>
            <td><button class="ad-btn" data-vd="${l.id}">강제 내림</button></td></tr>`).join('') || '<tr><td colspan="6">열린 글 없음</td></tr>'}</tbody></table></div>`;
        w.querySelectorAll('[data-vd]').forEach(b => b.onclick = async () => { const r = askReason(`글 #${b.dataset.vd} 를 내리고 모두 환불할까요?`); if (!r) return; try { const x = await rpc('admin_trade_void_listing', { p_listing: +b.dataset.vd, p_reason: r }); alert(`내림 완료 · 제안 ${x.refunded}개 환불`); renderTrade(); } catch (e) { alert(e.message); } });
        w.querySelectorAll('[data-rf]').forEach(b => b.onclick = async () => { const r = askReason(`제안 #${b.dataset.rf} 를 환불할까요?`); if (!r) return; try { await rpc('admin_trade_refund_offer', { p_offer: +b.dataset.rf, p_reason: r }); renderTrade(); } catch (e) { alert(e.message); } });
      } else {
        const c = await rpc('admin_trade_config');
        w.innerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>키</th><th>값</th><th>설명</th><th></th></tr></thead><tbody>
          ${(c.config || []).map(x => `<tr><td>${esc(x.key)}</td><td><b>${x.val}</b></td><td>${esc(x.note || '')}</td><td><button class="ad-btn sub" data-ck="${esc(x.key)}" data-cv="${x.val}">수정</button></td></tr>`).join('')}</tbody></table>
          <div class="ad-msg" style="margin-top:10px">등급별 1개당 범위 · 물건끼리 고정 수수료 (값을 누르면 수정, 골드 칸 비우면 골드 불가)</div>
          <table class="ad-table"><thead><tr><th>등급</th><th>🥤 최소</th><th>🥤 최대</th><th>🪙 최소</th><th>🪙 최대</th><th>고정 수수료</th></tr></thead><tbody>
          ${(c.bands || []).map(b => `<tr><td>${esc(b.label)}</td>${['d_min', 'd_max', 'g_min', 'g_max', 'fix_fee'].map(f => `<td><button class="ad-btn sub" data-bk="${esc(b.gkey)}" data-bf="${f}">${b[f] ?? '불가'}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        w.querySelectorAll('[data-ck]').forEach(b => b.onclick = async () => { const nv = prompt(`${b.dataset.ck} 새 값:`, b.dataset.cv); if (nv == null || nv.trim() === '') return; const r = askReason(`${b.dataset.ck}: ${b.dataset.cv} → ${nv}`); if (!r) return;
          try { await rpc('admin_trade_config_set', { p_key: b.dataset.ck, p_val: Math.floor(+nv), p_reason: r }); renderTrade(); } catch (e) { alert(e.message); } });
        w.querySelectorAll('[data-bk]').forEach(b => b.onclick = async () => { const nv = prompt(`${b.dataset.bk}.${b.dataset.bf} 새 값 (골드 칸은 비우면 불가):`, b.textContent === '불가' ? '' : b.textContent); if (nv == null) return; const r = askReason(`${b.dataset.bk}.${b.dataset.bf} → ${nv || '불가'}`); if (!r) return;
          try { await rpc('admin_trade_band_set', { p_gkey: b.dataset.bk, p_field: b.dataset.bf, p_val: nv.trim() === '' ? null : Math.floor(+nv), p_reason: r }); renderTrade(); } catch (e) { alert(e.message); } });
      }
    } catch (e) { fail(e); }
  }

  // --- 공지 게시판: 쓰기·수정·삭제·고정 (서버 admin_notice_save / admin_notice_delete, 관리자만). 게임 메인의 흐르는 공지에 표시 ---
  const listNotices = async () => {
    if (M()?.notices) return M().notices();
    const { data, error } = await cloud().sb.from('notices').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false });
    if (error) throw error; return data || [];
  };
  async function renderNotices(edit = null) {
    const v = $('ad-view'); v.innerHTML = '<div class="ad-msg">불러오는 중...</div>';
    let rows; try { rows = await listNotices(); } catch (e) { v.innerHTML = `<div class="ad-msg ad-err">불러오기 실패: ${esc(e.message)} (supabase/pvp_info_notices.sql 실행 필요)</div>`; return; }
    const cur = rows.find(r => r.id === edit);
    v.innerHTML = `<div class="ad-sec ad-nform"><h3>${cur ? '공지 수정' : '새 공지'}</h3>
      <textarea id="ad-nbody" maxlength="200" rows="3" placeholder="게임 메인에 흐르는 공지 (200자)">${esc(cur?.body || '')}</textarea>
      <div class="ad-nrow"><label><input type="checkbox" id="ad-npin" ${cur?.pinned ? 'checked' : ''}> 📌 맨 앞 고정</label><span id="ad-ncnt">${(cur?.body || '').length}/200</span>
      ${cur ? '<button class="ad-btn sub" id="ad-ncancel">취소</button>' : ''}<button class="ad-btn" id="ad-nsave">${cur ? '수정 저장' : '올리기'}</button></div><div id="ad-nmsg"></div></div>
      <div class="ad-nlist">${rows.map(r => `<div class="ad-nitem ${r.pinned ? 'pin' : ''}"><div class="ad-ntext">${r.pinned ? '📌 ' : ''}${esc(r.body)}<small>${fmt(r.created_at)}</small></div>
        <button class="ad-btn sub" data-nedit="${r.id}">수정</button><button class="ad-btn sub ad-del" data-ndel="${r.id}">삭제</button></div>`).join('') || '<div class="ad-msg">공지 없음</div>'}</div>`;
    const body = $('ad-nbody'); body.oninput = () => { $('ad-ncnt').textContent = `${body.value.length}/200`; };
    if ($('ad-ncancel')) $('ad-ncancel').onclick = () => renderNotices();
    $('ad-nsave').onclick = async () => {
      const t = body.value.trim(); if (!t) { $('ad-nmsg').innerHTML = '<span class="ad-err">내용을 써 주세요</span>'; return; }
      try { await rpc('admin_notice_save', { p_id: cur?.id ?? null, p_body: t, p_pinned: $('ad-npin').checked }); renderNotices(); }
      catch (e) { $('ad-nmsg').innerHTML = `<span class="ad-err">실패: ${esc(e.message)}</span>`; }
    };
    v.querySelectorAll('[data-nedit]').forEach(b => b.onclick = () => renderNotices(+b.dataset.nedit));
    v.querySelectorAll('[data-ndel]').forEach(b => b.onclick = async () => {
      if (!confirm('이 공지를 삭제할까요?')) return;
      try { await rpc('admin_notice_delete', { p_id: +b.dataset.ndel }); renderNotices(); } catch (e) { alert('삭제 실패: ' + e.message); }
    });
  }
  async function openUser(id) {
    const m = $('ad-modal'), box = $('ad-detail'); m.classList.remove('hidden'); box.innerHTML = '<div class="ad-msg">불러오는 중...</div>';
    let d, log, qd = null, wl = null, pl = null, gm = null;
    try { [d, log, qd, wl, pl, gm] = await Promise.all([rpc('admin_user_detail', { p_user: id }), rpc('admin_gacha_log', { p_user: id, p_limit: 200 }), rpc('admin_user_quest', { p_user: id }).catch(() => null), rpc('admin_user_wallet', { p_user: id }).catch(() => null), rpc('admin_user_player', { p_user: id }).catch(() => null), rpc('admin_gem_ledger', { p_user: id, p_limit: 50 }).catch(() => null)]); }
    catch (e) { box.innerHTML = `<div class="ad-err">${esc(e?.message)}</div>`; return; }
    const owned = d.owned || [], cleared = d.cleared || {}, r = d.record || {};
    const kv = (k, v) => `<div><span>${k}</span>${v}</div>`;
    const ownedSorted = owned.slice().sort((a, b) => (b.uid === d.leader) - (a.uid === d.leader) || (b.level | 0) - (a.level | 0));
    box.innerHTML = `<h2 style="margin:0 0 4px;font-size:17px">${esc(d.name || d.nickname || d.email)}</h2><div style="opacity:.75">${esc(d.email)}</div>
      <div class="ad-sec"><div class="ad-kv">${kv('가입', fmt(d.created_at))}${kv('마지막 로그인', fmt(d.last_sign_in_at))}${kv('프리미엄 소환권', `<b id="ad-tk">${d.tickets}</b>장`)}${kv('아케이드', `${r.wins | 0}승 ${r.losses | 0}패 ${r.draws | 0}무`)}${kv('스토리', Object.entries(cleared).map(([c, l]) => `챕터${esc(c)} ${(l || []).length}`).join(' · ') || '-')}${kv('갤러리', `${d.gallery?.cards | 0}종 · MVP ${d.gallery?.mvp | 0}`)}${kv('스탯 포인트', esc(d.points))}${CUR.map(([k, ic, nm]) => kv(`${ic} ${nm}`, wl ? `<b id="ad-w-${k}">${Number(wl[k] || 0).toLocaleString('ko-KR')}</b>` : '-')).join('')}${kv('플레이어', pl ? `Lv.${pl.level} · 경험치 ${pl.xp}/${pl.xp_next || '-'}` : '-')}${kv('🔋 행동력', pl ? `${pl.stamina}/${pl.stamina_max}` : '-')}${kv('시련의 탑', qd ? `최고 ${qd.best_floor | 0}층 · 승리 ${qd.clears | 0}회` : '-')}</div></div>
      <div class="ad-sec"><h3>🎟️ 프리미엄 소환권 지급</h3><div class="ad-grant"><input type="number" id="ad-amt" min="1" max="1000" value="10"><input type="text" id="ad-reason" maxlength="200" placeholder="사유 (필수, 기록됨)"><button class="ad-btn" id="ad-give">지급</button></div><div id="ad-gmsg" style="margin-top:4px"></div></div>
      <div class="ad-sec"><h3>💰 재화 지급 / 회수</h3>${wl ? `<div class="ad-grant"><select id="ad-ck">${CUR.map(([k, ic, nm]) => `<option value="${k}">${ic} ${nm}</option>`).join('')}</select><input type="number" id="ad-camt" min="-1000000" max="1000000" value="100"><input type="text" id="ad-creason" maxlength="200" placeholder="사유 (필수, 기록됨 · 음수 = 회수)"><button class="ad-btn" id="ad-cgive">적용</button></div><div id="ad-cmsg" style="margin-top:4px"></div>` : '<div class="ad-msg">supabase/phaseE_1.sql 을 실행하면 사용할 수 있어요</div>'}</div>
      <div class="ad-sec"><h3>🔮 심연석 <b id="ad-gem">${gm ? Number(gm.gem).toLocaleString('ko-KR') : '-'}</b> <small>${gm ? `무료 ${gm.free} · 유료 ${gm.paid}` : ''}</small></h3>${gm ? `<div class="ad-grant"><input type="number" id="ad-gamt" min="-1000000" max="1000000" value="100"><input type="text" id="ad-greason" maxlength="200" placeholder="사유 (필수, 기록됨 · 음수 = 회수 · 무료분)"><button class="ad-btn" id="ad-ggive">적용</button></div><div id="ad-gmsg2" style="margin-top:4px"></div>
        <div class="ad-cards" style="max-height:180px;overflow:auto;display:block">${gm.log.map(x => `<div style="font-size:12px">${esc(fmt(x.at))} · ${esc(x.reason)} · <b>${x.d_free + x.d_paid > 0 ? '+' : ''}${x.d_free + x.d_paid}</b>${x.d_paid ? ` (유료 ${x.d_paid})` : ''} → ${x.free_after + x.paid_after} <small style="opacity:.6">${esc(x.ref)}</small></div>`).join('') || '기록 없음'}</div>` : '<div class="ad-msg">supabase/gem.sql 을 실행하면 사용할 수 있어요</div>'}</div>
      <div class="ad-sec"><h3>📮 우편 보내기</h3>${mailForm('u')}</div>
      <div class="ad-sec ad-danger"><h3>⚠️ 계정 초기화</h3><div style="font-size:13px;opacity:.8;margin-bottom:6px">인재·스토리 진행·재화·장비·퀘스트·PvP·탑 기록을 새 계정 상태로 되돌려요. 아케이드 기록·도감도 지워지고, 닉네임·프로필 사진은 가입 때(구글 이름·사진)로 돌아가요. 로그인, 유료 심연석·유료 드링크, 소환권은 유지돼요. 열린 거래는 취소·환불되고 조직은 탈퇴(보스면 승계/해산)돼요.</div><button class="ad-btn ad-del" id="ad-reset">계정 초기화</button><div id="ad-rmsg"></div></div>
      <div class="ad-sec"><h3>보유 카드 (${owned.length}장)</h3><div class="ad-cards">${ownedSorted.map(o => `<span class="ad-chip ${o.uid === d.leader ? 'lead' : ''}">${o.uid === d.leader ? '👑 ' : ''}${esc(SHORT[names.get(String(o.id))?.grade] || '')} ${esc(cname(o.id))} Lv.${o.level | 0}${o.ex ? ` EX${o.ex}` : ''}</span>`).join('') || '없음'}</div></div>
      <div class="ad-sec"><h3>최근 아케이드 판</h3><div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>결과</th><th>턴</th><th>피해</th><th>MVP</th></tr></thead><tbody>${(d.recent || []).map(x => `<tr><td>${fmt(x.created_at)}</td><td>${({ win: '승', lose: '패', draw: '무' })[x.result] || esc(x.result)}</td><td>${x.turns ?? ''}</td><td>${x.damage ?? ''}</td><td>${esc(x.mvp_name)}</td></tr>`).join('') || '<tr><td colspan="5">기록 없음</td></tr>'}</tbody></table></div></div>
      <div class="ad-sec"><h3>뽑기 기록 (${(log || []).length})</h3><div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>종류</th><th>등급</th><th>카드</th></tr></thead><tbody>${(log || []).map(x => `<tr><td>${fmt(x.created_at)}</td><td>${x.kind === 'ticket' ? '프리미엄 소환권' : x.kind === 'daily' ? '매일 뽑기' : esc(x.kind)}</td><td>${esc(SHORT[x.grade] || x.grade)}</td><td>${esc(cname(x.card_id))}</td></tr>`).join('') || '<tr><td colspan="4">기록 없음</td></tr>'}</tbody></table></div></div>`;
    $('ad-give').onclick = async () => {
      const amt = +$('ad-amt').value | 0, reason = $('ad-reason').value.trim(), msg = $('ad-gmsg');
      if (amt < 1 || amt > 1000) { msg.innerHTML = '<span class="ad-err">1~1000장만 지급할 수 있어요</span>'; return; }
      if (!reason) { msg.innerHTML = '<span class="ad-err">사유를 적어 주세요</span>'; return; }
      if (!confirm(`${d.email} 에게 프리미엄 소환권 ${amt}장을 지급할까요?`)) return;
      $('ad-give').disabled = true;
      try { const res = await rpc('admin_grant_tickets', { p_user: id, p_amount: amt, p_reason: reason }); $('ad-tk').textContent = res.tickets; msg.innerHTML = `<span class="ad-ok">지급 완료: ${res.before} → ${res.tickets}장</span>`; $('ad-reason').value = ''; }
      catch (e) { msg.innerHTML = `<span class="ad-err">${esc(e?.message)}</span>`; }
      finally { $('ad-give').disabled = false; }
    };
    bindCurrency(id, d); bindGem(id, d); bindReset(id, d); bindMail('u', id, d.email);
  }
  // --- 📮 우편 (supabase/mail_v2.sql): 한 명 = 유저 상세, 전체 = 탭 ---
  function mailForm(px) {
    return `<div class="ad-grant" style="flex-wrap:wrap"><input type="text" id="ad-${px}mt" maxlength="60" placeholder="제목 (필수)" style="flex:1 1 100%"></div>
      <textarea id="ad-${px}mb" maxlength="1000" rows="3" placeholder="메시지 (선택)" style="width:100%;box-sizing:border-box;margin:4px 0"></textarea>
      <div class="ad-grant" style="flex-wrap:wrap">🔮<input type="number" id="ad-${px}m-gem" min="0" max="1000000" value="0" title="심연석(무료)">🎟️<input type="number" id="ad-${px}m-tk" min="0" max="1000" value="0" title="프리미엄 소환권">🎫<input type="number" id="ad-${px}m-ur" min="0" max="10" value="0" title="UR 확정권 (고급 소환 UR 11명 중 1명)">
        ${CUR.map(([k, ic, nm]) => `${ic}<input type="number" id="ad-${px}m-${k}" min="0" max="1000000" value="0" title="${nm}">`).join('')}
        <input type="text" id="ad-${px}m-gear" placeholder="장비 def_id (선택, 영웅 이하)"> 기한<input type="number" id="ad-${px}m-days" min="1" max="30" value="7">일
        ${px === 'b' ? `<label title="보낸 시각 이후에 가입한 계정은 받지 못해요"><input type="checkbox" id="ad-bm-old" checked> 기존 가입자만</label>` : ''}
        <button class="ad-btn" id="ad-${px}m-go">보내기</button></div><div id="ad-${px}m-msg" style="margin-top:4px"></div>`;
  }
  function bindMail(px, uid, who) {
    const btn = $(`ad-${px}m-go`); if (!btn) return;
    btn.onclick = async () => {
      const v = k => Math.trunc(+$(`ad-${px}m-${k}`).value || 0), msg = $(`ad-${px}m-msg`), title = $(`ad-${px}mt`).value.trim(), body = $(`ad-${px}mb`).value.trim(), days = v('days');
      const cur = {}; CUR.forEach(([k]) => { if (v(k) > 0) cur[k] = v(k); });
      const payload = { gem: v('gem'), tickets: v('tk'), cur, gear: $(`ad-${px}m-gear`).value.trim() || null };
      if (v('ur') > 0) payload.ur_tickets = v('ur');
      const oldOnly = !uid && !!$('ad-bm-old')?.checked;
      if (!title) { msg.innerHTML = '<span class="ad-err">제목을 적어 주세요</span>'; return; }
      if (days < 1 || days > 30) { msg.innerHTML = '<span class="ad-err">기한은 1~30일</span>'; return; }
      if (!confirm(`${uid ? who : oldOnly ? '지금까지 가입한 전체 유저(이후 가입자 제외)' : '전체 유저(기한 안 새 가입자 포함)'} 에게 우편 「${title}」을 보낼까요?`)) return;
      btn.disabled = true;
      // 예전 DB(첨부 검증이 UR 확정권을 모름)에서는 첨부가 조용히 빠지므로, 먼저 설치 여부 확인
      if (payload.ur_tickets) { try { await rpc('story_ur_tickets', {}); } catch (e) { msg.innerHTML = `<span class="ad-err">${esc(/story_ur_tickets|PGRST202|Could not find/.test(e?.message || '') ? 'UR 확정권 SQL(스테이징: supabase/ur_ticket_mail_staging.sql · 운영: 20261111b)을 먼저 실행해 주세요' : e?.message)}</span>`; btn.disabled = false; return; } }
      try { const r = uid ? await rpc('admin_mail_send', { p_user: uid, p_title: title, p_body: body, p_payload: payload, p_days: days })
          : await rpc('admin_mail_broadcast', oldOnly ? { p_title: title, p_body: body, p_payload: payload, p_days: days, p_existing_only: true } : { p_title: title, p_body: body, p_payload: payload, p_days: days });
        msg.innerHTML = '<span class="ad-ok">보냈어요</span>'; $(`ad-${px}mt`).value = ''; $(`ad-${px}mb`).value = ''; if (!uid) renderMail(); }
      catch (e) { msg.innerHTML = `<span class="ad-err">${esc(/mail_send|mail_broadcast/.test(e?.message || '') ? (oldOnly || payload.ur_tickets ? 'supabase/ur_ticket_mail_staging.sql(운영: 20261111b)을 먼저 실행해 주세요' : 'supabase/mail_v2.sql 을 실행해 주세요') : /ur_tickets/.test(e?.message || '') ? 'UR 확정권은 0~10장, 그리고 ur_ticket_mail SQL 실행이 필요해요' : e?.message)}</span>`; }
      finally { btn.disabled = false; }
    };
  }
  async function renderMail() {
    const v = $('ad-view');
    v.innerHTML = `<div class="ad-sec"><h3>📮 전체 유저에게 우편</h3><div style="font-size:12px;opacity:.75;margin-bottom:4px">한 번만 저장되고, 유저가 우편함을 열 때 받아요. '기존 가입자만'을 켜면 보낸 시각 이후에 가입한 계정은 못 받아요 (끄면 기한 안 새 가입자도 받음).</div>${mailForm('b')}</div><div class="ad-sec"><h3>보낸 전체 우편</h3><div id="ad-bl" class="ad-msg">불러오는 중...</div></div>`;
    bindMail('b', null, null);
    try { const rows = await rpc('admin_mail_broadcasts', { p_limit: 30 }) || [];
      $('ad-bl').outerHTML = `<div class="ad-wrap"><table class="ad-table"><thead><tr><th>보낸 시각</th><th>제목</th><th>첨부</th><th>만료</th><th>받은 수</th></tr></thead><tbody>${rows.map(r => `<tr><td>${fmt(r.created_at)}</td><td>${esc(r.title)}${r.existing_only ? ' <small>(기존 가입자만)</small>' : ''}</td><td><small>${esc(JSON.stringify(r.payload))}</small></td><td>${fmt(r.expires_at)}</td><td>${r.claimed}</td></tr>`).join('') || '<tr><td colspan="5">없음</td></tr>'}</tbody></table></div>`; }
    catch (e) { $('ad-bl').innerHTML = `<span class="ad-err">${esc(e?.message)}</span>`; }
  }
  // --- 🎁 쿠폰 (supabase/coupon_staging.sql): 발급 · 목록(사용 수) · 사용 중지. 유저가 코드를 넣으면 보상이 우편으로 감 ---
  const CP_ST = { on: ['사용 중', 'ad-iq-2'], off: ['중지됨', ''], expired: ['기간 끝', 'ad-iq-1'], exhausted: ['수량 소진', 'ad-iq-1'] };
  const cpReward = p => { p = p || {}; const a = [];
    if (p.gem) a.push(`🔮 심연석 ${p.gem}`); if (p.tickets) a.push(`🎟️ 프리미엄 소환권 ${p.tickets}`); if (p.special_tickets) a.push(`✨ 스페셜 소환권 ${p.special_tickets}`); if (p.ur_tickets) a.push(`🎫 UR 확정권 ${p.ur_tickets}`);
    if (p.stamina) a.push(`⚡ 행동력 ${p.stamina}`); if (p.drink_bound) a.push(`🥤 무료 드링크 ${p.drink_bound}`);
    CUR.forEach(([k, ic, nm]) => { if (p.cur?.[k]) a.push(`${ic} ${nm} ${Number(p.cur[k]).toLocaleString('ko-KR')}`); });
    if (p.card) { const c = names.get(String(p.card)); a.push(`🎴 ${c ? `${c.name} (${SHORT[c.grade] || c.grade})` : p.card}`); }
    if (p.gear) a.push(`🛡️ 장비 ${p.gear}`); return a.join(' · ') || '-'; };
  const cpErr = m => /admin_coupon|PGRST202|Could not find/.test(m) ? '서버에 쿠폰 함수(supabase/coupon_staging.sql)가 아직 없어요.' : /forbidden/.test(m) ? '접근 거부 (Access denied)'
    : /duplicate code/.test(m) ? '이미 있는 코드예요. 다른 코드를 써 주세요.' : /invalid code/.test(m) ? '코드는 4~30자 · 영문/숫자/한글/_ 만 쓸 수 있어요 (공백·하이픈은 자동으로 빠져요).'
    : /empty reward/.test(m) ? '보상을 하나 이상 넣어 주세요.' : /invalid card/.test(m) ? '없는 인재 ID 예요.' : /invalid gear/.test(m) ? '장비는 영웅 이하 일반 장비 def_id 만 돼요.'
    : /expires_at must be future/.test(m) ? '만료 시각은 지금보다 뒤여야 해요.' : /title/.test(m) ? '우편 제목은 1~60자예요.' : m;
  async function renderCoupons() {
    const v = $('ad-view');
    v.innerHTML = `<div class="ad-sec ad-cpform"><h3>🎁 쿠폰 발급</h3><div style="font-size:12px;opacity:.75;margin-bottom:6px">유저가 설정 · 게임 메뉴 · 우편함의 '쿠폰 입력'에 코드를 넣으면, 아래 보상이 우편으로 한 통 가요 (계정당 1번, 대소문자·공백 무시). 우편 보관은 30일.</div>
      <div class="ad-grant" style="flex-wrap:wrap"><input type="text" id="ad-cp-code" maxlength="40" placeholder="코드 (비우면 12자 자동 발급)" style="text-transform:uppercase"><button class="ad-btn sub" id="ad-cp-gen" type="button">자동 코드 넣기</button></div>
      <div class="ad-grant" style="flex-wrap:wrap;margin-top:4px"><input type="text" id="ad-cp-title" maxlength="60" value="🎁 쿠폰 보상" placeholder="우편 제목 (필수)" style="flex:1 1 100%"></div>
      <textarea id="ad-cp-body" maxlength="500" rows="2" placeholder="우편 메시지 (선택 · 비우면 '쿠폰 코드 보상이에요.')" style="width:100%;box-sizing:border-box;margin:4px 0"></textarea>
      <div class="ad-grant" style="flex-wrap:wrap">🔮<input type="number" id="ad-cp-gem" min="0" max="1000000" value="0" title="심연석(무료)">🎟️<input type="number" id="ad-cp-tk" min="0" max="1000" value="0" title="프리미엄 소환권">✨<input type="number" id="ad-cp-sp" min="0" max="1000" value="0" title="스페셜 소환권">🎫<input type="number" id="ad-cp-ur" min="0" max="10" value="0" title="UR 확정권">
        ⚡<input type="number" id="ad-cp-st" min="0" max="10000" value="0" title="행동력">🥤<input type="number" id="ad-cp-dr" min="0" max="1000" value="0" title="무료 드링크(귀속)">
        ${CUR.map(([k, ic, nm]) => `${ic}<input type="number" id="ad-cp-${k}" min="0" max="1000000" value="0" title="${nm}">`).join('')}</div>
      <div class="ad-grant" style="flex-wrap:wrap;margin-top:4px"><input type="text" id="ad-cp-card" placeholder="인재 ID 1장 (선택, 예: 10118)" style="max-width:220px"><span id="ad-cp-cardname" style="align-self:center;font-size:12px;opacity:.85"></span><input type="text" id="ad-cp-gear" placeholder="장비 def_id (선택, 영웅 이하)"></div>
      <div class="ad-grant" style="flex-wrap:wrap;margin-top:4px;align-items:center">총 사용 횟수<input type="number" id="ad-cp-max" min="1" max="1000000" placeholder="무제한" title="비우면 무제한">
        만료<input type="datetime-local" id="ad-cp-exp" style="color-scheme:dark" title="비우면 기한 없음 (KST)"><input type="text" id="ad-cp-memo" maxlength="200" placeholder="관리자 메모 (유저에게 안 보임)">
        <button class="ad-btn" id="ad-cp-go">발급</button></div><div id="ad-cp-msg" style="margin-top:6px"></div></div>
      <div class="ad-sec"><h3>발급한 쿠폰</h3><div id="ad-cp-list" class="ad-msg">불러오는 중...</div></div>`;
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    $('ad-cp-gen').onclick = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); $('ad-cp-code').value = Array.from(b, x => A[x % A.length]).join(''); };
    $('ad-cp-card').oninput = () => { const c = names.get($('ad-cp-card').value.trim()); $('ad-cp-cardname').textContent = $('ad-cp-card').value.trim() ? (c ? `${c.name} · ${SHORT[c.grade] || c.grade}` : '없는 ID') : ''; };
    $('ad-cp-go').onclick = async () => {
      const n = id => Math.trunc(+$(id).value || 0), msg = $('ad-cp-msg'), btn = $('ad-cp-go');
      const code = $('ad-cp-code').value.replace(/[\s-]+/g, '').toUpperCase(), title = $('ad-cp-title').value.trim();
      const cur = {}; CUR.forEach(([k]) => { if (n(`ad-cp-${k}`) > 0) cur[k] = n(`ad-cp-${k}`); });
      const payload = { gem: n('ad-cp-gem'), tickets: n('ad-cp-tk'), special_tickets: n('ad-cp-sp'), ur_tickets: n('ad-cp-ur'), stamina: n('ad-cp-st'), drink_bound: n('ad-cp-dr'), cur, card: $('ad-cp-card').value.trim() || null, gear: $('ad-cp-gear').value.trim() || null };
      Object.keys(payload).forEach(k => { if (!payload[k] || (k === 'cur' && !Object.keys(cur).length)) delete payload[k]; });
      const maxV = $('ad-cp-max').value.trim(), max = maxV ? Math.trunc(+maxV) : null, expV = $('ad-cp-exp').value, exp = expV ? new Date(expV) : null;
      if (!title) { msg.innerHTML = '<span class="ad-err">우편 제목을 적어 주세요</span>'; return; }
      if (!Object.keys(payload).length) { msg.innerHTML = '<span class="ad-err">보상을 하나 이상 넣어 주세요</span>'; return; }
      if (code && (code.length < 4 || code.length > 30 || !/^[0-9A-Z가-힣_]+$/.test(code))) { msg.innerHTML = `<span class="ad-err">${esc(cpErr('invalid code'))}</span>`; return; }
      if (max != null && !(max >= 1 && max <= 1000000)) { msg.innerHTML = '<span class="ad-err">총 사용 횟수는 1~1,000,000 (비우면 무제한)</span>'; return; }
      if (exp && !(exp.getTime() > Date.now())) { msg.innerHTML = '<span class="ad-err">만료 시각은 지금보다 뒤여야 해요</span>'; return; }
      if (!confirm(`쿠폰 ${code || '(자동 코드)'} 을 발급할까요?\n보상: ${cpReward(payload)}\n총 ${max ?? '무제한'}회 · 만료 ${exp ? fmt(exp) : '없음'}`)) return;
      btn.disabled = true;
      try { const r = await rpc('admin_coupon_create', { p_code: code || null, p_title: title, p_body: $('ad-cp-body').value.trim() || null, p_payload: payload, p_max_uses: max, p_expires_at: exp ? exp.toISOString() : null, p_memo: $('ad-cp-memo').value.trim() || null });
        msg.innerHTML = `<span class="ad-ok">발급했어요: <b id="ad-cp-new">${esc(r?.code)}</b></span>`; $('ad-cp-code').value = ''; loadCoupons(); }
      catch (e) { msg.innerHTML = `<span class="ad-err">${esc(cpErr(e?.message || ''))}</span>`; }
      finally { btn.disabled = false; }
    };
    loadCoupons();
  }
  async function loadCoupons() {
    const w = $('ad-cp-list'); if (!w) return;
    let rows; try { rows = await rpc('admin_coupon_list', { p_limit: 200 }) || []; }
    catch (e) { w.className = 'ad-msg'; w.innerHTML = `<span class="ad-err">${esc(cpErr(e?.message || ''))}</span>`; return; }
    w.className = 'ad-wrap';
    w.innerHTML = `<table class="ad-table ad-cptable"><thead><tr><th>코드</th><th>상태</th><th>사용 / 한도</th><th>보상</th><th>우편 제목</th><th>만료</th><th>메모</th><th>발급</th><th></th></tr></thead><tbody>
      ${rows.map(r => { const [lab, cls] = CP_ST[r.status] || [r.status, '']; return `<tr><td><b class="ad-cpcode">${esc(r.code)}</b> <button class="ad-btn sub" data-cpcopy="${esc(r.code)}" title="복사">📋</button></td><td><span class="ad-iq-st ${cls}">${lab}</span></td>
        <td>${r.used} / ${r.max_uses ?? '∞'}</td><td>${esc(cpReward(r.payload))}</td><td>${esc(r.title)}</td><td>${r.expires_at ? fmt(r.expires_at) : '없음'}</td><td>${esc(r.memo || '')}</td><td><small>${fmt(r.created_at)}<br>${esc(r.created_by || '')}</small></td>
        <td>${r.active ? `<button class="ad-btn sub ad-del" data-cpoff="${r.id}">중지</button>` : `<button class="ad-btn sub" data-cpon="${r.id}">다시 켜기</button>`}</td></tr>`; }).join('') || '<tr><td colspan="9">발급한 쿠폰이 없어요</td></tr>'}</tbody></table>`;
    w.querySelectorAll('[data-cpcopy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.cpcopy); b.textContent = '✔'; } catch { prompt('코드 복사', b.dataset.cpcopy); } });
    const set = async (id, on, b) => { const r = rows.find(x => String(x.id) === String(id));
      if (!confirm(`쿠폰 ${r?.code} 을 ${on ? '다시 켤까요?' : '사용 중지할까요? (이미 보낸 우편은 그대로예요)'}`)) return;
      b.disabled = true; try { await rpc('admin_coupon_set_active', { p_id: +id, p_active: on }); loadCoupons(); } catch (e) { alert(cpErr(e?.message || '')); b.disabled = false; } };
    w.querySelectorAll('[data-cpoff]').forEach(b => b.onclick = () => set(b.dataset.cpoff, false, b));
    w.querySelectorAll('[data-cpon]').forEach(b => b.onclick = () => set(b.dataset.cpon, true, b));
  }
  function bindGem(id, d) {
    const btn = $('ad-ggive'); if (!btn) return;
    btn.onclick = async () => {
      const amt = Math.trunc(+$('ad-gamt').value || 0), reason = $('ad-greason').value.trim(), msg = $('ad-gmsg2');
      if (!amt || Math.abs(amt) > 1000000) { msg.innerHTML = '<span class="ad-err">±1~1,000,000 사이로 적어 주세요</span>'; return; }
      if (!reason) { msg.innerHTML = '<span class="ad-err">사유를 적어 주세요</span>'; return; }
      if (!confirm(`${d.email} 에게 심연석 ${amt > 0 ? `${amt} 지급` : `${-amt} 회수`}할까요?`)) return;
      btn.disabled = true;
      try { const res = await rpc('admin_grant_gem', { p_user: id, p_amount: amt, p_reason: reason }); $('ad-gem').textContent = Number(res.after).toLocaleString('ko-KR'); msg.innerHTML = `<span class="ad-ok">완료: ${res.before} → ${res.after}</span>`; $('ad-greason').value = ''; }
      catch (e) { msg.innerHTML = `<span class="ad-err">${esc(/not enough/.test(e?.message) ? '무료 잔액보다 많이 회수할 수 없어요' : e?.message)}</span>`; }
      finally { btn.disabled = false; }
    };
  }
  function bindCurrency(id, d) {
    const btn = $('ad-cgive'); if (!btn) return;
    btn.onclick = async () => {
      const key = $('ad-ck').value, amt = Math.trunc(+$('ad-camt').value || 0), reason = $('ad-creason').value.trim(), msg = $('ad-cmsg');
      const nm = (CUR.find(c => c[0] === key) || [])[2] || key;
      if (!amt || Math.abs(amt) > 1000000) { msg.innerHTML = '<span class="ad-err">±1~1,000,000 사이로 적어 주세요</span>'; return; }
      if (!reason) { msg.innerHTML = '<span class="ad-err">사유를 적어 주세요</span>'; return; }
      if (!confirm(`${d.email} 에게 ${nm} ${amt > 0 ? `${amt} 지급` : `${-amt} 회수`}할까요?`)) return;
      btn.disabled = true;
      try { const res = await rpc('admin_grant_currency', { p_user: id, p_key: key, p_amount: amt, p_reason: reason }); $(`ad-w-${key}`).textContent = Number(res.after).toLocaleString('ko-KR'); msg.innerHTML = `<span class="ad-ok">완료: ${nm} ${res.before} → ${res.after}</span>`; $('ad-creason').value = ''; }
      catch (e) { msg.innerHTML = `<span class="ad-err">${esc(/not enough/.test(e?.message) ? '잔액보다 많이 회수할 수 없어요' : e?.message)}</span>`; }
      finally { btn.disabled = false; }
    };
  }
  // --- 계정 초기화 (supabase/admin_reset.sql). 닉네임을 그대로 입력해야 실행. 바깥 클릭 = 닫기 ---
  const RK = { gem_paid_kept: '유료 심연석 유지', drink_paid_kept: '유료 드링크 유지', trade_listings_cancelled: '거래 글 취소', trade_offers_refunded: '거래 제안 환불', war_roster_cleared: '구역 전쟁 명단 제외', story_progress: '스토리·보유 인재', player_gear: '장비', story_gacha_log: '뽑기 기록', tickets_kept: '소환권 유지', old_nickname: '이전 닉네임', profile_reset: '닉네임·아바타 초기화', player_state: '레벨·행동력' };
  function bindReset(id, d) {
    const btn = $('ad-reset'); if (!btn) return;
    btn.onclick = () => {
      const key = d.nickname || d.email;
      const ov = document.createElement('div'); ov.className = 'ad-modal'; ov.style.zIndex = 1001;
      ov.innerHTML = `<div class="ad-panel" style="max-width:420px" role="dialog" aria-label="계정 초기화 확인"><h3 style="margin:0 0 8px">⚠️ 정말 초기화할까요?</h3>
        <div style="font-size:13px;margin-bottom:8px"><b>${esc(key)}</b> (${esc(d.email)}) 계정의 인재·진행·재화가 전부 지워지고 되돌릴 수 없어요.</div>
        <div style="font-size:13px;margin-bottom:4px">확인을 위해 <b>${esc(key)}</b> 를 그대로 입력하세요</div>
        <input id="ad-rc" class="ad-in" style="width:100%;box-sizing:border-box" autocomplete="off" placeholder="${esc(key)}">
        <input id="ad-rr" class="ad-in" style="width:100%;box-sizing:border-box;margin-top:6px" maxlength="200" placeholder="사유 (필수, 기록됨)">
        <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:10px"><button class="ad-btn sub" id="ad-rno">취소</button><button class="ad-btn ad-del" id="ad-rgo" disabled>초기화</button></div><div id="ad-rem"></div></div>`;
      document.body.appendChild(ov);
      const close = () => ov.remove();
      ov.addEventListener('click', e => { if (e.target === ov) close(); });
      $('ad-rno').onclick = close;
      const chk = () => { $('ad-rgo').disabled = !($('ad-rc').value.trim() === key && $('ad-rr').value.trim()); };
      $('ad-rc').oninput = chk; $('ad-rr').oninput = chk; $('ad-rc').focus();
      $('ad-rgo').onclick = async () => {
        $('ad-rgo').disabled = true; $('ad-rem').innerHTML = '<div class="ad-msg">초기화 중...</div>';
        try {
          const res = await rpc('admin_reset_account', { p_user: id, p_confirm: $('ad-rc').value.trim(), p_reason: $('ad-rr').value.trim() });
          close();
          const sm = res?.summary || {}, g = sm.guild ? { left: '조직 탈퇴', boss_transferred: '보스 승계 후 탈퇴', disbanded: '조직 해산' }[sm.guild] : '';
          $('ad-rmsg').innerHTML = `<div class="ad-ok" style="margin-top:6px">초기화 완료 · ${esc(res?.nickname || key)}</div><div style="font-size:12px">${[g, ...Object.entries(sm).filter(([k]) => !['guild', 'guild_id', 'heir'].includes(k)).map(([k, v]) => `${esc(RK[k] || k)} ${esc(v)}`)].filter(Boolean).join(' · ')}</div>`;
          $('ad-reset').disabled = true;
        } catch (e) {
          const m = e?.message || '';
          $('ad-rem').innerHTML = `<span class="ad-err">${esc(/confirm mismatch/.test(m) ? '닉네임이 맞지 않아요' : /reset self/.test(m) ? '내 계정은 초기화할 수 없어요' : /admin_reset_account|Could not find/.test(m) ? '서버에 초기화 함수(supabase/admin_reset.sql)가 아직 없어요' : m)}</span>`; chk();
        }
      };
    };
  }

  const isoToKstInput = iso => {
    if (!iso) return '';
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso));
    const g = typ => parts.find(p => p.type === typ)?.value || '';
    return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
  };
  const kstInputToIso = v => {
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(String(v || '').trim());
    if (!m) return null;
    return new Date(`${m[1]}T${m[2]}:00+09:00`).toISOString();
  };
  async function renderMaint() {
    const v = $('ad-view');
    v.innerHTML = '<div class="ad-msg">불러오는 중...</div>';
    let st;
    try { st = await rpc('maintenance_admin_get'); }
    catch (e) {
      const m = e?.message || '';
      v.innerHTML = `<div class="ad-msg ad-err">${/maintenance_admin_get|Could not find|schema cache/.test(m) ? '서버에 점검 관리 함수(supabase/maintenance_admin_production.sql)가 아직 없어요.' : /forbidden/.test(m) ? '접근 거부 (Access denied)' : esc(m)}</div>`;
      return;
    }
    if (!st?.ok) { v.innerHTML = `<div class="ad-msg ad-err">점검 설정을 읽지 못했어요.</div>`; return; }
    const kind = st.kind === 'coming_soon' ? 'coming_soon' : 'maintenance';
    const badge = st.on
      ? (kind === 'coming_soon' ? '<span class="ad-ok">지금 켜짐 (곧 오픈 화면)</span>' : '<span class="ad-ok">지금 켜짐 (플레이어에게 점검 화면)</span>')
      : (st.is_on ? '<span class="ad-err">플래그는 켜져 있지만 종료 시각이 지나 꺼진 것으로 보여요</span>' : '<span>지금 꺼짐</span>');
    const emails = Array.isArray(st.allow_emails) ? st.allow_emails.join('\n') : '';
    v.innerHTML = `<div class="ad-sec ad-mform" id="ad-mform">
      <h3>점검 / 곧 오픈</h3>
      <p class="ad-mhelp">켜면 관리자와 허용 이메일을 제외한 모든 플레이어에게 안내 화면이 떠요. 게스트·아케이드·전투는 막히고, 약관·개인정보·상품 안내 페이지는 그대로 열립니다. 종료 시각은 한국 시간(KST)이에요. 비워 두면 직접 끌 때까지 유지됩니다. 허용 이메일은 나중에 등급 심사 계정을 넣을 수 있어요. 지금은 비워 두세요.</p>
      <div class="ad-mstatus">상태: ${badge}${st.ends_at ? ` · 종료 ${esc(fmt(st.ends_at))}` : ''}${st.updated_at ? ` · 수정 ${esc(fmt(st.updated_at))}` : ''}</div>
      <label class="ad-mtoggle"><input type="checkbox" id="ad-mon" ${st.is_on ? 'checked' : ''}> 켜기</label>
      <label class="ad-mlab">화면 종류</label>
      <select id="ad-mkind">
        <option value="coming_soon" ${kind === 'coming_soon' ? 'selected' : ''}>곧 오픈</option>
        <option value="maintenance" ${kind === 'maintenance' ? 'selected' : ''}>점검</option>
      </select>
      <label class="ad-mlab">제목 (최대 80자, 비워 두면 종류 기본값)</label>
      <input type="text" id="ad-mtitle" maxlength="80" value="${esc(st.title || '')}">
      <label class="ad-mlab">안내 문구 (최대 300자)</label>
      <textarea id="ad-mmsg" maxlength="300" rows="3">${esc(st.message || '지금은 점검 중이에요. 잠시 후 다시 와 주세요.')}</textarea>
      <div class="ad-nrow"><span id="ad-mcnt"></span></div>
      <label class="ad-mlab">종료 시각 (KST, 선택)</label>
      <div class="ad-nrow">
        <input type="datetime-local" id="ad-mends" value="${esc(isoToKstInput(st.ends_at))}">
        <button type="button" class="ad-btn sub" id="ad-mclear">시각 지우기</button>
      </div>
      <label class="ad-mlab">허용 이메일 (한 줄에 하나, 비워 두면 관리자만)</label>
      <textarea id="ad-memails" rows="3" placeholder="나중에 심사 계정을 한 줄에 하나씩">${esc(emails)}</textarea>
      <div class="ad-nrow">
        <button type="button" class="ad-btn" id="ad-msave">저장</button>
        <span id="ad-mmsgbox"></span>
      </div>
    </div>`;
    const cnt = () => { const n = ($('ad-mmsg').value || '').trim().length; $('ad-mcnt').textContent = `${n}/300`; };
    cnt();
    $('ad-mmsg').oninput = cnt;
    $('ad-mclear').onclick = () => { $('ad-mends').value = ''; };
    $('ad-msave').onclick = async () => {
      const isOn = $('ad-mon').checked;
      const message = $('ad-mmsg').value.trim();
      const title = $('ad-mtitle').value.trim();
      const kindVal = $('ad-mkind').value === 'coming_soon' ? 'coming_soon' : 'maintenance';
      const ends = kstInputToIso($('ad-mends').value);
      const allow = ($('ad-memails').value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (!message) { $('ad-mmsgbox').innerHTML = '<span class="ad-err">안내 문구를 적어 주세요.</span>'; return; }
      if ($('ad-mends').value && !ends) { $('ad-mmsgbox').innerHTML = '<span class="ad-err">종료 시각을 다시 확인해 주세요.</span>'; return; }
      if (isOn && !st.on && !confirm('켜면 일반 플레이어는 게임에 들어가지 못해요. 켤까요?')) return;
      $('ad-msave').disabled = true;
      $('ad-mmsgbox').innerHTML = '<span class="ad-msg" style="padding:0">저장 중...</span>';
      try {
        const res = await rpc('maintenance_admin_set', { p_is_on: isOn, p_message: message, p_ends_at: ends, p_title: title, p_kind: kindVal, p_allow_emails: allow });
        if (!res?.ok) throw new Error('저장에 실패했어요.');
        $('ad-mmsgbox').innerHTML = `<span class="ad-ok">${res.on ? (res.kind === 'coming_soon' ? '곧 오픈을 켰어요.' : '점검을 켰어요.') : '껐어요.'} 저장됨.</span>`;
        renderMaint();
      } catch (e) {
        const m = e?.message || '';
        $('ad-mmsgbox').innerHTML = `<span class="ad-err">${esc(/forbidden/.test(m) ? '접근 거부 (Access denied)' : /invalid message/.test(m) ? '안내 문구를 확인해 주세요.' : /invalid title/.test(m) ? '제목을 확인해 주세요.' : /invalid allow_emails/.test(m) ? '허용 이메일을 확인해 주세요.' : m)}</span>`;
        $('ad-msave').disabled = false;
      }
    };
  }


  // --- 쪽지 검열 (supabase/friend_memos_staging.sql). 플래그 friend_memos 기본 OFF. 꺼져 있어도 관리자 계정은 테스트 가능.
  async function renderMemos() {
    const v = $('ad-view');
    v.innerHTML = '<div class="ad-msg">불러오는 중...</div>';
    const fail = e => { v.innerHTML = `<div class="ad-err">${/admin_feature_flag|admin_chat_reports|Could not find|schema cache/.test(e?.message || '') ? '서버에 쪽지 관리 함수(supabase/friend_memos_staging.sql)가 아직 없어요.' : /forbidden/.test(e?.message || '') ? '접근 거부 (Access denied)' : esc(e?.message)}</div>`; };
    let flags, items, st = v.dataset.memoSt || 'open';
    try {
      flags = await rpc('admin_feature_flag_get');
      items = (await rpc('admin_chat_reports', { p_status: st, p_limit: 100 }))?.items || [];
    } catch (e) { return fail(e); }
    const flag = (flags?.flags || []).find(f => f.key === 'friend_memos') || { enabled: false };
    const nm = x => esc(x?.name || x?.user_id || '-');
    const ask = t => { const r = prompt(`${t}\n사유 (필수):`); return r && r.trim() ? r.trim() : null; };
    v.innerHTML = `<div class="ad-danger" style="margin-bottom:12px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
          <b>기능 플래그 friend_memos</b>
          <span class="${flag.enabled ? 'ad-ok' : 'ad-err'}">${flag.enabled ? '일반 유저에게 열려 있음' : '꺼짐 (기본). 관리자만 테스트 가능'}</span>
          <button class="ad-btn ${flag.enabled ? 'ad-del' : ''}" id="ad-flag">${flag.enabled ? '일반 유저에게 끄기' : '일반 유저에게 열기'}</button>
        </div>
        <p style="margin:8px 0 0;font-size:13px;opacity:.85">본인인증(포트원)과 약관·개인정보 문구가 준비되기 전에는 열지 마세요. 꺼져 있어도 stevejean77@gmail.com 계정은 쪽지를 시험할 수 있습니다. SQL: <code>select public.admin_feature_flag_set('friend_memos', true);</code></p>
      </div>
      <div class="ad-bar">
        ${[['open','접수'],['reviewed','검토 완료'],['dismissed','기각'],['all','전체']].map(([k,l]) => `<button class="ad-btn sub ${st===k?'on':''}" data-st="${k}">${l}</button>`).join('')}
      </div>
      <div class="ad-wrap"><table class="ad-table"><thead><tr><th>시각</th><th>신고자</th><th>보낸 이</th><th>받는 이</th><th>본문</th><th>사유</th><th>상태</th><th>조치</th></tr></thead><tbody>
        ${items.length ? items.map(r => `<tr data-rid="${r.id}" data-mid="${r.memo_id}" data-from="${esc(r.from?.user_id || '')}">
          <td>${fmt(r.created_at)}</td><td>${nm(r.reporter)}</td><td>${nm(r.from)}</td><td>${nm(r.to)}</td>
          <td style="white-space:normal;max-width:220px">${esc(r.body)}${r.hidden?' <small>숨김</small>':''}${r.deleted?' <small>삭제</small>':''}</td>
          <td style="white-space:normal">${esc(r.reason)}</td><td>${esc(r.status)}</td>
          <td style="white-space:normal">
            <button class="ad-btn sub" data-hide="${r.memo_id}">숨김</button>
            <button class="ad-btn sub ad-del" data-del="${r.memo_id}">삭제</button>
            <button class="ad-btn sub" data-mute="${esc(r.from?.user_id || '')}">뮤트</button>
            <button class="ad-btn sub ad-del" data-sus="${esc(r.from?.user_id || '')}">정지</button>
            <button class="ad-btn sub" data-lift="${esc(r.from?.user_id || '')}">해제</button>
            ${r.status==='open' ? `<button class="ad-btn sub" data-rv="${r.id}">검토</button><button class="ad-btn sub" data-ds="${r.id}">기각</button>` : ''}
          </td></tr>`).join('') : '<tr><td colspan="8">신고 없음</td></tr>'}
      </tbody></table></div>
      <div class="ad-bar" style="margin-top:14px">
        <input id="ad-mu" placeholder="제재/해제할 유저 UUID">
        <button class="ad-btn sub" id="ad-mu-mute">뮤트 24시간</button>
        <button class="ad-btn sub ad-del" id="ad-mu-sus">정지 7일</button>
        <button class="ad-btn sub" id="ad-mu-lift">제재 해제</button>
      </div>`;
    v.dataset.memoSt = st;
    v.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { v.dataset.memoSt = b.dataset.st; renderMemos(); });
    $('ad-flag').onclick = async () => {
      const turnOn = !flag.enabled;
      if (turnOn && !confirm('본인인증·약관이 준비되기 전에 일반 유저에게 열면 안 됩니다. 정말 열까요?')) return;
      try { await rpc('admin_feature_flag_set', { p_key: 'friend_memos', p_enabled: turnOn }); renderMemos(); }
      catch (e) { alert(e.message); }
    };
    const hoursPick = () => {
      const h = prompt('기간(시간). 비우면 무기한. 예: 1, 24, 168', '24');
      if (h === null) return undefined;
      const t = h.trim(); if (!t) return null;
      const n = +t; if (!Number.isFinite(n) || n < 1) { alert('시간을 확인해 주세요'); return undefined; }
      return n;
    };
    v.querySelectorAll('[data-hide]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); const r = ask('이 쪽지를 숨길까요?'); if (!r) return; try { await rpc('admin_memo_hide', { p_id: +b.dataset.hide, p_reason: r }); renderMemos(); } catch (e) { alert(e.message); } });
    v.querySelectorAll('[data-del]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); const r = ask('이 쪽지를 삭제(소프트)할까요? 신고 기록은 남습니다.'); if (!r) return; try { await rpc('admin_memo_delete', { p_id: +b.dataset.del, p_reason: r }); renderMemos(); } catch (e) { alert(e.message); } });
    const sanction = async (uid, kind) => {
      if (!uid) return; const hours = hoursPick(); if (hours === undefined) return;
      const r = ask(kind === 'suspend' ? '쪽지 이용을 정지할까요?' : '쪽지를 뮤트할까요?'); if (!r) return;
      try { await rpc('admin_chat_mute', { p_user: uid, p_kind: kind, p_hours: hours, p_reason: r }); renderMemos(); }
      catch (e) { alert(e.message); }
    };
    v.querySelectorAll('[data-mute]').forEach(b => b.onclick = ev => { ev.stopPropagation(); sanction(b.dataset.mute, 'mute'); });
    v.querySelectorAll('[data-sus]').forEach(b => b.onclick = ev => { ev.stopPropagation(); sanction(b.dataset.sus, 'suspend'); });
    v.querySelectorAll('[data-lift]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); const uid = b.dataset.lift; if (!uid) return; const r = ask('제재를 해제할까요?'); if (!r) return; try { await rpc('admin_chat_lift', { p_user: uid, p_reason: r }); renderMemos(); } catch (e) { alert(e.message); } });
    v.querySelectorAll('[data-rv]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); try { await rpc('admin_chat_report_review', { p_id: +b.dataset.rv, p_status: 'reviewed' }); renderMemos(); } catch (e) { alert(e.message); } });
    v.querySelectorAll('[data-ds]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); try { await rpc('admin_chat_report_review', { p_id: +b.dataset.ds, p_status: 'dismissed' }); renderMemos(); } catch (e) { alert(e.message); } });
    $('ad-mu-mute').onclick = () => sanction($('ad-mu').value.trim(), 'mute');
    $('ad-mu-sus').onclick = () => { const uid = $('ad-mu').value.trim(); if (!uid) return; const r = ask('쪽지 이용을 7일 정지할까요?'); if (!r) return; rpc('admin_chat_mute', { p_user: uid, p_kind: 'suspend', p_hours: 168, p_reason: r }).then(renderMemos).catch(e => alert(e.message)); };
    $('ad-mu-lift').onclick = async () => { const uid = $('ad-mu').value.trim(); if (!uid) return; const r = ask('제재를 해제할까요?'); if (!r) return; try { await rpc('admin_chat_lift', { p_user: uid, p_reason: r }); renderMemos(); } catch (e) { alert(e.message); } };
  }


  // --- 문의 (supabase/support_inquiry_admin2fa_*.sql): 최신순 · 분류/상태 필터 · 상세 · 상태+메모 ---
  const INQ_CAT = ['결제관련', '게임관련', '제휴관련', '기타'], INQ_ST = ['접수', '처리중', '완료'];
  let inqCat = '', inqSt = '', inqRows = [];
  async function renderInquiries() {
    const v = $('ad-view');
    const opt = (list, cur, all) => `<option value="">${all}</option>` + list.map(x => `<option ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
    v.innerHTML = `<div class="ad-bar"><select id="ad-iq-cat" class="ad-in">${opt(INQ_CAT, inqCat, '분류 전체')}</select><select id="ad-iq-st" class="ad-in">${opt(INQ_ST, inqSt, '상태 전체')}</select><button class="ad-btn" id="ad-iq-go">새로고침</button></div><div id="ad-iq" class="ad-msg">불러오는 중...</div>`;
    $('ad-iq-cat').onchange = e => { inqCat = e.target.value; renderInquiries(); };
    $('ad-iq-st').onchange = e => { inqSt = e.target.value; renderInquiries(); };
    $('ad-iq-go').onclick = () => renderInquiries();
    const w = $('ad-iq');
    try { inqRows = await rpc('admin_inquiry_list', { p_category: inqCat || null, p_status: inqSt || null, p_limit: 200, p_offset: 0 }) || []; }
    catch (e) { w.innerHTML = `<span class="ad-err">${/admin_inquiry|Could not find/.test(e?.message || '') ? '서버에 문의 함수(supabase/support_inquiry_admin2fa_staging.sql)가 아직 없어요.' : /forbidden/.test(e?.message || '') ? '접근 거부 (Access denied)' : esc(e?.message)}</span>`; return; }
    w.className = 'ad-wrap';
    const badge = s => `<span class="ad-iq-st ad-iq-${INQ_ST.indexOf(s)}">${esc(s)}</span>`;
    w.innerHTML = `<div style="margin-bottom:6px;opacity:.75">${inqRows.length}건 · 줄을 누르면 상세</div><table class="ad-table"><thead><tr><th>#</th><th>접수 (한국시간)</th><th>분류</th><th>상태</th><th>이름</th><th>계정</th><th>내용</th></tr></thead><tbody>
      ${inqRows.map(r => `<tr data-iq="${r.id}"><td>${r.id}</td><td>${fmt(r.created_at)}</td><td>${esc(r.category)}</td><td>${badge(r.status)}</td><td>${esc(r.name)}</td><td>${esc(r.account_email || r.user_id)}</td><td>${esc(String(r.body || '').slice(0, 40))}${String(r.body || '').length > 40 ? '…' : ''}</td></tr>`).join('') || '<tr><td colspan="7">문의가 없어요</td></tr>'}</tbody></table>`;
    w.querySelectorAll('[data-iq]').forEach(tr => tr.onclick = () => openInquiry(+tr.dataset.iq));
  }
  function openInquiry(id) {
    const r = inqRows.find(x => +x.id === id); if (!r) return;
    $('ad-detail').innerHTML = `<h2 style="margin:0 0 10px">💬 문의 #${r.id} · ${esc(r.category)}</h2>
      <table class="ad-table"><tbody>
        <tr><th>접수</th><td>${fmt(r.created_at)}</td></tr><tr><th>마지막 변경</th><td>${fmt(r.updated_at)}${r.handled_by ? ` · ${esc(r.handled_by)}` : ''}</td></tr>
        <tr><th>이름</th><td>${esc(r.name)}</td></tr><tr><th>연락처</th><td>${esc(r.phone)}</td></tr><tr><th>메일</th><td>${esc(r.email)}</td></tr>
        <tr><th>계정</th><td>${esc(r.account_email)}${r.nickname ? ` (${esc(r.nickname)})` : ''}<br><small>${esc(r.user_id)}</small></td></tr>
      </tbody></table>
      <div class="ad-iq-body">${esc(r.body)}</div>
      <label class="ad-iq-lab">상태</label><div class="ad-tabs" id="ad-iq-sts">${INQ_ST.map(s => `<button class="ad-btn sub ${s === r.status ? 'on' : ''}" data-s="${s}">${s}</button>`).join('')}</div>
      <label class="ad-iq-lab" for="ad-iq-memo">관리자 메모 <small>(유저에게는 안 보여요)</small></label><textarea id="ad-iq-memo" class="ad-in ad-iq-memo" maxlength="2000">${esc(r.admin_memo || '')}</textarea>
      <div style="margin-top:8px"><button class="ad-btn" id="ad-iq-save">저장</button> <span id="ad-iq-msg"></span></div>`;
    let st = r.status;
    $('ad-iq-sts').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st = b.dataset.s; $('ad-iq-sts').querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); });
    $('ad-iq-save').onclick = async () => {
      const b = $('ad-iq-save'); b.disabled = true;
      try { await rpc('admin_inquiry_update', { p_id: r.id, p_status: st, p_memo: $('ad-iq-memo').value }); r.status = st; r.admin_memo = $('ad-iq-memo').value; $('ad-iq-msg').textContent = '저장했어요'; }
      catch (e) { $('ad-iq-msg').textContent = /forbidden/.test(e?.message || '') ? '접근 거부' : (e?.message || '저장 실패'); }
      finally { b.disabled = false; }
    };
    $('ad-modal').classList.remove('hidden');
  }

  function closeModal() { $('ad-modal').classList.add('hidden'); if (tab === 'inq') renderInquiries(); if (tab === 'users') renderUsers($('ad-q')?.value.trim() || ''); }
  $('ad-modal').addEventListener('click', e => { if (e.target.id === 'ad-modal' || e.target.closest('#ad-close')) closeModal(); });   // 바깥 클릭 = 닫기
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ad-modal').classList.contains('hidden')) closeModal(); });
  window.VRAdmin = { boot, openUser };
  if (!window.__ADMIN_NO_BOOT) boot();
})();
