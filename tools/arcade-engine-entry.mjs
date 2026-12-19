import csv from '../data/cards.csv';
import arcadeCsv from '../data/arcade_cards.csv';   // 아케이드 전용 신규 카드 (클라이언트 js/game.js 도 POOL 뒤에 같은 순서로 붙임)
import skills0 from '../data/skills.json';
import arcadeSkills from '../data/arcade_skills.json';
import combos from '../data/combos.json';
import {parseCSV,setCardPool} from '../js/rules.js';
import {setSkillData} from '../js/skills.js';
import {replayArcade,arcadeOptions,checkArcadeAction,arcadePool} from '../js/arcade-core.js';
const skills={...skills0,...arcadeSkills};
const pool=[...arcadePool(parseCSV(csv)),...parseCSV(arcadeCsv)];setCardPool(pool);setSkillData(skills,combos);
export {arcadeOptions};
export function checkActions(actions){if(!Array.isArray(actions)||actions.length>20000)throw Error('invalid actions');for(const a of actions)checkArcadeAction(a);}
export function verifyBattle(s,actions){checkActions(actions);return replayArcade(s.seed,s.options,actions,pool);}
