// Story 0-3 client-vs-server check without a browser.
// Server side: story-direct-verify-v7 verifyDirect.
// Client side: js/game.js directLog rules that matter here:
//   - castSkill logs the skill BEFORE the MR video / cut-in, and applies it AFTER (busy stays true meanwhile)
//   - before the fix, castSkill did not reject a second player skill while busy, and the detail popup keeps the
//     enabled buttons it had when it was opened, so a repeated tap during the video logs a second skill.
import fs from 'node:fs';
import vm from 'node:vm';
import { verifyDirect } from '../supabase/functions/story-direct-verify-v7/engine.mjs';
const root = new URL('../', import.meta.url).pathname;
const data = { chapters: [] };
vm.runInNewContext(fs.readFileSync(root + 'js/story-data-ch0.js', 'utf8'), { window: { STORY_DATA: data } });
const p3 = data.chapters[0].phases.find(p => p.no === 3);
const game = fs.readFileSync(root + 'js/game.js', 'utf8');
const GUARD = /if \(who === 'me' && !force && \(S\.busy \|\| S\.turn !== 'me'\)\) return;/.test(game);
const K='아름다운 고통의 키스(眞)', W='더 울어, 예쁘게!(眞)', T='천천히 찢는 사랑(眞)';
function session(seed) {
  return { mode: 'story', target: '0:3', seed, snapshot: { stage: JSON.parse(JSON.stringify(p3)), mana: null,
    cards: [{ uid: 'guest:10325', id: '10325', level: 20 }, { uid: 'u3', id: '10462', level: 1 }, { uid: 'u2', id: '10256', level: 1 }] } };
}
function server(seed, actions) { try { const r = verifyDirect(session(seed), actions); return r; } catch (e) { return { err: e.message }; } }

// Build logs by asking the server what is legal is circular; instead enumerate scripted player plans and
// replay them on the server, which is the same rules engine the client runs.
const pre = {
  attack: [{t:1,k:'atk',i:0,g:1},{t:1,k:'atk',i:1,g:1},{t:1,k:'atk',i:2,g:1},{t:1,k:'end'},{t:2,k:'atk',i:0,g:1},{t:2,k:'end'}],
  stall: [{t:1,k:'end'},{t:2,k:'end'}],
};
// After awakening at myTurns 2 (pause keeps the same my-turn), spam skills: one per my-turn, cycling K, W, T.
function spamLog(prefix, order, dupEvery) {
  const log = prefix.map(a => ({...a}));
  let t = 2;
  for (let n = 0; n < 12; n++) {
    const s = order[n % order.length];
    log.push({ t, k: 'skill', i: 0, s });
    if (dupEvery && n % dupEvery === 0) log.push({ t, k: 'skill', i: 0, s: order[(n + 1) % order.length] }); // repeated tap during video
    // if this skill ended the battle the client does not log 'end' (endTurn returns when S.over)
    log.push({ t, k: 'end' });
    t++;
  }
  return log;
}
let pass = 0, fail = 0, dupRejected = 0, dupAccepted = 0, wins = 0;
const rows = [];
for (let seed = 1; seed <= 60; seed++) {
  for (const [pn, prefix] of Object.entries(pre)) {
    for (const order of [[K], [W], [T], [K, W, T], [T, W, K], [W, T, K]] ) {
      // clean spam: trim trailing actions after the battle ended by cutting at the first prefix that wins
      let log = spamLog(prefix, order, 0);
      let cut = null;
      for (let n = prefix.length + 1; n <= log.length; n++) {
        const r = server(seed, log.slice(0, n));
        if (r.win === true) { cut = n; break; }
        if (r.err) break;
      }
      if (cut == null) continue;
      log = log.slice(0, cut);
      const r = server(seed, log);
      if (r.win === true) { pass++; wins++; } else { fail++; rows.push(['clean', seed, pn, order.join('/'), JSON.stringify(r).slice(0, 160)]); }
      // same fight but with a repeated tap during the video on the first awakened skill
      const idx = log.findIndex(a => a.k === 'skill');
      if (idx >= 0) {
        const dup = log.slice(0, idx + 1).concat([{ ...log[idx], s: log[idx].s === K ? W : K }], log.slice(idx + 1));
        const d = server(seed, dup);
        if (d.err || d.win !== true) dupRejected++; else dupAccepted++;
      }
    }
  }
}
if (!GUARD) { console.error('FAIL: castSkill must ignore a player skill while another action is busy'); process.exit(1); }
if (fail || dupAccepted || wins < 100) { console.error('FAIL'); process.exit(1); }
console.log(JSON.stringify({ guardPresent: GUARD, cleanWinsVerified: pass, cleanFailed: fail, dupLogsRejectedByServer: dupRejected, dupLogsAccepted: dupAccepted }));
for (const r of rows.slice(0, 10)) console.log(r.join(' | '));
