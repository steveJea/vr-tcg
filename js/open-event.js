// ===== 🎉 어비스게이트 그랜드 오픈 이벤트 — 파우스트 (45일) · 기본 프레임 =====
// 유입: 메인 로비 배너(#main-oe-banner) · 스토리 허브 배너(VRStory.hubSections) · 주소 #/open-event (VRPages 라우트 'open-event')
// 탭 4개: 스페셜 스토리 · 스페셜 상점 · 스페셜 보상 · 스페셜 미션
// 서버 RPC·스토리 본문 연결 전: 동작 버튼은 "오픈 이벤트 준비 중이에요" 토스트. 실제 데이터는 VROpenEvent.setState({...}) 로 꽂으면 됨.
// 용어: 카드 · 소환 으로 통일
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const n = v => Number(v || 0).toLocaleString('ko-KR');
  const ROUTE = 'open-event';

  // --- 데이터 (확정안) ---
  const CHAPTERS = [
    { id: 'SP1', title: '균열의 그릇', openDay: 0, shards: [10, 12, 15] },
    { id: 'SP2', title: '붉은 연회와 추적자', openDay: 10, shards: [18, 21, 25] },
    { id: 'SP3', title: '배척지의 제물', openDay: 20, shards: [28, 33, 40] },
  ];
  const PHASES = 15, GOLD = 1000;
  const shardOf = (ch, p) => ch.shards[p <= 5 ? 0 : p <= 10 ? 1 : 2];

  const SHOP_LIMITED = [
    { id: 'ur_sigil_pick', name: '11종 UR 전용증표 선택권', limit: 1, price: 10000, icon: 'img/gear/sigil_0_1.webp' },
    { id: 'ur_card_rand', name: '11종 UR 카드 랜덤 뽑기권', limit: 1, price: 5000, icon: 'img/ui/ticket.webp' },
    { id: 'hero_weapon_box', name: '영웅 무기 상자', limit: 1, price: 4000, icon: 'img/ui/gear_box.webp' },
    { id: 'park_inyoung', name: '박인영 카드', limit: 1, price: 4000, icon: 'img/thumb/10127.webp', mail: true },
    { id: 'special_ticket', name: '스페셜 소환권', limit: 30, price: 500, icon: 'img/ui/ticket_special.webp' },
    { id: 'premium_ticket', name: '프리미엄 소환권', limit: 30, price: 500, icon: 'img/ui/ticket.webp' },
    { id: 'special_sigil_ticket', name: '스페셜 증표 소환권', limit: 30, price: 500, icon: 'img/ui/ticket_special.webp', sig: true },
    { id: 'premium_sigil_ticket', name: '프리미엄 증표 소환권', limit: 30, price: 500, icon: 'img/ui/ticket.webp', sig: true },
  ];
  const SHOP_UNLIMITED = [
    { id: 'blood', name: '순수한 피', price: 5, icon: 'img/ui/cur_blood.webp' },
    { id: 'shard', name: '이상한 조각', price: 5, icon: 'img/ui/cur_shard.webp' },
    { id: 'gold', name: '골드', price: 1, icon: 'img/ui/cur_gold.webp' },
  ];

  const IC = {
    prem: 'img/ui/ticket.webp', spec: 'img/ui/ticket_special.webp', gold: 'img/ui/cur_gold.webp', blood: 'img/ui/cur_blood.webp',
    shard: 'img/ui/cur_shard.webp', box: 'img/ui/gear_box.webp', drink: 'img/ui/cur_drink_free.webp', dust: 'img/ui/cur_dust.webp',
    soul: 'img/ui/cur_soul.webp', gem: 'img/ui/topnav/cur_abyss_128_v1.webp', card: 'img/ui/my_cards.webp',
  };
  // 30일 출석 보드 (일차 1~30)
  const ATTEND = [
    ['prem', '프리미엄 소환권', 5], ['gold', '골드', 10000], ['box', '고급 장비 상자', 1], ['blood', '순수한 피', 10000], ['drink', '무료 드링크', 3],
    ['spec', '스페셜 소환권', 3], ['dust', '장비 가루', 200], ['card', 'HR 여성카드 선택권', 1], ['gem', '무료 심연석', 300], ['spec', '스페셜 소환권', 5],
    ['prem', '프리미엄 소환권', 5], ['gold', '골드', 20000], ['box', '고급 장비 상자', 1], ['shard', '이상한 조각', 10000], ['prem', '프리미엄 증표 소환권', 3, 1],
    ['spec', '스페셜 소환권', 5], ['dust', '장비 가루', 400], ['card', 'SR 카드 랜덤권', 1], ['gem', '무료 심연석', 500], ['spec', '스페셜 소환권', 5],
    ['prem', '프리미엄 소환권', 5], ['gold', '골드', 30000], ['box', '희귀 장비 상자', 1], ['blood', '순수한 피', 20000], ['spec', '스페셜 증표 소환권', 3, 1],
    ['spec', '스페셜 소환권', 5], ['soul', '각성자의 혼', 5], ['card', 'SR 여성카드 랜덤권', 1], ['gem', '무료 심연석', 1000], ['spec', '스페셜 소환권', 10],
  ];

  // 1~10일차 스페셜 미션 (일차별 미션 3개 + 일차 완료 보상)
  const MISSIONS = [
    { each: 50, done: 150, list: ['카드 20장 이상 소유', '계정 Lv.5 달성', '스토리 챕터 1 클리어'] },
    { each: 50, done: 150, list: ['카드 레벨업 10회', '장비 1회 장착', '파견 1회 보내기'] },
    { each: 50, done: 150, list: ['PvP 3회 참여', '길드 가입하기', '이벤트 스토리 5회 클리어'] },
    { each: 80, done: 260, list: ['카드 소환 누적 20회', '친구 3명 추가', '장비 강화 3회'] },
    { each: 80, done: 260, list: ['계정 Lv.10 달성', '심연의 탑 5층 도달', '이벤트 스토리 15회 클리어'] },
    { each: 80, done: 260, list: ['레이드 1회 참여', '진영 강화 1회', '일일 임무 누적 5회 완료'] },
    { each: 80, done: 260, list: ['카드 합성 1회', '스킬 강화 3회', '아케이드 3회 플레이'] },
    { each: 100, done: 400, list: ['증표 1회 장착', '증표 소환 3회', '이벤트 스토리 30회 클리어'] },
    { each: 100, done: 400, list: ['계정 Lv.15 달성', 'PvP 누적 15회 참여', '장비 분해 3회'] },
    { each: 100, done: 400, list: ['카드 50장 이상 소유', '이벤트 스토리 50회 클리어', '스페셜 상점 5회 구매'] },
  ];
  const ALL_CLEAR = { shards: 1500, special: 5 };

  // --- 상태 (서버 연결 전 기본값) ---
  const state = {
    shards: 0,            // 보유 메피스토의 조각
    day: 1,               // 이벤트 경과일 (1 = 오픈 당일)
    chapter: 'SP1',
    tab: 'story',
    missionDay: 1,
    cleared: {},          // { SP1: [1,2,...] }
    bought: {},           // { 상품id: 구매 횟수 }
    attendCount: 0,       // 출석 횟수
    attendToday: false,
    missions: {},         // { 일차: [진행값, 진행값, 진행값] } 또는 서버 형식에 맞춰 교체
    missionClaimed: {},
  };
  const ui = { host: null };

  function toast(t) {
    try { if (window.VRGem?.toast) return window.VRGem.toast(t); } catch {}
    const el = document.createElement('div'); el.className = 'gem-toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
  }
  const pending = () => toast('오픈 이벤트 준비 중이에요');
  const piece = (cls = '') => `<i class="oe-piece ${cls}" aria-hidden="true"></i>`;
  const chapterOpen = ch => state.day > ch.openDay;
  const clearedOf = id => Array.isArray(state.cleared?.[id]) ? state.cleared[id] : [];

  // --- 머리 ---
  const TABS = [['story', '스페셜 스토리'], ['shop', '스페셜 상점'], ['attend', '스페셜 보상'], ['mission', '스페셜 미션']];
  function headHtml() {
    return `<div class="oe-hero"><div class="oe-hero-t"><small>어비스게이트 그랜드 오픈 이벤트</small><b>파우스트</b></div><span class="oe-hero-d">45일</span></div>
      <div class="oe-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" class="oe-tab ${state.tab === k ? 'on' : ''}" data-oe-tab="${k}" aria-selected="${state.tab === k}">${l}</button>`).join('')}</div>`;
  }

  // --- 1. 스페셜 스토리 ---
  function storyHtml() {
    const ch = CHAPTERS.find(c => c.id === state.chapter) || CHAPTERS[0];
    const open = chapterOpen(ch), done = clearedOf(ch.id);
    const chs = CHAPTERS.map(c => { const o = chapterOpen(c), d = clearedOf(c.id).length;
      return `<button type="button" class="oe-ch ${c.id === ch.id ? 'on' : ''} ${o ? '' : 'locked'}" data-oe-ch="${c.id}"><small>${c.id}</small><b>${esc(c.title)}</b><i>${o ? `${d}/${PHASES}` : `🔒 ${c.openDay}일 후`}</i></button>`; }).join('');
    const rows = Array.from({ length: PHASES }, (_, i) => { const p = i + 1, boss = p === PHASES, clr = done.includes(p);
      const prevOk = p === 1 || done.includes(p - 1);
      const can = open && prevOk;
      return `<div class="oe-ph ${boss ? 'boss' : ''} ${clr ? 'cleared' : ''} ${can ? '' : 'locked'}">
        <span class="oe-ph-no">${p}</span>
        <span class="oe-ph-rw"><span><img src="${IC.gold}" alt="">골드 ${n(GOLD)}</span><span>${piece()}메피스토 조각 ${shardOf(ch, p)}</span></span>
        ${boss ? '<em class="oe-boss">BOSS</em>' : ''}
        ${clr ? `<button type="button" class="oe-btn oe-sweep" data-oe-act="sweep" data-p="${p}" ${can ? '' : 'disabled'}><img src="img/ui/sweep.webp" alt="">소탕</button>`
               : `<button type="button" class="oe-btn oe-go" data-oe-act="challenge" data-p="${p}" ${can ? '' : 'disabled'}>${can ? '도전' : '🔒'}</button>`}
      </div>`; }).join('');
    return `<div class="oe-chs">${chs}</div>
      <div class="oe-ch-bar"><b>${ch.id}. ${esc(ch.title)}</b><button type="button" class="oe-btn oe-replay" data-oe-act="replay">스토리 다시보기</button></div>
      <div class="oe-phs">${rows}</div>`;
  }

  // --- 2. 스페셜 상점 ---
  function shopRow(it, unlimited) {
    const bought = state.bought?.[it.id] | 0, soldOut = !unlimited && bought >= it.limit;
    return `<div class="oe-item ${soldOut ? 'sold' : ''}">
      <span class="oe-item-ic ${it.sig ? 'sig' : ''}"><img src="${it.icon}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span>
      <span class="oe-item-n"><b>${esc(it.name)}</b>${it.mail ? '<small>우편 지급</small>' : ''}<small>${unlimited ? '무제한' : `${bought}/${it.limit}`}</small></span>
      <button type="button" class="oe-btn oe-buy" data-oe-act="buy" data-id="${it.id}" ${soldOut ? 'disabled' : ''}>${soldOut ? '완료' : `${piece()}${n(it.price)}`}</button>
    </div>`;
  }
  function shopHtml() {
    return `<div class="oe-wallet"><span>메피스토의 조각</span><b>${piece()}${n(state.shards)}</b></div>
      <div class="oe-sec-h">한정</div><div class="oe-items">${SHOP_LIMITED.map(it => shopRow(it, false)).join('')}</div>
      <div class="oe-sec-h">무제한</div><div class="oe-items">${SHOP_UNLIMITED.map(it => shopRow(it, true)).join('')}</div>
      <div class="oe-note">종료 시 남은 조각은 골드로 치환</div>`;
  }

  // --- 3. 스페셜 보상 (30일 출석) ---
  function attendHtml() {
    const cnt = state.attendCount | 0;
    const cells = ATTEND.map(([k, name, v, sig], i) => { const d = i + 1, done = d <= cnt, next = d === cnt + 1 && !state.attendToday;
      return `<div class="oe-att ${done ? 'done' : ''} ${next ? 'next' : ''} ${d === 30 ? 'last' : ''}" title="${d}일차 · ${esc(name)} ${n(v)}"><small>${d}</small><span class="oe-att-ic ${sig ? 'sig' : ''}"><img src="${IC[k]}" alt="${esc(name)}" loading="lazy"></span><b>${v >= 1000 ? n(v) : v}</b><em>${esc(name)}</em>${done ? '<u>✔</u>' : ''}</div>`; }).join('');
    return `<div class="oe-att-bar"><span>출석 <b>${cnt}</b>/30</span><button type="button" class="oe-btn oe-claim" data-oe-act="attend" ${state.attendToday || cnt >= 30 ? 'disabled' : ''}>${cnt >= 30 ? '완료' : state.attendToday ? '오늘 받음 ✔' : '출석 보상 받기'}</button></div>
      <div class="oe-atts">${cells}</div>`;
  }

  // --- 4. 스페셜 미션 (1~10일차 누적 해금) ---
  function missionHtml() {
    const d = Math.min(10, Math.max(1, state.missionDay | 0)), m = MISSIONS[d - 1];
    const days = MISSIONS.map((_, i) => { const k = i + 1, locked = k > state.day;
      return `<button type="button" class="oe-day ${k === d ? 'on' : ''} ${locked ? 'locked' : ''}" data-oe-day="${k}">${locked ? '🔒' : k}</button>`; }).join('');
    const prog = Array.isArray(state.missions?.[d]) ? state.missions[d] : [];
    const rows = m.list.map((t, i) => { const ok = !!prog[i]?.done, claimed = !!prog[i]?.claimed;
      return `<div class="oe-ms ${claimed ? 'claimed' : ''}"><span class="oe-ms-t">${esc(t)}</span><span class="oe-ms-rw">${piece()}${m.each}</span>
        <button type="button" class="oe-btn" data-oe-act="mission" data-i="${i}" ${claimed ? 'disabled' : ''}>${claimed ? '✔' : ok ? '받기' : '진행 중'}</button></div>`; }).join('');
    return `<div class="oe-all"><span>전체 완료</span><b>${piece()}메피스토 조각 ${n(ALL_CLEAR.shards)} + <img src="${IC.spec}" alt="">스페셜 소환권 ${ALL_CLEAR.special}</b><button type="button" class="oe-btn" data-oe-act="allclear">받기</button></div>
      <div class="oe-days">${days}</div>
      <div class="oe-ms-list">${rows}
        <div class="oe-ms oe-ms-done"><span class="oe-ms-t">${d}일차 완료</span><span class="oe-ms-rw">${piece()}${m.done}</span><button type="button" class="oe-btn" data-oe-act="daydone" ${state.missionClaimed?.[d] ? 'disabled' : ''}>${state.missionClaimed?.[d] ? '✔' : '받기'}</button></div>
      </div>`;
  }

  function render(body, params = {}) {
    if (params && TABS.some(([k]) => k === params.tab)) state.tab = params.tab;
    ui.host = body;
    const inner = state.tab === 'shop' ? shopHtml() : state.tab === 'attend' ? attendHtml() : state.tab === 'mission' ? missionHtml() : storyHtml();
    body.innerHTML = `<div class="oe">${headHtml()}<div class="oe-body">${inner}</div></div>`;
    bind(body);
  }
  function redraw() { if (ui.host?.isConnected && window.VRPages?.current === ROUTE) { const y = ui.host.scrollTop; render(ui.host); ui.host.scrollTop = y; } }

  function bind(body) {
    body.querySelectorAll('[data-oe-tab]').forEach(b => b.onclick = () => { state.tab = b.dataset.oeTab; render(body); body.scrollTop = 0; });
    body.querySelectorAll('[data-oe-ch]').forEach(b => b.onclick = () => { state.chapter = b.dataset.oeCh; redraw(); });
    body.querySelectorAll('[data-oe-day]').forEach(b => b.onclick = () => { state.missionDay = +b.dataset.oeDay; redraw(); });
    body.querySelectorAll('[data-oe-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.oeAct;
      if (a === 'replay') { const ch = CHAPTERS.find(c => c.id === state.chapter); if (ch && !chapterOpen(ch)) return toast(`${ch.openDay}일 후 열려요`); }
      pending();   // 서버 RPC·스토리 본문 연결 전
    });
  }

  function open(tab) { if (tab && TABS.some(([k]) => k === tab)) state.tab = tab; return window.VRPages?.open ? window.VRPages.open(ROUTE, tab ? { tab } : {}) : false; }
  window.VRPages?.register?.(ROUTE, { title: '🎉 그랜드 오픈 이벤트', render, leave: () => { ui.host = null; } });

  // --- 유입 배너 ---
  const bannerHtml = where => `<button type="button" class="oe-banner oe-banner-${where}" data-oe-open aria-label="그랜드 오픈 이벤트 파우스트"><span class="oe-banner-t"><small>그랜드 오픈 이벤트</small><b>파우스트</b></span><span class="oe-banner-go">›</span></button>`;
  function mainBanner() {
    const grid = document.querySelector('#start-screen .main-grid'); if (!grid) return;
    let b = document.getElementById('main-oe-banner');
    if (!b) { const t = document.createElement('div'); t.innerHTML = bannerHtml('main'); b = t.firstElementChild; b.id = 'main-oe-banner'; grid.appendChild(b); }
  }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-oe-open]'); if (b) { e.preventDefault(); open(); } });
  try { window.VRStory?.hubSections?.push?.(() => bannerHtml('hub')); } catch {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mainBanner); else mainBanner();

  window.VROpenEvent = { open, ROUTE, CHAPTERS, SHOP_LIMITED, SHOP_UNLIMITED, ATTEND, MISSIONS, ALL_CLEAR, state,
    setState(patch = {}) { Object.assign(state, patch); redraw(); }, redraw };
})();
