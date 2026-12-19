// 증표 소환 화면 (인재영입 → 증표 소환): 분기 · 프리미엄/스페셜 · 소환권/심연석 교환 버튼 · 결과 · 확률 안내 · 인재 쪽 교환 버튼
// 실행: node tools/test_sigil_summon_ui.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
const src=await readFile(new URL('../js/story.js',import.meta.url),'utf8');
const {window}=parseHTML('<html><body><div id="start-screen"></div><div id="story-screen" class="hidden"></div><div id="game" class="hidden"></div></body></html>');
const store=new Map();
for (const k of ['load','pause']) window.HTMLElement.prototype[k] ||= function(){}; window.HTMLElement.prototype.play ||= () => Promise.resolve();   // 소환 방 배경 영상(video) 흉내
const card={id:'10325',name:'임유리',grade:'ULTRA RARE',ATK:10,HP:10,DEF:10,power:100,class:'LIGHT',region:'서울',cost:1};
window.STORY_DATA={chapters:[{id:0,title:'CHAPTER 0',subtitle:'공허한 여신',phases:[{no:1,type:'normal',title:'각성'},{no:2,type:'normal',title:'사냥'}]}],statPoints:{normal:3,boss:5},statPerPoint:{ATK:1,HP:1,DEF:1},statFull:10,statRuleV:1,battleCards:5,poolCards:10,gacha:{ticketsPerChapter:10,rates:{},special:{}}};
window.TCG={ready:true,POOL:[card],NPC:[],skillsOf:()=>[]};
window.VRCloud={user:{id:'tester'}};
window.cardThumb=()=>'img/x.webp';
store.set('vrTcgStory.v1:tester',JSON.stringify({v:1,openingSeen:true,starter:null,owned:[{uid:'u1',id:'10325',level:50,boost:{}}],points:0,cleared:{'0':[1]},leader:'u1',decks:[{name:'',uids:['u1']}],statV:1}));
const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const ctx=vm.createContext({window,document:window.document,console,MutationObserver:class{observe(){}disconnect(){}},localStorage,navigator,performance,cardThumb:()=>'img/x.webp',setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},addEventListener(){},innerWidth:400,innerHeight:800,requestAnimationFrame:f=>f(),getComputedStyle:()=>({display:'block'}),history:{pushState(){},replaceState(){},back(){}},location:{search:'',hash:'',pathname:'/'},matchMedia:()=>({matches:false}),Image:class{constructor(){return window.document.createElement('img');}}});
vm.runInContext(src,ctx);
window.VRIcon={icon:()=>''};
const ss=await readFile(new URL('../js/sigil-summon.js',import.meta.url),'utf8');
vm.runInContext(ss,ctx);
window.VRGearCore={SIGIL_GEN:{gs01:{name:'판도라',icon:'img/gear/sigil_0_1.webp',rarity:'N'},gs50:{name:'눈부신 암흑',icon:'img/gear/sigil_0_1.webp',rarity:'UR'}},SIGIL_V2:{'10440':{name:'저주받은 브로치',icon:'img/gear/sigil_v2/s19.webp',rarity:'UR'}}};
const asks=[];window.VRAsk=async t=>{asks.push(t);return true;};
const pulls=[];
let st={ok:true,tickets:3,sp_tickets:0,p_cnt:10,s_cnt:0,s_off:1,free_ready:true,cfg:{ss_gem:150,ss_ceil:50,ss_frags:10,ss_pick_after:2},target:{id:'10440',name:'저주받은 브로치'},
  rates:[{banner:'prem',grade:'N',kind:'frag',pct:0},{banner:'prem',grade:'N',kind:'full',pct:25},{banner:'prem',grade:'UR',kind:'full',pct:1},{banner:'spec',grade:'TGT',kind:'full',pct:1},{banner:'spec',grade:'UR',kind:'full',pct:1}],
  pool:[{id:'gs01',kind:'gen',rarity:'N'},{id:'gs50',kind:'gen',rarity:'UR'},{id:'10440',kind:'ex',rarity:'UR'}],dups:{}};
