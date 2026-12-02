// 등장씬 음성 288종(_0)을 index.json(영어)·ja/index.json(일본어)에 한 번에 켠다.
// 주의: _0 키가 index에 들어가면 아케이드에서 그 카드에 등장 컷인이 켜진다(js/game.js hasEntryCutIn).
// 사용: node tools/voice_activate_entry.mjs [--dry]
import fs from 'node:fs';
const dry = process.argv.includes('--dry');
const pending = JSON.parse(fs.readFileSync('docs/voice_entry_288_pending.json', 'utf8'));
for (const p of ['data/voice/index.json', 'data/voice/ja/index.json']) {
  const dir = p.replace('index.json', '');
  const cur = JSON.parse(fs.readFileSync(p, 'utf8'));
  const set = new Set(cur);
  let add = 0;
  for (const k of pending) {
    if (!fs.existsSync(`${dir}${k}.mp3`)) { console.error('missing file', dir + k + '.mp3'); process.exit(1); }
    if (!set.has(k)) { set.add(k); add++; }
  }
  const out = [...set].sort();
  console.log(p, 'add', add, 'total', out.length);
  if (!dry) fs.writeFileSync(p, JSON.stringify(out, null, 2) + '\n');
}
