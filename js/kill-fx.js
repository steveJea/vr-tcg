/** 스킬 처치 연출 (화면만). 엔진 입력(skills.js·cards.csv·skills.json 등)은 건드리지 않음.
 *  목록: 배틀_특수효과_리스트 시트 「특수효과부여」 적용열 (2026-11-20). */
export const KILL_FX = {
  10291: 'slash', 10322: 'slash', 10323: 'slash', 10324: 'slash', 10440: 'slash',
  10513: 'slash', 10525: 'slash', 10117: 'slash', 10181: 'slash', 10200: 'slash',
  10213: 'slash', 10317: 'slash', 10321: 'slash', 10399: 'slash', 10529: 'slash',
  10051: 'shatter', 10053: 'shatter', 10054: 'shatter', 10058: 'shatter', 10060: 'shatter',
  10062: 'shatter', 10312: 'shatter', 10325: 'shatter', 10358: 'shatter', 10517: 'shatter',
  10024: 'shatter', 10045: 'shatter', 10067: 'shatter', 10109: 'shatter', 10112: 'shatter',
  10118: 'shatter', 10127: 'shatter', 10183: 'shatter', 10333: 'shatter', 10523: 'shatter',
  10526: 'shatter', 10530: 'shatter', 10534: 'shatter',
  10304: 'burn', 10326: 'burn', 10435: 'burn', 10504: 'burn', 10524: 'burn',
  10528: 'burn', 10068: 'burn', 10329: 'burn', 10373: 'burn', 10490: 'burn', 10491: 'burn',
  10311: 'shock', 10335: 'shock', 10341: 'shock', 10502: 'shock',
  10359: 'freeze', 10503: 'freeze', 10527: 'freeze', 10255: 'freeze',
};

/** 스킬별 피니시 스타일 (스킬 시트 「피니시 스타일」 열, 2026-12-14). [스킬 순서] · null = 카드 기본(KILL_FX).
 *  'splash'는 오타였고 시트에서 shatter 로 고침 (12/14 재확인) · 10532 'expolde' → explode · 대소문자 구분 없음 */
