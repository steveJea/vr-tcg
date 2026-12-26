/* 카드 소환 움직이는 2D 대표 캐릭터 (VP9 알파 webm / iOS·Safari animated webp / poster 폴백).
   확장 구조: SUMMON_NPC_CONFIG 에 탭 키('daily' | 'special' | 'pickup' | 'pickup:<bannerId>')별 항목만
   추가하거나 VRSummonNpc.register(key, entry) 로 등록하면 일반·프리미엄·스페셜 픽업별로 손쉽게 교체·확장 가능. */
(() => {
  'use strict';

  const SUMMON_NPC_DIR = 'img/summon/npc/';
  const SUMMON_NPC_CONFIG = {
    special: {
      cardId: '10592',
      name: '김희원',
      layout: 'tarot',
      idle: {
        webm: 'summon_heewon_idle_512.webm',
        anim: 'summon_heewon_idle_animated.webp',
        poster: 'summon_heewon_idle_poster_512.webp',
      },
      cast: {
        webm: 'summon_heewon_cast_512.webm',
        anim: 'summon_heewon_cast_animated.webp',
        poster: 'summon_heewon_cast_poster_512.webp',
      },
      castMs: 1000,
    },
    // 일반 소환(하루 1회 무료) 탭: 이혜경(10317, '소녀의 거래') · 거래 테이블 테마(gr-trade-mode)
    daily: {
      cardId: '10317',
      name: '이혜경',
      theme: 'trade',
      idle: {
        webm: 'summon_hyekyung_idle_512.webm',
        anim: 'summon_hyekyung_idle_animated.webp',
        poster: 'summon_hyekyung_idle_poster_512.webp',
      },
      cast: {
        webm: 'summon_hyekyung_cast_512.webm',
        anim: 'summon_hyekyung_cast_animated.webp',
        poster: 'summon_hyekyung_cast_poster_512.webp',
      },
      castMs: 1000,
    },
    pickup: {
      cardId: '10440',
      name: '하지혜',
      layout: 'side',
      idle: {
        webm: 'summon_jihye_idle_512.webm',
        anim: 'summon_jihye_idle_animated.webp',
        poster: 'summon_jihye_idle_poster_512.webp',
      },
      cast: {
        webm: 'summon_jihye_cast_512.webm',
        anim: 'summon_jihye_cast_animated.webp',
        poster: 'summon_jihye_cast_poster_512.webp',
      },
      castMs: 2200,
    },
  };
  SUMMON_NPC_CONFIG.normal = SUMMON_NPC_CONFIG.daily;   // 'normal' 별칭

  function isReducedMotion() {
    try {
      if (window.TCG_FAST) return true;
      if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return true;
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
    } catch {}
    return false;
  }

  function supportsVp9Alpha(nav = typeof navigator !== 'undefined' ? navigator : null, doc = typeof document !== 'undefined' ? document : null) {
    if (!nav || !doc) return false;
    const ua = nav.userAgent || '';
    // iOS / iPadOS (아이패드 데스크톱 UA 포함) 및 macOS Safari는 VP9 알파 webm 투명 표시가 불안정해 animated webp 폴백 사용
    if (/iP(hone|od|ad)/.test(ua) || (nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1)) return false;
    if (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/i.test(ua)) return false;
    try {
      const v = doc.createElement('video');
      return !!(v && typeof v.canPlayType === 'function' && (v.canPlayType('video/webm; codecs="vp9"') || v.canPlayType('video/webm; codecs="vp9.0"')));
    } catch {
      return false;
    }
  }

  function resolve(tabKey, bannerId) {
    if (!tabKey) return null;
    if (tabKey === 'pickup' && bannerId != null && String(bannerId)) {
      const exact = SUMMON_NPC_CONFIG[`pickup:${String(bannerId)}`];
      if (exact) return exact;
    }
    return SUMMON_NPC_CONFIG[tabKey] || null;
  }

  function register(key, entry) {
    if (!key || !entry) return;
    SUMMON_NPC_CONFIG[String(key)] = entry;
  }

  function layoutOf(tabKey, bannerId) {
    const entry = resolve(tabKey, bannerId);
    return entry ? (entry.layout || 'tarot') : null;
  }

  function pathsOf(entry, motion) {
    const m = entry?.[motion] || entry?.idle;
    if (!m) return null;
    const p = f => (f ? (/^(https?:|\/|data:)/.test(f) ? f : SUMMON_NPC_DIR + f) : '');
    return { webm: p(m.webm), anim: p(m.anim), poster: p(m.poster) };
  }

  function getEl(stageOrNpc) {
    if (!stageOrNpc) return null;
    if (stageOrNpc.classList?.contains('gr-npc')) return stageOrNpc;
    return stageOrNpc.querySelector?.('.gr-npc') || null;
  }

  function hideOthers(npc, keep) {
    const L = npc?.__vrNpcLayers;
    if (!L) return;
    [L.poster, L.video.idle, L.video.cast, L.img.idle, L.img.cast].forEach(el => {
      if (!el || el === keep) return;
      el.classList.add('hidden');
      if (el.tagName === 'VIDEO') { try { el.pause(); } catch {} }
    });
  }

  function reveal(npc, el) {
    if (!npc || !el) return;
    el.classList.remove('hidden');
    hideOthers(npc, el);
  }

  function clearCastTimer(npc) {
    const L = npc?.__vrNpcLayers;
    if (L?.castTimer) {
      clearTimeout(L.castTimer);
      L.castTimer = 0;
    }
  }

  function showImg(npc, motion, url, mode) {
    const L = npc?.__vrNpcLayers;
    if (!L || !url) return;
    const img = L.img[motion];
    L.want = 'img:' + motion;
    if (mode === 'anim' && motion === 'cast') {
      img.removeAttribute('src');
    }
    if (img.getAttribute('src') !== url) img.setAttribute('src', url);
    npc.setAttribute('data-mode', mode);
    npc.setAttribute('data-motion', motion);
    const onReady = () => { if (L.want === 'img:' + motion) reveal(npc, img); };
    if (img.complete && img.naturalWidth) onReady();
    else img.addEventListener('load', onReady, { once: true });
  }

  function playMotion(npc, motion) {
    const L = npc?.__vrNpcLayers;
    if (!L || !L.entry) return;
    const p = pathsOf(L.entry, motion);
    if (!p) return;
    if (isReducedMotion()) {
      npc.setAttribute('data-mode', 'poster');
      npc.setAttribute('data-motion', motion);
      L.want = 'poster';
      reveal(npc, L.poster);
      return;
    }
    if (supportsVp9Alpha() && p.webm) {
      const v = L.video[motion];
      L.want = 'video:' + motion;
      v.loop = motion === 'idle';
      if (v.getAttribute('src') !== p.webm) {
        v.setAttribute('src', p.webm);
        try { v.load(); } catch {}
      } else if (motion === 'cast') {
        try { v.currentTime = 0; } catch {}
      }
      npc.setAttribute('data-mode', 'webm');
      npc.setAttribute('data-motion', motion);
      try {
        const pr = v.play();
        if (pr && typeof pr.then === 'function') {
          pr.then(() => { if (L.want === 'video:' + motion) reveal(npc, v); }).catch(() => {
            if (L.want === 'video:' + motion && p.anim) showImg(npc, motion, p.anim, 'anim');
          });
        } else if (v.readyState >= 2) {
          reveal(npc, v);
        }
      } catch {
        if (p.anim) showImg(npc, motion, p.anim, 'anim');
      }
      return;
    }
    if (p.anim) {
      showImg(npc, motion, p.anim, 'anim');
      return;
    }
    npc.setAttribute('data-mode', 'poster');
    npc.setAttribute('data-motion', motion);
    L.want = 'poster';
    reveal(npc, L.poster);
  }

  function preloadCast(npc) {
    const L = npc?.__vrNpcLayers;
    if (!L || !L.entry || isReducedMotion()) return;
    const p = pathsOf(L.entry, 'cast');
    if (!p) return;
    if (supportsVp9Alpha() && p.webm) {
      const cv = L.video.cast;
      if (cv.getAttribute('src') !== p.webm) {
        cv.setAttribute('src', p.webm);
        try { cv.load(); } catch {}
      }
    } else if (p.anim) {
      const im = new Image();
      im.src = p.anim;
    }
  }

  function mount(stageEl, tabKey, opts = {}) {
    if (!stageEl || typeof document === 'undefined') return null;
    const entry = resolve(tabKey, opts.bannerId);
    const prev = stageEl.querySelector('.gr-npc');
    if (prev) {
      clearCastTimer(prev);
      prev.querySelectorAll('video').forEach(v => { try { v.pause(); } catch {} });
      prev.remove();
    }
    if (!entry) return null;

    const npc = document.createElement('div');
    npc.className = 'gr-npc';
    npc.setAttribute('data-npc-tab', String(tabKey));
    npc.setAttribute('data-npc-id', String(entry.cardId || ''));
    npc.setAttribute('data-npc-layout', String(entry.layout || 'tarot'));
    npc.setAttribute('data-mode', 'poster');
    npc.setAttribute('data-motion', 'idle');

    const fig = document.createElement('div');
    fig.className = 'gr-npc-figure';
    npc.appendChild(fig);

    const idlePaths = pathsOf(entry, 'idle');
    const poster = document.createElement('img');
    poster.className = 'gr-npc-layer gr-npc-poster';
    poster.setAttribute('src', idlePaths?.poster || '');
    poster.alt = entry.name || '';
    poster.draggable = false;
    fig.appendChild(poster);

    const mkVideo = motion => {
      const v = document.createElement('video');
      v.className = 'gr-npc-layer gr-npc-video hidden';
      v.muted = true; v.defaultMuted = true;
      v.setAttribute('muted', '');
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.setAttribute('preload', 'auto');
      v.setAttribute('disablepictureinpicture', '');
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('data-motion', motion);
      fig.appendChild(v);
      return v;
    };
    const mkImg = motion => {
      const i = document.createElement('img');
      i.className = 'gr-npc-layer gr-npc-anim hidden';
      i.alt = entry.name || '';
      i.draggable = false;
      i.setAttribute('aria-hidden', 'true');
      i.setAttribute('data-motion', motion);
      fig.appendChild(i);
      return i;
    };

    const L = {
      entry,
      poster,
      video: { idle: mkVideo('idle'), cast: mkVideo('cast') },
      img: { idle: mkImg('idle'), cast: mkImg('cast') },
      want: 'poster',
      castTimer: 0,
    };
    npc.__vrNpcLayers = L;

    ['idle', 'cast'].forEach(m => {
      const v = L.video[m];
      v.addEventListener('playing', () => { if (L.want === 'video:' + m) reveal(npc, v); });
      v.addEventListener('loadeddata', () => { if (L.want === 'video:' + m && !v.paused) reveal(npc, v); });
      v.addEventListener('error', () => {
        if (L.want !== 'video:' + m) return;
        const p = pathsOf(entry, m);
        if (p?.anim) showImg(npc, m, p.anim, 'anim');
        else reveal(npc, L.poster);
      });
    });

    L.video.cast.addEventListener('ended', () => {
      if (L.want === 'video:cast' && !npc.classList.contains('is-hidden')) {
        clearCastTimer(npc);
        playMotion(npc, 'idle');
      }
    });

    npc.addEventListener('click', e => {
      if (npc.classList.contains('is-hidden')) return;
      e.stopPropagation();
      playCast(npc, { minMs: 0, autoReturn: true });
    });

    // #tk-result 앞에 배치해 결과 표시 시 자연스럽게 대체
    const first = stageEl.firstChild;
    if (first) stageEl.insertBefore(npc, first);
    else stageEl.appendChild(npc);

    playMotion(npc, 'idle');
    preloadCast(npc);
    return npc;
  }

  function playIdle(stageOrNpc) {
    const npc = getEl(stageOrNpc);
    if (!npc) return;
    clearCastTimer(npc);
    const HL = npc.__vrNpcLayers;
    if (HL?.holdFinish) HL.holdFinish(true);
    npc.classList.remove('is-hidden');
    playMotion(npc, 'idle');
  }

  /** 결과 카드를 보여 주기 전에 시전 모션을 최소 holdMs 동안 보여 준다.
      대기 중 화면을 한 번 탭/클릭하면 즉시 끝난다. NPC 가 없거나 움직임 줄이기면 대기 없음. */
  function holdCast(stageOrNpc, holdMs = 1300) {
    const npc = getEl(stageOrNpc);
    const L = npc?.__vrNpcLayers;
    if (!npc || !L || !npc.isConnected || npc.classList.contains('is-hidden') || isReducedMotion() || !(holdMs > 0)) return Promise.resolve(false);
    if (L.holdFinish) L.holdFinish(false);
    return new Promise(resolve => {
      let done = false;
      const doc = npc.ownerDocument || document;
      const finish = skipped => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        doc.removeEventListener('pointerup', onTap, true);
        doc.removeEventListener('click', onTap, true);
        if (L.holdFinish === finish) L.holdFinish = null;
        resolve(!!skipped);
      };
      const onTap = e => {
        finish(true);
        // pointerup 으로 스킵하면 곧 결과 카드가 뜨므로, 같은 탭의 click 이 결과 카드를 누르지 않게 한 번만 막는다
        if (e && e.type === 'pointerup') {
          const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); doc.removeEventListener('click', swallow, true); };
          doc.addEventListener('click', swallow, true);
          setTimeout(() => doc.removeEventListener('click', swallow, true), 700);
        }
      };
      const timer = setTimeout(() => finish(false), holdMs);
      L.holdFinish = finish;
      // 소환 버튼을 누른 그 입력(pointerup/click)은 스킵으로 치지 않도록 다음 차례에 붙인다
      setTimeout(() => {
        if (done) return;
        doc.addEventListener('pointerup', onTap, true);
        doc.addEventListener('click', onTap, true);
      }, 0);
    });
  }

  function cancelHold(stageOrNpc) {
    const npc = getEl(stageOrNpc);
    const L = npc?.__vrNpcLayers;
    if (L?.holdFinish) L.holdFinish(true);
  }

  function playCast(stageOrNpc, opts = {}) {
    const npc = getEl(stageOrNpc);
    const L = npc?.__vrNpcLayers;
    if (!npc || !L || npc.classList.contains('is-hidden')) return Promise.resolve();
    clearCastTimer(npc);
    playMotion(npc, 'cast');
    if (opts.hold) return holdCast(npc, opts.holdMs != null ? opts.holdMs : 1300);
    const castMs = opts.minMs != null ? opts.minMs : (L.entry?.castMs || 1000);
    const returnMs = Math.max(castMs, L.entry?.castMs || 1000, 1400);
    if (opts.autoReturn !== false) {
      L.castTimer = setTimeout(() => {
        L.castTimer = 0;
        if (npc.isConnected && !npc.classList.contains('is-hidden')) {
          playMotion(npc, 'idle');
        }
      }, returnMs);
    }
    if (isReducedMotion() || castMs <= 0) return Promise.resolve();
    return new Promise(r => setTimeout(r, castMs));
  }

  function setHidden(stageOrNpc, hidden) {
    const npc = getEl(stageOrNpc);
    if (!npc) return;
    const hide = !!hidden;
    npc.classList.toggle('is-hidden', hide);
    if (hide) {
      clearCastTimer(npc);
      npc.querySelectorAll('video').forEach(v => { try { v.pause(); } catch {} });
    } else {
      playMotion(npc, 'idle');
    }
  }

  function pauseAll(rootEl = typeof document !== 'undefined' ? document : null) {
    if (!rootEl?.querySelectorAll) return;
    rootEl.querySelectorAll('.gr-npc').forEach(npc => {
      clearCastTimer(npc);
      npc.querySelectorAll('video').forEach(v => { try { v.pause(); } catch {} });
    });
  }

  window.VRSummonNpc = {
    DIR: SUMMON_NPC_DIR,
    CONFIG: SUMMON_NPC_CONFIG,
    resolve,
    register,
    layoutOf,
    pathsOf,
    supportsVp9Alpha,
    isReducedMotion,
    mount,
    playIdle,
    playCast,
    holdCast,
    cancelHold,
    setHidden,
    pauseAll,
  };
})();
