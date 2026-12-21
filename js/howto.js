// ===== How to Play (슬라이드 가이드) + 첫 게임 튜토리얼 =====
// 게임 로직과 분리: window.TCG(game.js)만 읽고, 오버레이는 클릭을 막지 않음.
(() => {
  const $ = id => document.getElementById(id);
  const IC = n => window.VRIcon?.icon(n) || '';   // js/icons.js 아이콘 <img>
  const SW = h => (window.VRIcon ? VRIcon.swap(h) : h);   // 고정 안내 문구의 UI 이모지(💧🔀🏰💚⚙️🎯🩸…) → 아이콘
  const TUT_KEY = 'vrTutorialDone';      // '1'이면 첫 방문 튜토리얼 제안 안 함
  const SLIDES = [
    { icon: '🎯', title: '승리 조건', lines: [
      '상대 진영 <b>HP 3000</b> → 0이면 승리',
      '<b>40턴</b> 초과 시 진영 HP → 필드 카드 수 판정',
      '후공 시작 손패 +1장'] },
    { icon: IC('mana'), img: 'img/howto/hud.webp', title: '마나', lines: [
      '첫 턴 <b>40</b> · 매 턴 <b>+20</b> · 최대 <b>100</b> (이월)',
      '적 처치 시 <b>코스트 × 0.3</b> 즉시 회복'] },
    { icon: '🃏', title: '소환', lines: [
      '필드 최대 <b>5장</b> · 소환 턴 공격 불가',
      `상대 필드 ${IC('el_light')}빛 존재 시 💀심연 소환 불가`] },
    { icon: IC('atk'), img: 'img/howto/field.webp', title: '공격', lines: [
      '생존 대상 <b>50% 반격</b>(처치 시 없음, HP 1 유지) · 초과 피해 진영 전달',
      '성별: 남→여 <b>85%</b> · 여→남 <b>105%</b> · 회피: 바람 <b>7%</b>/기타 <b>4%</b>(최대 60%)',
      '일반 공격 적중: 🔥화상 <b>10%</b> · 🧊동결 <b>10%</b>',
      '진영 공격 불가: 첫 <b>2턴</b> · 상대 <b>4장↑</b> · 🎯도발 존재 시'] },
    { icon: '✦', title: '레벨 · 스킬 · MP', lines: [
      '최대 <b>Lv10</b>(ATK·HP 상승) · 해금 레벨 도달 시 스킬 개방',
      '액티브: 공격 대신 <b>MP</b> 소모 · 패시브: 자동 발동',
      '처치 시 상대 MP <b>20%</b> 흡수 (최소 3)'] },
    { icon: IC('element_note'), title: '등급 · 속성', lines: [
      '<b>N · R · HR · SR · UR · MR</b> (MR 진영 피해 20%)',
      '🔥→🌪️→❄️→🔥 유리 <b>×1.5</b> / 불리 <b>×0.75</b>',
      `${IC('el_light')}빛 ↔ 🌑어둠 <b>×2</b> · 💀심연 전체 <b>×1.25</b>(빛에게 ×2)`] },
    { icon: '🔗', title: '시너지 · 조합', lines: [
      '동일 속성 <b>2/3/4/5장</b> → ATK·DEF <b>+10/15/20/30%</b>',
      '지정 카드 동시 배치 시 <b>🔗조합</b> 발동'] },
    { icon: IC('crown'), title: '리더 스킬 (스토리)', lines: [
      '리더 생존 중 아군 전체에 <b>속성 + 클래스</b> 버프',
      '리더 격파 시 버프 해제 + 아군 전원 최대 HP <b>−30%</b> (1회)',
      '챕터 1 클리어 후 <b>보유 카드</b>에서 변경 · 자동 분해 잠금'] },
    { icon: '🏪', img: 'img/howto/shop.webp', title: '상점', lines: [
      `🔀패 섞기 50 · 🏰기지 +200(20) · ${IC('atk')}ATK +20%(30) · 💚회복 10%(20)`,
      `${IC('mana_accel')}가속기 30(매 턴 마나 +5, 최대 5회) · 🗡️무기/🛡️방어구 각 30`] },
    { icon: '🤝', title: '용병 고용', lines: [
      '<b>HR · SR · UR</b> 중 랜덤 3장 · 판당 <b>1명</b> 고용 (해당 판 전용)',
      '비용: 코스트 × HR <b>1.2</b> / SR <b>1.5</b> / UR <b>1.8</b> (올림)'] },
    { icon: '🔄', title: '희생 · 회수', lines: [
      '<b>희생</b>: 필드 카드 제거 → 코스트 <b>50%</b> 마나 (턴당 1회)',
      `<b>회수</b>: 코스트 <b>50%</b> 마나 → 손패 복귀(스탯 초기화 · ${IC('st_para')}마비/🌀교란 불가)`] },
    { icon: '🌀', title: '상태 이상', lines: [
      `${IC('st_para')}마비(행동 불가) · 💫혼란(아군 공격) · 🌀교란(진영 공격)`,
      '🩸출혈/🔥화상(턴당 HP -3%) · 🎯도발 · 🔰면역 · 🔒봉인',
      '💨회피(기본 공격) · 🌵반격 강화 · 👻영혼 강탈(MP 감소)'] },
    { icon: '💡', title: '조작 팁', lines: [
      '🎬 연출 스킵 · 연출 중 화면 탭으로 빨리 감기',
      '행동 가능 카드가 남으면 턴 종료 전 확인'] },
  ];

  // ---------- 슬라이드 ----------
  let idx = 0, built = false;
  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div');
    ov.id = 'howto'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '플레이 방법');
    ov.innerHTML = `<div class="ht-panel">
      <div class="ht-head"><span>플레이 방법 · <span id="ht-num"></span></span><button class="ht-x" aria-label="닫기">✕</button></div>
      <div class="ht-view"><div class="ht-track">${SLIDES.map(s => `<section class="ht-slide">
        ${s.img ? `<img class="ht-shot" src="${s.img}" alt="" onerror="this.remove()">` : `<div class="ht-icon">${SW(s.icon)}</div>`}
        <div class="ht-title">${SW(s.icon)} ${s.title}</div><ul class="ht-lines">${s.lines.map(l => `<li>${SW(l)}</li>`).join('')}</ul></section>`).join('')}</div></div>
      <button class="ht-tut">🎓 튜토리얼로 첫 게임 해보기</button>
      <div class="ht-foot"><button class="ht-arrow ht-prev" aria-label="이전">◀</button><div class="ht-dots">${SLIDES.map((_, i) => `<button aria-label="${i + 1}번 슬라이드" data-i="${i}"></button>`).join('')}</div><button class="ht-arrow ht-next" aria-label="다음">▶</button></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('.ht-x').onclick = close;
    ov.querySelector('.ht-prev').onclick = () => go(idx - 1);
    ov.querySelector('.ht-next').onclick = () => idx >= SLIDES.length - 1 ? close() : go(idx + 1);
    ov.querySelectorAll('.ht-dots button').forEach(b => b.onclick = () => go(+b.dataset.i));
    ov.querySelector('.ht-tut').onclick = () => { close(); waitReady(() => Tutorial.start()); };
    let downBg = false;
    ov.addEventListener('pointerdown', e => { downBg = e.target === ov; });
    ov.addEventListener('click', e => { if (downBg && e.target === ov) close(); downBg = false; });
    // 터치/마우스 스와이프
    const view = ov.querySelector('.ht-view'), track = ov.querySelector('.ht-track');
    let x0 = null, y0 = 0, dx = 0;
    view.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dx = 0; });
    view.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (Math.abs(dx) > Math.abs(e.clientY - y0)) { track.style.transition = 'none'; track.style.transform = `translateX(calc(${-idx * 100}% + ${dx}px))`; } });
    const up = () => { if (x0 == null) return; track.style.transition = ''; x0 = null; const w = view.clientWidth || 1; if (dx < -w * 0.18) go(idx + 1); else if (dx > w * 0.18) go(idx - 1); else go(idx); dx = 0; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('pointerleave', up);
    document.addEventListener('keydown', e => {
      if (!ov.classList.contains('open')) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowRight') go(idx + 1); else if (e.key === 'ArrowLeft') go(idx - 1);
    }, true);
  }
  function go(i) {
    idx = Math.max(0, Math.min(SLIDES.length - 1, i));
    const ov = $('howto');
    ov.querySelector('.ht-track').style.transform = `translateX(${-idx * 100}%)`;
    ov.querySelectorAll('.ht-dots button').forEach((b, j) => b.classList.toggle('on', j === idx));
    ov.querySelector('.ht-prev').disabled = idx === 0;
    ov.querySelector('.ht-next').textContent = idx === SLIDES.length - 1 ? '✓' : '▶';
    $('ht-num').textContent = `${idx + 1}/${SLIDES.length}`;
  }
  function open(i = 0) { build(); $('tut-offer')?.remove(); $('howto').classList.add('open'); go(i); }
  function close() { $('howto')?.classList.remove('open'); }

  // ---------- 튜토리얼 ----------
  const STEPS = [
    { sel: '#ai-hero', title: '상대 진영', text: '상대 진영 HP를 0으로 만들면 이겨요. 각자 20턴이 끝나면 HP가 많은 쪽이 승리!' },
    { sel: '#me-hero', title: `내 진영과 마나 ${IC('mana')}`, text: `아래쪽 ${IC('mana')}마나로 카드를 내요. 첫 턴 40, 매 턴 +20, 최대 100. 오른쪽 위는 내 턴 남은 횟수예요.` },
    { sel: '#me-hand', title: '카드 내기 🃏', text: '손패 카드를 누르고 "소환하기"를 눌러보세요. 흐린 카드는 지금 낼 수 없는 카드예요.' },
    { sel: '#me-field', title: '내 필드', text: '소환한 카드는 다음 내 턴부터 공격할 수 있어요. 공격 가능한 카드는 초록 테두리로 표시돼요.' },
    { sel: '#ai-field', title: `공격하기 ${IC('atk')}`, text: '내 카드를 누른 뒤 적 카드나 상대 진영을 누르면 공격!' },
    { sel: '#me-field', title: '스킬 사용 ✦', text: '레벨이 올라 스킬이 해금되고 MP가 차면 카드가 보라색으로 빛나고 ✦ 배지가 생겨요. 액티브 스킬은 그 턴 공격 대신 써요.' },
    { sel: '#action-bar', title: '상점 🏪', text: '마나로 패 섞기, 기지 보강, 공격력 강화, 필드 회복, 마나 가속기를 살 수 있어요. 가속기 말고는 턴당 1번!' },
    { sel: '#end-turn', title: '턴 종료', text: '할 일을 다 했으면 턴 종료! 행동할 카드가 남아 있으면 한 번 더 물어봐요.' },
    { sel: '#help-btn', title: '도움말', text: '❓ = 규칙 · 이제 실전 💪' },
  ];
  const Tutorial = {
    i: -1, timer: null,
    start() {
      try {
        const T = window.TCG;
        if (!T) return;
        if (!T.S || T.S.over || $('game').classList.contains('hidden')) T.startGame();
        this.ensureDom(); this.i = 0; this.show();
        clearInterval(this.timer); this.timer = setInterval(() => this.place(), 400);
        addEventListener('resize', this.onResize ||= () => this.place());
        addEventListener('scroll', this.onResize, true);
      } catch (e) { this.end(); (window.TCG_ERRORS ||= []).push('tutorial: ' + e.message); }
    },
    ensureDom() {
      if ($('tut-spot')) return;
      const spot = document.createElement('div'); spot.id = 'tut-spot';
      const box = document.createElement('div'); box.id = 'tut-box'; box.setAttribute('role', 'dialog');
      box.innerHTML = `<div class="tt-step"></div><div class="tt-title"></div><div class="tt-text"></div>
        <div class="tt-btns"><label><input type="checkbox" class="tt-noask accent-amber-400"> 다시 보지 않기</label>
        <button class="tt-skip bg-zinc-700">건너뛰기</button><button class="tt-next bg-amber-400 text-black">다음</button></div>`;
      document.body.append(spot, box);
      box.querySelector('.tt-skip').onclick = () => this.end();
      box.querySelector('.tt-next').onclick = () => { this.i++; this.i >= STEPS.length ? this.end() : this.show(); };
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.i >= 0 && !document.querySelector('#detail.flex,#help.flex,#endturn-confirm.flex,#howto.open,#zoom-view.open,#end-screen:not(.hidden)')) this.end(); }, true);
    },
    show() {
      const s = STEPS[this.i], box = $('tut-box');
      box.querySelector('.tt-step').textContent = `튜토리얼 ${this.i + 1}/${STEPS.length}`;
      box.querySelector('.tt-title').innerHTML = SW(s.title);   // 고정 문구 (아이콘 <img> 포함)
      box.querySelector('.tt-text').innerHTML = SW(s.text);
      box.querySelector('.tt-next').textContent = this.i === STEPS.length - 1 ? '시작!' : '다음';
      const el = document.querySelector(s.sel);
      try { el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {}
      this.place();
    },
    place() {
      try {
        const spot = $('tut-spot'), box = $('tut-box');
        if (!spot || this.i < 0) return;
        // 모달(카드 상세 등)이 열리면 잠시 숨김 → 게임 조작 방해 안 함
        const modal = document.querySelector('#detail.flex,#help.flex,#endturn-confirm.flex,#end-screen:not(.hidden),#howto.open,#zoom-view.open');
        if (modal) { spot.style.display = box.style.display = 'none'; return; }
        box.style.display = 'block';
        const el = document.querySelector(STEPS[this.i].sel), r = el?.getBoundingClientRect();
        if (!r || !r.width) { spot.style.display = 'none'; box.style.top = '40%'; box.style.bottom = ''; return; }
        const p = 6;
        Object.assign(spot.style, { display: 'block', left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px' });
        const below = r.top + r.height / 2 < innerHeight / 2;
        if (below) { box.style.top = Math.min(innerHeight - box.offsetHeight - 8, r.bottom + 14) + 'px'; }
        else { box.style.top = Math.max(8, r.top - box.offsetHeight - 14) + 'px'; }
      } catch {}
    },
    end() {
      try {
        clearInterval(this.timer); this.timer = null;
        if (this.onResize) { removeEventListener('resize', this.onResize); removeEventListener('scroll', this.onResize, true); }
        const box = $('tut-box');
        if (box?.querySelector('.tt-noask')?.checked || this.i >= STEPS.length) localStorage.setItem(TUT_KEY, '1');
      } finally {
        this.i = -1;
        $('tut-spot')?.style.setProperty('display', 'none');
        $('tut-box')?.style.setProperty('display', 'none');
      }
    },
    get active() { return this.i >= 0; },
  };

  // ---------- 버튼 연결 + 첫 방문 제안 ----------
  function offer() {
    if (localStorage.getItem(TUT_KEY) === '1' || $('tut-offer')) return;
    const d = document.createElement('div'); d.id = 'tut-offer';
    d.innerHTML = `<div class="row"><button data-a="tut" class="bg-emerald-500 text-black">🎓 튜토리얼</button><button data-a="howto" class="bg-amber-400 text-black">📖 How to Play</button></div>
      <div class="row"><button data-a="no" class="bg-zinc-700 text-zinc-200 text-xs">다시 보지 않기</button></div>`;
    $('start-screen').appendChild(d);
    d.onclick = e => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      d.remove();
      if (a === 'no') localStorage.setItem(TUT_KEY, '1');
      else if (a === 'howto') open();
      else waitReady(() => Tutorial.start());
    };
  }
  function waitReady(fn, n = 0) { if (window.TCG?.POOL?.length) fn(); else if (n < 50) setTimeout(() => waitReady(fn, n + 1), 200); }
  $('main-howto')?.addEventListener('click', () => open());
  $('help-howto')?.addEventListener('click', () => { $('help').classList.add('hidden'); $('help').classList.remove('flex'); open(); });
  // 첫 방문 튜토리얼 제안은 인트로(js/main-menu.js)로 대체 · 튜토리얼은 게임설정 메뉴(계정 Lv5 미만)
  window.HowTo = { open, close, go, get index() { return idx; }, SLIDES, STEPS, Tutorial };
})();
