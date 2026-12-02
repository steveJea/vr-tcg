// 스토리 페이즈 클리어 VICTORY 화면: 별·보상·경험치만 남기고 설명 문구를 뺀다.
// 전투 전 별 조건 창, 패배 화면, 소탕/타워 결과 문구는 유지.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const story = readFileSync(join(root, 'js/story.js'), 'utf8');
const start = story.indexOf('async function result(ch, ph, win, reason, st = {})');
const end = story.indexOf('function chapterCard(base)', start);
if (start < 0 || end < 0) throw new Error('result() 구간을 찾지 못함');
const resultFn = story.slice(start, end);
const playerFn = story.slice(story.indexOf('function playerResult(p)'), story.indexOf('function toast(t)'));
const condFn = story.slice(story.indexOf('function showConditions(ch, ph)'), story.indexOf('function playerPaint()'));

const ok = (cond, msg) => { if (!cond) throw new Error(msg); console.log('ok', msg); };

ok(!/내 턴 \$\{t\}턴 이내/.test(resultFn) && !/남은 마나 \$\{Math\.round/.test(resultFn), '승리 화면에 별 조건 체크리스트 없음');
ok(!/이겨도 져도 별 3개인 페이즈/.test(resultFn), '승리 화면에 loseClears 설명 없음');
ok(!/최고 기록!/.test(resultFn), '승리 화면에 최고 기록 문구 없음');
ok(!/🎁 첫 클리어/.test(resultFn) && !/획득 \$\{curTxt/.test(resultFn), '승리 화면에 첫 클리어/획득 라벨 없음');
ok(!/보상 인재 획득!/.test(resultFn), '승리 화면에 보상 인재 획득 라벨 없음');
ok(!/챕터 클리어 보상:/.test(resultFn) && !/특수 뽑기에서 사용/.test(resultFn), '승리 화면에 소환권 설명 문구 없음');
ok(!/스페셜 소환권 \$\{/.test(resultFn), '승리 화면에 스페셜 소환권 설명 라벨 없음');
ok(!/졌지만 이야기는 계속돼요/.test(resultFn), '승리 화면에 패배 클리어 설명 없음');
ok(!/PLAYER LEVEL UP!/.test(playerFn) && !/행동력 충전/.test(playerFn), '경험치 영역에 긴 레벨업 문구 없음');
ok(/Lv\.\$\{fromLv\}→\$\{p\.level\}/.test(playerFn), '레벨업은 Lv.n→m 만 표시');
ok(!/플레이어 경험치/.test(playerFn), '경험치 라벨 문구 없음');
ok(/starHtml\(stars, 'big'\)/.test(resultFn), '별 아이콘은 유지');
ok(/Phase\.\$\{ph\.no\} CLEAR/.test(resultFn), 'Phase.N CLEAR 유지');
ok(/data-go="nextch"/.test(resultFn) && /챕터 지도로/.test(resultFn), 'NEXT·챕터 지도로 버튼 유지');
ok(/data-go="endvid"/.test(resultFn), '엔딩 보기 버튼 유지');
ok(/levelup_gold/.test(resultFn) && /dropShow\.gold/.test(resultFn), '레벨업 골드는 보상 숫자에 합산 표시');
ok(/starCondHtml\(ch, ph, row\)/.test(condFn), '전투 전 별 조건 창은 유지');
ok(/서버가 이 전투를 다시 계산한 결과는 패배예요/.test(resultFn), '서버 패배 안내 유지');
ok(/id="story-retry"/.test(resultFn), '패배 다시 도전 유지');

const quest = readFileSync(join(root, 'js/quest.js'), 'utf8');
ok(/첫 클리어/.test(quest), '타워 결과 화면은 별도 코드라 이번 변경에 안 들어감');
console.log('all ok');
