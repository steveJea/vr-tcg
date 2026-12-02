// Lobby tab placement and WIN/LOSE centering (owner feedback).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEAGUES, MODES } from '../js/pvp-core.js';

const pvp = fs.readFileSync('js/pvp.js', 'utf8');
const css = fs.readFileSync('css/pvp.css', 'utf8');

assert(!/pvp-empty">랭킹/.test(pvp), 'lobby must not show the unused 랭킹 label');
assert(pvp.includes('pvp-tabs pvp-tabs-now') && pvp.includes('pvp-tabs pvp-tabs-more'), 'current league/mode on top, others above TOP 10');
assert(pvp.indexOf('pvp-tabs-now') < pvp.indexOf('pvp-tabs-more'), 'current tabs render before the other-league row');
assert(pvp.indexOf('pvp-tabs-more') < pvp.indexOf('pvp-top-h'), 'other leagues sit above TOP 10');
assert(pvp.includes('querySelectorAll(\'[data-league]\')') && pvp.includes('querySelectorAll(\'[data-mode]\')'), 'league/mode click wiring stays');

function buttons(league, mode) {
  const label = k => MODES[k].label ? `👑 ${MODES[k].label}` : k;
  const now = [LEAGUES[league].label, label(mode)];
  const more = [
    ...Object.keys(LEAGUES).filter(k => k !== league).map(k => LEAGUES[k].label),
    ...Object.keys(MODES).filter(k => k !== mode).map(label)
  ];
  return { now, more };
}
assert.deepEqual(buttons('hr', '1v1').now, ['HR↓', '1v1']);
assert.deepEqual(buttons('hr', '1v1').more, ['무제한', '3v3', '👑 보스리그']);
assert.deepEqual(buttons('open', 'boss').now, ['무제한', '👑 보스리그']);
assert.deepEqual(buttons('open', 'boss').more, ['HR↓', '1v1', '3v3']);

assert(/\.pvp-res\{[^}]*text-align:center/.test(css), 'WIN/LOSE uses center alignment');
assert(/\.pvp-res\.ui-slam\{[^}]*display:block/.test(css) && /\.pvp-res\.ui-slam\{[^}]*text-align:center/.test(css),
  'slam animation must not leave WIN/LOSE as a left-aligned inline-block');
assert(css.includes('.pvp-tabs-now') && css.includes('.pvp-tabs-more') && css.includes('flex-wrap:wrap'), 'mobile-safe wrapping tabs');
console.log('PASS pvp lobby tabs + centered WIN/LOSE');