export const KILL_FX_SKILL = {
  10035: ['slash'],
  10047: ['bubble'],
  10051: ['burn', 'burn', 'burn'],
  10053: ['shatter', null, 'shatter'],
  10054: ['slash', 'pistol', 'shatter'],
  10058: ['burn', 'burn', 'burn'],
  10060: ['shatter', null, 'shatter', null],
  10061: ['poison', 'poison'],
  10062: [null, 'poison', 'poison', 'poison'],
  10067: ['shatter', 'shatter'],
  10068: ['burn', null],
  10102: ['shotgun'],
  10110: ['pistol'],
  10112: ['shatter', null],
  10116: ['poison'],
  10117: ['slash', 'slash'],
  10126: ['slash'],
  10136: ['slash'],
  10137: ['shatter'],
  10138: ['slash'],
  10181: ['slash', 'slash'],
  10183: ['shatter', null],
  10200: ['slash', 'slash'],
  10205: ['shatter'],
  10213: ['slash', null],
  10236: ['pistol', 'slash'],
  10268: ['slash'],
  10281: ['pistol', 'pistol'],
  10291: ['slash', 'slash', 'slash'],
  10301: ['burn', null],
  10302: ['poison'],
  10304: ['burn', 'burn', 'burn'],
  10311: ['shock', null, null, 'shock'],
  10312: ['poison', 'poison', null],
  10317: [null, 'slash'],
  10321: ['slash', 'slash'],
  10322: ['slash', 'slash', 'slash'],
  10323: ['slash', 'slash', 'slash'],
  10324: ['slash', 'slash', null],
  10325: ['slash', 'slash', 'slash'],
  10326: ['slash', 'slash', 'slash', 'slash'],
  10334: [null, null, 'shock', 'shock', null, null],
  10335: [null, null, null, 'slash', 'burn'],
  10336: ['slash'],
  10338: ['shatter'],
  10341: ['shock', 'slash'],
  10358: ['shatter', 'shatter', 'shatter'],
  10359: ['freeze', 'freeze', 'freeze'],
  10362: ['bubble'],
  10373: ['explode', 'explode'],
  10399: ['pistol', 'pistol', null],
  10435: ['burn', 'burn', 'burn'],
  10440: [null, 'slash', null],
  10490: [null, 'shock'],
  10491: [null, null, 'shock'],
  10506: ['slash'],
  10507: ['shotgun'],
  10512: ['slash', 'slash'],
  10513: ['slash', 'slash', 'slash'],
  10521: ['shotgun', 'shotgun'],
  10523: ['shotgun', null],
  10524: ['shotgun', 'explode', null],
  10525: ['slash', 'slash', 'poison'],
  10527: ['freeze', 'freeze', 'freeze'],
  10528: ['burn', 'burn', 'burn'],
  10529: ['slash', 'slash'],
  10531: ['pistol', 'shotgun'],
  10532: ['pistol', 'explode'],
  10534: ['slash', 'slash'],
  10546: ['slash', 'poison', 'bubble', 'bubble'],
  10547: [null, 'bubble'],
  // 12/15 아케이드 신규 캐릭터 (10556~10598) 스킬 시트 피니시 스타일
  10556: ['burn'],   // 김태기
  10561: ['burn'],   // 강현후
  10565: [null, 'bubble', 'bubble'],   // 김도현
  10566: ['slash', null],   // 김철
  10567: ['slash', null, 'slash'],   // 임철영
  10568: ['explode', 'explode', 'explode'],   // 유택근
  10569: ['bubble', 'shotgun'],   // 김법중
  10570: ['slash', 'shatter'],   // 조재필
  10576: ['poison', 'poison', 'poison'],   // 김솔지
  10578: ['shatter', 'shatter', 'shatter', null],   // 장은비
  10579: ['shatter', 'shatter'],   // 장지형
  10582: ['burn', null],   // 김영경
  10583: ['freeze'],   // 박하나
  10588: ['freeze', null],   // 김현지
  10592: ['slash', 'slash', 'slash'],   // 김희원
  10594: ['explode', 'explode'],   // 이미애
  // 12/24 오픈 이벤트(파우스트) 신규 NPC (10599~10617) 스킬 시트 피니시 스타일
  10601: ['shatter', null, 'bubble'],   // 메피스토
  10609: ['shatter'],                   // 배척지 약탈자 G
  10610: ['slash'],                     // 망령 A
  10611: ['slash'],                     // 망령 B
  10615: ['shotgun'],                   // 정찰병 A
  10616: ['shotgun'],                   // 정찰병 B
  10617: ['slash'],                     // ESPP 대원 A
};
export const KILL_FX_SE = { slash: 8, shatter: 9, freeze: 10, burn: 11, shock: 12, pistol: 3, shotgun: 3, explode: 3 };   // 독·기포는 효과음 없음
/** 연출 길이(ms). 효과음 길이에 맞추되 1.2~1.7초 안팎. */
export const KILL_FX_MS = { slash: 1200, shatter: 1400, freeze: 1600, burn: 1500, shock: 1450, poison: 1400, bubble: 1500, pistol: 1300, shotgun: 1450, explode: 1500 };

const MAX_OVERLAYS = 5;
let skillKiller = null;
let overlayCount = 0;
let queuedWait = 0;

let skillUsed = null;
export function beginSkillKill(u, s = null) { skillKiller = u || null; skillUsed = s || null; }
export function endSkillKill() { skillKiller = null; skillUsed = null; }
/** 처치 연출 종류: 쓴 스킬의 피니시 스타일 → 없으면 카드 기본 */
export function skillKillKind(u = skillKiller, s = u === skillKiller ? skillUsed : null) {
  const id = String(u?.card?.id ?? u?.base?.id ?? '');
  const list = KILL_FX_SKILL[id], sk = u?.sk || [];
  const nm = typeof s === 'string' ? s : s?.name;
  const i = list && nm ? sk.findIndex(x => x.name === nm) : -1;
  return (i >= 0 && list[i]) || KILL_FX[id] || null;
}
export function killFxWaitMs() { return queuedWait; }
export function takeKillFxWait() { const w = queuedWait; queuedWait = 0; return w; }

