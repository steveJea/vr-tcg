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
    a.addEventListener('play', () => { a._vt = performance.now(); set.add(a); rate(a); subShow(a); });
    // 재생 중인 것만 들고 있음: 끝나거나 멈추면 집합에서 빼서 오래 켜 둬도 쌓이지 않게 (다시 재생하면 다시 들어옴)
    const off = () => { set.delete(a); subHide(a); };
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
  // 한글 자막 (GCRB 한글화): data/voice/<key>.mp3 가 재생되는 동안 data/voice_ko.json 의 한국어 대사를 화면 아래쪽에 표시, 끝나면 사라짐.
  // 설정 → 보이스 자막 (기본 ON, localStorage vrTcgVoiceSub = '0' 이면 끔). 만남 이벤트(data/event)는 화면 대사가 이미 한국어라 대상 아님.
  const SUB_KEY = 'vrTcgVoiceSub';
  let subOn = true; try { subOn = localStorage.getItem(SUB_KEY) !== '0'; } catch {}
  let ko = null, koP = null, subEl = null, subA = null, subT = 0;
  function loadKo() {
    if (!koP) koP = (typeof fetch === 'function' ? fetch('data/voice_ko.json').then(r => r.ok ? r.json() : null) : Promise.resolve(null))
      .then(d => { ko = d && d.lines ? d : { lines: {}, names: {} }; }).catch(() => { ko = { lines: {}, names: {} }; });
    return koP;
  }
  function subKey(a) { const m = (a.getAttribute?.('src') || a.src || '').match(/(?:^|\/)data\/voice\/(?:ja\/)?([0-9]+_[0-9a-z]+)\.mp3(?:[?#].*)?$/); return m ? m[1] : null; }
  function subBox() {
    if (subEl && subEl.isConnected) return subEl;
    if (!document.createElement || !document.body) return null;
    subEl = document.createElement('div'); subEl.id = 'voice-sub'; subEl.setAttribute('aria-live', 'polite'); subEl.setAttribute('role', 'status');
    document.body.appendChild(subEl); return subEl;
  }
  function subShow(a) {
    if (!subOn) return;
    const k = subKey(a); if (!k) return;
    if (!ko) { loadKo().then(() => { if (!a.paused && !a.ended) subShow(a); }); return; }
    const t = ko.lines?.[k]; if (!t) return;
    const el = subBox(); if (!el) return;
    const nm = ko.names?.[k.split('_')[0]] || '';
    const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    clearTimeout(subT); subA = a;
    el.innerHTML = `<span class="vs-in">${nm ? `<b>${esc(nm)}</b>` : ''}${esc(t)}</span>`; el._cue = null;
    el.classList.remove('vid'); el.classList.add('on');
  }
  function subHide(a) {
    if (!subEl || (a && a !== subA)) return;
    subA = null; clearTimeout(subT);
    subT = setTimeout(() => { if (!subA && subEl) subEl.classList.remove('on'); }, 250);
  }
  // 영어 내레이션 영상(예: 스토리 오프닝 video/opening.mp4): voice_ko.json videos 의 시간표대로 재생 위치에 맞춰 자막. 문서에 붙은 <video> 의 재생을 잡음
  const VID_TAIL = 0.6;
  function vidKey(v) { const s = v.getAttribute?.('src') || v.currentSrc || ''; const m = s.match(/(?:^|\/)(video\/[^?#]+\.mp4)/); return m ? m[1] : null; }
  function vidTick(v) {
    if (!subOn || !ko) return;
    const cues = ko.videos?.[v._vrSubKey]; if (!cues) return;
    const t = v.currentTime, c = cues.find(x => t >= x[0] && t < Math.max(x[1] + VID_TAIL, x[0] + 1.5));
    const el = subBox(); if (!el) return;
    if (!c) { if (subA === v) { subA = null; el.classList.remove('on'); } return; }
    if (subA === v && el._cue === c) return;
    const esc = x => String(x).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    clearTimeout(subT); subA = v; el._cue = c;
    el.innerHTML = `<span class="vs-in">${esc(c[2])}</span>`; el.classList.add('on', 'vid');
  }
  function vidPlay(e) {
    const v = e.target; if (!v || v.tagName !== 'VIDEO' || v.muted) return;
    const k = vidKey(v); if (!k) return;
    const go = () => { if (!ko.videos?.[k]) return; v._vrSubKey = k;
      if (!v._vrSub) { v._vrSub = true; v.addEventListener('timeupdate', () => vidTick(v)); ['pause', 'ended', 'emptied', 'error'].forEach(ev => v.addEventListener(ev, () => { if (subA === v) { subA = null; subEl?.classList.remove('on', 'vid'); } })); }
      vidTick(v); };
    if (ko) go(); else loadKo().then(go);
  }
  function setSub(on) {
    subOn = !!on; try { localStorage.setItem(SUB_KEY, subOn ? '1' : '0'); } catch {}
    if (!subOn && subEl) { subA = null; subEl.classList.remove('on'); }
    renderSub();
  }
  function renderSub() {
    const b = document.getElementById?.('main-voice-sub'); if (!b) return;
    b.textContent = subOn ? 'ON' : 'OFF'; b.setAttribute('aria-checked', String(subOn)); b.classList.toggle('on', subOn);
  }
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
  window.VRVoice = { RATE, track, stopAll, path, setLang, onLang, LANGS, setSub, get subOn() { return subOn; }, get lang() { return lang; }, get jaReady() { return !!jaSet; }, get jaCount() { return jaSet ? jaSet.size : 0; } };
  const SCREENS = ['intro', 'start-screen', 'game', 'story-screen'];
  const onChange = () => stopAll(150);
  function watch() {
    loadKo(); renderSub();
    document.addEventListener?.('play', vidPlay, true); document.addEventListener?.('volumechange', vidPlay, true);   // 미디어 이벤트는 거품이 없어 캡처로 (소리 켜기 = 음소거 해제 때도)
    document.getElementById?.('main-voice-sub')?.addEventListener('click', () => setSub(!subOn));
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
