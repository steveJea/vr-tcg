// 캐릭터 보이스 한곳 관리: 화면이 바뀌면 재생 중인 보이스를 바로 멈춤 (BGM·효과음은 대상 아님)
(() => {
  const set = new Set();
  const RATE = 1.15;   // 보이스 재생 속도 (음높이 유지). 여기만 바꾸면 전부 적용
  function rate(a) { try { a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true; a.defaultPlaybackRate = window.VRVoice.RATE; a.playbackRate = window.VRVoice.RATE; } catch {} }
  function track(a) {
    if (!a || a._vrVoice) return a; a._vrVoice = true; rate(a);
    // 목록에는 있어도 배포/네트워크 문제로 일본어 파일이 실패하면 기본 보이스로 한 번 재시도.
    a.addEventListener('error', () => {
      const m = (a.getAttribute?.('src') || a.src || '').match(/(?:^|\/)data\/voice\/ja\/([0-9]+_[0-9g]+)\.mp3$/);
      if (!m) return;
      const resume = !a.paused; a.src = `data/voice/${m[1]}.mp3`;
      if (resume) a.play()?.catch?.(() => {});
    });
    if (!a.paused) set.add(a);
    a.addEventListener('loadedmetadata', () => rate(a));   // load() 때 속도가 기본값으로 돌아가는 브라우저 대비
    a.addEventListener('play', () => { a._vt = performance.now(); set.add(a); rate(a); });
    try { window.VRSub?.bind?.(a); } catch {}   // 한글 자막 (아래 VRSub)
    // 재생 중인 것만 들고 있음: 끝나거나 멈추면 집합에서 빼서 오래 켜 둬도 쌓이지 않게 (다시 재생하면 다시 들어옴)
    const off = () => set.delete(a);
    ['pause', 'ended', 'error', 'abort', 'emptied'].forEach(ev => a.addEventListener(ev, off));
    return a;
  }
  /** minAge(ms): 그보다 최근에 시작한 보이스는 남김 (화면 전환과 같은 순간 시작한 새 화면 보이스 보호) */
  function stopAll(minAge = 0) {
    const now = performance.now();
    for (const a of set) { try { if (!a.paused && now - (a._vt || 0) >= minAge) { a.pause(); a.currentTime = 0; } } catch {} }
  }
  // 보이스 언어 (게임설정 → 설정 → 보이스 언어): 'en' = 기본 파일 data/voice/<key>.mp3, 'ja' = data/voice/ja/<key>.mp3
  // 보이스 파일 경로는 전부 path() 하나로 (전투·등장·가챠·UR 확대·도감). 일본어 파일이 없는 줄은 기본 파일로 재생
  const LANG_KEY = 'vrTcgVoiceLang', LANGS = ['en', 'ja'], subs = new Set();
  let lang = 'en'; try { if (localStorage.getItem(LANG_KEY) === 'ja') lang = 'ja'; } catch {}
  let jaSet = null, jaP = null;
  function loadJa() {
    if (!jaP) jaP = (typeof fetch === 'function' ? fetch('data/voice/ja/index.json').then(r => r.ok ? r.json() : []) : Promise.resolve([]))
      .then(a => { jaSet = new Set(Array.isArray(a) ? a : []); }).catch(() => { jaSet = new Set(); });
    return jaP;
  }
  const emit = () => { for (const f of subs) { try { f(lang); } catch {} } };
  function path(k) { return lang === 'ja' && jaSet?.has(k) ? `data/voice/ja/${k}.mp3` : `data/voice/${k}.mp3`; }
  /** 언어 바꾸기: 재생 중 보이스 멈춤 → 저장 → (일본어면 목록 받은 뒤) 구독자에게 알림 = 캐시 비우기 */
  function setLang(l) {
    l = LANGS.includes(l) ? l : 'en'; if (l === lang) return Promise.resolve(lang);
    lang = l; try { localStorage.setItem(LANG_KEY, l); } catch {}
    stopAll(); emit();   // 바로 캐시 비움 (목록 다운로드 중에도 이전 언어가 재생되지 않게)
    return (l === 'ja' ? loadJa() : Promise.resolve()).then(() => { if (lang === l) emit(); return lang; });
  }
  function onLang(f) { subs.add(f); return () => subs.delete(f); }
  if (lang === 'ja') loadJa().then(() => { if (lang === 'ja') emit(); });   // 첫 로드: 목록 오기 전에 만든 기본 파일 캐시는 비움
  window.VRVoice = { RATE, track, stopAll, path, setLang, onLang, LANGS, get lang() { return lang; }, get jaReady() { return !!jaSet; }, get jaCount() { return jaSet ? jaSet.size : 0; } };
  const SCREENS = ['intro', 'start-screen', 'game', 'story-screen'];
  const onChange = () => stopAll(150);
  function watch() {
    const mo = new MutationObserver(muts => { if (muts.some(m => m.type === 'childList' || (m.oldValue || '').includes('hidden') !== m.target.classList.contains('hidden'))) onChange(); });
    for (const id of SCREENS) { const el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }); }
    const ss = document.getElementById('story-screen'); if (ss) mo.observe(ss, { childList: true });   // 스토리 화면 전환 = 내용 통째 교체
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  addEventListener('hashchange', () => stopAll());
  addEventListener('popstate', () => stopAll());
  addEventListener('pagehide', () => stopAll());
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
})();

