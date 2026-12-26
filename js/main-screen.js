// ===== 메인 화면: 불씨 파티클 + 배경음악 =====
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const screen = document.getElementById('start-screen');

  // --- 로비 배경 영상: 세로(모바일) = main-portrait_v3 · 가로(PC) = main-landscape_v2. 지금 방향 것만 받음. 포스터 = 그 방향 첫 장면 ---
  const vid = document.getElementById('main-video');
  const portraitMq = matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)');
  const syncVideo = () => {
    if (!vid || reduce) return;                 // 동작 줄이기: 영상 대신 정지 이미지
    const k = portraitMq.matches ? 'portrait' : 'landscape';
    const ver = k === 'portrait' ? 'v3' : 'v2';
    if (vid.dataset.loaded !== k) {
      vid.dataset.loaded = k;
      vid.poster = `img/main-${k}_${ver}.jpg`;
      vid.innerHTML = `<source src="video/main-${k}_${ver}.mp4" type="video/mp4">`;
      vid.load();
    }
    vid.classList.remove('hidden');
    vid.play().catch(() => {});
  };
  syncVideo();
  portraitMq.addEventListener?.('change', syncVideo);
  // 게임 화면으로 가면 영상 정지, 돌아오면 재생
  new MutationObserver(() => { if (!vid?.dataset.loaded) return; screen.classList.contains('hidden') ? vid.pause() : syncVideo(); }).observe(screen, { attributes: true, attributeFilter: ['class'] });

  // --- 불씨 파티클 (가벼운 canvas) ---
  const cv = document.getElementById('embers');
  if (cv && !reduce) {
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); addEventListener('resize', resize);
    const N = Math.round(Math.min(70, (W * H) / 18000));
    const mk = (init) => ({ x: Math.random() * W, y: init ? Math.random() * H : H + 10, r: 0.6 + Math.random() * 2.2, vy: 0.25 + Math.random() * 0.8, vx: (Math.random() - 0.5) * 0.3, ph: Math.random() * 6.28, life: 0.4 + Math.random() * 0.6 });
    const ps = Array.from({ length: N }, () => mk(true));
    const tick = () => {
      if (!screen.classList.contains('hidden') && !document.hidden) {
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of ps) {
          p.y -= p.vy; p.ph += 0.03; p.x += p.vx + Math.sin(p.ph) * 0.35;
          if (p.y < -10) Object.assign(p, mk(false));
          const a = Math.max(0, Math.min(1, p.y / H)) * p.life;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
          g.addColorStop(0, `rgba(255, 200, 120, ${a})`); g.addColorStop(0.4, `rgba(239, 68, 68, ${a * 0.5})`); g.addColorStop(1, 'rgba(120, 0, 0, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.283); ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // --- 배경음악: audio/main.mp3 (없으면 조용히 무시) ---
  const KEY = 'vrTcgSound';
  let soundOn = localStorage.getItem(KEY) !== '0';
  let audio = null, missing = false;
  // 덕킹: 스킬 보이스가 나오는 동안 BGM을 기본 볼륨의 35%로 부드럽게(200ms) 낮춤
  const DUCK = 0.35, FADE = 200;
  let baseVol = 0.5, ducked = false, fadeRaf = 0;
  const fadeTo = (target) => {
    cancelAnimationFrame(fadeRaf);
    if (!audio) return;
    const from = audio.volume, t0 = performance.now();
    const step = (t) => { if (!audio) return; const k = Math.min(1, (t - t0) / FADE); audio.volume = Math.min(1, Math.max(0, from + (target - from) * k)); if (k < 1) fadeRaf = requestAnimationFrame(step); };
    fadeRaf = requestAnimationFrame(step);
  };
  const duck = (on) => { on = !!on; if (on === ducked) return; ducked = on; fadeTo(baseVol * (ducked ? DUCK : 1)); if (jingleA) jingleA.volume = baseVol * (ducked ? DUCK : 1); };
  const setVolume = (v) => { baseVol = Math.min(1, Math.max(0, +v || 0)); fadeTo(baseVol * (ducked ? DUCK : 1)); };
  const btn = document.getElementById('main-sound');
  const renderBtn = () => {
    if (!btn) return;
    btn.textContent = soundOn ? 'ON' : 'OFF'; btn.setAttribute('aria-checked', String(soundOn));
    btn.classList.toggle('on', soundOn); btn.title = missing ? '배경음악 파일 없음 (audio/main.mp3)' : '배경음악 켜기/끄기';
    const ic = document.getElementById('main-sound-ic'); if (ic) ic.src = `img/ui/${soundOn ? 'sound_on' : 'sound_off'}.webp`;
  };
  const getAudio = () => {
    if (audio || missing) return audio;
    audio = new Audio(src); audio.loop = true; audio.volume = baseVol * (ducked ? DUCK : 1); audio.preload = 'auto';
    const el = audio; audio.addEventListener('error', () => { if (audio !== el || !el.getAttribute('src')) return; missing = true; audio = null; renderBtn(); });
    return audio;
  };
  // 트랙 전환(크로스페이드): 스토리 모드 장면별 BGM. 덕킹·음소거·볼륨 설정은 그대로 적용
  let src = 'audio/main.mp3', xfRaf = 0;
  // 페이드아웃 중인 이전 트랙들: 전환이 연달아 오면(예: 마이페이지 닫기 → 내 카드 열기) 앞 크로스페이드가 취소돼 이전 트랙이 계속 재생되던 문제 → 새 전환·징글 때 즉시 정지
  const fading = new Set();
  const kill = o => { fading.delete(o); try { o.pause(); o.removeAttribute('src'); o.load(); } catch {} };
  const killFading = () => { for (const o of [...fading]) if (o !== audio) kill(o); };
  // 화면 전용 트랙(조직·토벌·PvP 대기실 등 scope 로 튼 곡): 그 화면이 이미 닫혔으면 틀지 않고 메인으로.
  // 원인: 마이페이지·갤러리·전투는 열 때 '이전 트랙'을 기억했다 닫을 때 되돌림 → 조직에서 열고 하단 메뉴로 조직을 떠난 뒤 닫으면 조직 음악이 되살아났음
  const SCOPED = new Set(), BASE = 'audio/main.mp3';
  const scopeLive = t => { try { return scopes.some(x => x.src === t && (x.el.isConnected || window.VRPages?.holds?.(x.el))); } catch { return true; } };
  const setTrack = (next, ms = 900) => {
    if (!next) return;
    if (SCOPED.has(next) && !scopeLive(next)) next = BASE;
    if (jingleA) { if (next !== src) { src = next; const o = audio; audio = null; missing = false; if (o) { o.pause(); o.removeAttribute('src'); o.load(); } } return; }   // 징글 중: 끝나면 새 트랙 재생
    if (next === src) return;
    src = next;
    const old = audio; audio = null; missing = false;
    cancelAnimationFrame(fadeRaf); cancelAnimationFrame(xfRaf); killFading();
    if (old) fading.add(old);
    const a = getAudio(); if (!a) return;
    a.volume = 0;
    const target = () => baseVol * (ducked ? DUCK : 1);
    if (soundOn && !held) void tryPlay();
    const v0 = old ? old.volume : 0, t0 = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms));
      if (old) old.volume = Math.max(0, v0 * (1 - k));
      if (audio === a) a.volume = Math.min(1, target() * k);
      if (k < 1) xfRaf = requestAnimationFrame(step); else if (old) kill(old); };
    xfRaf = requestAnimationFrame(step);
  };
  // 일시 정지 유지(오프닝 영상 등): hold(true) 동안은 재생·트랙 전환 시 자동 재생을 막고, hold(false) 로 다시 재생
  let held = false;
  const play = () => { void tryPlay(); };
  // 안드로이드 크롬 자동재생: 제스처가 hold 중이거나 play()가 거절되면 리스너를 버리지 않고, 이후 제스처·hold 해제·탭 복귀에서 다시 시도.
  // 탭·앱이 백그라운드일 때: 새 BGM 재생을 막고, 아래 setHidden 이 이미 난 소리를 멈춤
  let pageHidden = typeof document !== 'undefined' && !!document.hidden;
  const tryPlay = () => {
    if (!soundOn || held || jingleA || pageHidden) return Promise.resolve(false);
    const a = getAudio();
    if (!a) return Promise.resolve(false);
    const ret = a.play();
    if (!ret || typeof ret.then !== 'function') return Promise.resolve(!a.paused);
    return ret.then(() => true).catch(() => false);
  };
  const stop = () => { killFading(); if (audio) audio.pause(); if (jingleA) { jingleA.pause(); jingleA = null; } };
  // 승리·패배 징글 (한 번만): 반복 BGM을 페이드아웃·일시정지 → 징글 → 끝나면 그때의 트랙을 페이드인. 음소거·덕킹·볼륨은 그대로
  const JINGLE = { victory: 'audio/victory.mp3', defeat: 'audio/defeat.mp3', draw: 'audio/draw.mp3' };
  // 모드별 BGM (README 참고)
  window.VR_BGM = { pvpLobby: 'audio/pvp_lobby.mp3', pvpBattle: 'audio/pvp_battle.mp3', raid: 'audio/raid.mp3', guildHome: 'audio/guild_lobby.mp3', guildBattle: 'audio/guild_battle.mp3', crisis: 'audio/crisis.mp3' };
  let jingleA = null;
  const jingle = (name) => {
    const url = JINGLE[name]; if (!url || !soundOn || held || pageHidden) return;
    if (jingleA) { jingleA.pause(); jingleA = null; }
    cancelAnimationFrame(xfRaf); killFading();
    const loop = audio, v0 = loop ? loop.volume : 0, t0 = performance.now();
    if (loop) { const fo = t => { const k = Math.min(1, (t - t0) / 300); if (audio === loop && jingleA) loop.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(fo); else if (jingleA) loop.pause(); }; requestAnimationFrame(fo); }
    const j = new Audio(url); j.loop = false; j.volume = baseVol * (ducked ? DUCK : 1); jingleA = j;
    const done = () => { if (jingleA !== j) return; jingleA = null; const a = getAudio(); if (!a) return; a.volume = 0; if (soundOn && !held) { void tryPlay(); fadeTo(baseVol * (ducked ? DUCK : 1)); } };
    j.addEventListener('ended', done); j.addEventListener('error', done);
    j.play().catch(done);
  };
  const hold = (on) => { held = !!on; held ? stop() : play(); };
  // 화면 BGM (PvP 대기실·길드 홈·토벌 등): scope(화면 요소, 트랙) → 그 요소가 문서에서 빠지면(닫힘) 들어오기 전 트랙으로. 겹쳐 열면 스택처럼 복귀
  const scopes = [];
  const scope = (el, next) => {
    if (!el || !next) return;
    let prev = src; if (prev === next) { const o = scopes.find(x => x.src === next); if (o) prev = o.prev; }
    SCOPED.add(next); scopes.push({ el, src: next, prev }); setTrack(next);
  };
  new MutationObserver(() => { for (let i = scopes.length - 1; i >= 0; i--) { const x = scopes[i]; if (x.el.isConnected || window.VRPages?.holds?.(x.el)) continue;   // 위 페이지에 가려 잠시 떼어진 페이지는 아직 열린 것
    scopes.splice(i, 1); if (src === x.src && !scopes.some(y => y.src === x.src)) setTrack(x.prev); } }).observe(document.body, { childList: true, subtree: true });   // 페이지 안에 들어간 화면이 빠져도 감지
  btn?.addEventListener('click', e => { e.stopPropagation(); soundOn = !soundOn; localStorage.setItem(KEY, soundOn ? '1' : '0'); soundOn ? play() : stop(); renderBtn(); });
  // 브라우저 자동재생 정책: 제스처가 성공할 때까지 계속 듣고, hold 해제·탭 복귀에도 재시도. 소리 OFF면 시도하지 않음.
  const onUnlockGesture = () => { if (soundOn) void tryPlay(); };
  addEventListener('pointerdown', onUnlockGesture, { passive: true });
  addEventListener('touchstart', onUnlockGesture, { passive: true });
  addEventListener('keydown', onUnlockGesture);
  // 백그라운드(탭 숨김·앱 전환·잠금·PWA 백그라운드): 모든 소리를 멈춤. MoG(mg.violenceroyale.com) 와 같은 방식.
  // visibilitychange + pagehide/pageshow (+ freeze/resume). window blur 는 쓰지 않음 — 스토리 엔딩 유튜브 iframe 포커스에 오동작.
  // 설정(soundOn)·음량·덕킹·hold·자동재생 언락 제스처는 그대로. 보이스·효과음·징글은 복귀 때 이어서 재생하지 않음.
  const audioCtxs = new Set();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC && !AC._vrBgHook) {
    const Orig = AC;
    const Wrapped = function AudioContext(...args) {
      const ctx = new Orig(...args);
      audioCtxs.add(ctx);
      return ctx;
    };
    Wrapped.prototype = Orig.prototype;
    Object.setPrototypeOf(Wrapped, Orig);
    Wrapped._vrBgHook = true;
    if (window.AudioContext) window.AudioContext = Wrapped;
    if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
  }
  // new Audio() 는 문서에 붙지 않음(보이스·효과음). play() 훅으로 재생 중인 미디어를 추적해 숨김 때 함께 멈춤.
  const liveMedia = new Set();
  const mediaPlay = HTMLMediaElement.prototype.play;
  if (!mediaPlay._vrBgPlay) {
    const hooked = function() {
      if (pageHidden) {
        if (this.tagName === 'VIDEO') this._vrBgPaused = true;
        return Promise.resolve();
      }
      const ret = mediaPlay.apply(this, arguments);
      const track = () => {
        liveMedia.add(this);
        const off = () => { liveMedia.delete(this); };
        this.addEventListener('pause', off, { once: true });
        this.addEventListener('ended', off, { once: true });
      };
      if (ret && typeof ret.then === 'function') ret.then(track).catch(() => {});
      else track();
      return ret;
    };
    hooked._vrBgPlay = true;
    HTMLMediaElement.prototype.play = hooked;
  }
  const ytCmd = func => {
    document.querySelectorAll('iframe').forEach(ifr => {
      if (!/youtube(?:-nocookie)?\.com\/embed/i.test(ifr.src || '')) return;
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*'); } catch {}
    });
  };
  const hideAudio = () => {
    stop();
    const media = new Set([...liveMedia, ...document.querySelectorAll('audio, video')]);
    for (const el of media) {
      if (el.paused || el.ended) continue;
      try { if (el.tagName === 'VIDEO') el._vrBgPaused = true; el.pause(); } catch {}
    }
    ytCmd('pauseVideo');
    for (const ctx of audioCtxs) {
      if (ctx.state === 'running') { ctx._vrBg = true; ctx.suspend().catch(() => {}); }
    }
  };
  const showAudio = () => {
    if (soundOn && !held) void tryPlay();
    for (const el of document.querySelectorAll('video')) {
      if (!el._vrBgPaused) continue;
      el._vrBgPaused = false;
      if (el.isConnected && !el.ended) el.play().catch(() => {});
    }
    ytCmd('playVideo');
    for (const ctx of audioCtxs) {
      if (ctx._vrBg) { ctx._vrBg = false; ctx.resume().catch(() => {}); }
    }
  };
  const setHidden = on => {
    on = !!on;
    if (on === pageHidden) return;
    pageHidden = on;
    on ? hideAudio() : showAudio();
  };
  document.addEventListener('visibilitychange', () => setHidden(document.hidden));
  addEventListener('pagehide', () => setHidden(true));
  addEventListener('pageshow', () => { if (!document.hidden) setHidden(false); });
  document.addEventListener('freeze', () => setHidden(true));
  document.addEventListener('resume', () => { if (!document.hidden) setHidden(false); });
  renderBtn();
  window.VRSound = { play, stop, hold, duck, setVolume, setTrack, scope, jingle, get jingling() { return !!jingleA; }, get track() { return src; }, get held() { return held; }, get paused() { return !audio || audio.paused; }, get on() { return soundOn; }, get ducked() { return ducked; }, get volume() { return audio ? audio.volume : null; }, get baseVolume() { return baseVol; }, get hidden() { return pageHidden; } };
})();