function host() {
  let h = document.getElementById('fx-host');
  if (!h) {
    h = document.createElement('div');
    h.id = 'fx-host';
    h.setAttribute('aria-hidden', 'true');
    document.body.appendChild(h);
  }
  return h;
}

function sourceEl(el) {
  return el.querySelector?.('.card-frame, .base-ring') || el;
}

function lite() {
  try {
    return window.innerWidth < 768
      || document.documentElement.classList.contains('ios')
      || (window.matchMedia && matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);
  } catch { return false; }
}
const pt = (x, y) => [x, y];
const poly = pts => `polygon(${pts.map(p => `${p[0].toFixed(1)}% ${p[1].toFixed(1)}%`).join(', ')})`;
function jag(a, b, amt) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const s = (Math.random() > 0.5 ? 1 : -1) * amt * (0.4 + Math.random() * 0.8);
  return [mx - (dy / len) * s, my + (dx / len) * s];
}
function jagged(pts, amt) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    out.push(a, jag(a, b, amt));
  }
  return out;
}
function motion(cx, cy, fromTop) {
  const ang = Math.atan2(cy - 42, cx - 50);
  return {
    dx: Math.round(Math.cos(ang) * (16 + Math.abs(cx - 50) * 0.35) + (Math.random() - 0.5) * 8),
    dy: Math.round((fromTop ? 14 + cy * 0.28 : 10 + (cy - 40) * 0.35) + Math.abs(Math.sin(ang)) * 10),
    rot: Math.round((cx - 50) * 0.5 + (Math.random() - 0.5) * 28),
  };
}

/** 잘게, 위부터 부서짐. 삼각형이라 네모 그리드처럼 안 보임. 모바일은 조각을 줄임. */
function shatterClips() {
  const mobile = lite(), cols = mobile ? 4 : 6, rows = mobile ? 5 : 7;
  const jitter = (edge, span) => (edge ? 0 : (Math.random() - 0.5) * span);
  const g = [];
  for (let y = 0; y <= rows; y++) {
    const row = [];
    for (let x = 0; x <= cols; x++) {
      row.push([
        x * (100 / cols) + jitter(x === 0 || x === cols, 8),
        y * (100 / rows) + jitter(y === 0 || y === rows, 7),
      ]);
    }
    g.push(row);
  }
  const out = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = g[y][x], b = g[y][x + 1], c = g[y + 1][x + 1], d = g[y + 1][x];
      const split = Math.random() > 0.5;
      const tris = split ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const t of tris) {
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
        out.push({ path: poly(t), delay: y * (mobile ? 0.045 : 0.035), ...motion(cx, cy, true) });
      }
    }
  }
  return out;
}

