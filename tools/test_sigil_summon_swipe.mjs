// 증표 소환 프리미엄 ↔ 스페셜 드래그(스와이프) 전환 — 카드 소환 배너 밀기와 같은 방식인지 확인
// 실행: node tools/test_sigil_summon_swipe.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
const src=await readFile(new URL('../js/story.js',import.meta.url),'utf8');
const {window}=parseHTML('<html><body><div id="start-screen"></div><div id="story-screen" class="hidden"></div><div id="game" class="hidden"></div><div id="vr-confirm" class="main-pop hidden" role="dialog" aria-modal="true"></div><div id="main-settings-pop" class="main-pop hidden" role="dialog" aria-modal="true"></div></body></html>');
const store=new Map();
for (const k of ['load','pause']) window.HTMLElement.prototype[k] ||= function(){}; window.HTMLElement.prototype.play ||= () => Promise.resolve();
const card={id:'10325',name:'임유리',grade:'ULTRA RARE',ATK:10,HP:10,DEF:10,power:100,class:'LIGHT',region:'서울',cost:1};
window.STORY_DATA={chapters:[{id:0,title:'CHAPTER 0',subtitle:'공허한 여신',phases:[{no:1,type:'normal',title:'각성'},{no:2,type:'normal',title:'사냥'}]}],statPoints:{normal:3,boss:5},statPerPoint:{ATK:1,HP:1,DEF:1},statFull:10,statRuleV:1,battleCards:5,poolCards:10,gacha:{ticketsPerChapter:1}};
window.TCG={ready:true,POOL:[card],NPC:[],skillsOf:()=>[]};
window.VRCloud={user:{id:'tester'}};
window.cardThumb=()=>'img/x.webp';
store.set('vrTcgStory.v1:tester',JSON.stringify({v:1,openingSeen:true,starter:null,owned:[{uid:'u1',id:'10325',level:50,boost:{}}],points:0,cleared:{'0':[1]},leader:'u1',decks:[{name:'',uids:['u1']}],statV:1}));
const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const ctx=vm.createContext({window,document:window.document,console,MutationObserver:class{observe(){}disconnect(){}},localStorage,navigator,performance,cardThumb:()=>'img/x.webp',setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},addEventListener(){},innerWidth:400,innerHeight:800,requestAnimationFrame:f=>f(),getComputedStyle:el=>({display:el?.id==='vr-rotate-lock'?'none':'block'}),history:{pushState(){},replaceState(){},back(){}},location:{search:'',hash:'',pathname:'/'},matchMedia:()=>({matches:false}),Image:class{constructor(){return window.document.createElement('img');}}});
vm.runInContext(src,ctx);
window.VRIcon={icon:()=>''};
vm.runInContext(await readFile(new URL('../js/sigil-summon.js',import.meta.url),'utf8'),ctx);
window.VRGearCore={SIGIL_GEN:{gs01:{name:'판도라',icon:'img/gear/sigil_0_1.webp',rarity:'N'},gs50:{name:'눈부신 암흑',icon:'img/gear/sigil_0_1.webp',rarity:'UR'}},SIGIL_V2:{'10440':{name:'저주받은 브로치',icon:'img/gear/sigil_v2/s19.webp',rarity:'UR'}}};
window.VRAsk=async()=>true;
let release=null;
let st={ok:true,tickets:3,sp_tickets:3,p_cnt:10,s_cnt:0,s_off:1,free_ready:false,cfg:{ss_gem:150,ss_ceil:50,ss_frags:10,ss_pick_after:2},target:{id:'10440',name:'저주받은 브로치'},rates:[],
  pool:[{id:'gs01',kind:'gen',rarity:'N'},{id:'gs50',kind:'gen',rarity:'UR'},{id:'10440',kind:'ex',rarity:'UR'}],dups:{}};
window.__SSUM_MOCK={status:async()=>st,pull:async(b,n)=>({data:{ok:true,results:Array.from({length:n},()=>({id:'gs01',kind:'gen',rarity:'N',full:false,n:10})),tickets:2,sp_tickets:2,p_cnt:0,s_cnt:0,s_off:1,free_ready:false}})};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const doc=window.document, scr=()=>doc.getElementById('story-screen');
const tab=()=>scr().querySelector('.gr-bn.on')?.dataset.stab || scr().querySelector('.gr-bn.on')?.dataset.tab;
const vp=()=>{const v=scr().querySelector('.gr-banners'); Object.defineProperty(v,'clientWidth',{value:340,configurable:true}); return v;};
function pev(type,x,y,extra={}){const e=new window.Event(type,{bubbles:true,cancelable:true}); Object.assign(e,{clientX:x,clientY:y,pointerType:'touch',pointerId:1,button:0,...extra}); return e;}
async function swipe(dx,dy=0,opt={}){const v=vp(), x=200, y=300, type=opt.pointerType||'touch';
  v.dispatchEvent(pev('pointerdown',x,y,{pointerType:type}));
  const steps=opt.steps||4; for(let i=1;i<=steps;i++) v.dispatchEvent(pev('pointermove',x+dx*i/steps,y+dy*i/steps,{pointerType:type}));
  const mid=scr().querySelector('.gr-bn-track')?.style.transform;
  v.dispatchEvent(pev(opt.end||'pointerup',x+dx,y+dy,{pointerType:type}));
  let clicked=null;
  if(opt.click){const c=new window.Event('click',{bubbles:true,cancelable:true}); (opt.clickTarget||v.querySelector('.gr-bn.on')).dispatchEvent(c); clicked=!c.defaultPrevented;}
  await wait(opt.wait??520);
  return {mid, clicked};}
