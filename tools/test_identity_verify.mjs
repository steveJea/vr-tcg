// 네트워크/실제 DB/키 없이 동작하는 본인인증 보안 회귀 검사.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {PGlite} from '@electric-sql/pglite';
import {createHandler, ageOn, hmacHex, sameHex, portoneConfig, nonceOf} from '../supabase/functions/identity-verify/handler.mjs';
import * as idc from '../js/identity-config.js';
import * as idv from '../js/identity-verify.js';
const read = f => readFile(new URL('../'+f,import.meta.url),'utf8');
const now = new Date('2026-11-23T00:00:00Z');
assert.equal(ageOn('2007-11-23',now),19); assert.equal(ageOn('2007-11-24',now),18);
assert.equal(ageOn('2000-02-30',now),-1); assert.equal(ageOn('2000-02-29',now),26);
assert.equal(sameHex('ab','ab'),true); assert.equal(sameHex('ab','ac'),false);
assert.match(await hmacHex('test-only-pepper','test-only-di'),/^[a-f0-9]{64}$/);
assert.equal(portoneConfig({}),null);
const env = {SUPABASE_URL:'https://cuyqchmdcnsgzkwyclji.supabase.co',SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-service',PORTONE_MODE:'live',PORTONE_API_SECRET_LIVE:'test-only-not-a-real-secret-123',PORTONE_STORE_ID_LIVE:'store-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',IDV_DI_PEPPER:'test-only-pepper-not-a-real-secret-123'};
const uid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', vid = 'identity-verification-'+uid;
const nonce = 'a'.repeat(64), nonceHash = await hmacHex(env.IDV_DI_PEPPER,'nonce:'+nonce);
const request = body => new Request('https://example.test',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer test-only'},body:JSON.stringify(body)});
let calls=[];
const response = body => new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
function fetcher({birth='2000-01-01', customData=nonce, di='test-only-duplication-info-12345', claimed=false}={}) {
 return async (url,opt={})=>{
  calls.push({url, opt});
  if(url.endsWith('/auth/v1/user'))return response({id:uid});
  if(url.endsWith('/identity_verify_prepare'))return response({ok:true});
  if(url.endsWith('/identity_verify_claim'))return claimed?new Response(JSON.stringify({message:'verification reused'}),{status:400}):response({ok:true,nonce_hash:nonceHash});
  if(url.includes('api.portone.io/'))return response({id:vid,status:'VERIFIED',customData,verifiedAt:now.toISOString(),verifiedCustomer:{name:'테스트',birthDate:birth,di}});
  if(url.endsWith('/identity_verify_finish'))return response({ok:true});
  throw Error('unexpected request');
 };
}
let h=createHandler(env,fetcher(),9000,()=>now);
assert.equal((await h(request({action:'prepare'}))).status,503); assert.equal(calls.length,0,'OFF makes no network call');
const on={...env,IDV_ENABLED:'true'};
h=createHandler(on,fetcher(),9000,()=>now);
let r=await h(request({action:'prepare'}));let data=await r.json();assert.equal(r.status,200);assert.match(data.identityVerificationId,/^identity-verification-/);assert.match(data.customData,/^[a-f0-9]{64}$/);
calls=[];r=await h(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,200);
let finish=JSON.parse(calls.find(c=>c.url.endsWith('/identity_verify_finish')).opt.body);
assert.match(finish.p_di_hmac,/^[a-f0-9]{64}$/);assert(!JSON.stringify(finish).includes('test-only-duplication'));
for(const [options,status,code] of [[{birth:'2015-01-01'},403,'underage'],[{customData:'b'.repeat(64)},409,'verification mismatch'],[{di:''},409,'identity incomplete'],[{claimed:true},409,'verification reused']]){
 calls=[];r=await createHandler(on,fetcher(options),9000,()=>now)(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,status);assert.equal((await r.json()).error,code);
 if(options.claimed)assert(!calls.some(c=>c.url.includes('api.portone.io/')),'reject reuse before PortOne');
}
r=await h(new Request('https://example.test',{method:'POST',headers:{origin:'https://evil.example'},body:'{}'}));assert.equal(r.status,403);
// Preview has no network / auth / storage capabilities. Each URL selects exactly one panel.
const html=await read('age.html'), script=await read('js/age-page.js');
for(const state of ['pending','success','fail','minor','cancel']){
 const {document}=parseHTML(html); document.querySelectorAll('[hidden]').forEach(el=>{el.hidden=true;});
 vm.runInNewContext(script,{document,location:{search:'?demo='+state},URLSearchParams});
 assert.equal(document.getElementById('idv-'+state).hidden,false,state);
 assert.equal(document.getElementById('idv-preview').hidden,false);
 assert.equal(document.getElementById('idv-start').hidden,true);
}
for(const search of ['?demo=pending&clean=1','?clean=1']){
 const {document}=parseHTML(html);
 vm.runInNewContext(script,{document,location:{search},URLSearchParams});
 assert.equal(document.getElementById('idv-preview').hidden,true,'clean hides banner '+search);
 document.querySelectorAll('.idv-demo-only').forEach(el=>assert.equal(el.hidden,true,'clean hides preview links'));
}
// SQL parses / is idempotent / guards environment / RLS + single use + duplicate identity.
const sql=await read('supabase/identity_verify_staging.sql');
assert.doesNotMatch(sql,/\b(?:truncate|delete from|drop table)\b/i);
const boot=async ident=>{
 const db=new PGlite();
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,service_role;
 create table public.profiles(id uuid primary key references auth.users,age_verified boolean default false,age_verified_at timestamptz);
 create function public.test_control() returns table(system_identifier text) language sql as $$select '${ident}'::text$$;`);
 return db;
};
const guarded=sql.replaceAll('pg_catalog.pg_control_system()','public.test_control()').replace("notify pgrst, 'reload schema';",'');
let db=await boot('WRONG');await assert.rejects(db.exec(guarded),/STOP: staging/);await db.exec('rollback');await db.close();
db=await boot('7703759698107299042');await db.exec(guarded);await db.exec(guarded);
const a=crypto.randomUUID(),b=crypto.randomUUID(),v1='identity-verification-'+crypto.randomUUID(),v2='identity-verification-'+crypto.randomUUID();
await db.query('insert into auth.users values($1),($2)',[a,b]);await db.query('insert into profiles(id) values($1),($2)',[a,b]);
const prep=async(u,v)=>db.query('select identity_verify_prepare($1,$2,$3)',[u,v,'a'.repeat(64)]);
const claim=async(u,v)=>db.query('select identity_verify_claim($1,$2)',[u,v]);
const done=async(u,v)=>db.query('select identity_verify_finish($1,$2,true,null,$3)',[u,v,'b'.repeat(64)]);
await prep(a,v1);await assert.rejects(claim(b,v1),/verification not found/);await claim(a,v1);await assert.rejects(claim(a,v1),/verification reused/);await done(a,v1);
assert.equal((await db.query('select age_verified from profiles where id=$1',[a])).rows[0].age_verified,true);
await prep(b,v2);await claim(b,v2);await assert.rejects(done(b,v2),/identity already used/);
await assert.rejects(claim(b,v2),/verification reused/);
for(let i=0;i<4;i++)await prep(a,'identity-verification-'+crypto.randomUUID());
await assert.rejects(prep(a,'identity-verification-'+crypto.randomUUID()),/rate limited/);
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
assert.equal((await db.query('select id,status from identity_verifications')).rows.length,5);
await assert.rejects(db.query('select nonce_hash from identity_verifications'),/permission denied/);
await assert.rejects(db.query('select di_hmac from identity_verified_users'),/permission denied/);
await assert.rejects(db.query('select identity_verify_claim($1,$2)',[a,v1]),/permission denied/);
await db.close();
// ── 테섭 실연동 연결(2026-12-02): 공개 키 · 서버 준비 스위치 · nonce 모양 · 복귀 페이지 ──
assert.equal(nonceOf(nonce),nonce);assert.equal(nonceOf(JSON.stringify(nonce)),nonce);assert.equal(nonceOf(JSON.stringify({n:nonce})),nonce);
for(const bad of [undefined,null,'',JSON.stringify({n:nonce,x:1}),JSON.stringify([nonce]),'a'.repeat(63),'z'.repeat(64)])assert.equal(nonceOf(bad),'');
for(const [label,cd] of [['quoted',JSON.stringify(nonce)],['object',JSON.stringify({n:nonce})]]){
 calls=[];r=await createHandler(on,fetcher({customData:cd}),9000,()=>now)(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,200,'customData '+label);
}
{ // 전화번호는 하이픈이 있어도 통과(없어도 통과), 이상한 값은 거부. 채널 pgProvider 는 DANAL 계열만.
 const withPhone=(phoneNumber,channel)=>async(url,opt={})=>{const res=await fetcher()(url,opt);if(!url.includes('api.portone.io/'))return res;const b=await res.json();return response({...b,channel,verifiedCustomer:{...b.verifiedCustomer,phoneNumber}});};
 for(const [ph,status] of [['010-1234-5678',200],['01012345678',200],[undefined,200],['abc',409]]){
  calls=[];r=await createHandler(on,withPhone(ph),9000,()=>now)(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,status,'phone '+ph);
 }
 calls=[];r=await createHandler(on,withPhone(undefined,{pgProvider:'DANAL'}),9000,()=>now)(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,200);
 calls=[];r=await createHandler(on,withPhone(undefined,{pgProvider:'HTML5_INICIS'}),9000,()=>now)(request({action:'complete',identityVerificationId:vid}));assert.equal(r.status,409);
}
// 공개 설정: (테섭 주소+테섭 DB) 또는 (운영 ag 주소+운영 DB) 에서만 ready, 섞이거나 다른 주소(tcg.mbbs.kr 등)는 항상 off. 키는 형식 검사.
assert.equal(idc.STAGING_PORTONE.storeId,'store-f3e1a7b5-465b-48ca-93f5-aa17becbf5a0');
assert.equal(idc.STAGING_PORTONE.channelKey,'channel-key-58ab7d69-64b4-4a82-ac86-84ae571db589');
const stg={isStaging:true,supabaseUrl:idc.STAGE_DB};
let pc=idc.publicConfig(stg,{hostname:idc.STAGE_HOST});
assert.equal(pc.ready,true);assert.equal(pc.redirectUrl,'https://'+idc.STAGE_HOST+'/age-verify-return.html');assert.equal(pc.channelKey,idc.STAGING_PORTONE.channelKey);
const prd={isStaging:false,supabaseUrl:idc.PROD_DB};
assert.equal(idc.PROD_HOST,'ag.violenceroyale.com');assert.equal(idc.PROD_DB,'https://htarwisgkkphutxxnuak.supabase.co');
pc=idc.publicConfig(prd,{hostname:'ag.violenceroyale.com'});
assert.equal(pc.ready,true);assert.equal(pc.redirectUrl,'https://ag.violenceroyale.com/age-verify-return.html');assert.equal(pc.siteTitle,'ag.violenceroyale.com');assert.equal(pc.channelKey,idc.STAGING_PORTONE.channelKey);
{ // 실제 config.js 로 운영 주소를 풀어도 ready (ag 만), tcg.mbbs.kr·workers.dev 후보 주소는 off
 const cfg=await import('../js/config.js');
 assert.equal(idc.publicConfig(cfg.resolveConfig({hostname:'ag.violenceroyale.com'}),{hostname:'ag.violenceroyale.com'}).ready,true);
 for(const h of ['tcg.mbbs.kr','vr-tcg-prod.notcold.workers.dev'])assert.equal(idc.publicConfig(cfg.resolveConfig({hostname:h}),{hostname:h}).ready,false,h);
 assert.equal(idc.publicConfig(cfg.resolveConfig({hostname:idc.STAGE_HOST}),{hostname:idc.STAGE_HOST}).ready,true);
}
for(const [c,l] of [[stg,{hostname:'ag.violenceroyale.com'}],[prd,{hostname:'tcg.mbbs.kr'}],[prd,{hostname:idc.STAGE_HOST}],[{isStaging:true,supabaseUrl:idc.PROD_DB},{hostname:'ag.violenceroyale.com'}],[{supabaseUrl:idc.PROD_DB},{hostname:'ag.violenceroyale.com'}],[{isStaging:false,supabaseUrl:idc.STAGE_DB},{hostname:'ag.violenceroyale.com'}],[{isStaging:true,supabaseUrl:'https://htarwisgkkphutxxnuak.supabase.co'},{hostname:idc.STAGE_HOST}]]){
 pc=idc.publicConfig(c,l);assert.equal(pc.ready,false);assert.equal(pc.channelKey,'');assert.equal(pc.redirectUrl,'');
}
assert.equal(idc.publicConfig(stg,{hostname:idc.STAGE_HOST},{storeId:'x',channelKey:'y'}).ready,false);
assert.equal(idc.SDK_SRC,'https://cdn.portone.io/v2/browser-sdk.js');
// 서버 준비 스위치: 서버 배포 확인 후 켬. 끄면(enabled:false) SDK·서버를 전혀 부르지 않는다.
assert.equal(idv.IDV_ENABLED,true,'IDV_ENABLED on after server deploy');
{
 let net=0,sdk=0;const sb={auth:{getSession:async()=>({data:{session:{access_token:'tok'}}})}};
 const f=async()=>{net++;throw Error('no network expected');};
 const P={requestIdentityVerification:async()=>{sdk++;return {};}};
 await assert.rejects(idv.startIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',channelKey:idc.STAGING_PORTONE.channelKey,PortOne:P,fetcher:f,enabled:false}),/not ready/);
 await assert.rejects(idv.completeIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',identityVerificationId:vid,fetcher:f,enabled:false}),/not ready/);
 assert.equal(net+sdk,0,'OFF makes no SDK/server call');
 // 켜졌을 때(enabled 주입) 전체 흐름: prepare → SDK(요청 모양) → complete. 시크릿은 클라이언트가 전혀 쓰지 않음.
 const seen=[];let sdkArgs=null;const mem=new Map();globalThis.sessionStorage={setItem:(k,v)=>mem.set(k,v),getItem:k=>mem.get(k)??null,removeItem:k=>mem.delete(k)};
 const f2=async(url,opt)=>{const b=JSON.parse(opt.body);seen.push(b.action);assert.equal(url,idc.STAGE_DB+'/functions/v1/identity-verify');assert.equal(opt.headers.authorization,'Bearer tok');
  return response(b.action==='prepare'?{ok:true,identityVerificationId:vid,storeId:idc.STAGING_PORTONE.storeId,customData:nonce}:{ok:true,verified:true});};
 const P2={requestIdentityVerification:async a=>{sdkArgs=a;assert.equal(mem.get('vrTcg.age.vid.v1'),vid,'ID remembered for mobile return');return {identityVerificationId:vid};}};
 const out=await idv.startIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',channelKey:idc.STAGING_PORTONE.channelKey,redirectUrl:'https://'+idc.STAGE_HOST+'/age-verify-return.html',siteTitle:idc.STAGE_HOST,PortOne:P2,fetcher:f2,enabled:true});
 assert.equal(out.verified,true);assert.deepEqual(seen,['prepare','complete']);
 assert.equal(sdkArgs.storeId,idc.STAGING_PORTONE.storeId);assert.equal(sdkArgs.channelKey,idc.STAGING_PORTONE.channelKey);assert.equal(sdkArgs.identityVerificationId,vid);
 assert.deepEqual(sdkArgs.customData,{n:nonce});assert.equal(sdkArgs.bypass.danal.AGELIMIT,19);assert.match(sdkArgs.redirectUrl,/\/age-verify-return\.html$/);
 assert.equal(mem.size,0,'remembered ID cleared after complete');
 await assert.rejects(idv.startIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',channelKey:idc.STAGING_PORTONE.channelKey,PortOne:{requestIdentityVerification:async()=>({code:'IDENTITY_VERIFICATION_CANCELED',message:'user cancel'})},fetcher:f2,enabled:true}),/USER_CANCEL/);
 const out2=await idv.completeIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',identityVerificationId:vid,fetcher:f2,enabled:true});assert.equal(out2.verified,true);
 // 함수 미배포(404) 는 별도 안내
 await assert.rejects(idv.completeIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',identityVerificationId:vid,fetcher:async()=>new Response('{}',{status:404}),enabled:true}),/function missing/);
 // 진단 코드: 단계 + 오류 code / HTTP 상태만 (개인정보 없음)
 const diagOf=async(over)=>{try{await idv.startIdentityVerification({sb,supabaseUrl:idc.STAGE_DB,anonKey:'k',channelKey:idc.STAGING_PORTONE.channelKey,siteTitle:'x',redirectUrl:'https://x/y',PortOne:P2,fetcher:f2,enabled:true,...over});return null;}catch(e){return e;}};
 const sdkThrow=Object.assign(Error('본인인증 창 호출에 실패하였습니다. 조건을 만족하는 본인인증 채널을 찾을 수 없습니다. 홍길동 010-1234-5678'),{code:'ALL_CHANNELS_NOT_SATISFIED'});
 let e=await diagOf({PortOne:{requestIdentityVerification:async()=>{throw sdkThrow;}}});
 assert.equal(idv.idvDiagnostic(e),'sdk-request:ALL_CHANNELS_NOT_SATISFIED');assert.equal(idv.idvMessage(e),idv.idvError('channel not ready'));assert(!idv.idvDiagnostic(e).includes('홍길동'));
 e=await diagOf({PortOne:{requestIdentityVerification:async()=>({code:'PG_PROVIDER_ERROR',message:'x'})}});assert.equal(idv.idvDiagnostic(e),'sdk:PG_PROVIDER_ERROR');
 e=await diagOf({fetcher:async()=>new Response(JSON.stringify({error:'identity verification configuration required'}),{status:503})});assert.equal(idv.idvDiagnostic(e),'prepare:http503:identity verification configuration required');
 e=await diagOf({fetcher:async()=>new Response('{}',{status:404})});assert.equal(idv.idvDiagnostic(e),'prepare:http404');
 e=await diagOf({fetcher:async()=>{throw new TypeError('Failed to fetch');}});assert.equal(idv.idvDiagnostic(e),'prepare:network');
 e=await diagOf({fetcher:async(u,o)=>JSON.parse(o.body).action==='prepare'?response({ok:true,identityVerificationId:'bad',storeId:'s',customData:nonce}):response({ok:true})});assert.equal(idv.idvDiagnostic(e),'prepare:bad-id');
 e=await diagOf({fetcher:async(u,o)=>JSON.parse(o.body).action==='prepare'?response({ok:true,identityVerificationId:vid,storeId:idc.STAGING_PORTONE.storeId,customData:nonce}):new Response(JSON.stringify({error:'underage'}),{status:403})});assert.equal(idv.idvDiagnostic(e),'complete:http403:underage');
 assert.equal(idv.idvDiagnostic(new Error('x'.repeat(100))).length<=47,true); assert.equal(idv.idvDiagnostic(Object.assign(Error('a'),{idvCode:'a<b>"c'})),'client:abc');
 assert.equal(idv.readReturn('https://x/y?code=ALL_CHANNELS_NOT_SATISFIED&message=zz','').code,'ALL_CHANNELS_NOT_SATISFIED');
 delete globalThis.sessionStorage;
}
// 모바일 복귀 주소 읽기: ID / 취소 / 실패 / 기억해 둔 ID / 쓰레기
const base='https://'+idc.STAGE_HOST+'/age-verify-return.html';
assert.equal(idv.readReturn(base+'?identityVerificationId='+vid+'&identityVerificationTxId=x','').identityVerificationId,vid);
assert.equal(idv.readReturn(base+'?code=IDENTITY_VERIFICATION_CANCELED&message=cancel','').cancel,true);
assert.deepEqual([idv.readReturn(base+'?code=FAIL&message=boom','').failed,idv.readReturn(base+'?code=FAIL&message=boom','').cancel],[true,false]);
assert.equal(idv.readReturn(base,vid).identityVerificationId,vid);assert.equal(idv.readReturn(base,''),null);assert.equal(idv.readReturn(base+'?identityVerificationId=evil','' ),null);assert.equal(idv.readReturn('not a url',''),null);
for(const c of ['underage','identity already used','verification reused','function missing','USER_CANCEL','identity verification disabled'])assert.notEqual(idv.idvError(c),idv.idvError('zzz'),c);
// 연결 확인: 게이트·복귀 페이지는 새 모듈만 쓰고(옛 CI 경로 age-verify*.js 안 씀), 시크릿 이름이 브라우저 코드에 없다.
const gateJs=await read('js/age-gate.js'),retJs=await read('js/age-verify-return.js'),idvJs=await read('js/identity-verify.js'),idcJs=await read('js/identity-config.js');
for(const js of [gateJs,retJs])assert(!/age-verify(?:-config)?\.js/.test(js),'no legacy CI client path');
assert.match(gateJs,/identity-verify\.js/);assert(!gateJs.includes('코드: ')&&!retJs.includes('코드: ')&&!gateJs.includes('age-gate-code')&&!gateJs.includes('ag-code'),'diagnostic code not shown to users');assert.match(gateJs,/console\.warn\('\[identity-verify\]'/);assert.match(gateJs,/IDV_ENABLED/);assert.match(gateJs,/canVerify = enabled && keys\.ready/);assert.match(gateJs,/otherProdHost = enabled && !keys\.ready && config\.environment === 'production'/);assert.match(gateJs,/href="https:\/\/ag\.violenceroyale\.com\/"/);assert.match(retJs,/IDV_ENABLED/);assert.match(retJs,/completeIdentityVerification/);
for(const js of [gateJs,retJs,idvJs,idcJs])assert(!/API_SECRET|CPPWD|IDV_DI_PEPPER|PortOne\s+['"]\s*\+|api\.portone\.io/.test(js),'no secrets / server API in browser code');
// CSP: 게임 화면(index.html·복귀 페이지)에는 CSP 가 없어 SDK 허용 목록이 필요 없다. 정적 법률 페이지만 default-src 'none' 이고 SDK 를 부르지 않는다.
for(const f of ['index.html','age-verify-return.html'])assert(!/Content-Security-Policy/i.test(await read(f)),f+' has no CSP (nothing to allow)');
assert.match(await read('age-verify-return.html'),/js\/age-verify-return\.js/);
// 운영 빌드에도 모바일 복귀 페이지가 들어간다(빠지면 다날에서 돌아올 때 404).
assert.match(await read('tools/build_production_assets.mjs'),/'age-verify-return\.html'/);assert.match(await read('tools/build_staging.mjs'),/age-verify-return\.html/);
// 게이트 켜기/끄기 SQL: 테섭 가드, 플래그만 바꿈.
for(const [ident,file,want] of [['WRONG','on',null],['7703759698107299042','on',true],['7703759698107299042','off',false]]){
 const t=(await read('supabase/age_gate_'+file+'_staging.sql')).replace('pg_catalog.pg_control_system()','public.test_control()');
 assert.doesNotMatch(t,/\b(?:truncate|delete from|drop table)\b/i);
 const d=new PGlite();await d.exec(`create function public.test_control() returns table(system_identifier text) language sql as $$select '${ident}'::text$$; create table public.app_flags(key text primary key,enabled boolean not null default false,updated_at timestamptz default now()); insert into public.app_flags(key) values('age_verification_required'),('other')`);
 if(want===null)await assert.rejects(d.exec(t),/STOP: staging/);
 else{await d.exec(t);assert.equal((await d.query("select enabled from app_flags where key='age_verification_required'")).rows[0].enabled,want);assert.equal((await d.query("select enabled from app_flags where key='other'")).rows[0].enabled,false);}
 await d.close();
}
console.log('Identity preview + DI HMAC handler + guarded SQL/RLS tests OK');