/** 깨진 유리: 중심에서 방사되는 들쭉날쭉한 삼각형·다각형 + 외곽 코너 포함. */
function glassClips() {
  const mobile = lite(), rays = mobile ? 9 : 12, rings = mobile ? 3 : 4;
  const cx = 48 + Math.random() * 6, cy = 34 + Math.random() * 8;
  const rayBox = ang => {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let t = Infinity;
    if (dx > 1e-6) t = Math.min(t, (100 - cx) / dx);
    else if (dx < -1e-6) t = Math.min(t, (0 - cx) / dx);
    if (dy > 1e-6) t = Math.min(t, (100 - cy) / dy);
    else if (dy < -1e-6) t = Math.min(t, (0 - cy) / dy);
    return [cx + dx * t, cy + dy * t];
  };
  const angles = [];
  let a0 = -Math.PI / 2 + (Math.random() - 0.5) * 0.25;
  for (let i = 0; i < rays; i++) angles.push(a0 + (i * Math.PI * 2) / rays + (Math.random() - 0.5) * 0.16);
  const corners = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const edgeAt = ang => {
    let p = rayBox(ang);
    // snap nearly-at-corner hits so coverage stays tight
    for (const c of corners) if (Math.hypot(p[0] - c[0], p[1] - c[1]) < 8) return c;
    return p;
  };
  const raysPts = angles.map(ang => {
    const edge = edgeAt(ang);
    const pts = [pt(cx, cy)];
    for (let r = 1; r < rings; r++) {
      const t = r / rings;
      pts.push([
        cx + (edge[0] - cx) * t + (Math.random() - 0.5) * 5,
        cy + (edge[1] - cy) * t + (Math.random() - 0.5) * 5,
      ]);
    }
    pts.push(edge);
    return pts;
  });
  const cracks = raysPts.map(pts => pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
  const out = [];
  for (let i = 0; i < rays; i++) {
    const A = raysPts[i], B = raysPts[(i + 1) % rays];
    for (let r = 0; r < rings; r++) {
      const quad = [A[r], A[r + 1], B[r + 1], B[r]];
      const jagAmt = r === 0 ? 2.2 : 3.6;
      const shape = r === 0 || Math.random() > 0.35
        ? (Math.random() > 0.5
          ? [jagged([quad[0], quad[1], quad[3]], jagAmt), jagged([quad[1], quad[2], quad[3]], jagAmt)]
          : [jagged(quad, jagAmt)])
        : [jagged(quad, jagAmt)];
      for (const pts of shape) {
        const cxp = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cyp = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        out.push({ path: poly(pts), delay: 0.08 + cyp * 0.0022, ...motion(cxp, cyp, false) });
      }
    }
  }
  return { shards: out, cracks };
}

function cardArtUrl(src) {
  const img = src.matches?.('img') ? src : src.querySelector?.('img');
  return img?.currentSrc || img?.src || '';
}
function makeShard(url, clip, icy) {
  const sh = document.createElement('div');
  sh.className = `kfx-shard${icy ? ' kfx-shard-ice' : ''}`;
  if (url) {
    sh.style.backgroundImage = `url("${url}")`;
    sh.style.backgroundSize = '100% 100%';
  }
  sh.style.clipPath = clip.path;
  sh.style.setProperty('--dx', `${clip.dx}px`);
  sh.style.setProperty('--dy', `${clip.dy}px`);
  sh.style.setProperty('--rot', `${clip.rot}deg`);
  sh.style.setProperty('--delay', `${clip.delay}s`);
  return sh;
}

function addParticles(wrap, cls, n, conf) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = cls;
    const a = conf.angle0 + (i / n) * (conf.spread || Math.PI * 2);
    p.style.setProperty('--dx', `${Math.round(Math.cos(a) * (conf.dist0 + (i % 3) * conf.distStep))}px`);
    p.style.setProperty('--dy', `${Math.round(conf.dy0 + Math.sin(a) * conf.distStep + (i % 4) * conf.dyStep)}px`);
    p.style.setProperty('--delay', `${(conf.delay0 || 0) + i * (conf.delayStep || 0.03)}s`);
    wrap.appendChild(p);
  }
}

function fillShatter(wrap, src) {
  const url = cardArtUrl(src);
  for (const c of shatterClips()) wrap.appendChild(makeShard(url, c, false));
}
function fillGlass(wrap, src) {
  const url = cardArtUrl(src);
  const { shards, cracks } = glassClips();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'kfx-cracks');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of cracks) {
    const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    pl.setAttribute('points', d);
    svg.appendChild(pl);
  }
  wrap.appendChild(svg);
  for (const c of shards) wrap.appendChild(makeShard(url, c, true));
}

/* ===== 감전 (파지직): 갈라지는 번개 · 화면 섬광 · 과노출 · 경련 · 불꽃 · 그을음 =====
 * 전부 transform·opacity 애니메이션. SVG 번개는 고정 굵기(vector-effect)·필터 없음 → 모바일도 가벼움. */
