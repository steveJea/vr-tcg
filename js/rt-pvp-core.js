// 2인 실시간 PvP(아케이드 규칙 + 보유 카드 덱) 결정론적 엔진 (브라우저·노드 공용)
import {
  RULES, GRADES, makeUnit, GUARD_GRADES, GUARD_SWAP_TURNS, guardOf,
  canSummon, canRecall, canSacrifice, sacrifice, canAction, doAction,
  canEquip, equip, canTarget, resolveAttack, refillMana, clearBuff,
  endTurnXp, judgeTimeout, swapField,
} from './rules.js';
import {
  initPlayers, placeUnit, turnStart, turnEnd, useSkill, skillState,
  refreshAll, TURN, setSpare, setEmitter, getEmitter, setRng,
} from './skills.js';
import { rngOf } from './pvp-core.js';

const VALID_KEYS = {
  summon: ['k', 'id'],
  guard: ['k', 'id'],
  swap: ['k', 'g', 'f'],
  move: ['k', 'i', 't'],
  atk: ['k', 'i', 't'],
  skill: ['k', 'i', 's'],
  action: ['k', 'name'],
  equip: ['k', 'i', 'item'],
  recall: ['k', 'i'],
  sacrifice: ['k', 'i'],
  end: ['k'],
};

const exact = (o, ks) => o && typeof o === 'object' && !Array.isArray(o)
  && Object.keys(o).sort().join(',') === ks.sort().join(',');

export function checkRtAction(a) {
  if (!exact(a, VALID_KEYS[a?.k] || [])) throw Error('invalid rt-pvp action');
  for (const k of ['i', 'g', 'f', 't']) {
    if (k in a && (!Number.isInteger(a[k]) || a[k] < (k === 't' ? -1 : 0) || a[k] > 20)) {
      throw Error('invalid rt-pvp index');
    }
  }
  for (const k of ['id', 's', 'name', 'item']) {
    if (k in a && (typeof a[k] !== 'string' || !a[k].length || a[k].length > 100)) {
      throw Error('invalid rt-pvp action');
    }
  }
  return a;
}