await window.VRStory.openShop('sigil'); await wait(30);
assert.equal(tab(),'prem','시작은 프리미엄');
assert.ok(scr().querySelector('.gr-sig'),'증표 소환 화면');

// 1) 프리미엄 → 스페셜 (왼쪽으로 밀기)
let r=await swipe(-120);
assert.match(r.mid||'',/calc\(-0% \+ -/, '미는 동안 배너가 손가락을 따라 움직임: '+r.mid);
assert.equal(tab(),'spec','왼쪽 드래그 → 스페셜');
// 2) 스페셜 → 프리미엄 (오른쪽으로 밀기)
await swipe(120); assert.equal(tab(),'prem','오른쪽 드래그 → 프리미엄');
// 3) 마우스 드래그도 동일
await swipe(-100,0,{pointerType:'mouse'}); assert.equal(tab(),'spec','마우스 왼쪽 드래그 → 스페셜');
await swipe(100,0,{pointerType:'mouse'}); assert.equal(tab(),'prem','마우스 오른쪽 드래그 → 프리미엄');
// 4) 짧은 드래그는 무시 (임계값 min(60, 폭 18%) = 60)
await swipe(-40); assert.equal(tab(),'prem','짧은 드래그 무시');
await swipe(-61); assert.equal(tab(),'spec','임계값 넘으면 전환');
await swipe(40); assert.equal(tab(),'spec','짧은 드래그 무시(반대)');
// 5) 세로 스크롤은 무시
await swipe(-30,140); assert.equal(tab(),'spec','세로 이동이 크면 무시');
await swipe(20,-90); assert.equal(tab(),'spec','세로 스크롤 무시');
// 끝 배너에서 더 밀면 그대로
await swipe(-150); assert.equal(tab(),'spec','마지막 배너에서 왼쪽 드래그 → 그대로');
// 6) 드래그 뒤 따라오는 클릭은 막힘, 일반 클릭(탭 버튼)은 그대로
r=await swipe(120,0,{click:true}); assert.equal(r.clicked,false,'드래그 뒤 클릭 차단'); assert.equal(tab(),'prem');
r=await swipe(-3,0,{click:true}); assert.equal(r.clicked,true,'짧은 탭은 클릭 유지'); assert.equal(tab(),'prem');
scr().querySelector('[data-stab="spec"]').onclick(); assert.equal(tab(),'spec','탭 버튼 클릭 전환 유지');
scr().querySelector('[data-bn-move="-1"]').onclick(); await wait(520); assert.equal(tab(),'prem','화살표 전환 유지');
scr().querySelector('[data-stab="prem"]').onclick(); assert.equal(tab(),'prem');
// pointercancel 은 전환하지 않음? 카드 소환과 같이 pointercancel 도 끝 처리 → 임계값 넘으면 전환
// 7) 팝업(확률 안내)이 떠 있으면 드래그 전환 안 함
await window.VRSigilSummon.showRates(); assert.ok(doc.getElementById('ss-rates-pop'));
await swipe(-120); assert.equal(tab(),'prem','확률 팝업 중 드래그 무시');
doc.getElementById('ss-rates-pop').remove();
// 확인 창
const vc=doc.getElementById('vr-confirm'); vc.classList.remove('hidden');
await swipe(-120); assert.equal(tab(),'prem','확인 창 중 드래그 무시');
vc.classList.add('hidden');
// 숨어 있는 aria-modal 창은 막지 않음
await swipe(-120); assert.equal(tab(),'spec','팝업 닫힌 뒤 다시 전환');
// 8) 소환 진행·연출 중에는 드래그 전환 안 함
scr().querySelector('[data-stab="prem"]').onclick(); assert.equal(tab(),'prem');
const orig=window.__SSUM_MOCK.pull; let hold; window.__SSUM_MOCK.pull=(...a)=>new Promise(res=>{hold=()=>orig(...a).then(res);});
scr().querySelector('[data-ss="1"]').onclick(); await wait(20);
await swipe(-120); assert.equal(tab(),'prem','소환 진행 중 드래그 무시');
hold(); await wait(1500); window.__SSUM_MOCK.pull=orig;
await swipe(-120); assert.equal(tab(),'spec','소환 끝난 뒤 다시 전환');
console.log('sigil summon swipe PASS: 프리미엄↔스페셜 좌우 드래그(터치·마우스) · 짧은 드래그/세로 스크롤 무시 · 드래그 뒤 클릭 차단 · 탭/화살표 클릭 유지 · 팝업·소환 중 차단');
