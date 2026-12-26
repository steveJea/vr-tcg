// ===== 🎉 어비스게이트 그랜드 오픈 이벤트 — 파우스트 (45일) =====
// 유입: 메인 로비 배너(#main-oe-banner) · 스토리 허브 배너(VRStory.hubSections) · 주소 #/open-event (VRPages 라우트 'open-event')
// 탭 4개: 스페셜 스토리(챕터 배너 → 세로 스토리 맵) · 스페셜 상점 · 스페셜 보상(30일 출석) · 스페셜 미션
// 배경: #vr-page 맨 뒤에 .oe-bg > .oe-bg-media (기본 일러스트). 영상으로 바꾸려면 .oe-bg-media 안에 <video> 한 줄만 넣으면 됨.
// 서버 RPC·스토리 본문 연결 전: 동작 버튼은 "오픈 이벤트 준비 중이에요" 토스트. 실제 데이터는 VROpenEvent.setState({...}) 로 꽂으면 됨.
// 용어: 카드 · 소환 으로 통일
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const n = v => Number(v || 0).toLocaleString('ko-KR');
  const ROUTE = 'open-event';

  // --- 배경 (일러스트 기본 · 영상 교체 가능) ---
  const ART = 'img/open-event/';
  const BG = { img: ART + 'bg_event_main.webp', video: 'video/sp_main_bg.mp4' };   // video: 'video/xxx.mp4' 를 넣으면 배경 영상 (이벤트 메인·상점·보상·미션 배경 루핑)

  // --- 데이터 (확정안) ---
  const CHAPTERS = [
    { id: 'SP1', title: '균열의 그릇', openDay: 0, shards: [10, 12, 15], art: ART + 'banner_sp1.webp', bg: ART + 'bg_sp1.webp', pos: 'center', boss: 'img/story/portraits/mephisto_sealed_base.webp' },
    { id: 'SP2', title: '붉은 연회와 추적자', openDay: 10, shards: [18, 21, 25], art: ART + 'banner_sp2.webp', bg: ART + 'bg_sp2.webp', pos: 'center', boss: 'img/story/portraits/mephisto_base.webp' },
    { id: 'SP3', title: '배척지의 제물', openDay: 20, shards: [28, 33, 40], art: ART + 'banner_sp3.webp', bg: ART + 'bg_sp3.webp', pos: 'center', boss: 'img/story/portraits/mephisto_core_base.webp' },
  ];
  const PHASES = 15, GOLD = 1000;
  const shardOf = (ch, p) => ch.shards[p <= 5 ? 0 : p <= 10 ? 1 : 2];
  const openLabel = ch => ch.openDay ? `오픈 ${ch.openDay}일 후 개방` : '지금 오픈';

  const SHOP_LIMITED = [
    { id: 'ur_sigil_pick', name: '11종 UR 전용증표 선택권', limit: 1, price: 10000, icon: 'img/gacha/sigil/reveal_ur.webp' },
    { id: 'ur_card_rand', name: '11종 UR 카드 랜덤 뽑기권', limit: 1, price: 5000, icon: 'img/ui/soulstone/soul_ur.webp' },
    { id: 'hero_weapon_box', name: '영웅 무기 상자', limit: 1, price: 4000, icon: 'img/ui/gear_box.webp', over: 'img/gear/weapon_5_1.webp' },
    { id: 'park_inyoung', name: '박인영 카드', limit: 1, price: 4000, icon: 'img/thumb/10127.webp', mail: true, card: true },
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
    chapter: null,        // null = 챕터 배너 목록, 'SP1'~'SP3' = 그 챕터 세로 맵
    tab: 'story',
    missionDay: 1,
    cleared: {},          // { SP1: [1,2,...] }
    bought: {},           // { 상품id: 구매 횟수 }
    attendCount: 0,       // 출석 횟수
    attendToday: false,
    missions: {},         // { 일차: [{ done, claimed }, ...] }
    missionClaimed: {},
  };
  const ui = { host: null, sheet: null, hubIdx: 0 };

  function toast(t) {
    try { if (window.VRGem?.toast) return window.VRGem.toast(t); } catch {}
    const el = document.createElement('div'); el.className = 'gem-toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
  }
  const pending = () => toast('오픈 이벤트 준비 중이에요');
  const piece = (cls = '') => `<img class="oe-piece ${cls}" src="img/ui/cur_mephisto_shard.webp" alt="" aria-hidden="true" draggable="false">`;
  // 챕터 개방: 오픈 일정(테스터는 일정 무시) + 이전 챕터 전체(Phase 15까지) 클리어. SP1 은 이전 챕터 없음
  const prevChapter = ch => { const i = CHAPTERS.findIndex(c => c.id === ch.id); return i > 0 ? CHAPTERS[i - 1] : null; };
  const prevCleared = ch => { const pv = prevChapter(ch); return !pv || clearedOf(pv.id).length >= PHASES; };
  const chapterOpen = ch => (isTester() || state.day > ch.openDay) && prevCleared(ch);
  const lockLabel = ch => { const pv = prevChapter(ch); return pv && !prevCleared(ch) ? `${pv.id} 클리어 후 개방` : openLabel(ch); };
  const clearedOf = id => Array.isArray(state.cleared?.[id]) ? state.cleared[id] : [];

  // ===== stevejean77 테섭 테스트 플레이 (2026-12-24 형님 요청) =====
  // 테섭에서 stevejean77 계정만: SP1~SP3 · Phase 1~15 전부 개방, 스토리(시트 대사 + 삽입 일러스트) → 실제 전투 엔진(서버 기록 없음) → 클리어·조각(테스트 지갑) → 소탕.
  // 진행·조각은 이 기기 localStorage 에만 저장. 서버 RPC 는 호출하지 않음. 다른 계정·실서버는 기존 동작 그대로.
  const TEST_EMAIL = 'stevejean77@gmail.com';
  const isTester = () => {
    try {
      if (window.VRCloud?.isStaging !== true) return false;
      const u = window.VRCloud.user; if (!u) return false;
      const em = String(u.email || '').trim().toLowerCase();
      const nick = String(window.VRCloud.profile?.nickname || '').trim().toLowerCase();
      return em === TEST_EMAIL || em.split('@')[0] === 'stevejean77' || nick === 'stevejean77';
    } catch { return false; }
  };
  const tkey = () => 'vrOeTest:' + (window.VRCloud?.user?.id || 'anon');
  let TS = null, tsKey = '';
  function ts() {
    const k = tkey();
    if (!TS || tsKey !== k) { tsKey = k; try { TS = JSON.parse(localStorage.getItem(k) || 'null'); } catch { TS = null; } if (!TS || typeof TS !== 'object') TS = {}; TS.cleared ||= {}; TS.shards |= 0; TS.bought ||= {}; TS.intro ||= {}; }
    return TS;
  }
  function tsSave() { try { localStorage.setItem(tsKey, JSON.stringify(TS)); } catch {} }
  const tCleared = id => { const a = ts().cleared[id]; return Array.isArray(a) ? a : []; };
  // 성급 (일반 스토리 js/story.js 와 같은 기준): ★1 클리어 · +★ 내 턴 10턴 이내 · +★ 남은 마나 30% 이상. 페이즈별 최고 성급을 ts().stars = { SP1: { 1: 1~3 } } 에 저장.
  // 예전에 클리어만 기록되고 성급이 없는 진행은 1성으로 봄.
  const SP_STAR_TURNS = 10, SP_STAR_MANA = 0.3, SP_SWEEP_STARS = 2;
  const spStarsCalc = st => { if (st?.mana == null || !st.maxMana) return 1; return 1 + ((st.myTurns | 0) <= SP_STAR_TURNS ? 1 : 0) + (st.mana >= Math.ceil(st.maxMana * SP_STAR_MANA) ? 1 : 0); };
  const spStarsOf = (id, p) => { const n = +(ts().stars?.[id]?.[p] || 0); return n > 0 ? Math.min(3, n) : tCleared(id).includes(p) ? 1 : 0; };
  function spSaveStars(ch, p, n) { if (!n || n <= spStarsOf(ch.id, p)) return; const t = ts(); t.stars ||= {}; t.stars[ch.id] = { ...(t.stars[ch.id] || {}), [p]: Math.min(3, n) }; tsSave(); }
  const spSweepOk = (ch, p) => tCleared(ch.id).includes(p) && spStarsOf(ch.id, p) >= SP_SWEEP_STARS;
  const spStarHtml = (n, cls = '') => { if (!n) return ''; const ic = window.VRIcon?.icon; return `<span class="story-stars oe-stars ${cls}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">${ic ? ic(i <= n ? 'story_star_on' : 'story_star_off', { alt: '' }) : (i <= n ? '★' : '☆')}</i>`).join('')}</span>`; };
  const SPD = () => window.VROpenEventData || {};

  // --- 초상화 ---
  const PARENT = { '아버지': 'ha_father', '어머니': 'ha_mother' };
  function portraitOf(speaker, expr) {
    const D = window.STORY_DATA || {};
    let nm = String(speaker || '').replace(/\s*\((목소리|회상)\)\s*$/, '').trim();
    if (!nm || nm === '내레이션' || nm === '??') return null;
    const slug = PARENT[nm] || D.portraits?.[nm];
    if (!slug) { const c = [...(window.TCG?.POOL || []), ...(window.TCG?.NPC || [])].find(x => norm(x.name) === norm(nm)); return c ? 'img/npc/' + c.id + '.webp' : null; }
    const ex = D.exprSlug?.[String(expr || '').trim()] || 'base';
    const alt = D.exprAlt?.[ex];
    return { src: 'img/story/portraits/' + slug + '_' + ex + '.webp', alt: alt ? 'img/story/portraits/' + slug + '_' + alt + '.webp' : '', base: 'img/story/portraits/' + slug + '_base.webp' };
  }
  const norm = s => String(s || '').replace(/[\s\-]/g, '').toLowerCase();
  function cardOf(idOrName) {
    const T = window.TCG; if (!T) return null;
    if (/^\d+$/.test(String(idOrName))) return T.cardById?.(String(idOrName)) || null;
    const k = norm(idOrName);
    return [...(T.POOL || []), ...(T.NPC || [])].find(c => norm(c.name) === k) || null;
  }

  // --- 스토리 재생 (전체 화면 오버레이, 스토리 대사 화면과 같은 모양) ---
  // holdStory: 전투로 이어지는 전투 전 스토리. 대화를 끝까지 보면 오버레이를 바로 치우지 않고, 다음 화면(출전 고르기·전투)이 실제로 보일 때 치움
  // → 그 사이 아래 메인 화면이 비치지 않게. 나가기(X)로 중간에 끝내면 평소처럼 바로 치움
  function playStory(lines, done, chId = state.chapter, holdStory = false) {
    lines = (lines || []).filter(l => l && (String(l.text || '').trim() || l.image));
    if (!lines.length) return done?.();
    const ov = document.createElement('div'); ov.className = 'oe-story-ov';
    ov.innerHTML = '<div class="oe-story-media"><img alt=""></div><button type="button" class="story-media-zoom oe-story-zoom" aria-label="크게 보기" hidden>🔍</button><div class="story-dlg" id="oe-dlg"><button type="button" class="story-dlg-skip oe-story-skip" aria-label="건너뛰기"><img src="img/ui/skip.webp" alt="" draggable="false"></button><button type="button" class="oe-story-x" aria-label="나가기"><img src="img/ui/close.webp" alt="" draggable="false"></button><div class="story-dlg-stage"></div><div class="story-dlg-box"><div class="story-dlg-name" hidden></div><div class="story-dlg-text"></div><div class="story-dlg-next"></div></div></div>';
    document.body.appendChild(ov);
    setBgm('story');   // 스페셜 스토리 전개 배경음
    let i = 0, carry = null, ended = false, fin = false;
    const media = ov.querySelector('.oe-story-media'), mimg = media.querySelector('img'), zoomBtn = ov.querySelector('.oe-story-zoom');
    const finish = () => { if (ended) return; ended = true; closeZoom(); if (holdStory && fin) { heldOv = ov; showCover(); } else ov.remove(); syncBgm(); removeEventListener('resize', fitMedia); window.visualViewport?.removeEventListener?.('resize', fitMedia); done?.(fin); };
    // 메인 스토리(js/story.js storyMedia)와 같은 방식: 일러스트는 대사 상자 바로 위까지 꽉 채우고, 그 대사 한 줄에서만 표시
    function fitMedia() {
      if (!media.classList.contains('on')) return;
      const box = ov.querySelector('.story-dlg-box');
      const height = window.visualViewport?.height || innerHeight;
      const top = box ? box.getBoundingClientRect().top : height * 0.6;
      media.style.height = Math.max(0, Math.min(height, top) - 12) + 'px';
    }
    const markOrient = () => { if (mimg.naturalWidth && mimg.naturalHeight) media.dataset.orient = mimg.naturalWidth > mimg.naturalHeight ? 'landscape' : 'portrait'; };
    mimg.addEventListener('load', markOrient);
    let zoomEl = null;
    function closeZoom() { if (!zoomEl) return; zoomEl.remove(); zoomEl = null; removeEventListener('keydown', zoomKey, true); }
    const zoomKey = e => { e.stopPropagation(); e.preventDefault(); if (e.key === 'Escape') closeZoom(); };
    function openZoom(src) {
      closeZoom();
      const z = document.createElement('div'); z.className = 'story-zoom oe-story-zoom-ov';
      z.innerHTML = `<img src="${esc(src)}" alt=""><button type="button" class="story-zoom-x" aria-label="닫기">✕</button>`;
      const zi = z.querySelector('img');
      const zfit = () => { const nw = zi.naturalWidth, nh = zi.naturalHeight; if (!nw || !nh) return; const vw = window.visualViewport?.width || innerWidth, vh = window.visualViewport?.height || innerHeight; const k = Math.min(vw * 0.98 / nw, vh * 0.98 / nh); zi.style.width = `${Math.round(nw * k)}px`; zi.style.height = `${Math.round(nh * k)}px`; zi.style.maxWidth = 'none'; zi.style.maxHeight = 'none'; };
      zi.onload = zfit; if (zi.complete) zfit();
      z.onclick = e => { e.stopPropagation(); if (e.target.tagName !== 'IMG') closeZoom(); };
      addEventListener('keydown', zoomKey, true); document.body.appendChild(z); zoomEl = z;
    }
    zoomBtn.onclick = e => { e.stopPropagation(); const src = mimg.getAttribute('src'); if (src && media.classList.contains('on')) openZoom(src); };
    addEventListener('resize', fitMedia); window.visualViewport?.addEventListener?.('resize', fitMedia);
    const step = () => {
      // 글 없는 이미지 줄은 바로 다음 대사 한 줄에 붙임 (메인 스토리와 동일)
      while (i < lines.length && lines[i].image && !String(lines[i].text || '').trim()) { carry = lines[i].image; i++; }
      if (i >= lines.length) { fin = true; return finish(); }
      const L = lines[i];
      const cur = L.image || carry; carry = null;   // 이미지가 지정된 그 줄에서만 표시, 다음 줄은 챕터 배경 + 초상화로 복귀
      if (cur) {
        if (mimg.getAttribute('src') !== cur) { delete media.dataset.orient; mimg.src = cur; }
        markOrient(); media.classList.add('on'); ov.classList.add('media-on'); zoomBtn.hidden = false;
      } else {
        media.classList.remove('on'); ov.classList.remove('media-on'); zoomBtn.hidden = true; closeZoom();
      }
      fitMedia();
      const nx = lines[i + 1]; if (nx?.image) { const im = new Image(); im.src = nx.image; }
      const stage = ov.querySelector('.story-dlg-stage'); stage.innerHTML = '';
      const pt = portraitOf(L.speaker, L.expr);
      if (pt) {
        const im = document.createElement('img'); im.className = 'story-portrait sp ' + (pt.left === false ? 'right' : 'left'); im.alt = L.speaker || '';
        if (typeof pt === 'string') im.src = pt; else { im.src = pt.src; im.onerror = () => { if (pt.alt && im.getAttribute('src') !== pt.alt) { im.src = pt.alt; return; } im.onerror = () => { im.onerror = null; im.src = pt.base; im.addEventListener('error', () => { im.style.visibility = 'hidden'; }, { once: true }); }; }; }
        stage.appendChild(im);
      }
      const nameEl = ov.querySelector('.story-dlg-name'), sp = String(L.speaker || '').trim();
      nameEl.hidden = !sp || sp === '내레이션'; nameEl.textContent = sp;
      ov.querySelector('.story-dlg-text').textContent = L.text || '';
      ov.querySelector('.story-dlg-next').textContent = '▼ ' + (i + 1) + '/' + lines.length;
      requestAnimationFrame(fitMedia);
    };
    ov.querySelector('#oe-dlg').onclick = e => { if (e.target.closest('.oe-story-skip')) i = lines.length; else if (e.target.closest('.oe-story-x')) return finish(); else i++; step(); };
    step();
  }

  // --- 챕터 엔딩 영상 (YouTube): 시트 '멀티미디어' 칸의 챕터 끝 링크 → 챕터 데이터 endingVideo. 메인 스토리 엔딩 영상과 같은 재생기(VRStory.endingVideo) ---
  const endingIdOf = chId => { const id = String(SPD()[chId]?.endingVideo || '').trim(); return /^[\w-]{6,20}$/.test(id) ? id : ''; };
  function playEnding(chId) {
    const id = endingIdOf(chId);
    if (!id || typeof window.VRStory?.endingVideo !== 'function') return Promise.resolve(false);
    return Promise.resolve(window.VRStory.endingVideo({ endingVideo: id })).catch(() => false);
  }
  const chapterDone = chId => clearedOf(chId).length >= PHASES;

  // 전투 전 스토리 오버레이를 붙잡아 두었다가, 다음 화면이 보이면 치움
  let heldOv = null;
  // 어두운 전환 가림막: 이벤트 페이지(#vr-page, 9000)보다 아래·메인 화면(20)보다 위. 페이지가 넘어가거나 숨는 사이 메인 화면 대신 어두운 화면만 보이게
  let cover = null;
  const showCover = () => { if (cover) return; cover = document.createElement('div'); cover.className = 'oe-trans-cover'; cover.setAttribute('aria-hidden', 'true'); document.body.appendChild(cover); };
  const dropCover = () => { cover?.remove(); cover = null; };
  const dropHeldStory = () => { if (heldOv) { heldOv.remove(); heldOv = null; } };
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
  async function releaseHeldStory(ready, ms = 4000) {
    if (!heldOv) return;
    const t0 = performance.now();
    while (heldOv && !ready() && performance.now() - t0 < ms) await nextFrame();
    await nextFrame();   // 다음 화면이 그려진 다음 프레임에 치움
    dropHeldStory();
  }
  const pickShown = () => window.VRPages?.current === 'story-pick' || !!document.querySelector('#story-pop:not(.hidden) #story-deck-ok');
  const battleShown = () => { const g = document.getElementById('game'); return !!g && !g.classList.contains('hidden') && getComputedStyle(g).visibility !== 'hidden'; };

  // --- 전투 ---
  const LV_RATE = { 'NORMAL': 0.01, 'RARE': 0.02, 'HIGH RARE': 0.03, 'SUPER RARE': 0.04, 'ULTRA RARE': 0.05, 'MYTHIC RARE': 0.06, 'LEGENDARY RARE': 0.05 };
  const scaled = (c, lv) => { const m = 1 + (LV_RATE[c.grade] || 0.01) * (Math.max(1, lv) - 1); const o = { ...c, HP: Math.round(c.HP * m), ATK: Math.round(c.ATK * m), DEF: Math.round(c.DEF * m), storyLv: lv }; try { if (window.TCG?.calcPower) o.power = window.TCG.calcPower(o); } catch {} return o; };
  const GRADE_RANK = { 'NORMAL': 0, 'RARE': 1, 'HIGH RARE': 2, 'SUPER RARE': 3, 'ULTRA RARE': 4, 'LEGENDARY RARE': 5, 'MYTHIC RARE': 6 };
  // 출전금지(ban)는 일반 스토리 시트 '출전금지' 열과 같은 뜻: 적힌 등급은 '못 나가는' 등급
  //  'R 이하' = R 이하 출전 금지 → HR 이상만 · 'SR이상' = SR 이상 출전 금지 → HR 이하만 · '추가 편성 금지' = 필수 카드만
  //  'sr이하'('SR 이하') = SR 이하 출전 금지 → UR 이상만 (2026-12-26 시트 SP3-11~14). 띄어쓰기·대소문자 차이는 무시
  const banKey = ban => String(ban ?? '').replace(/\s+/g, '').toUpperCase();
  const banSolo = ban => banKey(ban) === '추가편성금지';
  const banAllows = (ban, grade) => { const g = GRADE_RANK[grade], k = banKey(ban);
    if (k === 'R이하') return g != null && g >= GRADE_RANK['HIGH RARE'];
    if (k === 'SR이상') return g != null && g <= GRADE_RANK['HIGH RARE'];
    if (k === 'SR이하') return g != null && g >= GRADE_RANK['ULTRA RARE'];
    return true; };
  function myParty(ph) {
    const req = (ph.req || []).map(id => cardOf(id)).filter(Boolean).map((c, k) => ({ ...scaled(c, Math.max(ph.lv, 30)), uid: 'oe-req:' + c.id + ':' + k }));
    const party = [...req];
    if (!banSolo(ph.ban)) {
      const owned = window.VRStory?.save?.owned || [];
      const used = new Set(req.map(c => String(c.id)));
      const cands = owned.map(o => ({ o, c: cardOf(o.id) })).filter(x => x.c && !used.has(String(x.c.id)) && !(window.TCG?.isNpc?.(x.c)))
        .filter(x => banAllows(ph.ban, x.c.grade))
        .sort((a, b) => (window.TCG?.calcPower?.(b.c) || 0) - (window.TCG?.calcPower?.(a.c) || 0));
      for (const { o, c } of cands) { if (party.length >= 5) break; if (used.has(String(c.id))) continue; used.add(String(c.id)); party.push({ ...scaled(c, Math.max(o.level | 0, ph.lv)), uid: o.uid }); }
    }
    return party;
  }
  // 출전 고르기: 스토리 '출전 고르기' 창을 그대로 씀 (필수 출전 고정 · 출전금지 조건 · 마이 덱 불러오기)
  // 제한 마나 전투라 스토리 마나 전투와 같이 최대 10장. '추가 편성 금지' 페이즈는 필수 카드만 나가므로 고르기 창 없이 바로 전투
  const SP_PICK = 10;
  function partyRule(ph) {
    const party = { forced: (ph.req || []).map(String) };
    const k = banKey(ph.ban);
    if (k === 'R이하') party.minGrade = 'HIGH RARE';
    else if (k === 'SR이상') party.maxGrade = 'HIGH RARE';
    else if (k === 'SR이하') party.minGrade = 'ULTRA RARE';
    else if (k === '추가편성금지') party.solo = true;
    return party;
  }
  async function chooseParty(ch, p, ph, done) {
    const api = window.VRStory?.api;
    if (banSolo(ph.ban) || !api?.pickDeck) return done(null);
    try { if (!api.save) await api.load?.(); } catch {}
    if (!api.save) return done(null);
    const enemies = (ph.foes || []).map(id => cardOf(id)).filter(Boolean);
    api.pickDeck(enemies, list => done(list || []), () => { dropHeldStory(); dropCover(); }, `${esc(ch.id)}. ${esc(ch.title)} · Phase ${p}`, partyRule(ph), { mode: 'special', pickMax: SP_PICK, noLend: true });
    releaseHeldStory(pickShown);   // 출전 고르기 화면이 보이면 붙잡아 둔 스토리 오버레이를 치움
  }
  // 고른 카드 → 전투 카드. 필수 카드는 예전처럼 스테이지 레벨(최소 30) 게스트, 나머지는 내 카드 레벨(스테이지 레벨보다 낮으면 스테이지 레벨)
  function partyFromPick(ph, picked) {
    const req = (ph.req || []).map(id => cardOf(id)).filter(Boolean).map((c, k) => ({ ...scaled(c, Math.max(ph.lv, 30)), uid: 'oe-req:' + c.id + ':' + k }));
    const party = [...req], used = new Set(req.map(c => String(c.id)));
    const rule = partyRule(ph);
    for (const o of picked || []) {
      if (party.length >= SP_PICK) break;
      const c = cardOf(o.id); if (!c || used.has(String(c.id))) continue;
      if (rule.maxGrade && (GRADE_RANK[c.grade] ?? 9) > GRADE_RANK[rule.maxGrade]) continue;
      if (rule.minGrade && (GRADE_RANK[c.grade] ?? 0) < GRADE_RANK[rule.minGrade]) continue;
      used.add(String(c.id)); party.push({ ...scaled(c, Math.max(o.level | 0, ph.lv)), uid: o.uid });
    }
    return party;
  }
  function runBattle(ch, p, ph, done, picked) {
    const T = window.TCG; if (!T?.startStory) { dropHeldStory(); dropCover(); toast('전투를 불러오지 못했어요'); return done(false); }
    const boss = !!ph.boss || p === PHASES;
    let ai = (ph.foes || []).map(id => cardOf(id)).filter(Boolean).map(c => scaled(c, ph.lv));
    let bossId;
    if (boss) {
      const bi = ai.findIndex(c => String(c.id) === String(ph.boss));
      if (bi > 0) ai = [ai[bi], ...ai.filter((_, k) => k !== bi)];
      if (bi < 0 && ph.boss && cardOf(ph.boss)) ai = [scaled(cardOf(ph.boss), ph.lv), ...ai.slice(1)];
      bossId = ai[0] && String(ai[0].id);
    }
    const me = picked ? partyFromPick(ph, picked) : myParty(ph);
    if (!me.length || !ai.length) { dropHeldStory(); dropCover(); toast('전투 데이터를 불러오지 못했어요'); return done(false); }
    const page = document.getElementById('vr-page'), game = document.getElementById('game');
    // 전투 시작 때 엔진이 로비(#start-screen)를 숨김 → 이벤트에서 시작한 전투는 끝날 때 원래대로 되돌림 (안 그러면 전투 뒤 뒤로가기·홈으로 나가면 검은 화면)
    const lobby = document.getElementById('start-screen'), lobbyWasOn = !!lobby && !lobby.classList.contains('hidden');
    inBattle = true;
    setBgm(boss ? 'boss' : 'battle');   // 보스 페이즈(P15)는 보스 전투곡, 나머지는 일반 전투곡
    // 전투 화면은 서버 점검 확인(await) 뒤에야 나타남 → 그 전에 이벤트 페이지를 숨기면 아래 메인 화면이 비침. 전투 화면이 보인 뒤 숨김
    const hideUnder = () => { if (inBattle && battleShown()) page?.classList.add('oe-under'); };
    T.startStory({
      chapter: ch.id, me, ai, win: boss ? 'ko' : 'wipe', bossId, kickoff: true, manaPool: ph.mana || 200,
      rules: { mustLiveAll: (ph.req || []).map(String), maxTurns: 40 },   // 패배조건 '필수캐 전원 사망': 필수 카드가 모두 쓰러지면 패배 · '20턴 over': 전체 40턴(내 20턴)
      first: 'me',   // 시트 선공: 아군
      mustSummon: (ph.req || []).map(String), mustSummonBy: ph.summonBy || 3,   // 패배조건 'N턴 내 필수캐 미출전': 필수 카드를 N턴(기본 3, SP2 P4·P5 는 2) 안에 소환하지 않으면 패배
      onEnd: (win, reason, st) => {   // st: 전투 결과 { myTurns, mana, maxMana … } — 성급 계산에 그대로 넘김 (예전엔 버려서 늘 1성)
        inBattle = false;
        game?.classList.add('hidden'); page?.classList.remove('oe-under');
        if (lobbyWasOn) lobby.classList.remove('hidden');
        syncBgm();   // 전투 끝 → 챕터 맵(스토리 전개) 배경음으로
        done(!!win, reason, st);
      },
    });
    // 전투 화면이 보이면 붙잡아 둔 전투 전 스토리 오버레이를 치우고, 그다음 이벤트 페이지를 전투 뒤로 숨김
    (async () => { const t0 = performance.now(); while (inBattle && !battleShown() && performance.now() - t0 < 4000) await nextFrame(); await releaseHeldStory(battleShown); hideUnder(); await nextFrame(); dropCover(); })();
  }

  // --- 결과 창 ---
  function resultPop(ch, p, win, gained, replay, endVid, stars = 0) {
    const s = document.createElement('div'); s.className = 'oe-sheet-bg oe-result-bg';
    s.innerHTML = '<div class="oe-sheet oe-result" role="dialog"><div class="oe-res-big ' + (win ? 'win' : 'lose') + '">' + (win ? 'VICTORY' : 'DEFEAT') + '</div><div class="oe-sheet-h"><div><small>' + ch.id + '. ' + esc(ch.title) + '</small><b>Phase ' + p + (p === PHASES ? ' · BOSS' : '') + '</b></div></div>'
      + (win && stars ? '<div class="oe-star-res">' + spStarHtml(stars, 'big') + '</div>' : '')
      + (win && gained ? '<div class="oe-sheet-rw"><span>' + piece() + '메피스토 조각 +' + gained + '</span></div>' : '')
      + '<div class="oe-sheet-acts">' + (win ? '' : '<button type="button" class="oe-btn oe-go" data-r="retry">⚔ 다시 도전</button>') + (endVid ? '<button type="button" class="oe-btn oe-go oe-endvid" data-r="endvid">🎬 엔딩 보기</button>' : '') + '<button type="button" class="oe-btn" data-r="map">확인</button></div></div>';
    s.onclick = e => { const b = e.target.closest('[data-r]'); if (!b && e.target !== s) return; if (b?.dataset.r === 'endvid') { playEnding(ch.id); return; } s.remove(); if (b?.dataset.r === 'retry') replay(); else { redraw(); } };
    document.body.appendChild(s);
  }

  function markClear(ch, p) {
    const t = ts(), a = tCleared(ch.id); let gained = 0;
    if (!a.includes(p)) { t.cleared[ch.id] = [...a, p].sort((x, y) => x - y); gained = shardOf(ch, p); t.shards += gained; }
    tsSave(); return gained;
  }

  // 재도전 스토리 생략 (일반 스토리 js/story.js phaseSeen 과 같은 기준): 그 페이즈를 이미 깼거나, 전투 전 스토리를 끝까지 본 적이 있으면
  // 재도전 때 챕터 시작·전투 전 스토리를 건너뛰고 바로 출전 고르기/전투로. 전투 후 스토리는 일반 스토리처럼 첫 클리어 때만.
  // 다시 보려면 페이즈 창의 '스토리 보기'(testStoryOnly) 사용.
  const phaseSeen = (ch, p) => { if (tCleared(ch.id).includes(p)) return true; const a = ts().seen?.[ch.id]; return Array.isArray(a) && a.includes(p); };
  function markSeen(ch, p) { const t = ts(); t.seen ||= {}; const a = Array.isArray(t.seen[ch.id]) ? t.seen[ch.id] : []; if (!a.includes(p)) { t.seen[ch.id] = [...a, p].sort((x, y) => x - y); tsSave(); } }

  // 도전: (Phase 1 이면 챕터 시작 스토리 먼저) → 전투 전 스토리 → 전투 → 승리 시 전투 후 스토리 → 결과
  function testChallenge(ch, p) {
    const d = SPD()[ch.id], ph = d?.phases?.[p - 1];
    closeSheet();
    if (!ph) { toast('스토리 데이터를 불러오지 못했어요'); return; }
    if (!chapterOpen(ch)) { toast(lockLabel(ch)); return; }   // 이전 챕터 미클리어·오픈 전 챕터는 도전 불가
    const t = ts();
    const battle = () => chooseParty(ch, p, ph, picked => runBattle(ch, p, ph, (win, reason, st) => {
      if (!win) return resultPop(ch, p, false, 0, () => testChallenge(ch, p));
      const firstClear = !tCleared(ch.id).includes(p);
      const gained = markClear(ch, p);
      const stars = spStarsCalc(st); spSaveStars(ch, p, stars);
      const endVid = firstClear && p === PHASES && !!endingIdOf(ch.id);
      if (!firstClear) return resultPop(ch, p, true, gained, null, false, stars);   // 재클리어: 전투 후 스토리 생략
      playStory(ph.post || [], seen => resultPop(ch, p, true, gained, null, !!(seen && endVid), stars));
    }, picked));
    if (phaseSeen(ch, p)) return battle();
    const intro = p === 1 && !t.intro[ch.id] ? (d.intro || []) : [];
    playStory([...intro, ...(ph.pre || [])], seen => {
      if (intro.length) { t.intro[ch.id] = 1; tsSave(); }
      if (!seen) { dropHeldStory(); dropCover(); return; }   // 나가기로 끝냄 → 챕터 맵 그대로
      markSeen(ch, p);
      battle();
    }, ch.id, true);
  }
  function testStoryOnly(ch, p) {
    const d = SPD()[ch.id], ph = d?.phases?.[p - 1]; closeSheet();
    if (!chapterOpen(ch)) { toast(lockLabel(ch)); return; }
    if (!ph) { toast('스토리 데이터를 불러오지 못했어요'); return; }
    // 아직 클리어하지 않은 페이즈(전투 전 스토리만 본 상태)는 전투 전 스토리(P1 은 챕터 시작 포함)만 다시 봄.
    // 클리어한 페이즈만 전투 전 + 전투 후 스토리, 마지막 페이즈면 엔딩 영상까지.
    const cleared = tCleared(ch.id).includes(p);
    playStory([...(p === 1 ? d.intro || [] : []), ...(ph.pre || []), ...(cleared ? ph.post || [] : [])], seen => { if (seen && cleared && p === PHASES && endingIdOf(ch.id)) playEnding(ch.id).then(() => redraw()); else redraw(); });
  }
  function testSweep(ch, p) {
    const t = ts(); if (!tCleared(ch.id).includes(p)) return;
    if (!spSweepOk(ch, p)) { toast('★★ 이상 소탕 가능'); return; }
    const g = shardOf(ch, p); t.shards += g; tsSave(); closeSheet();
    toast('메피스토 조각 +' + g); redraw();
  }
  function testBuy(id) {
    const it = [...SHOP_LIMITED, ...SHOP_UNLIMITED].find(x => x.id === id); if (!it) return;
    const t = ts(), unlimited = SHOP_UNLIMITED.includes(it), b = t.bought[id] | 0;
    if (!unlimited && b >= it.limit) return;
    if (t.shards < it.price) { toast('메피스토 조각이 부족해요'); return; }
    t.shards -= it.price; t.bought[id] = b + 1; tsSave(); redraw();
  }
  function testAct(b) {
    const act = b.dataset.oeAct, ch = CHAPTERS.find(c => c.id === (b.dataset.ch || state.chapter)), p = +b.dataset.p;
    if (act === 'challenge' && ch) return testChallenge(ch, p);
    if (act === 'story' && ch) return testStoryOnly(ch, p);
    if (act === 'sweep' && ch) { if (!chapterOpen(ch)) { toast(lockLabel(ch)); return; } return testSweep(ch, p); }
    if (act === 'buy') return testBuy(b.dataset.id);
    pending();
  }
  // 테스터 화면에서는 테스트 진행·조각을 보여 줌
  function syncTester() {
    if (!isTester()) { if (state._t0) { Object.assign(state, state._t0); state._t0 = null; } return; }
    state._t0 ||= { cleared: state.cleared, shards: state.shards, bought: state.bought };
    const t = ts(); state.cleared = t.cleared; state.shards = t.shards; state.bought = t.bought;
  }
  window.addEventListener('vr:user', () => { TS = null; redraw(); });


  // --- 배경 레이어 ---
  function mountBg() {
    const page = document.getElementById('vr-page'); if (!page) return;
    page.classList.add('oe-page');
    const onMap = state.tab === 'story' && !!CHAPTERS.find(c => c.id === state.chapter);
    const wantBg = onMap ? CHAPTERS.find(c => c.id === state.chapter).bg : BG.img;   // 챕터 세로 맵이면 그 챕터 배경, 나머지는 이벤트 메인 배경
    const useVideo = !!BG.video && !onMap;   // BG.video 에 경로를 넣으면 이벤트 메인 배경만 루핑 영상
    const cur = page.querySelector(':scope > .oe-bg');
    if (cur) {
      const media = cur.querySelector('.oe-bg-media');
      const vid = media.querySelector('video'), im = media.querySelector('img');
      cur.classList.toggle('oe-bg-hub', storyHub());
      if (useVideo) { if (!vid) media.innerHTML = bgVideoHtml(); playBgVideo(media); }
      else if (!im || im.getAttribute('src') !== wantBg) media.innerHTML = `<img src="${wantBg}" alt="">`;
      syncBgm();
      return;
    }
    const bg = document.createElement('div'); bg.className = 'oe-bg'; bg.setAttribute('aria-hidden', 'true');
    bg.classList.toggle('oe-bg-hub', storyHub());
    const dots = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 0.9) % 9}s;animation-duration:${8 + (i % 5) * 1.6}s"></i>`).join('');
    bg.innerHTML = `<div class="oe-bg-media">${useVideo ? bgVideoHtml() : `<img src="${wantBg}" alt="">`}</div><div class="oe-bg-veil"></div><div class="oe-bg-fx">${dots}</div>`;
    page.insertBefore(bg, page.firstChild);
    if (useVideo) playBgVideo(bg);
    syncBgm();
  }
  // 모바일 자동재생 정책: muted · playsinline · autoplay · loop 속성에 더해 play() 를 직접 호출 (거부되면 조용히 포스터 유지)
  function playBgVideo(root) {
    const v = root.querySelector('video'); if (!v) return;
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    if (v.paused) { try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch {} }
  }

  // --- 이벤트 BGM 4종 ---
  // sp_main: 이벤트 메인(챕터 배너)·스페셜 미션·보상·상점 / sp_story: 챕터 맵(SP1~SP3)·스페셜 스토리 전개 / sp_battle: 일반 페이즈 전투 / sp_boss: 보스 페이즈 전투
  const OE_BGM = { main: 'audio/sp_main.mp3', story: 'audio/sp_story.mp3', battle: 'audio/sp_battle.mp3', boss: 'audio/sp_boss.mp3' };
  const OE_TRACKS = new Set(Object.values(OE_BGM));
  let bgmPrev = null, bgmIn = false, inBattle = false;
  function setBgm(key) {
    const snd = window.VRSound; if (!snd?.setTrack) return;
    if (!bgmIn) { const cur = snd.track; bgmPrev = cur && !OE_TRACKS.has(cur) ? cur : 'audio/main.mp3'; bgmIn = true; }
    try { snd.setTrack(OE_BGM[key]); } catch {}
  }
  const onMapNow = () => state.tab === 'story' && !!CHAPTERS.find(c => c.id === state.chapter);
  function syncBgm() {
    if (inBattle) return;   // 스페셜 전투 중: 출전 고르기 페이지가 닫히며 이벤트 페이지가 다시 그려져도 전투곡을 덮지 않음
    if (window.VRPages?.current !== ROUTE && !bgmIn) return;
    if (document.querySelector('.oe-story-ov')) return setBgm('story');   // 스토리 전개 중
    setBgm(onMapNow() ? 'story' : 'main');
  }
  function restoreBgm() {
    if (!bgmIn) return;
    const snd = window.VRSound, back = bgmPrev || 'audio/main.mp3'; bgmIn = false; bgmPrev = null;
    if (snd?.track && OE_TRACKS.has(snd.track)) { try { snd.setTrack(back); } catch {} }   // 이미 다른 화면이 자기 BGM 으로 바꿨으면 그대로 둠
  }
  const bgVideoHtml = () => `<video poster="${BG.img}" muted loop playsinline autoplay preload="auto"><source src="${esc(BG.video)}"${/\.webm(\?|$)/i.test(BG.video) ? ' type="video/webm"' : /\.mp4(\?|$)/i.test(BG.video) ? ' type="video/mp4"' : ''}></video>`;
  function unmountBg() {
    restoreBgm();
    const page = document.getElementById('vr-page'); if (!page) return;
    page.classList.remove('oe-page'); page.querySelector(':scope > .oe-bg')?.remove(); closeSheet();
  }

  // --- 머리 ---
  const TABS = [['story', '스페셜 스토리'], ['shop', '스페셜 상점'], ['attend', '스페셜 보상'], ['mission', '스페셜 미션']];
  const storyHub = () => state.tab === 'story' && !CHAPTERS.find(c => c.id === state.chapter);
  function headHtml() {
    if (storyHub()) return `<div class="oe-logo"><img src="${ART}faust_logo.webp" alt="파우스트" draggable="false"></div>`;
    return `<div class="oe-hero"><img class="oe-hero-art" src="img/story/portraits/mephisto_base.webp" alt=""><div class="oe-hero-t"><small>어비스게이트 그랜드 오픈 이벤트</small><b>파우스트</b></div><span class="oe-hero-d">45일</span></div>
      <div class="oe-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" class="oe-tab ${state.tab === k ? 'on' : ''}" data-oe-tab="${k}" aria-selected="${state.tab === k}"><span>${l}</span></button>`).join('')}</div>`;
  }

  // --- 1. 스페셜 스토리 · 1단계: 챕터 배너 ---
  function chapterListHtml() {
    ui.hubIdx = Math.min(CHAPTERS.length - 1, Math.max(0, ui.hubIdx | 0));
    const slides = CHAPTERS.map((c, i) => { const o = chapterOpen(c), d = clearedOf(c.id).length;
      return `<div class="oe-sw-slide" data-i="${i}">
        <button type="button" class="oe-chb ${o ? '' : 'locked'}" data-oe-ch="${c.id}" aria-label="${c.id}. ${esc(c.title)}" tabindex="${i === ui.hubIdx ? 0 : -1}">
          <img class="oe-chb-art" src="${c.art}" alt="" style="object-position:${c.pos}" draggable="false">
          <span class="oe-chb-shade"></span>
          <span class="oe-chb-tag">${c.id}</span>
          <span class="oe-chb-t"><b>${esc(c.title)}</b><small>${o ? `진행 ${d}/${PHASES}` : `🔒 ${openLabel(c)}`}</small></span>
          <span class="oe-chb-go">${o ? '›' : '🔒'}</span>
        </button>
      </div>`; }).join('');
    // 점: 미오픈 회색 · 오픈·클리어 녹색 · 오픈·미클리어 붉은색
    const dots = CHAPTERS.map((c, i) => { const o = chapterOpen(c), clr = clearedOf(c.id).length >= PHASES;
      const st = !o ? 'closed' : clr ? 'clear' : 'open';
      return `<button type="button" class="oe-sw-dot ${st} ${i === ui.hubIdx ? 'cur' : ''}" data-oe-dot="${i}" aria-label="${c.id}"></button>`; }).join('');
    const svc = [['mission', '스페셜 미션', 'mission'], ['attend', '스페셜 보상', 'reward'], ['shop', '스페셜 상점', 'shop']].map(([k, l, art]) =>
      `<button type="button" class="oe-svc oe-svc-${art}" data-oe-tab="${k}"><img class="oe-svc-bg" src="${ART}blood_drop_${art}.webp" alt="" draggable="false"><span>${l}</span></button>`).join('');
    return `<div class="oe-hub">
        <div class="oe-sw" data-idx="${ui.hubIdx}">
          <div class="oe-sw-track">${slides}</div>
        </div>
        <div class="oe-sw-dots">${dots}</div>
        <div class="oe-svc-list">${svc}</div>
      </div>`;
  }

  // 챕터 배너 좌우 스와이프 (터치 가로 스와이프 · 마우스 드래그 · 트랙패드 가로 스크롤 · 휠 · 점 클릭)
  // 가로 스크롤 + scroll-snap 으로 카드 단위로 멈춤
  function bindSwipe(body) {
    const sw = body.querySelector('.oe-sw'); if (!sw) return;
    const n = CHAPTERS.length;
    const slideW = () => sw.clientWidth || 1;
    const idxNow = () => Math.min(n - 1, Math.max(0, Math.round(sw.scrollLeft / slideW())));
    const sync = i => {
      ui.hubIdx = i; sw.dataset.idx = i;
      body.querySelectorAll('[data-oe-dot]').forEach(d => d.classList.toggle('cur', +d.dataset.oeDot === i));
      sw.querySelectorAll('.oe-chb').forEach((b, k) => b.tabIndex = k === i ? 0 : -1);
    };
    const setIdx = (i, animate = true) => {
      i = Math.min(n - 1, Math.max(0, i));
      sw.scrollTo({ left: i * slideW(), behavior: animate ? 'smooth' : 'auto' });
      sync(i);
    };
    // 다시 그릴 때 보고 있던 배너 위치 복원
    sw.scrollLeft = (ui.hubIdx | 0) * slideW();
    sync(ui.hubIdx | 0);
    body.querySelectorAll('[data-oe-dot]').forEach(d => d.onclick = () => setIdx(+d.dataset.oeDot));

    let raf = 0;
    sw.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; const i = idxNow(); if (i !== (ui.hubIdx | 0)) sync(i); });
    }, { passive: true });

    // 마우스 드래그 (터치는 브라우저 기본 가로 스크롤 사용)
    let x0 = 0, s0 = 0, pid = null, moved = false;
    sw.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      pid = e.pointerId; x0 = e.clientX; s0 = sw.scrollLeft; moved = false;
    });
    sw.addEventListener('pointermove', e => {
      if (pid !== e.pointerId) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 6) { moved = true; try { sw.setPointerCapture(pid); } catch {} sw.classList.add('drag'); }
      if (moved) sw.scrollLeft = s0 - dx;
    });
    const end = e => {
      if (pid !== e.pointerId) return;
      pid = null; sw.classList.remove('drag');
      if (!moved) return;
      setIdx(idxNow());
      sw.dataset.suppress = '1'; setTimeout(() => { delete sw.dataset.suppress; }, 350);
    };
    sw.addEventListener('pointerup', end);
    sw.addEventListener('pointercancel', end);
    // 터치: 밀어서 넘긴 뒤 따라오는 클릭(챕터 진입) 막기
    let tx0 = 0, ty0 = 0, tMoved = false;
    sw.addEventListener('touchstart', e => { const t = e.touches[0]; tx0 = t.clientX; ty0 = t.clientY; tMoved = false; }, { passive: true });
    sw.addEventListener('touchmove', e => { const t = e.touches[0]; if (Math.abs(t.clientX - tx0) > 8 || Math.abs(t.clientY - ty0) > 12) tMoved = true; }, { passive: true });
    sw.addEventListener('touchend', () => { if (tMoved) { sw.dataset.suppress = '1'; setTimeout(() => { delete sw.dataset.suppress; }, 350); } }, { passive: true });
    sw.addEventListener('click', e => { if (sw.dataset.suppress) { e.preventDefault(); e.stopPropagation(); } }, true);
    sw.addEventListener('dragstart', e => e.preventDefault());

    // 휠 · 트랙패드: 가로 스크롤은 기본 동작, 세로 휠은 좌우 넘김으로
    let wheelLock = 0, wheelAcc = 0;
    sw.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // 트랙패드 가로 스크롤은 그대로
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const now = performance.now(); if (now - wheelLock < 450) { wheelAcc = 0; return; }
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) < 12) return;
      wheelLock = now; const dir = wheelAcc > 0 ? 1 : -1; wheelAcc = 0;
      setIdx(idxNow() + dir);
    }, { passive: false });
  }

  // --- 1. 스페셜 스토리 · 2단계: 위에서 아래로 떨어지는 세로 맵 ---
  const MAP_X = [50, 70, 78, 66, 46, 28, 22, 34, 54, 72, 78, 64, 44, 30, 50];   // 지그재그(S자) 가로 위치 %
  const MAP_GAP = 92, MAP_TOP = 54;
  function mapHtml(ch) {
    const open = chapterOpen(ch), done = clearedOf(ch.id);
    const nextNo = done.length ? Math.max(...done) + 1 : 1;
    const pts = MAP_X.map((x, i) => ({ x, y: MAP_TOP + i * MAP_GAP }));
    const H = MAP_TOP + (PHASES - 1) * MAP_GAP + 120;
    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], my = (a.y + b.y) / 2; path += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`; }
    const nodes = pts.map((pt, i) => { const p = i + 1, boss = p === PHASES, clr = done.includes(p);
      const st = !open ? 'lock' : clr ? 'done' : (p === nextNo || isTester()) ? 'next' : 'lock';
      const inner = boss ? `<img class="oe-nd-boss" src="${ch.boss}" alt=""><img class="oe-nd-crown" src="img/ui/crown_yellow.webp" alt="">` : clr ? '✔' : st === 'lock' ? '🔒' : p;
      return `<button type="button" class="oe-nd ${st} ${boss ? 'boss' : ''}" data-oe-node="${p}" style="left:${pt.x}%;top:${pt.y}px" aria-label="Phase ${p}${boss ? ' 보스' : ''}">
        <span class="oe-nd-dot">${inner}</span><span class="oe-nd-lb">${boss ? 'BOSS' : `P${p}`}</span>${boss ? '<em class="oe-nd-bb">BOSS</em>' : ''}${clr ? spStarHtml(spStarsOf(ch.id, p), 'node') : ''}</button>`; }).join('');
    return `<div class="oe-map-top"><button type="button" class="oe-btn oe-back" data-oe-back>← 챕터 목록</button><b>${ch.id}. ${esc(ch.title)}</b>${chapterDone(ch.id) && endingIdOf(ch.id) ? `<button type="button" class="oe-btn oe-endvid" data-oe-endvid="${ch.id}" title="엔딩 영상 다시 보기">🎬 엔딩</button>` : ''}${open ? '' : `<small>🔒 ${lockLabel(ch)}</small>`}</div>
      <div class="oe-map" style="height:${H}px">
        <svg class="oe-map-svg" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" class="oe-map-road"/><path d="${path}" class="oe-map-line"/></svg>
        ${nodes}
      </div>`;
  }

  // 노드 선택 카드 (하단 시트)
  function closeSheet() { ui.sheet?.remove(); ui.sheet = null; }
  function openSheet(ch, p) {
    closeSheet();
    const page = document.getElementById('vr-page'); if (!page) return;
    const open = chapterOpen(ch), done = clearedOf(ch.id), clr = done.includes(p), boss = p === PHASES;
    const tester = isTester();
    const can = open && (tester || p === 1 || done.includes(p - 1) || clr);   // 테스터는 챕터 안에서 Phase 순서 무시(기존 테스트 편의) · 이전 챕터 클리어 잠금은 테스터도 적용
    const s = document.createElement('div'); s.className = 'oe-sheet-bg';
    s.innerHTML = `<div class="oe-sheet" role="dialog" aria-label="${ch.id} Phase ${p}">
      <button type="button" class="oe-sheet-x" data-oe-sheet-x aria-label="닫기">✕</button>
      <div class="oe-sheet-h">${boss ? `<img class="oe-sheet-boss" src="${ch.boss}" alt="">` : `<span class="oe-sheet-no">${p}</span>`}<div><small>${ch.id}. ${esc(ch.title)}</small><b>Phase ${p}${boss ? ' · BOSS' : ''}${clr ? ' ✔' : ''}</b></div></div>
      ${clr ? `<div class="oe-sheet-stars">${spStarHtml(spStarsOf(ch.id, p))}</div>` : ''}
      <div class="oe-sheet-rw"><span><img src="${IC.gold}" alt="">골드 ${n(GOLD)}</span><span>${piece()}메피스토 조각 ${shardOf(ch, p)}</span></div>
      <div class="oe-sheet-acts">
        <button type="button" class="oe-btn oe-go" data-oe-act="challenge" data-ch="${ch.id}" data-p="${p}" ${can ? '' : 'disabled'}>${can ? '⚔ 도전' : open ? '🔒 이전 Phase 클리어 후' : `🔒 ${lockLabel(ch)}`}</button>
        ${clr && open ? (spSweepOk(ch, p) ? `<button type="button" class="oe-btn oe-sweep" data-oe-act="sweep" data-ch="${ch.id}" data-p="${p}"><img src="img/ui/sweep.webp" alt="">소탕</button>` : `<button type="button" class="oe-btn oe-sweep locked" disabled aria-disabled="true">🔒 소탕</button>`) : ''}
      </div>
      ${clr && open && !spSweepOk(ch, p) ? `<div class="oe-sweep-need">★★ 이상 소탕 가능</div>` : ''}
      <div class="oe-sheet-acts oe-sheet-acts2">
        ${tester && open && (clr || phaseSeen(ch, p)) ? `<button type="button" class="oe-btn oe-story" data-oe-act="story" data-ch="${ch.id}" data-p="${p}">📖 스토리 보기</button>` : ''}
      </div></div>`;
    s.addEventListener('click', e => {
      if (e.target === s || e.target.closest('[data-oe-sheet-x]')) return closeSheet();
      const b = e.target.closest('[data-oe-act]'); if (!b || b.disabled) return; isTester() ? testAct(b) : pending();
    });
    page.appendChild(s); ui.sheet = s;
  }

  function storyHtml() {
    const ch = CHAPTERS.find(c => c.id === state.chapter);
    return ch ? mapHtml(ch) : chapterListHtml();
  }

  // --- 2. 스페셜 상점 ---
  const artHtml = it => `<span class="oe-art ${it.card ? 'card' : ''} ${it.sig ? 'sig' : ''}"><img src="${it.icon}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${it.over ? `<img class="oe-art-over" src="${it.over}" alt="">` : ''}${it.sig ? '<i class="oe-art-sig">증표</i>' : ''}</span>`;
  function shopCard(it, unlimited) {
    const bought = state.bought?.[it.id] | 0, soldOut = !unlimited && bought >= it.limit;
    return `<div class="oe-card ${unlimited ? 'unl' : 'ltd'} ${soldOut ? 'sold' : ''}">
      ${unlimited ? '' : `<span class="oe-ribbon">한정 ${it.limit}회</span>`}
      ${artHtml(it)}
      <b class="oe-card-n">${esc(it.name)}</b>
      <small class="oe-card-s">${it.mail ? '우편 지급 · ' : ''}${unlimited ? '무제한' : `${bought}/${it.limit}`}</small>
      <button type="button" class="oe-btn oe-buy" data-oe-act="buy" data-id="${it.id}" ${soldOut ? 'disabled' : ''}>${soldOut ? '완료' : `${piece()}${n(it.price)}`}</button>
    </div>`;
  }
  function shopHtml() {
    return `<div class="oe-wallet"><span>${piece()}메피스토의 조각</span><b>${n(state.shards)}</b></div>
      <div class="oe-sec-h"><span>한정 상품</span></div><div class="oe-cards">${SHOP_LIMITED.map(it => shopCard(it, false)).join('')}</div>
      <div class="oe-sec-h"><span>무제한 상품</span></div><div class="oe-shelf">${SHOP_UNLIMITED.map(it => shopCard(it, true)).join('')}</div>
      <div class="oe-note">종료 시 남은 조각은 골드로 치환</div>`;
  }

  // --- 3. 스페셜 보상 (30일 출석) ---
  function attendHtml() {
    const cnt = state.attendCount | 0;
    const stamps = Array.from({ length: 30 }, (_, i) => `<i class="${i < cnt ? 'on' : ''} ${[9, 19, 29].includes(i) ? 'ms' : ''}"></i>`).join('');
    const cells = ATTEND.map(([k, name, v, sig], i) => { const d = i + 1, done = d <= cnt, next = d === cnt + 1 && !state.attendToday, ms = d % 10 === 0;
      return `<div class="oe-att ${done ? 'done' : ''} ${next ? 'next' : ''} ${ms ? 'ms' : ''} ${d === 30 ? 'last' : ''}" title="${d}일차 · ${esc(name)} ${n(v)}">
        <small>${d}일</small>${ms ? '<img class="oe-att-crown" src="img/ui/crown_yellow.webp" alt="">' : ''}
        <span class="oe-att-ic ${sig ? 'sig' : ''}"><img src="${IC[k]}" alt="${esc(name)}" loading="lazy"><b class="oe-att-q">×${v >= 10000 ? (v / 1000) + 'K' : n(v)}</b></span>
        <em>${esc(name)}</em>${done ? '<u>✔</u>' : ''}</div>`; }).join('');
    return `<div class="oe-stamp"><div class="oe-stamp-h"><span>출석 도장</span><b>${cnt}<small>/30</small></b><button type="button" class="oe-btn oe-claim" data-oe-act="attend" ${state.attendToday || cnt >= 30 ? 'disabled' : ''}>${cnt >= 30 ? '완료' : state.attendToday ? '오늘 받음 ✔' : '출석 보상 받기'}</button></div><div class="oe-stamps">${stamps}</div></div>
      <div class="oe-atts">${cells}</div>`;
  }

  // --- 4. 스페셜 미션 (1~10일차 누적 해금) ---
  function missionHtml() {
    const d = Math.min(10, Math.max(1, state.missionDay | 0)), m = MISSIONS[d - 1];
    const days = MISSIONS.map((_, i) => { const k = i + 1, locked = k > state.day && !isTester();
      return `<button type="button" class="oe-day ${k === d ? 'on' : ''} ${locked ? 'locked' : ''}" data-oe-day="${k}">${locked ? '🔒' : k}</button>`; }).join('');
    const prog = Array.isArray(state.missions?.[d]) ? state.missions[d] : [];
    const chip = v => `<span class="oe-chip">${piece()}${n(v)}</span>`;
    const rows = m.list.map((t, i) => { const ok = !!prog[i]?.done, claimed = !!prog[i]?.claimed;
      return `<div class="oe-ms ${claimed ? 'claimed' : ''}"><span class="oe-ms-t">${esc(t)}</span>${chip(m.each)}
        <button type="button" class="oe-btn" data-oe-act="mission" data-i="${i}" ${claimed ? 'disabled' : ''}>${claimed ? '✔' : ok ? '받기' : '진행 중'}</button></div>`; }).join('');
    return `<div class="oe-all"><span>전체 완료</span><b><span class="oe-chip">${piece()}${n(ALL_CLEAR.shards)}</span><span class="oe-chip"><img src="${IC.spec}" alt="">스페셜 소환권 ${ALL_CLEAR.special}</span></b><button type="button" class="oe-btn" data-oe-act="allclear">받기</button></div>
      <div class="oe-days">${days}</div>
      <div class="oe-ms-list">${rows}
        <div class="oe-ms oe-ms-done"><span class="oe-ms-t">${d}일차 완료</span>${chip(m.done)}<button type="button" class="oe-btn" data-oe-act="daydone" ${state.missionClaimed?.[d] ? 'disabled' : ''}>${state.missionClaimed?.[d] ? '✔' : '받기'}</button></div>
      </div>`;
  }

  function render(body, params = {}) {
    if (params && TABS.some(([k]) => k === params.tab)) state.tab = params.tab;
    if (params && 'chapter' in params) state.chapter = params.chapter;
    { const c = CHAPTERS.find(x => x.id === state.chapter); if (state.chapter && (!c || !chapterOpen(c))) state.chapter = null; }
    syncTester();
    ui.host = body; closeSheet(); mountBg();
    const inner = state.tab === 'shop' ? shopHtml() : state.tab === 'attend' ? attendHtml() : state.tab === 'mission' ? missionHtml() : storyHtml();
    body.innerHTML = `<div class="oe ${storyHub() ? 'oe-is-hub' : ''}">${headHtml()}<div class="oe-body">${inner}</div></div>`;
    bind(body);
  }
  function redraw() { if (ui.host?.isConnected && window.VRPages?.current === ROUTE) { const y = ui.host.scrollTop; render(ui.host); ui.host.scrollTop = y; } }

  function bind(body) {
    body.querySelectorAll('[data-oe-tab]').forEach(b => b.onclick = () => { state.tab = b.dataset.oeTab; if (state.tab === 'story') state.chapter = null; render(body); body.scrollTop = 0; });
    body.querySelectorAll('[data-oe-ch]').forEach(b => b.onclick = () => { const c = CHAPTERS.find(x => x.id === b.dataset.oeCh); if (c && !chapterOpen(c)) { toast(`🔒 ${lockLabel(c)}`); return; } state.chapter = b.dataset.oeCh; render(body); body.scrollTop = 0; });
    body.querySelectorAll('[data-oe-back]').forEach(b => b.onclick = () => { state.chapter = null; render(body); body.scrollTop = 0; });
    body.querySelectorAll('[data-oe-endvid]').forEach(b => b.onclick = () => playEnding(b.dataset.oeEndvid));
    body.querySelectorAll('[data-oe-node]').forEach(b => b.onclick = () => { const ch = CHAPTERS.find(c => c.id === state.chapter); if (ch) openSheet(ch, +b.dataset.oeNode); });
    body.querySelectorAll('[data-oe-day]').forEach(b => b.onclick = () => { state.missionDay = +b.dataset.oeDay; redraw(); });
    body.querySelectorAll('[data-oe-act]').forEach(b => b.onclick = () => isTester() ? testAct(b) : pending());   // 서버 RPC·스토리 본문 연결 전
    bindSwipe(body);
  }

  function open(tab) { if (tab && TABS.some(([k]) => k === tab)) state.tab = tab; state.chapter = null; return window.VRPages?.open ? window.VRPages.open(ROUTE, tab ? { tab } : {}) : false; }
  window.VRPages?.register?.(ROUTE, {
    title: '🎉 그랜드 오픈 이벤트', render,
    // 출전 고르기(story-pick) 페이지가 위에 열려 잠깐 가려진 것뿐이면 배경·이벤트 BGM 을 그대로 둠 (닫히면 메인 BGM 으로 바뀌던 문제)
    leave: () => { if (window.VRPages?.inStack?.(ROUTE)) return; ui.host = null; unmountBg(); },
    onBack: () => { if (ui.sheet) { closeSheet(); return true; } if (state.tab === 'story' && state.chapter) { state.chapter = null; redraw(); return true; } return false; },
  });

  // --- 유입 배너 ---
  const bannerHtml = where => `<button type="button" class="oe-banner oe-banner-${where}" data-oe-open aria-label="그랜드 오픈 이벤트 파우스트"><img class="oe-banner-art" src="img/open-event/ribbon_banner.webp" alt=""><span class="oe-banner-t"><small>그랜드 오픈 이벤트</small><b>파우스트</b></span><span class="oe-banner-go">›</span></button>`;
  function mainBanner() {
    const grid = document.querySelector('#start-screen .main-grid'); if (!grid) return;
    let b = document.getElementById('main-oe-banner');
    if (!b) { const t = document.createElement('div'); t.innerHTML = bannerHtml('main'); b = t.firstElementChild; b.id = 'main-oe-banner'; grid.appendChild(b); }
  }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-oe-open]'); if (b) { e.preventDefault(); open(); } });
  try { window.VRStory?.hubSections?.push?.(() => bannerHtml('hub')); } catch {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mainBanner); else mainBanner();

  window.VROpenEvent = { open, ROUTE, BG, CHAPTERS, SHOP_LIMITED, SHOP_UNLIMITED, ATTEND, MISSIONS, ALL_CLEAR, state,
    setState(patch = {}) { Object.assign(state, patch); redraw(); }, redraw };
})();
