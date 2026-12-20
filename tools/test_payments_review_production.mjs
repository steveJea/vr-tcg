// 운영 토스페이먼츠 테스트 결제창: Edge 환경 분리 + 허용 계정 확인, 클라이언트 운영 게이트.
import assert from 'node:assert/strict';
import {createHandler, PRODUCTION} from '../supabase/functions/payments-confirm-v1/handler.mjs';
import {createHandler as webhook} from '../supabase/functions/payments-webhook-v1/handler.mjs';
import {enabled, isProduction, checkoutParams, api} from '../js/payments-core.js';
const uid='11111111-1111-4111-8111-111111111111';
const env={SUPABASE_URL:PRODUCTION,TOSS_CLIENT_KEY:'test_ck_review',TOSS_SECRET_KEY:'test_sk_review',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'service'};
let allowed=true; const rpcs=[];
const fetcher=async(url,opts={})=>{
 const u=String(url);
 if(u.startsWith(PRODUCTION+'/auth/v1/user'))return Response.json({id:uid});
 if(u.includes('/rest/v1/rpc/')){const name=u.split('/rpc/')[1];rpcs.push(name);
  if(name==='payment_review_allowed_v1')return Response.json({ok:true,allowed});
  if(name==='payment_create_v1')return Response.json({order_id:'vrs_'+'a'.repeat(32),order_name:'프리미엄 증표 소환권 10',amount:11000,currency:'KRW',paid_gems:0,bonus_gems:0,status:'pending'});
  return Response.json({});}
 throw Error('unexpected '+u);
};
const req=(b,origin='https://ag.violenceroyale.com')=>new Request('https://edge.test',{method:'POST',headers:{'content-type':'application/json',origin,authorization:'Bearer t'},body:JSON.stringify(b)});
const h=createHandler(env,fetcher);
let r=await h(req({op:'create',product:'sprem_10',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}));
assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://ag.violenceroyale.com');assert.equal((await r.json()).clientKey,'test_ck_review');
assert.ok(rpcs.includes('payment_review_allowed_v1'));
r=await h(req({op:'create',product:'sprem_10',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'},'https://tcg.mbbs.kr'));assert.equal(r.status,200);
r=await h(req({op:'create',product:'sprem_10',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'},'https://vr-tcg-staging.notcold.workers.dev'));assert.equal(r.status,403);
r=await h(req({op:'create',product:'evil_sku',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}));assert.equal(r.status,400);
allowed=false;
r=await h(req({op:'create',product:'gem_100',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}));assert.equal(r.status,403);assert.equal((await r.json()).error,'payment not ready');
r=await h(req({op:'confirm',orderId:'vrs_'+'a'.repeat(32),paymentKey:'k',amount:1100}));assert.equal(r.status,403);
allowed=true;
for(const bad of [{TOSS_SECRET_KEY:'live_sk_x'},{TOSS_CLIENT_KEY:'live_ck_x'}])assert.equal((await createHandler({...env,...bad},fetcher)(req({op:'create',product:'gem_100',request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}))).status,503,'live keys rejected in review phase');
assert.equal((await webhook({...env,TOSS_SECRET_KEY:'live_sk_x'},fetcher)(new Request('https://edge.test',{method:'POST',body:'{}'}))).status,503);
// client gates
const prod={enabled:true,isStaging:false,supabaseUrl:PRODUCTION};
for(const host of ['ag.violenceroyale.com','tcg.mbbs.kr']){assert.equal(enabled(prod,{hostname:host}),true);assert.equal(isProduction(prod,{hostname:host}),true);}
assert.equal(enabled(prod,{hostname:'evil.example'}),false);
assert.equal(enabled({...prod,supabaseUrl:'https://cuyqchmdcnsgzkwyclji.supabase.co'},{hostname:'ag.violenceroyale.com'}),false);
const stage={enabled:true,isStaging:true,supabaseUrl:'https://cuyqchmdcnsgzkwyclji.supabase.co'};
assert.equal(enabled(stage,{hostname:'vr-tcg-staging.notcold.workers.dev'}),true);assert.equal(isProduction(stage,{hostname:'vr-tcg-staging.notcold.workers.dev'}),false);
const order={orderId:'vrs_'+'a'.repeat(32),orderName:'심연석 100',amount:1100};
const cp=checkoutParams(order,uid,'https://ag.violenceroyale.com');
assert.equal(cp.successUrl,'https://ag.violenceroyale.com/payment-return.html?vrpay=success');
globalThis.location={hostname:'ag.violenceroyale.com'};let called='';await api({auth:{getSession:async()=>({data:{session:{access_token:'x'}}})}},{...prod,anonKey:'anon'},{op:'orders'},async(url)=>{called=url;return Response.json({ok:true});}).catch(()=>{});
assert.equal(called,PRODUCTION+'/functions/v1/payments-confirm-v1');
console.log('production review payments edge/client ok');