// ===== 메인 화면: 설정 팝업 (연출 스킵·배경음악). 바깥 클릭·Esc·닫기로 닫힘 =====
(() => {
  const gear = document.getElementById('main-settings'), pop = document.getElementById('main-settings-pop');
  if (!gear || !pop) return;
  const isOpen = () => !pop.classList.contains('hidden');
  // 탑·페이지 화면처럼 #start-screen 이 숨거나(부모가 숨김)·페이지(#vr-page z9000)가 덮고 있으면 창이 start-screen(z20) 스택에 갇혀 안 보임 → body 로 옮겨 띄움
  const home = { p: pop.parentNode, n: pop.nextSibling }, ss = document.getElementById('start-screen');
  // 아케이드 창(body 바로 아래, z55)이 열려 있으면 이 창도 body 로 옮겨야 그 위에 뜸 (start-screen z20 안에 두면 아케이드 창 뒤에 가려졌음)
  let returnToMenu = false;
  const open = (opt = {}) => { returnToMenu = !!opt?.fromMenu; if (ss && (!ss.getClientRects().length || document.body.classList.contains('vr-page-on') || document.getElementById('arcade-hub'))) document.body.appendChild(pop); pop.classList.remove('hidden'); gear.setAttribute('aria-expanded', 'true'); setTimeout(() => document.getElementById('main-skip')?.focus(), 0); };
  const close = (refocus = true) => { if (!isOpen()) return; const backMenu = returnToMenu && refocus; returnToMenu = false; pop.classList.add('hidden'); if (pop.parentNode !== home.p) { home.p.insertBefore(pop, home.n?.parentNode === home.p ? home.n : null); } gear.setAttribute('aria-expanded', 'false'); if (backMenu && window.VRMenu?.open) { window.VRMenu.open(); return; } if (refocus) gear?.focus(); };
  // 톱니바퀴는 게임설정 메뉴(js/main-menu.js)를 열고, 거기서 [설정]으로 이 창을 연다
  pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('[data-close-settings]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) close(); });
  // 게임 화면으로 넘어가면 닫기
  new MutationObserver(() => { if (document.getElementById('start-screen').classList.contains('hidden')) close(false); })
    .observe(document.getElementById('start-screen'), { attributes: true, attributeFilter: ['class'] });
  window.VRSettings = { open, close, get isOpen() { return isOpen(); } };
})();