// ===== 캐릭터 보이스 한글 자막 (2026-12-07, 등급분류 한글화) =====
// 보이스(data/voice/<id>_<slot>.mp3, 영어·일본어)가 재생되는 동안 한글 대사를 자막으로. 원문: data/voice/ko.json (내용은 그대로 복사한 ko-1222c.json 에서 읽음 — 아래 설명) { n: {id: 이름}, t: {key: 대사} }
// 위치: 승패 화면 = 「승리/패배」 제목 바로 아래, 뽑기 = 공개된 카드 이름 아래, 전투 = 컷인 그림 아래, 그 밖(도감 등) = 화면 아래.
// 최대 2줄. 넘치면 음성 길이에 맞춰 나눠 보여 줌. 재생 시작에 나타나고 끝나면 사라짐. 음성·연출은 건드리지 않음.
(() => {
  if (typeof document === 'undefined' || !document.createElement) return;
  let map = null, mp = null, el = null, cur = null, parts = [], idx = -1;
  // 2026-12-17: ko.json 은 /data/voice/* 10분 캐시 + 서비스워커 기기 캐시 때문에, 자막을 고친 뒤에도 예전에 받아 둔 옛 ko.json 이 계속 쓰였음
  // (새 음성은 나오는데 자막은 옛 대사). 파일 이름을 바꿔 예전에 저장된 사본을 피함. 자막을 다시 고치면 ko.json 을 고치고 새 이름으로 복사한 뒤 여기 경로를 바꿀 것.
  const load = () => mp || (mp = (typeof fetch === 'function' ? fetch('data/voice/ko-1222c.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null) : Promise.resolve(null)).then(d => { map = d && d.t ? d : { n: {}, t: {} }; }).catch(() => { map = { n: {}, t: {} }; }));
  const keyOf = a => { const m = String(a.currentSrc || a.src || '').match(/(?:^|\/)data\/voice\/(?:ja\/)?([0-9]+_[0-9g]+)\.mp3(?:$|\?)/); return m ? m[1] : null; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shown = n => !!n && n.isConnected && !n.classList.contains('hidden') && n.getClientRects().length > 0;
  function nameOf(id) {
    try { const c = window.TCG?.cardById?.(id); if (c?.name) return c.name; } catch {}
    return map?.n?.[id] || '';
  }
  /** 자막 놓을 곳: 승패 화면 → 뽑기(UR 확대 → 결과 카드) → 전투 → 화면 아래 */
  function place(key) {
    const end = document.getElementById('end-screen'), title = document.getElementById('end-title');
    if (shown(end) && title) { if (el.previousElementSibling !== title) title.after(el); return 'inline'; }
    if (/_g$/.test(key)) {
      const meta = document.querySelector('#gr-ur-zoom .gr-ur-zoom-meta');
      if (shown(meta)) { if (el.parentNode !== meta) meta.appendChild(el); return 'inline'; }
      const res = document.getElementById('tk-result');
      if (shown(res)) { if (el.previousElementSibling !== res) res.after(el); return 'inline'; }
    }
    if (el.parentNode !== document.body) document.body.appendChild(el);
    if (!shown(document.getElementById('game'))) return 'float';
    // 2026-12-21: 전투 자막은 아래 조작 영역(me-dock)을 가리지 않게 — 컷인(등장·스킬) 그림이 보이면 그 그림 하단 안쪽에 겹쳐 표시
    const cut = document.getElementById('cutin');
    return shown(cut) && cut.classList.contains('cutin-img') ? 'battle vr-sub-oncut' : 'battle';
  }
  /** 문장 → n 덩어리 (글자 수 비슷하게) */
  function split(t, n) {
    if (n <= 1) return [t];
    let toks = t.split(/(?<=[.!?…~])\s+/).filter(Boolean);
    if (toks.length < n) toks = toks.flatMap(x => x.split(/(?<=,)\s+/));
    if (toks.length < n) toks = toks.flatMap(x => x.split(/\s+/));
    const total = toks.reduce((s, x) => s + x.length, 0), out = [];
    let buf = '', acc = 0;
    toks.forEach((x, i) => {
      buf = buf ? `${buf} ${x}` : x; acc += x.length;
      const left = toks.length - i - 1, need = n - out.length - 1;
      if (need > 0 && (acc >= total * (out.length + 1) / n || left === need)) { out.push(buf); buf = ''; }
    });
    if (buf) out.push(buf);
    return out;
  }
  function paint(i) {
    if (!el || i === idx || !parts[i]) return; idx = i;
    const t = el.querySelector('.vr-sub-t'); if (t) t.textContent = parts[i];
  }
  function fits() { return el.scrollHeight <= el.clientHeight + 2; }
  function show(a) {
    const key = keyOf(a); if (!key) return hide(a, true);
    if (!map) { load().then(() => { if (!a.paused && !a.ended) show(a); }); return; }
    const text = map.t[key]; if (!text) return hide(a, true);
    if (!el) { el = document.createElement('div'); el.className = 'vr-sub'; el.setAttribute('aria-live', 'polite'); el.setAttribute('data-noemoji', ''); }
    cur = a; idx = -1;
    const name = nameOf(key.split('_')[0]);
    el.innerHTML = `${name ? `<b class="vr-sub-n">${esc(name)} ·</b> ` : ''}<span class="vr-sub-t"></span>`;
    el.className = `vr-sub vr-sub-${place(key)}`;
    // 2줄 안에 들어갈 때까지 나눔 (최대 4덩어리)
    for (let n = 1; n <= 4; n++) { parts = split(text, n); idx = -1; paint(parts.reduce((b, x, i) => x.length > parts[b].length ? i : b, 0)); if (fits()) break; }
    idx = -1; paint(0);
    void el.offsetWidth; el.classList.add('on');
  }
  function step(a) {
    if (a !== cur || !el || parts.length < 2) return;
    if (!el.isConnected) { const k = keyOf(a); if (k) el.className = `vr-sub vr-sub-${place(k)} on`; }
    const d = a.duration; if (!isFinite(d) || d <= 0) return;
    const total = parts.reduce((s, x) => s + x.length, 0), f = a.currentTime / d;
    let acc = 0, i = 0;
    for (; i < parts.length - 1; i++) { acc += parts[i].length; if (f < acc / total) break; }
    paint(i);
  }
  function hide(a, force) {
    if (!el || (!force && a !== cur)) return;
    cur = null; el.classList.remove('on');
    const mine = el;
    setTimeout(() => { if (cur || mine !== el) return; if (el.classList.contains('vr-sub-inline') && shown(document.getElementById('end-screen'))) return; el.remove(); }, 220);   // 승패 화면은 자리 유지(버튼 흔들림 방지)
  }
  // 영어 내레이션 영상(스토리 오프닝 video/opening.mp4): ko.json v 의 [시작초, 끝초, 자막] 시간표대로. 소리 켠 재생만
  const vKey = v => { const m = String(v.getAttribute?.('src') || v.currentSrc || '').match(/(?:^|\/)(video\/[^?#]+\.mp4)/); return m ? m[1] : null; };
  function vstep(v) {
    const cues = map?.v?.[vKey(v)]; if (!cues) return;
    const t = v.currentTime, c = !v.muted && !v.paused ? cues.find(x => t >= x[0] && t < x[1]) : null;
    if (!c) { if (cur === v) hide(v); return; }
    if (!el) { el = document.createElement('div'); el.setAttribute('aria-live', 'polite'); el.setAttribute('data-noemoji', ''); }
    if (cur !== v || parts[0] !== c[2]) {
      cur = v; parts = [c[2]]; idx = -1;
      el.innerHTML = '<span class="vr-sub-t"></span>'; paint(0);
      if (el.parentNode !== document.body) document.body.appendChild(el);
      el.className = 'vr-sub vr-sub-float vr-sub-video'; void el.offsetWidth; el.classList.add('on');
    }
  }
  const onVid = e => { const v = e.target; if (!v || v.tagName !== 'VIDEO' || !vKey(v)) return; if (!map) { load().then(() => vstep(v)); return; } if (e.type === 'timeupdate' || e.type === 'play' || e.type === 'volumechange') vstep(v); else if (cur === v) hide(v); };
  ['play', 'timeupdate', 'volumechange', 'pause', 'ended', 'emptied'].forEach(ev => document.addEventListener(ev, onVid, true));
  function bind(a) {
    if (!a || a._vrSub) return; a._vrSub = true;
    a.addEventListener('playing', () => show(a));
    a.addEventListener('timeupdate', () => step(a));
    ['pause', 'ended', 'error', 'abort', 'emptied'].forEach(ev => a.addEventListener(ev, () => hide(a)));
  }
  window.VRSub = { bind, load, get map() { return map; } };
})();
