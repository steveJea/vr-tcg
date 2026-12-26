// ===== 조직 토벌 「균열 토벌」 화면 =====
// 서버: security_phase4_raid_guildwar.sql + guildbattle-verify-v4. 공식 피해·보상은 서버 재생만.
// 그림: img/ui/guild/raid_banner.webp · raid_bg.webp · raid_icon.webp · raid_diff_<normal|hard|abyss>.webp (없으면 이모지). 보스는 카드 그림(IMG)
import { startVerified,finishVerified,forfeitVerified,recoverVerified,sweepVerified,recoverSweepVerified,noteProgress,inspectPending,settlePending } from './guildbattle-session.js';
import { snapCard } from './pvp-core.js';
import { runRaid, manualRaid, hitCap, tickCap, RAID_DIFF, RAID_BOSSES, RAID_TURNS } from './raid-core.js';
import { modeToggle, bindMode, battleMode, playManual } from './manual-ui.js';

const IMG = '/img/bt_img/';
const UI = 'img/ui/guild/';
const DECK_KEY = 'vrRaidDeck';
const card = id => window.TCG?.cardById?.(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => Number(v || 0).toLocaleString('ko-KR');
const big = v => { v = Number(v || 0); return v >= 1e8 ? `${(v / 1e8).toFixed(1)}억` : v >= 1e4 ? `${(v / 1e4).toFixed(v >= 1e6 ? 0 : 1)}만` : n(v); };
const gi = (n, e, c = '') => `<img class="gi ${c}" src="img/ui/guild/${n}.webp" alt="${e}" draggable="false" onerror="this.replaceWith(this.alt)">`;
const RW = { loyalty: gi('cur_loyalty', '🩸'), gold: gi('cur_gold', '🪙'), gem: gi('cur_gem', '🔮'), tickets: gi('cur_ticket', '🎟️') };
const rwTxt = rw => Object.entries(rw || {}).filter(([k, v]) => RW[k] && v).map(([k, v]) => `<span>${RW[k]}${n(v)}</span>`).join('');
const DIFF_IC = { normal: gi('diff_normal', '🟢'), hard: gi('diff_hard', '🟠'), abyss: gi('diff_abyss', '🟣') };
const ATTR = { CHARGE: '돌격', DEFENSE: '방어', CRUSH: '분쇄', SUPPORT: '지원', DISTURB: '교란', FASCINATION: '매혹' };
const ERR = { 'reward verification pending': '지급 보류', 'not in guild': '조직에 들어가야 해요', 'no attempts': '오늘 토벌 횟수를 다 썼어요', 'fight first': '오늘 한 번 직접 싸워야 소탕할 수 있어요', 'raid ended': '이번 주 토벌이 끝났어요 (일 22시 정산)',
  'card not owned': '덱 카드를 다시 골라 주세요', 'duplicate card': '같은 카드는 한 장만', 'deck size': '덱은 1~5장', 'too fast': '잠시 후 다시', 'battle expired': '시간이 지나 무효가 됐어요',
  'guild level': '조직 레벨이 부족해요', 'raid started': '이번 주 토벌이 이미 시작됐어요', 'not allowed': '보스·간부만 바꿀 수 있어요', 'nothing to claim': '받을 보상이 없어요', 'login required': '로그인이 필요해요' };
const errText = e => { const m = String(e?.message || e).replaceAll('인재', '카드'); const k = Object.keys(ERR).find(x => m.includes(x)); return k ? ERR[k] : m.slice(0, 60); };
async function rpc(name, args) {
  const m = window.__RAID_MOCK; if (m) return m(name, args);
  const c = window.VRCloud, sb = c?.sb; if (!sb || !c?.user) throw new Error('login required');
  const { data, error } = await sb.rpc(name, args); if (error) throw new Error(error.message); return data;
}
function toast(t) { const el = document.createElement('div'); el.className = 'gd-toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2400); }
function pop(html, cls = '') {
  const m = document.createElement('div'); m.className = 'gd-pop rd-pop';
  m.innerHTML = `<div class="gd-pop-panel ${cls}"><button class="gd-x" data-x aria-label="닫기">${gi('ic_close', '✕')}</button>${html}</div>`;
  m.addEventListener('click', e => { if ((e.target === m && !m.classList.contains('vr-in-page')) || e.target.closest('[data-x]')) m.remove(); });
  document.body.appendChild(m); return m;
}
const bossImg = (b, cls = '') => { const meta = RAID_BOSSES.find(x => x.name === b?.name); return b?.id ? `<img class="${cls}" src="${IMG}${b.id}.webp" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'rd-bfb',textContent:'${meta?.icon || '👹'}'}))">` : `<span class="rd-bfb">${meta?.icon || gi('raid_boss_fb', '👹', 'big')}</span>`; };
const diffIc = d => `<span class="rd-diff"><img src="${UI}raid_diff_${d}.webp" alt="" onerror="this.remove()"><i>${DIFF_IC[d]}</i>${RAID_DIFF[d].label}</span>`;

// ---- 덱: 고른 스토리 덱 · 없으면 전투력 상위 5장 (같은 카드 1장) ----
let sum = null;
async function decks() {
  if (window.__RAID_MOCK_DECKS) return window.__RAID_MOCK_DECKS;
  sum = await window.VRStory?.summary?.(); if (!sum?.ok) return [];
  const byUid = new Map(sum.owned.map(o => [o.uid, o]));
  const uniq = uids => { const seen = new Set(); return uids.map(u => byUid.get(u)).filter(o => o && !seen.has(o.id) && seen.add(o.id)).slice(0, 5); };
  const top = uniq(sum.owned.slice().sort((a, b) => b.power - a.power).map(o => o.uid));
  return [{ key: 'top', name: '전투력 상위', cards: top }, ...sum.decks.map((d, i) => ({ key: 'd' + i, name: d.name, cards: uniq(d.uids) })).filter(d => d.cards.length)];
}
const pickDeck = list => list.find(d => d.key === localStorage.getItem(DECK_KEY)) || list[0];
const thumbs = cards => cards.map(o => `<span class="rd-th"><img src="${cardThumb(o.id)}" alt="" loading="lazy" onerror="this.remove()"><small>Lv.${o.level}</small>${window.VRStory?.skBadge?.(o.id, 'sm') || ''}</span>`).join('');

let S = null, M = null, DL = [];
export async function open() {
    if (window.VRUnlocks && !window.VRUnlocks.guard('raid')) return;
  M?.remove();
  M = pop('<div class="gd-loading">…</div>', 'wide rd'); window.VRSound?.scope?.(M, window.VR_BGM?.raid);
  window.VRPages?.host?.('raid', '🐉 균열 토벌', M);   // 페이지 시스템 (실패하면 예전 팝업)
  try { [S, DL] = await Promise.all([rpc('raid_status'), decks()]); } catch (e) { toast(errText(e)); M.remove(); return; }
  paint();
  try { const r=await recoverRaid();if(r){S=await rpc('raid_status');paint();result(r);}const sw=await recoverSweepVerified(rpc);if(sw){S=await rpc('raid_status');paint();result(sw.result);} } catch(e){ if (e?.code !== 'account-changed') toast(errText(e)); }
}
function paint() {
  if (!M?.isConnected) return;
  const s = S, b = s.boss, pct = Math.max(0, Math.min(100, s.hp_left / s.hp_max * 100)), dk = pickDeck(DL);
  const left = Math.max(0, Math.ceil((new Date(s.ends_at) - Date.now()) / 36e5));
  M.querySelector('.gd-pop-panel').innerHTML = `<button class="gd-x" data-x aria-label="닫기">${gi('ic_close', '✕')}</button>
    <div class="rd-hero"><img class="rd-bg" src="${UI}raid_banner.webp" alt="" onerror="this.remove()">${bossImg(b, 'rd-boss')}
      <div class="rd-hero-t"><small>${s.stage}단계</small><b>${esc(b.name)}</b><span class="rd-weak">약점 ${ATTR[b.weak] || b.weak}</span></div>
      <button class="rd-dbtn" data-diff ${s.can_set_diff ? '' : 'disabled'}>${diffIc(s.difficulty)}</button>
      <span class="rd-time">${s.ended ? '정산 중' : left > 24 ? `${Math.floor(left / 24)}일 남음` : `${left}시간 남음`}</span></div>
    <div class="rd-hp"><i style="width:${pct}%"></i><span>${big(s.hp_left)} / ${big(s.hp_max)}</span></div>
    <div class="rd-next">다음: ${esc(s.next_boss.name)} · 이번 주 누적 ${big(s.total_damage)}</div>
    <button class="rd-deck" data-deck>${dk ? `<b>${dk.key === 'top' ? (window.VRIcon?.icon('power', { alt: '전투력' }) || '⚡') + ' ' : ''}${esc(dk.name)}</b><span class="rd-ths">${thumbs(dk.cards)}</span>` : '<b>덱 없음</b>'}<em>바꾸기 ›</em></button>
    <div class="rd-mode">${modeToggle()}</div>
    <div class="rd-acts"><button class="gd-big rd-go" data-go ${s.attempts_left && !s.ended && dk ? '' : 'disabled'}>${gi('role_officer', '⚔️')} 토벌 <small>${s.attempts_left}/3</small></button>
      <button class="rd-sw" data-sweep ${s.can_sweep && s.attempts_left && !s.ended ? '' : 'disabled'}>${gi('ic_sweep', '⏩')} 소탕<small>${s.can_sweep ? big(s.sweep_damage) : '직접 1회 후'}</small></button></div>
    <button class="rd-claim ${s.claimable ? 'on' : ''}" data-claim ${s.claimable ? '' : 'disabled'}>${gi('ic_gift', '🎁')} 보상 받기${s.claimable ? ` <i>${s.claimable}</i>` : ''}</button>
    <div class="rd-h">처치 단계 <button class="rd-info" data-info>보상표 ⓘ</button></div>
    <div class="rd-stages">${s.stages.map(x => `<span class="${x.cleared ? (x.claimed ? 'done' : 'ready') : 'cur'}">${bossImg(x.boss)}<b>${x.stage}</b>${x.cleared ? (x.claimed ? gi('ic_check', '✔') : gi('ic_gift', '🎁')) : ''}</span>`).join('')}</div>
    <div class="rd-h">이번 주 피해 순위</div>
    <div class="rd-rk">${s.ranking.length ? s.ranking.map((x, i) => `<div class="${x.me ? 'me' : ''}"><b>${[gi('rank_1', '🥇'), gi('rank_2', '🥈'), gi('rank_3', '🥉')][i] || i + 1}</b><span>${esc(x.name)}</span><small>${x.attempts}회</small><em>${big(x.damage)}</em></div>`).join('') : '<div class="rd-empty">ℹ️ 순위 없음</div>'}</div>`;
  const q = sel => M.querySelector(sel);
  q('[data-go]').onclick = fight; bindMode(M);
  q('[data-sweep]').onclick = sweep;
  q('[data-claim]').onclick = claim;
  q('[data-deck]').onclick = deckPop;
  q('[data-info]').onclick = infoPop;
  q('[data-diff]').onclick = diffPop;
}
function deckPop() {
  const m = pop(`<div class="rd-pt">덱 고르기</div>${DL.map(d => `<button class="rd-dk ${pickDeck(DL)?.key === d.key ? 'on' : ''}" data-k="${d.key}"><b>${d.key === 'top' ? (window.VRIcon?.icon('power', { alt: '전투력' }) || '⚡') + ' ' : ''}${esc(d.name)}</b><span class="rd-ths">${thumbs(d.cards)}</span></button>`).join('') || '<div class="rd-empty">스토리 카드가 필요해요</div>'}`);
  m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { localStorage.setItem(DECK_KEY, b.dataset.k); m.remove(); paint(); });
}
function infoPop() {
  const s = S, mult = s.diff_mult[s.difficulty];
  pop(`<div class="rd-pt">보상표 <small>${diffIc(s.difficulty)}</small></div>
    <table class="rd-tb"><tr><th>주간 순위</th><td>${s.rank_rewards.map(r => `<div><b>${r.from === r.to ? `${r.from}위` : `${r.from}~${r.to}위`}</b> ${rwTxt(r.reward)}</div>`).join('')}</td></tr>
    <tr><th>조직원 전원</th><td>${rwTxt(s.member_reward)} <small>(순위 보상에 더해서)</small></td></tr>
    <tr><th>단계 처치<br><small>전원 · ×${mult}</small></th><td><div>매 단계 ${rwTxt({ loyalty: Math.round(20 * mult), gold: Math.round(2000 * mult), gem: Math.round(30 * mult) })}</div><div>3·6·9…단계 ${gi('cur_gem', '🔮')}+${Math.round(150 * mult)}</div><div>5·10…단계 ${gi('cur_ticket', '🎟️')}1</div></td></tr>
    <tr><th>1회 토벌</th><td>${gi('cur_loyalty', '🩸')}5 · ${gi('cur_gold', '🪙')}200~2,000</td></tr></table>`);
}
function diffPop() {
  const s = S;
  const m = pop(`<div class="rd-pt">난이도</div>${Object.keys(RAID_DIFF).map(d => { const lock = s.guild_level < s.diff_level[d];
    return `<button class="rd-dk ${s.difficulty === d ? 'on' : ''}" data-d="${d}" ${lock ? 'disabled' : ''}>${diffIc(d)}<span>보상 ×${s.diff_mult[d]}</span>${lock ? `<small>${gi('ic_lock', '🔒')} 조직 Lv.${s.diff_level[d]}</small>` : ''}</button>`; }).join('')}`);
  m.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { try { S = await rpc('raid_set_difficulty', { p_diff: b.dataset.d }); m.remove(); paint(); } catch (e) { toast(errText(e)); } });
}
async function claim(e) {
  e.currentTarget.disabled = true;
  try { S = await rpc('raid_claim'); const g = S.got || {}; toast(`받음 ${rwTxt(g).replace(/<img[^>]*alt="([^"]*)"[^>]*>/g, '$1').replace(/<[^>]+>/g, ' ')}${g.rank ? ` · ${g.rank}위` : ''}`); window.VRPlayer?.wallet?.(true); window.VRGem?.status?.(true); window.VRGear?.showDrops?.(); window.dispatchEvent(new Event('vr:guild')); }
  catch (er) { toast(errText(er)); }
  paint();
}
async function sweep(e) {
  e.currentTarget.disabled = true;
  try { const r=await sweepVerified(rpc); S=await rpc('raid_status');result(r.result); } catch (er) { toast(errText(er)); }
  paint();
}
async function fight(e) {
  const dk = pickDeck(DL); if (!dk) return;
  e.currentTarget.disabled = true;
  let st; try { st = await startVerified('raid', { uids: dk.cards.map(o => o.uid) }, window.TCG?.viewBattle || battleMode()==='manual' ? 'actions' : 'auto'); } catch (er) { toast(errText(er)); paint(); return; }
  const deck = st.deck.map(o => snapCard(o, card, 'raid')).filter(Boolean), log = [], t0 = Date.now();
  let res, actions=null;
  const V = window.TCG?.viewBattle;
  if (V) {   // 실제 조작 의도만 전송; AUTO↔PLAY 전환도 구체 행동으로 기록
    const manual = battleMode() === 'manual', ses = manualRaid(deck, st.stage, st.difficulty, st.seed, card, log, { view: true });
    const feed = manual ? ses : { events: ses.events, next: inp => { let x = ses.next(inp); while (!x.done && x.value.ask) x = ses.next({ k: 'auto' }); return x; } };
    const started = st.started_at ? new Date(st.started_at).getTime() : t0;
    M?.style && (M.style.display = 'none');
    const saver = setInterval(() => { try { noteProgress('raid', st, { acts: ses.acts.slice(), done: false }); } catch {} }, 1000);
    const onHide = () => { try { noteProgress('raid', st, { acts: ses.acts.slice(), done: false }); } catch {} };
    addEventListener('pagehide', onHide);
    try {
      res = await V({ session: feed, aiName: st.boss.name, manual, maxTurns: RAID_TURNS * 2, music: window.VR_BGM?.raid, bg: 'raid', title: `🐉 균열 토벌 · ${st.stage}단계 ${st.boss.name}`,
        raid: { stage: st.stage, bossId: st.boss.id, bossName: st.boss.name, hpLeft: +S?.hp_left || 0, hpMax: +S?.hp_max || 0, cap: hitCap(st.stage), tick: tickCap(st.stage), weakLabel: ATTR[st.boss.weak] || st.boss.weak || '', deadline: new Date(st.expires_at).getTime() || started + 20 * 60000 } });
      if (res?.abandon) { if (!res.accountChanged) { try { const r = await forfeitVerified('raid', st); S = await rpc('raid_status'); result(r); } catch (er) { toast(errText(er)); } } paint(); return; }
    } finally { clearInterval(saver); removeEventListener('pagehide', onHide); if (M?.style) M.style.display = ''; }
    actions=ses.acts;
    noteProgress('raid', st, { acts: ses.acts.slice(), done: !res?.abandon });
  } else if (battleMode() === 'manual') {   // 수동: 같은 seed·스냅샷으로 내가 조작. 행동 기록을 서버에 남겨 tools/raid_verify.mjs 로 재생 검증
    const ses = manualRaid(deck, st.stage, st.difficulty, st.seed, card, log);
    res = await playManual({ session: ses, rec: log, title: `${st.boss.name} · ${st.stage}단계`, maxTurns: RAID_TURNS, raid: true });
    actions=ses.acts;
    noteProgress('raid', st, { acts: ses.acts.slice(), done: true });
  } else {
    res = runRaid(deck, st.stage, st.difficulty, st.seed, card, log);
    noteProgress('raid', st, { acts: null, done: true });
    await playback(st, res, log, t0);
  }
  try { const r=await finishVerified('raid',st,actions);S=await rpc('raid_status');result(r); } catch(er){toast('결과 미정산 · '+errText(er));}
  paint();
}
function result(r) {
  if (r?.cleared && !r.expired) window.VRAnnouncer?.play?.('raid_clear');
  if (!r) return;
  window.VRPlayer?.wallet?.(true);
  pop(`<div class="rd-res"><small>${r.expired?'무효':'입힌 피해'}</small><b>${n(r.damage)}</b>${r.cleared ? `<div class="rd-clr">${gi('fx_destroy', '💥')} ${r.cleared}단계 처치!</div>` : ''}<div class="rd-got">${rwTxt(r.got)}</div></div><button class="gd-big" data-x>확인</button>`, 'rd-r');
  window.VRGear?.showDrops?.();   // 장비 PR4: 토벌 드롭
}
// ---- 전투 재생 (계산된 기록 그대로 · SKIP) ----
function playback(st, res, log, t0) {
  return new Promise(done => {
    let stop = false, timer = 0, i = 0;
    const m = pop('', 'wide rd-pb');
    const end = () => { if (stop) return; stop = true; clearTimeout(timer); const wait = Math.max(0, 3200 - (Date.now() - t0)); setTimeout(() => { m.remove(); done(); }, wait); };
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) end(); }, true);
    const ros = log.roster?.A || [];
    m.querySelector('.gd-pop-panel').innerHTML = `<div class="rd-pb-top"><span>${esc(st.boss.name)} · ${st.stage}단계</span><small class="rd-pb-t">T1/${RAID_TURNS}</small><button class="rd-skip" data-skip>SKIP ${gi('ic_skip', '⏭')}</button></div>
      <div class="rd-pb-boss"><img class="rd-bg" src="${UI}raid_bg.webp" alt="" onerror="this.remove()">${bossImg(st.boss, 'rd-boss')}<div class="rd-pb-fx"></div></div>
      <div class="rd-pb-dmg">0</div>
      <div class="rd-pb-me">${ros.map(r => `<div class="rd-pb-u" data-uid="${r.uid}"><img src="${cardThumb(r.id)}" alt=""><i><b></b></i></div>`).join('')}</div>`;
    m.querySelector('[data-skip]').onclick = e => { e.stopPropagation(); i = log.length; m.querySelector('.rd-pb-dmg').textContent = n(res.damage); end(); };
    const U = uid => m.querySelector(`.rd-pb-u[data-uid="${uid}"]`);
    const tick = () => {
      if (stop) return;
      if (i >= log.length) { m.querySelector('.rd-pb-dmg').textContent = n(res.damage); return end(); }
      const f = log[i++]; m.querySelectorAll('.act').forEach(x => x.classList.remove('act'));
      if (f.k === 'turn') m.querySelector('.rd-pb-t').textContent = `T${f.t}/${RAID_TURNS}`;
      if (f.side === 'A' && f.u != null) U(f.u)?.classList.add('act');
      const fx = m.querySelector('.rd-pb-fx');
      if (f.d) { fx.textContent = `-${n(f.d)}`; fx.className = 'rd-pb-fx hit'; void fx.offsetWidth; fx.className = 'rd-pb-fx hit go'; }
      if (f.s && f.side === 'A') fx.textContent = `${gi('fx_skill', '✨')} ${f.s}${f.d ? ` -${n(f.d)}` : ''}`;
      m.querySelector('.rd-pb-dmg').textContent = n(f.dmg);
      ros.forEach(r => { const el = U(r.uid); if (!el) return; const hp = f.A?.[r.uid] ?? 0; el.querySelector('b').style.width = `${Math.max(0, Math.min(100, hp / r.max * 100))}%`; el.classList.toggle('dead', hp <= 0); });
      timer = setTimeout(tick, f.k === 'turn' ? 160 : 300);
    };
    tick();
  });
}