const SVGNS = 'http://www.w3.org/2000/svg';
/** 중점 변위로 들쭉날쭉한 번개 경로 (좌표 0~100) */
function boltPath(a, b, depth, amt) {
  let pts = [a, b];
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
      const off = (Math.random() - 0.5) * amt * len;
      next.push([(p[0] + q[0]) / 2 - (dy / len) * off, (p[1] + q[1]) / 2 + (dx / len) * off], q);
    }
    pts = next;
  }
  return pts;
}
const ptsAttr = pts => pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
/** 번개 1프레임 = 본줄기 + 가지. 글로·중간·심 3겹 폴리라인 */
function boltFrame(cls, paths) {
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', cls);
  for (const layer of ['kfx-zap-glow', 'kfx-zap-mid', 'kfx-zap-core']) {
    for (const { pts, thin } of paths) {
      const pl = document.createElementNS(SVGNS, 'polyline');
      pl.setAttribute('points', ptsAttr(pts));
      pl.setAttribute('class', `${layer}${thin ? ' kfx-zap-thin' : ''}`);
      pl.setAttribute('vector-effect', 'non-scaling-stroke');
      g.appendChild(pl);
    }
  }
  return g;
}
/** 위에서 내리꽂는 번개 + 갈래 */
function strikePaths(mobile) {
  // SVG 좌표: 카드 = x 25~75, y 40~90 (svg 가 카드보다 위로 크게 덮음)
  const top = [35 + Math.random() * 30, -2], hit = [44 + Math.random() * 12, 62 + Math.random() * 8];
  const main = boltPath(top, hit, mobile ? 4 : 5, 0.32);
  const out = [{ pts: main }];
  const nb = mobile ? 2 : 4;
  for (let i = 0; i < nb; i++) {
    const from = main[Math.floor(main.length * (0.35 + Math.random() * 0.55))];
    const side = Math.random() > 0.5 ? 1 : -1;
    const to = [from[0] + side * (8 + Math.random() * 16), from[1] + 6 + Math.random() * 16];
    out.push({ pts: boltPath(from, to, 3, 0.4), thin: true });
  }
  // 착탄점에서 카드 아래쪽으로 퍼지는 짧은 방전
  for (let i = 0; i < (mobile ? 2 : 3); i++) {
    const to = [26 + Math.random() * 48, 78 + Math.random() * 12];
    out.push({ pts: boltPath(hit, to, 3, 0.45), thin: true });
  }
  return out;
}
/** 카드 몸통을 기어다니는 아크 (좌↔우) */
function crawlPaths(mobile) {
  const out = [];
  for (let i = 0; i < (mobile ? 2 : 3); i++) {
    const y1 = 44 + Math.random() * 42, y2 = 44 + Math.random() * 42;
    const l = [24 + Math.random() * 4, y1], rr = [72 + Math.random() * 4, y2];
    out.push({ pts: boltPath(i % 2 ? rr : l, i % 2 ? l : rr, 4, 0.38), thin: i > 0 });
  }
  return out;
}
function fillShock(wrap, src, r) {
  const mobile = lite();
  const card = src.cloneNode(true);
  card.classList.add('kfx-shock-card');
  const scorch = document.createElement('span');
  scorch.className = 'kfx-scorch';
  const over = document.createElement('span');
  over.className = 'kfx-overexpose';
  const char = document.createElement('span');
  char.className = 'kfx-char';
  card.append(over, char);
  const glow = document.createElement('span');
  glow.className = 'kfx-afterglow';
  const ring = document.createElement('span');
  ring.className = 'kfx-ring';
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'kfx-zap');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.append(boltFrame('kfx-zap-a', strikePaths(mobile)), boltFrame('kfx-zap-b', strikePaths(mobile)), boltFrame('kfx-zap-c', crawlPaths(mobile)), boltFrame('kfx-zap-d', crawlPaths(mobile)));
  wrap.append(scorch, glow, card, ring, svg);
  const n = mobile ? 10 : 18;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'kfx-spark';
    const a = (i / n) * 360 + (Math.random() - 0.5) * 30;
    s.style.setProperty('--a', `${a.toFixed(0)}deg`);
    s.style.setProperty('--d', `${Math.round(38 + Math.random() * 46)}px`);
    s.style.setProperty('--delay', `${(i % 2 ? 0.02 : 0.2 + Math.random() * 0.12).toFixed(2)}s`);
    wrap.appendChild(s);
  }
  // 화면 전체 섬광: 동시에 여러 장이 죽어도 1개만
  const h = host();
  if (!h.querySelector('.kfx-screenflash')) {
    const f = document.createElement('div');
    f.className = 'kfx-screenflash';
    f.style.setProperty('--x', `${Math.round(r.left + r.width / 2)}px`);
    f.style.setProperty('--y', `${Math.round(r.top + r.height / 2)}px`);
    h.appendChild(f);
    setTimeout(() => f.remove(), 520);
  }
  // 필드 흔들림 (translate 만 · 슬래시 흔들림과 같은 방식)
  const root = document.querySelector('main') || document.body;
  root.classList.remove('kfx-quake'); void root.offsetWidth; root.classList.add('kfx-quake');
  setTimeout(() => root.classList.remove('kfx-quake'), 460);
}

