import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseCSV } from '../js/rules.js';
import { setSkillData } from '../js/skills.js';
import { createRtPvp } from '../js/rt-pvp-core.js';

const [csvText, skillsJson, combosJson] = await Promise.all([
  readFile(new URL('../data/cards.csv', import.meta.url), 'utf8'),
  readFile(new URL('../data/skills.json', import.meta.url), 'utf8').then(JSON.parse),
  readFile(new URL('../data/combos.json', import.meta.url), 'utf8').then(JSON.parse),
]);
setSkillData(skillsJson, combosJson);

const all = parseCSV(csvText).filter(c => !/^(1|true|npc|y)$/i.test(String(c.npc || '').trim()));
const deckA = all.filter(c => c.cost <= 35).slice(0, 10);
const deckB = all.filter(c => c.cost <= 35).slice(10, 20);
assert(deckA.length === 10 && deckB.length === 10);

const seed = 123456789;
const firstSeat = 1;

const c0 = createRtPvp({ seed, firstSeat, mySeat: 0, myName: 'P0', oppName: 'P1', myDeck: deckA, oppDeck: deckB });
const c1 = createRtPvp({ seed, firstSeat, mySeat: 1, myName: 'P1', oppName: 'P0', myDeck: deckB, oppDeck: deckA });

// Both clients must have exact mirrored initial hands & decks
assert.deepEqual(c0.state.me.hand.map(c => c.id), c1.state.ai.hand.map(c => c.id), 'P0 hand matches P1 opp hand');
assert.deepEqual(c0.state.ai.hand.map(c => c.id), c1.state.me.hand.map(c => c.id), 'P1 hand matches P0 opp hand');
assert.equal(c0.state.first, 'ai');
assert.equal(c1.state.first, 'me');

// Turn 1: seat 1 (firstSeat) begins, does accel (mana up), summons a card if affordable, ends turn
c0.begin('ai');
c1.begin('me');
const history = [];
const applyBoth = (seat, action) => {
  history.push({ seat, action });
  c0.act(action, seat === 0 ? 'me' : 'ai');
  c1.act(action, seat === 1 ? 'me' : 'ai');
};

applyBoth(1, { k: 'action', name: 'accel' });
const p1Card = c1.state.me.hand.find(c => c.cost <= c1.state.me.mana);
if (p1Card) applyBoth(1, { k: 'summon', id: String(p1Card.id) });
applyBoth(1, { k: 'end' });

// Turn 2: seat 0 begins, summons a card, ends turn
c0.begin('me');
c1.begin('ai');
const p0Card = c0.state.me.hand.find(c => c.cost <= c0.state.me.mana);
assert(p0Card, 'P0 should be able to summon a card');
applyBoth(0, { k: 'summon', id: String(p0Card.id) });
applyBoth(0, { k: 'end' });

// Verify exact symmetry of HP, mana, field, hand
assert.equal(c0.state.me.hp, c1.state.ai.hp);
assert.equal(c0.state.ai.hp, c1.state.me.hp);
assert.equal(c0.state.me.mana, c1.state.ai.mana);
assert.equal(c0.state.ai.mana, c1.state.me.mana);
assert.deepEqual(c0.state.me.field.map(u => [u.card.id, u.hp]), c1.state.ai.field.map(u => [u.card.id, u.hp]));
assert.deepEqual(c0.state.ai.field.map(u => [u.card.id, u.hp]), c1.state.me.field.map(u => [u.card.id, u.hp]));

// Verify reconnect replay from seed + history lands on identical state
const re = createRtPvp({ seed, firstSeat, mySeat: 0, myName: 'P0', oppName: 'P1', myDeck: deckA, oppDeck: deckB });
re.begin(re.nextWho);
for (const h of history) {
  const who = h.seat === 0 ? 'me' : 'ai';
  if (re.nextWho) re.begin(re.nextWho);
  re.act(h.action, who);
}
assert.equal(re.state.me.hp, c0.state.me.hp);
assert.equal(re.state.me.mana, c0.state.me.mana);
assert.deepEqual(re.state.me.field.map(u => [u.card.id, u.hp]), c0.state.me.field.map(u => [u.card.id, u.hp]));
assert.deepEqual(re.state.ai.field.map(u => [u.card.id, u.hp]), c0.state.ai.field.map(u => [u.card.id, u.hp]));

console.log('PASS rt-pvp-core 2-player symmetry + reconnect replay');