function shuffleCards(cards, r) {
  const a = cards.map(c => ({ ...c }));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createRtPvp({
  seed,
  firstSeat,
  mySeat,
  myName = '나',
  oppName = '상대',
  myDeck,
  oppDeck,
  maxTurns = 40,
}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw Error('invalid rt-pvp seed');
  if (firstSeat !== 0 && firstSeat !== 1) throw Error('invalid firstSeat');
  if (mySeat !== 0 && mySeat !== 1) throw Error('invalid mySeat');
  if (!Array.isArray(myDeck) || !myDeck.length || !Array.isArray(oppDeck) || !oppDeck.length) {
    throw Error('empty rt-pvp deck');
  }

  const r = rngOf(seed);
  const events = [];
  let s;
  let result = null;
  let nextWho;

  function scoped(fn) {
    const rand = Math.random;
    const em = getEmitter();
    const oldTurn = TURN.p;
    if (s) TURN.p = s[s.turn] || s[s.first];
    setSpare(null);
    Math.random = r;
    setRng(r);
    setEmitter(e => {
      events.push(e);
      if (e.type === 'dealt' && e.src?.owner === s?.me) {
        const k = String(e.src.card.id);
        const v = s.log.dmg.get(k) || { card: e.src.card, dmg: 0 };
        v.dmg += e.dmg;
        s.log.dmg.set(k, v);
        s.log.total += e.dmg;
      }
    });
    try { return fn(); }
    finally { Math.random = rand; setRng(rand); setEmitter(em); TURN.p = oldTurn; }
  }

  const deck0 = mySeat === 0 ? myDeck : oppDeck;
  const deck1 = mySeat === 0 ? oppDeck : myDeck;
  const name0 = mySeat === 0 ? myName : oppName;
  const name1 = mySeat === 0 ? oppName : myName;

  scoped(() => {
    setSpare(null);
    const makePlayer = (name, rawDeck, seat) => {
      const deck = shuffleCards(rawDeck, r);
      const openN = Math.min(RULES.OPENING_HAND, deck.length);
      return {
        name,
        hp: RULES.HERO_HP,
        maxHp: RULES.HERO_HP,
        deck,
        hand: deck.splice(0, openN),
        field: [],
        mana: 0,
        maxMana: 0,
        second: seat !== firstSeat,
        pool: [],
        clearFirst: false,
        limitedAids: false,
      };
    };
    // p0 항상 먼저, p1 항상 두 번째로 초기화해 양쪽 클라이언트 RNG 완벽 일치
    const p0 = makePlayer(name0, deck0, 0);
    const p1 = makePlayer(name1, deck1, 1);
    initPlayers(p0, p1, firstSeat === 0 ? p0 : p1);
    const first = firstSeat === mySeat ? 'me' : 'ai';
    s = {
      me: mySeat === 0 ? p0 : p1,
      ai: mySeat === 0 ? p1 : p0,
      first,
      turn: 'wait',
      turnNo: 0,
      totalTurns: 0,
      myTurns: 0,
      over: false,
      maxTurns: Math.min(Math.max(2, Number(maxTurns) || 40), 40),
      guardMode: true,
      limitedAids: false,
      mercBought: 0,
      mercHired: null,
      mercOffer: [],
      undo: null,
      log: { dmg: new Map(), total: 0, skills: 0, merc: null, played: new Set(), kills: {}, blocks: {} },
    };
    nextWho = first;
  });

  const other = who => (who === 'me' ? 'ai' : 'me');

  function finish(win, reason) {
    if (result) return;
    const rank = Object.fromEntries(GRADES.map((g, i) => [g, i]));
    const best = [...s.log.dmg.values()].sort((a, b) => b.dmg - a.dmg)[0]?.card
      || [...s.me.field.map(u => u.card), ...s.me.hand]
        .sort((a, b) => (rank[b.grade] || 0) - (rank[a.grade] || 0) || b.cost - a.cost)[0];
    const winnerSeat = win === null ? null : (win ? mySeat : 1 - mySeat);
    result = {
      result: win === null ? 'draw' : (win ? 'win' : 'lose'),
      winnerSeat,
      reason,
      turns: s.turnNo,
      totalTurns: s.totalTurns,
      damage: Math.floor(s.log.total),
      skills: s.log.skills,
      mvp_id: best ? String(best.id) : null,
      mvp_name: best?.name || null,
      myHp: Math.max(0, Math.round(s.me.hp)),
      oppHp: Math.max(0, Math.round(s.ai.hp)),
      hp0: Math.max(0, Math.round(mySeat === 0 ? s.me.hp : s.ai.hp)),
      hp1: Math.max(0, Math.round(mySeat === 1 ? s.me.hp : s.ai.hp)),
    };
    s.over = true;
  }

  function check(timeout = false) {
    if (s.ai.hp <= 0 || s.me.hp <= 0) {
      if (s.ai.hp <= 0 && s.me.hp <= 0) finish(null, 'ko');
      else finish(s.ai.hp <= 0, 'ko');
    } else if (timeout && s.totalTurns >= Math.min(s.maxTurns, 40)) {
      if (s.me.hp !== s.ai.hp) finish(s.me.hp > s.ai.hp, 'hp');
      else finish(null, 'draw');
    }
  }

  function begin(who) {
    if (result || who !== nextWho) throw Error('illegal rt-pvp turn');
    return scoped(() => {
      nextWho = null;
      s.turn = who;
      if (who === s.first) s.turnNo++;
      s.totalTurns++;
      if (who === 'me') s.myTurns++;
      const p = s[who];
      p.ownTurns = (p.ownTurns || 0) + 1;
      clearBuff(s[other(who)]);
      refillMana(p);
      if (p.deck.length) p.hand.push(p.deck.shift());
      p.field.forEach(u => { u.canAttack = true; });
      turnStart(p);
      check();
      return drain();
    });
  }

  function guardCheck(c, p) {
    return c && GUARD_GRADES.has(c.grade) && !guardOf(p) && p.mana >= c.cost;
  }

  function swapCheck(p, g, f) {
    return g?.guard && f && f !== g && !f.guard && p.field.includes(f)
      && f.hp > 0 && GUARD_GRADES.has(f.base.grade) && !f.st.para
      && (p.ownTurns || 0) - (g.guardAt || 0) >= GUARD_SWAP_TURNS;
  }

  function setGuard(u, p) {
    u.guard = u.boss = u.undying = true;
    u.guardAt = p.ownTurns || 0;
    u.hp = Math.max(1, u.hp);
  }

  function doOwnDeckShuffle(p) {
    const chk = canAction('shuffle', p);
    if (!chk.ok) return chk;
    if (!p.deck.length) return { ok: false, reason: '남은 덱 카드가 없어요' };
    p.mana -= chk.cost;
    p.used = { ...(p.used || {}), shuffle: true };
    const n = p.hand.length;
    p.deck.push(...p.hand.splice(0));
    for (let i = p.deck.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p.deck[i], p.deck[j]] = [p.deck[j], p.deck[i]];
    }
    p.hand.push(...p.deck.splice(0, Math.min(n, p.deck.length)));
    return { ok: true, n: p.hand.length };
  }

  function act(a, who = 'me') {
    checkRtAction(a);
    if (result || s.turn !== who) throw Error('illegal rt-pvp turn');
    return scoped(() => {
      const p = s[who];
      const f = s[other(who)];
      const u = p.field[a.i];
      const c = p.hand.find(x => String(x.id) === a.id);
      let out = { ok: true };
      const need = b => { if (!b) throw Error('illegal rt-pvp action'); };

      switch (a.k) {
        case 'summon':
        case 'guard': {
          need(c && p.hand.includes(c) && (a.k === 'guard' ? guardCheck(c, p) : canSummon(c, p, f).ok));
          p.mana -= c.cost;
          p.hand.splice(p.hand.indexOf(c), 1);
          const v = placeUnit(p, c, makeUnit, a.k === 'summon');
          if (a.k === 'guard') { setGuard(v, p); refreshAll(p); }
          out.u = v;
          break;
        }
        case 'swap': {
          const g = p.field[a.g];
          const v = p.field[a.f];
          need(swapCheck(p, g, v));
          [p.field[a.g], p.field[a.f]] = [v, g];
          g.guard = g.boss = g.undying = false;
          delete g.guardAt;
          setGuard(v, p);
          refreshAll(p);
          out.end = true;
          break;
        }
        case 'move':
          need(u && p.field[a.t] && swapField(p, u, p.field[a.t]));
          break;
        case 'atk': {
          const t = a.t === -1 ? null : f.field[a.t];
          need(u && u.canAttack && (a.t === -1 || t) && canTarget(p, f, t, u));
          out.hits = resolveAttack(p, f, u, t);
          u.canAttack = false;
          break;
        }
        case 'skill': {
          const sk = u?.sk.find(sk0 => sk0.name === a.s);
          need(u && sk && skillState(u, sk).ok);
          need(useSkill(u, sk).ok);
          if (who === 'me') s.log.skills++;
          break;
        }
        case 'action': {
          if (a.name === 'shuffle') {
            out = doOwnDeckShuffle(p);
            need(out.ok);
          } else {
            need(canAction(a.name, p).ok);
            out = doAction(a.name, p);
          }
          break;
        }
        case 'equip':
          need(u && canEquip(a.item, u, p).ok);
          out = equip(a.item, u, p);
          break;
        case 'recall': {
          const v = u && canRecall(u, p);
          need(v?.ok);
          p.mana -= v.cost;
          p.field.splice(a.i, 1);
          p.hand.push(u.base);
          refreshAll(p);
          break;
        }
        case 'sacrifice':
          need(u && canSacrifice(u, p).ok);
          out = sacrifice(u, p);
          break;
        case 'end':
          out.end = true;
          break;
      }

      check();
      if (out.end && !result) {
        endTurnXp(p);
        turnEnd(p);
        check(true);
        if (!result) {
          s.turn = 'wait';
          nextWho = other(who);
        }
      }
      return { ...out, events: drain(), result };
    });
  }

  function drain() {
    return events.splice(0);
  }

  return {
    state: s,
    begin,
    act,
    canUndo: () => false,
    get result() { return result; },
    get nextWho() { return nextWho; },
    drain,
  };
}
