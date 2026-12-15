// 디버그 시트 81~83 문구·동작 고정: node tools/test_debug_81_84.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const story = readFileSync(new URL('../js/story.js', import.meta.url), 'utf8'), nav = readFileSync(new URL('../js/topnav.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../css/story.css', import.meta.url), 'utf8');
assert(/const isBigS = x => !!x\.full && isBig\(gradeOf\(x\)\)/.test(story), '81 조각은 큰 공개 없음');
assert(/\.gr-sig-rev\s*\{[^}]*max-width:\s*none/.test(css), '81 마법진 크기 고정(가운데)');
assert(nav.includes("'🎴 소환'") && !nav.includes('인재 영입'), '81 상단 제목 소환');
const i0 = story.indexOf('function pickDeck('), pick = story.slice(i0, story.indexOf('story-deck-ok', i0));
assert(pick.includes("boss ? '👑 보스전'"), '82 보스전은 보스전만');
assert(!pick.includes('장 고르기') && !pick.includes('마나 '), '82 안내 문구 없음');
assert(pick.includes('필수 출전 @{forced.length}장</div>'.replace('@','$')), '82 필수 출전 N장 뒤에 글자 없음');
assert(pick.includes('vrTcgPickPh'), '82 새 페이즈는 지난 선택을 끌고 오지 않음');
assert(story.includes('`시작 마나 <b>@{storyMana(ch, ph, deckInstances())}</b>`'.replace('@','$')), '83 시작 마나 뒤 글자 없음');
assert(!story.includes('출전 제한') && !story.includes('별 조건') && story.includes('성급 조건'), '83 출전 제한 줄 삭제 · 성급 조건');
console.log('debug 81~83 OK');