window.__SSUM_MOCK={status:async()=>st,pull:async(b,n,mode)=>{pulls.push([b,n,mode]);const res=Array.from({length:n},(_,i)=>i===0?{id:'gs50',kind:'gen',rarity:'UR',full:true,dup:false,n:1,ceil:false,tgt:false}:{id:'gs01',kind:'gen',rarity:'N',full:false,n:10});
  return {data:{ok:true,results:res,tickets:0,sp_tickets:0,p_cnt:0,s_cnt:0,s_off:1,free_ready:true}};}};
await window.VRStory.openShop('sigil');
await new Promise(r=>setTimeout(r,20));
let scr=window.document.getElementById('story-screen');
assert.match(scr.textContent,/증표 소환/);assert.match(scr.innerHTML,/data-kind="card"/);assert.match(scr.innerHTML,/data-kind="sigil" class="on"/);
assert.match(scr.textContent,/프리미엄 증표 소환권/);
const b1=scr.querySelector('[data-ss="1"]'),b10=scr.querySelector('[data-ss="10"]');
assert.equal(b1.dataset.mode,'ticket');assert.equal(b10.dataset.mode,'gem');assert.match(b10.textContent,/1,050/,'모자란 7장 × 150');
assert.ok(scr.querySelector('[data-ss-free]'),'무료 1회');
assert.match(scr.textContent,/UR 완제 확정까지 40회/);
b10.onclick();await new Promise(r=>setTimeout(r,2500));
assert.deepEqual(pulls.at(-1),['prem',10,'gem']);assert.match(asks.at(-1),/1,050/);
scr=window.document.getElementById('story-screen');
assert.equal(scr.querySelectorAll('#tk-result .ss-tile').length,10);assert.match(scr.querySelector('#tk-result').innerHTML,/NEW/);
assert.match(scr.querySelector('#gacha-msg').textContent,/완제 1/);
// 스페셜: 대상 · 대상까지 UR 완제 2번
scr.querySelector('[data-stab="spec"]').onclick();
scr=window.document.getElementById('story-screen');
assert.match(scr.textContent,/스페셜 증표 소환권/);assert.match(scr.textContent,/대상까지 UR 완제 2번/);assert.match(scr.innerHTML,/s19\.webp/);
assert.equal(scr.querySelector('[data-ss="1"]').dataset.mode,'gem');assert.match(scr.querySelector('[data-ss="1"]').textContent,/150/);
// 확률 안내 (프리미엄·스페셜 표 + 천장)
await window.VRSigilSummon.showRates();
const rp=window.document.getElementById('ss-rates-pop');
assert.match(rp.textContent,/프리미엄/);assert.match(rp.textContent,/스페셜/);assert.match(rp.textContent,/천장/);assert.match(rp.textContent,/대상 UR/);assert.match(rp.textContent,/25%/);
rp.remove();
// 스페셜 닫힘 (픽업에 전용 증표 없음)
st={...st,target:null};await window.VRSigilSummon.refresh();scr.querySelector('[data-stab="spec"]').onclick();
scr=window.document.getElementById('story-screen');assert.match(scr.textContent,/준비 중/);assert.ok(scr.querySelector('[data-ss="1"]').disabled);
// 인재 소환으로 돌아가기
scr.querySelector('[data-kind="card"]').onclick();
scr=window.document.getElementById('story-screen');
assert.match(scr.textContent,/소환/);assert.match(scr.innerHTML,/data-kind="card" class="on"/);
console.log('sigil summon UI PASS: 인재/증표 분기 · 프리미엄/스페셜 · 소환권/심연석 교환 표시 · 결과 · 천장 줄 · 확률 표 · 스페셜 닫힘');