// 끝내지 못한 토벌 판 복구: 예전에는 토벌 화면을 다시 열면 진행 중이던 판을 포기로 마감해 「무효 0」이 떴다.
// 이제는 저장된 행동 기록을 이어서 자동(AUTO)으로 끝까지 진행한 뒤 그 기록을 서버에 보내 정상 정산한다.
// 서버가 같은 seed·스냅샷으로 다시 계산하므로 피해는 서버 값만 반영된다. 20분이 지났으면 서버 규칙대로 무효.
function completeActs(st, saved) {
  const deck = st.deck.map(o => snapCard(o, card, 'raid')).filter(Boolean);
  if (deck.length !== st.deck.length) throw Error('deck changed');
  if (st.control !== 'actions') return null;
  const ses = manualRaid(deck, st.stage, st.difficulty, st.seed, card, [], { view: true });
  const pre = Array.isArray(saved) ? saved.slice() : [];
  let x = ses.next(), guard = 0;
  while (!x.done && guard++ < 20000) {
    if (x.value?.ask) x = ses.next(pre.length ? pre.shift() : { k: 'auto' });
    else x = ses.next();
  }
  if (!x.done || pre.length) throw Error('cannot complete');
  return ses.acts;
}
async function recoverRaid() {
  const p = await inspectPending('raid');
  if (!p) return null;
  if ('settled' in p) return p.settled;
  const st = p.active, prog = p.progress;
  let actions;
  try {
    if (st.control !== 'actions') actions = null;
    else if (prog?.done && Array.isArray(prog.acts)) actions = prog.acts;
    else actions = completeActs(st, prog?.acts);
  } catch (e) { return recoverVerified('raid'); }
  return settlePending('raid', st, actions);
}
// 조직 홈 토벌 점: 받을 보상이 있거나, 이번 주 토벌 중이고 오늘 횟수가 남았을 때만
const dot = () => rpc('raid_status').then(s => !!s && (+s.claimable > 0 || (+s.attempts_left > 0 && !s.ended))).catch(() => false);
window.VRRaid = { open, dot, claimable: () => rpc('raid_claimable').catch(() => 0) };
