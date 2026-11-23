// 네트워크/실제 DB/키 없이 동작하는 본인인증 보안 회귀 검사.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {PGlite} from '@electric-sql/pglite';
import {createHandler, ageOn, hmacHex, sameHex, portoneConfig} from '../supabase/functions/identity-verify/handler.mjs';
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
console.log('Identity preview + DI HMAC handler + guarded SQL/RLS tests OK');
