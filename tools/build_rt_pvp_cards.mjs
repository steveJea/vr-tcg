// data/cards.csv -> worker/rt-pvp-cards.mjs 생성기 (실시간 PvP 서버 덱 코스트 검증 + 30장 드래프트 풀용)
import { readFile, writeFile } from 'node:fs/promises';
import { parseCSV } from '../js/rules.js';

const csvUrl = new URL('../data/cards.csv', import.meta.url);
const outUrl = new URL('../worker/rt-pvp-cards.mjs', import.meta.url);

const csvText = await readFile(csvUrl, 'utf8');
const all = parseCSV(csvText);
const rows = [];
for (const c of all) {
  const npc = String(c.npc ?? '').trim();
  if (/^(1|true|npc|y)$/i.test(npc)) continue;
  const id = String(c.id ?? '').trim();
  const grade = String(c.grade ?? '').trim();
  const cost = Number(c.cost) || 0;
  if (!id || !grade) continue;
  rows.push([id, grade, cost]);
}
rows.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));

const generated = [
  '// 자동 생성 파일 (tools/build_rt_pvp_cards.mjs). 직접 수정하지 마세요.',
  '// 형식: [id, grade, cost] (비-NPC 카드 전체)',
  'export const RT_PVP_CARDS = ' + JSON.stringify(rows) + ';',
  'export const RT_PVP_CARD_MAP = new Map(RT_PVP_CARDS.map(([id, grade, cost]) => [id, { id, grade, cost }]));',
  '',
].join('\n');

if (process.argv.includes('--check')) {
  const cur = await readFile(outUrl, 'utf8').catch(() => '');
  if (cur !== generated) {
    console.error('worker/rt-pvp-cards.mjs is out of date. Run: node tools/build_rt_pvp_cards.mjs');
    process.exit(1);
  }
  console.log(`rt-pvp-cards.mjs OK (${rows.length} cards)`);
} else {
  await writeFile(outUrl, generated, 'utf8');
  console.log(`Generated worker/rt-pvp-cards.mjs (${rows.length} cards)`);
}
