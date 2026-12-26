// ===== 실시간 PvP 덱 편성: 같은 카드 중복 제거 도우미 (순수 함수, 테스트 가능) =====
// 같은 카드(정규화한 카드 ID 기준)를 여러 장 보유할 수 있어서(합성 재료), 실시간 덱 편성에서는
// 카드 ID 하나당 "가장 좋은 1장"만 보여 주고 덱에도 1장만 들어가게 합니다.
// 기준: 레벨 높은 장 → 같으면 EX(합성) 높은 장 → EX 보너스 → 전투력 → 리더 장.

export function canonCardId(id, aliasFn) {
  const s = String(id ?? '');
  const fn = aliasFn || (typeof globalThis !== 'undefined' && typeof globalThis.cardIdNew === 'function' ? globalThis.cardIdNew : null);
  if (!fn) return s;
  try { const n = fn(s); return n == null ? s : String(n); } catch { return s; }
}

const lv = o => Math.max(1, Number(o?.level) | 0 || 1);
const num = v => Number(v) || 0;

// a 가 b 보다 더 좋은 장이면 양수
export function compareCopy(a, b) {
  return (lv(a) - lv(b))
    || (num(a?.ex) - num(b?.ex))
    || (num(a?.exb) - num(b?.exb))
    || (num(a?.power) - num(b?.power))
    || ((a?.leader === true) - (b?.leader === true));
}

// 보유 목록에서 카드 ID 당 가장 좋은 1장만 (원래 등장 순서 유지)
export function dedupeOwned(owned, aliasFn) {
  const best = new Map();
  for (const o of Array.isArray(owned) ? owned : []) {
    if (!o || o.id == null) continue;
    const key = canonCardId(o.id, aliasFn);
    const prev = best.get(key);
    if (!prev || compareCopy(o, prev) > 0) best.set(key, o);
  }
  return [...best.values()];
}

// 덱 uid 목록 정리: 없는 uid 제거, 같은 카드가 여러 번 있으면 1번만.
// 덱에 든 장이 같은 카드의 더 좋은 장이 아니면 가장 좋은 장(uid)으로 바꿉니다.
export function dedupeDeckUids(uids, owned, aliasFn) {
  const list = Array.isArray(owned) ? owned : [];
  const byUid = new Map(list.map(o => [o?.uid, o]));
  const bestById = new Map(dedupeOwned(list, aliasFn).map(o => [canonCardId(o.id, aliasFn), o]));
  const out = [];
  const seen = new Set();
  for (const u of Array.isArray(uids) ? uids : []) {
    const o = byUid.get(u);
    if (!o) continue;
    const key = canonCardId(o.id, aliasFn);
    if (seen.has(key)) continue;
    seen.add(key);
    const best = bestById.get(key);
    out.push(best && compareCopy(best, o) > 0 ? best.uid : o.uid);
  }
  return out;
}

// 덱(uid 목록)에 이미 같은 카드가 들어 있는지
export function deckHasCard(uids, owned, cardId, aliasFn) {
  const byUid = new Map((Array.isArray(owned) ? owned : []).map(o => [o?.uid, o]));
  const key = canonCardId(cardId, aliasFn);
  return (Array.isArray(uids) ? [...uids] : []).some(u => {
    const o = byUid.get(u);
    return o && canonCardId(o.id, aliasFn) === key;
  });
}