/**
 * 카드 DOM을 #fx-host 에 복제해 처치 연출을 바로 시작 (이후 render 로 원본이 사라져도 유지).
 * @returns 연출 시간(ms)
 */
export function queueKillFx(el, kind, { playSe, reduced = false } = {}) {
  if (!el || !kind || !KILL_FX_MS[kind]) return 0;
  if (overlayCount >= MAX_OVERLAYS) return 0;
  const src = sourceEl(el);
  const r = src.getBoundingClientRect();
  if (!r.width || !r.height) return 0;

  const ms = reduced ? 160 : KILL_FX_MS[kind];
  const wrap = document.createElement('div');
  wrap.className = `kfx kfx-${kind}${reduced ? ' kfx-reduced' : ''}`;
  wrap.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;

  if (reduced) {
    const card = src.cloneNode(true);
    card.classList.add('kfx-fade');
    wrap.appendChild(card);
  } else if (kind === 'slash') {
    const a = src.cloneNode(true), b = src.cloneNode(true);
    a.classList.add('kfx-half', 'kfx-half-a');
    b.classList.add('kfx-half', 'kfx-half-b');
    const gleam = document.createElement('span');
    gleam.className = 'kfx-gleam';
    wrap.append(a, b, gleam);
  } else if (kind === 'shatter') {
    fillShatter(wrap, src);
  } else if (kind === 'freeze') {
    const card = src.cloneNode(true);
    card.classList.add('kfx-frost-card');
    const frost = document.createElement('span');
    frost.className = 'kfx-frost';
    wrap.append(card, frost);
    fillGlass(wrap, src);
  } else if (kind === 'burn') {
    const card = src.cloneNode(true);
    card.classList.add('kfx-burn-card');
    const edge = document.createElement('span');
    edge.className = 'kfx-burn-edge';
    wrap.append(card, edge);
    addParticles(wrap, 'kfx-ember', 10, { angle0: -Math.PI * 0.85, spread: Math.PI * 0.7, dist0: 8, distStep: 10, dy0: -18, dyStep: -8, delay0: 0.05, delayStep: 0.04 });
    addParticles(wrap, 'kfx-ash', 8, { angle0: 0.2, spread: Math.PI, dist0: 6, distStep: 8, dy0: 16, dyStep: 7, delay0: 0.25, delayStep: 0.05 });
  } else if (kind === 'shock') {
    fillShock(wrap, src, r);
  } else if (kind === 'poison' || kind === 'bubble') {
    const card = src.cloneNode(true);
    card.classList.add(kind === 'poison' ? 'kfx-poison-card' : 'kfx-bubble-card');
    const goo = document.createElement('span'); goo.className = 'kfx-goo ' + kind;
    wrap.append(card, goo);
    if (kind === 'bubble') for (let i = 0, n = r.width < 120 ? 9 : 14; i < n; i++) { const b = document.createElement('i'); b.className = 'kfx-bub';
      b.style.setProperty('--x', Math.round(8 + Math.random() * 84) + '%'); b.style.setProperty('--y', Math.round(20 + Math.random() * 70) + '%');
      b.style.setProperty('--s', Math.round(6 + Math.random() * 12) + 'px'); b.style.setProperty('--delay', (Math.random() * 0.6).toFixed(2) + 's'); wrap.appendChild(b); }
    else addParticles(wrap, 'kfx-drop', 7, { angle0: Math.PI * 0.35, spread: Math.PI * 0.3, dist0: 6, distStep: 8, dy0: 26, dyStep: 9, delay0: 0.35, delayStep: 0.06 });
  } else if (kind === 'pistol' || kind === 'shotgun') {
    const card = src.cloneNode(true);
    card.classList.add(kind === 'pistol' ? 'kfx-pistol-card' : 'kfx-shotgun-card');
    wrap.appendChild(card);
    const n = kind === 'pistol' ? 1 : 9;
    for (let i = 0; i < n; i++) { const h = document.createElement('i'); h.className = 'kfx-hole' + (n > 1 ? ' small' : '');
      h.style.setProperty('--x', Math.round(n > 1 ? 22 + Math.random() * 56 : 40 + Math.random() * 20) + '%'); h.style.setProperty('--y', Math.round(n > 1 ? 22 + Math.random() * 50 : 30 + Math.random() * 16) + '%');
      h.style.setProperty('--delay', (n > 1 ? Math.random() * 0.08 : 0).toFixed(2) + 's'); card.appendChild(h); }
    const fl = document.createElement('span'); fl.className = 'kfx-muzzle'; wrap.appendChild(fl);
    if (kind === 'shotgun') addParticles(wrap, 'kfx-smoke', 7, { angle0: -Math.PI * 0.8, spread: Math.PI * 0.6, dist0: 6, distStep: 8, dy0: -30, dyStep: -8, delay0: 0.35, delayStep: 0.07 });
  } else if (kind === 'explode') {
    const card = src.cloneNode(true);
    card.classList.add('kfx-explode-card');
    const boom = document.createElement('span'); boom.className = 'kfx-boom';
    wrap.append(card, boom);
    addParticles(wrap, 'kfx-ember kfx-debris', 12, { angle0: 0, spread: Math.PI * 2, dist0: 30, distStep: 18, dy0: -10, dyStep: -6, delay0: 0.05, delayStep: 0.015 });
    addParticles(wrap, 'kfx-smoke', 6, { angle0: -Math.PI * 0.9, spread: Math.PI * 0.8, dist0: 8, distStep: 10, dy0: -24, dyStep: -10, delay0: 0.45, delayStep: 0.06 });
    const root = document.querySelector('main') || document.body;
    root.classList.remove('kfx-quake'); void root.offsetWidth; root.classList.add('kfx-quake');
    setTimeout(() => root.classList.remove('kfx-quake'), 460);
  }

  el.classList.add('kfx-hide');
  host().appendChild(wrap);
  overlayCount++;
  queuedWait = Math.max(queuedWait, ms);
  if (!reduced) {
    const code = KILL_FX_SE[kind];
    try { playSe?.(code); } catch {}
  }
  setTimeout(() => { wrap.remove(); overlayCount = Math.max(0, overlayCount - 1); }, ms + 40);
  return ms;
}

const VRKillFx = { map: KILL_FX, skill: KILL_FX_SKILL, se: KILL_FX_SE, ms: KILL_FX_MS, beginSkillKill, endSkillKill, skillKillKind, queueKillFx, killFxWaitMs, takeKillFxWait };
try { globalThis.VRKillFx = VRKillFx; } catch {}
export default VRKillFx;
