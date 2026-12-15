// Intent transcript only. Result/metrics/seed never come from a browser report.
import {ARCADE_ENGINE_VERSION as version} from './arcade-engine-version.js';
// 서버 영어 오류를 화면에 그대로 내지 않음. 검증 규칙은 바꾸지 않는다.
const ARCADE_ERR = {
  'rate limited': '너무 자주 시작해서 잠시 막혔어요. 잠시 후 다시 시작해 주세요.',
  'active session': '이미 진행 중인 아케이드 전투가 있어요.',
  'verifier unavailable': '아케이드 검증 서버를 준비하는 중이에요. 잠시 후 다시 시도해 주세요.',
  'submission conflict': '이미 다른 결과로 저장된 전투예요. 새로 시작해 주세요.',
  'request conflict': '전투 시작 정보가 맞지 않아요. 다시 시작해 주세요.',
  'invalid arcade options': '아케이드 설정을 확인해 주세요.',
  'login required': '로그인이 필요해요',
  'session not found': '전투 세션을 찾지 못했어요. 다시 시작해 주세요.',
  'illegal or incomplete': '전투 기록을 확인하지 못했어요. 다시 시도해 주세요.',
  'server settlement failed': '결과를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
  'invalid request': '요청을 확인하지 못했어요. 다시 시도해 주세요.',
};
export function arcadeUserError(e) {
  const m = String(e?.message || e || '');
  for (const [k, v] of Object.entries(ARCADE_ERR)) if (m.includes(k)) return v;
  return /^[\x00-\x7f]*$/.test(m) ? '결과를 확인하지 못했어요. 다시 시도해 주세요.' : m;
}
const cloud=owner=>{const c=window.VRCloud;if(!c?.sb||!c.user)throw Error('로그인이 필요해요');if(owner&&owner!==c.user.id)throw Object.assign(Error('로그인 계정이 바뀌었어요'),{code:'account-changed'});return c;};
const key=owner=>'vrArcade.pendingV5:'+owner;
const save=(owner,p)=>p===null?localStorage.removeItem(key(owner)):localStorage.setItem(key(owner),JSON.stringify(p));
const REQUEST_WINDOW_MS=15000;
const timeoutError=()=>Object.assign(Error('서버 응답이 늦어요. 다시 시도해 주세요.'),{code:'ARCADE_TIMEOUT'});
// One deadline covers retries, error-body parsing and lost-response status recovery.
// SDK versions that cannot abort invoke() may still settle remotely: retain the
// SAME durable submission so retry/status recovers its exact-once receipt.
function beforeDeadline(task,until){
 const left=until-Date.now();if(left<=0)return Promise.reject(timeoutError());
 let timer;return Promise.race([Promise.resolve().then(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(timeoutError()),left);})]).finally(()=>clearTimeout(timer));
}
async function rpc(body,owner,until=Date.now()+REQUEST_WINDOW_MS){
 let last;
 for(let n=0;n<2;n++){
  const c=cloud(owner);
  try{
   const {data,error}=await beforeDeadline(()=>c.sb.functions.invoke('arcade-verify-v5',{body}),until);cloud(owner);
   if(error){
    let d;try{const ctx=error.context;const txt=ctx&&typeof ctx.text==='function'?await beforeDeadline(()=>(typeof ctx.clone==='function'?ctx.clone():ctx).text(),until):ctx&&typeof ctx.json==='function'?JSON.stringify(await beforeDeadline(()=>ctx.json(),until)):'';try{d=txt?JSON.parse(txt):undefined;}catch{d=undefined;}}catch(e){if(e.code==='ARCADE_TIMEOUT')throw e;}
    const message=d?.error||error.message||'전투 검증에 실패했어요';
    throw Object.assign(Error(message),{trace:d?.trace,detail:d?.detail,status:error.context?.status});
   }
   if(!data?.ok)throw Error(data?.error||'전투 검증에 실패했어요');
   return data;
  }catch(e){cloud(owner);if(last){if(!e.detail&&last.detail)e.detail=last.detail;if(!e.trace&&last.trace)e.trace=last.trace;if(!e.status&&last.status)e.status=last.status;}last=e;if(e.code==='ARCADE_TIMEOUT')throw e;}
 }
 throw last;
}
async function settle(body,owner){
 const until=Date.now()+REQUEST_WINDOW_MS;
 try{return await rpc(body,owner,until);}catch(e){
  if(e.code==='ARCADE_TIMEOUT'||Date.now()>=until)throw e;
  const r=await rpc({op:'status',id:body.id},owner,until).catch(statusError=>{if(statusError.code==='ARCADE_TIMEOUT')throw statusError;return null;});
  if(r?.status==='settled')return r;
  throw e;
 }
}
function receiptOf(r){
 const v=r?.result;
 if(!v||!['win','lose','draw'].includes(v.result)||typeof v.reason!=='string'||!['damage','skills','turns'].every(k=>Number.isSafeInteger(v[k])&&v[k]>=0))throw Error('서버 결과를 확인하지 못했어요. 다시 시도해 주세요.');
 return v;
}
// Record/mission refresh is auxiliary, NOT part of trusted result settlement.
// A stalled stats RPC must never keep an already-verified battle on 검증 중.
function refresh(owner){
 Promise.resolve().then(()=>cloud(owner).loadRecord?.()).catch(()=>{});
 Promise.resolve().then(()=>{cloud(owner);return window.VRDaily?.status?.();}).catch(()=>{});
}
let starting=false;
export async function startArcadeVerified(options){
 if(starting)throw Error('전투를 준비하고 있어요');starting=true;
 try{return await startSession(options);}finally{starting=false;}
}
async function startSession(options){
 const owner=cloud().user.id;let recovered=false,p=JSON.parse(localStorage.getItem(key(owner))||'null');
 // 예전 전투 버전으로 저장된 미완료 시작은 서버가 영원히 409로 거절하므로 버리고 새로 시작한다.
 if(p?.phase==='start'&&p.body?.version!==version){save(owner,null);p=null;}
 if(p){if(p.phase==='start'){let s;try{s=await rpc(p.body,owner);}catch(e){if(/새 전투 버전/.test(String(e?.message||''))){save(owner,null);p=null;}else throw e;}if(p){p={phase:'active',session:s};save(owner,p);}}
  if(p){
  if(p.phase==='active'){p={phase:'finish',body:{op:'forfeit',id:p.session.id}};save(owner,p);}
  // 서버가 전투 기록을 거절(422)한 미전송 결과는 다시 보내도 계속 거절되어 새 시작을 막으므로, 포기 처리로 바꿔 정리한다.
  try{receiptOf(await settle(p.body,owner));}catch(e){
   if(p.body?.op==='finish'&&/illegal or incomplete/.test(String(e?.message||''))){p={phase:'finish',body:{op:'forfeit',id:p.body.id}};save(owner,p);receiptOf(await settle(p.body,owner));}
   else throw e;
  }
  save(owner,null);refresh(owner);recovered=true;
 }}
 const body={op:'start',request:crypto.randomUUID(),options,version};save(owner,{phase:'start',body});
 let r;try{r=await rpc(body,owner);}catch(e){
  // 방금 남은 전투를 정리했다면 서버의 2초 연속 시작 제한에 걸리므로 잠깐 기다렸다 같은 요청으로 한 번 더.
  if(!recovered||!/rate limited/.test(String(e?.message||'')))throw e;
  await new Promise(ok=>setTimeout(ok,2300));r=await rpc(body,owner);
 }
 const s={...r,_owner:owner};save(owner,{phase:'active',session:s});return s;
}
export async function finishArcadeVerified(session,actions){
 const owner=session._owner;cloud(owner);const body=actions===null?{op:'forfeit',id:session.id}:{op:'finish',id:session.id,actions};save(owner,{phase:'finish',body});
 const result=receiptOf(await settle(body,owner));cloud(owner);save(owner,null);refresh(owner);return result;
}
