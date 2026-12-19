// 예전 심연석 즉시 구매(gem_buy) 입구 정리: 새 상점이 켜진 환경에서는 예전 팝업·버튼·RPC 가 막히고 새 상점으로만 간다.
// 새 상점이 꺼진 환경(운영)은 예전 동작 그대로. 소환권 이름은 '프리미엄 소환권' 하나로 통일.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile, readdir} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const src=await read('js/gem.js');
async function boot(v2){
  const {window}=parseHTML('<html><body></body></html>');const document=window.document;
  const calls=[],opened=[];
  window.__GEM_MOCK=async(name,args)=>{calls.push({name,args});
    if(name==='gem_status')return {ok:true,gem:500,free:200,paid:300,shop:[{item:'stamina',price:100,left:5},{item:'pvp_try',price:50,left:3},{item:'ticket',price:150,left:null},{item:'pull10',price:1500,left:null}]};
    return {ok:true,item:'ticket',price:150,tickets:1};};
  window.VRShop={enabled:v2,open(t){opened.push(t);return true;}};
  const ctx=vm.createContext({window,document,console,setTimeout,clearTimeout});
  vm.runInContext(src,ctx);
  await window.VRGem.status(true);
  return {window,document,calls,opened};
}
{ // 새 상점 켜짐
  const {window,document,calls,opened}=await boot(true);const G=window.VRGem;
  assert.equal(G.item('stamina'),null);assert.equal(G.item('pvp_try'),null);assert.equal(G.priceBtn('ticket'),'');assert.equal(G.priceBtn('pull10'),'');
  assert.equal(await G.buy('stamina'),null);assert.ok(!calls.some(c=>c.name==='gem_buy'),'새 상점 환경에서는 gem_buy 호출 없음');
  assert.equal(opened.length,1,'buy 시도는 새 상점으로');
  G.open('gem');assert.deepEqual(opened,[undefined,'gem']);assert.equal(document.querySelector('.gem-pop'),null,'예전 팝업 없음');
  document.body.innerHTML='<button data-gem-open></button>';document.querySelector('[data-gem-open]').dispatchEvent(new window.Event('click',{bubbles:true}));
  assert.equal(opened.length,3,'재화 칩은 새 상점으로');assert.equal(document.querySelector('.gem-pop'),null);
}
{ // 새 상점 꺼짐 (운영): 예전 동작 유지
  const {window,document,calls,opened}=await boot(false);const G=window.VRGem;
  assert.equal(G.item('stamina').price,100);assert.match(G.priceBtn('ticket'),/data-gem-buy="ticket"/);
  await G.buy('ticket');assert.ok(calls.some(c=>c.name==='gem_buy'));
  G.open();assert.equal(opened.length,0);assert.ok(document.querySelector('.gem-pop'),'예전 팝업 폴백');
}
// 화면 연결: 소환 화면은 새 상점 버튼
const story=await read('js/story.js');
assert.match(story,/data-gr-shop/);assert.match(story,/VRShop\?\.open\?\.\('gem'\)/);
// 이름 통일: 코드에서 영입권·단독 '소환권' 표기 금지 (스페셜·UR·일반 접두 제외, 허용 목록만)
const ALLOW={'js/withdraw.js':1,'js/admin.js':2};   // 모든 소환권을 뜻하는 일반 문구 (탈퇴 안내 · 운영자 탈퇴 설명 · tickets_kept)
const bad=[];
for(const f of await readdir(new URL('../js/',import.meta.url))){
  if(!f.endsWith('.js'))continue;const t=await read('js/'+f);
  if(/영입권/.test(t))bad.push(f+': 영입권');
  const n=(t.match(/(?<!스페셜 )(?<!프리미엄 )(?<!UR )(?<!일반 )(?<!증표 )소환권/g)||[]).length;
  if(n>(ALLOW['js/'+f]||0))bad.push(`${f}: 소환권 ${n}`);
}
assert.deepEqual(bad,[],'소환권 이름은 프리미엄 소환권으로 통일');
console.log('Gem old-shop entries: v2 on = no old popup/buttons/RPC, all to new shop; v2 off = old behaviour; 프리미엄 소환권 naming OK');
