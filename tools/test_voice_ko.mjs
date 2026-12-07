// 보이스 한글 자막: data/voice/index.json 의 모든 보이스에 한글 대사(data/voice/ko.json)가 있는지, 연출 태그가 남지 않았는지
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const idx = JSON.parse(await readFile('data/voice/index.json', 'utf8'));
const ko = JSON.parse(await readFile('data/voice/ko.json', 'utf8'));
const miss = idx.filter(k => !ko.t[k]);
assert.deepEqual(miss, [], `한글 자막 없는 보이스: ${miss.join(' ')}`);
for (const [k, t] of Object.entries(ko.t)) { assert(!/\[[a-z ]+\]/i.test(t), `연출 태그 남음 ${k}`); assert(/[가-힣]/.test(t), `한글 아님 ${k}`); }
for (const k of idx) assert(ko.n[k.split('_')[0]], `이름 없음 ${k}`);
const v = await readFile('js/voice.js', 'utf8');
assert.match(v, /window\.VRSub\?\.bind\?\.\(a\)/, 'track() 에서 자막 연결');
// 영어 내레이션 영상: 오프닝 시간표가 있고 한글이며 시간 순서
const op = ko.v?.['video/opening.mp4']; assert(Array.isArray(op) && op.length >= 20, '오프닝 내레이션 자막');
op.forEach((c, i) => { assert(c[1] > c[0] && /[가-힣]/.test(c[2]), `오프닝 ${i}`); if (i) assert(c[0] >= op[i - 1][0], `오프닝 순서 ${i}`); });
assert.match(v, /document\.addEventListener\('play', hook, true\)/, '영상 재생 캡처');
console.log(`Voice KO subtitles: ${idx.length}/${idx.length} OK`);
