import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyGear } from '../js/gear-core.js';

const storySrc = fs.readFileSync(new URL('../js/story.js', import.meta.url), 'utf8');
const gameSrc = fs.readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');

// 1. Guest cards (e.g. Ch0-3 fixedLevel guest:10325) must NOT receive player's equipped gear/sigil on client,
//    matching battle_session_start_v2 + story-direct-verify-v7.
assert.ok(
  storySrc.includes("if (c.guest || String(c.uid || '').startsWith('guest:')) return c;"),
  'js/story.js gearOn must skip guest cards'
);
assert.ok(
  storySrc.includes("const snapGearOf = uid => {"),
  'js/story.js battle() must read server snapshot gear/sigil per card uid'
);
assert.ok(
  storySrc.includes("mul(gearOn({ ...boosted(o), uid: o.uid, guest: !!o.guest }, 'story', snapGearOf(o.uid)))"),
  'js/story.js battle() must apply gearOn before statMul using snapGearOf'
);

// 2. attack() must guard S.turn !== 'me' just like castSkill() to prevent out-of-turn directLog entries.
assert.ok(
  gameSrc.includes("if (!fromBatch && who === 'me' && (S.busy || S.turn !== 'me')) return;"),
  'js/game.js attack() must guard S.turn !== me'
);

// 3. Verify applyGear with empty snapshot gear leaves guest stats untouched (exact server parity)
const baseCard = { id: '10325', name: '임유리', grade: 'ULTRA RARE', HP: 300, ATK: 60, DEF: 40, power: 1000 };
const emptySnap = { gear: [], sigil: null, sigLv: null, gsig: null };
const afterEmpty = applyGear(baseCard, emptySnap, 'story');
assert.equal(afterEmpty.HP, baseCard.HP);
assert.equal(afterEmpty.ATK, baseCard.ATK);
assert.equal(afterEmpty.DEF, baseCard.DEF);
assert.equal(afterEmpty.gear, undefined);

console.log('story guest gear parity ok');
