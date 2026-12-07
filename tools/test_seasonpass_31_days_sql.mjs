// 시즌패스 이용 기간만 30일 → 31일 (supabase/seasonpass_31_days_20261207_staging.sql).
// 가격·즉시/매일 보상은 그대로. 이미 산 패스의 종료일은 건드리지 않음. 운영 파일은 테섭 식별번호에서 STOP.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const swap=s=>s.replaceAll('pg_catalog.pg_control_system()','public.test_payment_control()');
const STAGE='7703759698107299042', PROD='7692130048193495360';
const db=new PGlite();
const q=async(s,p=[])=>(await db.query(s,p)).rows;
const setDb=id=>db.exec(`select set_config('test.payment_db','${id}',false)`);
try{
  await db.exec(`create schema auth; create table auth.users(id uuid primary key);
    create table public.shop_products(
      sku text primary key, tab text not null, name text not null, blurb text not null default '',
      price_krw integer not null, month_max integer, acct_max integer, sort integer not null default 0,
      active boolean not null default true, reward jsonb not null, payment_sku text);
    create table public.shop_passes(
      user_id uuid not null references auth.users(id), sku text not null, seq integer not null,
      starts_on date not null, ends_on date not null, primary key(user_id,sku,seq));
    create function public.test_payment_control() returns table(system_identifier text)
      language sql as $$select current_setting('test.payment_db',true)$$;`);
  const uid=randomUUID();
  await q('insert into auth.users(id) values ($1)',[uid]);
  await db.exec(`insert into public.shop_products(sku,tab,name,blurb,price_krw,sort,reward,payment_sku) values
    ('pass_1','pass','프리미엄 시즌패스','30일 매일 프리미엄 소환권 1 · 무료 드링크 1 · 골드 5,000',5500,30,
     '{"pass":true,"days":30,"first":{},"daily":{"tickets":1,"drink_bound":1,"gold":5000}}',null),
    ('pass_2','pass','플러스 시즌패스','즉시 프리미엄 소환권 10 · 30일 매일 프리미엄 소환권 1 · 무료 드링크 2 · 골드 10,000 · 무료 심연석 50',22000,31,
     '{"pass":true,"days":30,"first":{"tickets":10},"daily":{"tickets":1,"drink_bound":2,"gold":10000,"gem_free":50}}',null),
    ('pass_3','pass','럭셔리 시즌패스','즉시 스페셜 소환권 30 · 유료 심연석 300 · 30일 매일 프리미엄 소환권 1 · 무료 드링크 2 · 골드·피·조각 10,000 · 무료 심연석 100',44000,32,
     '{"pass":true,"days":30,"first":{"special_tickets":30,"gem_paid":300},"daily":{"tickets":1,"drink_bound":2,"gold":10000,"blood":10000,"shard":10000,"gem_free":100}}',null),
    ('gem_100','charge','심연석 100','첫 구매 2배',1100,1,'{"gem_paid":100,"gem_free":0,"first_double":true}','gem_100')`);
  await q("insert into public.shop_passes(user_id,sku,seq,starts_on,ends_on) values ($1,'pass_1',1,'2026-11-01','2026-11-30')",[uid]);
  const beforePass=await q("select starts_on::text s, ends_on::text e, (ends_on-starts_on+1)::int n from shop_passes where user_id=$1",[uid]);
  const beforeDaily=await q("select sku, reward-'days' r, price_krw from shop_products where sku in ('pass_1','pass_2','pass_3','gem_100') order by sku");

  const stg=swap(await read('supabase/seasonpass_31_days_20261207_staging.sql'));
  const prod=swap(await read('supabase/production/20261207/seasonpass_31_days_production.sql'));
  const stgCheck=swap(await read('supabase/seasonpass_31_days_20261207_check_staging.sql'));
  const prodCheck=swap(await read('supabase/production/20261207/seasonpass_31_days_check_production.sql'));

  await setDb(PROD);
  await assert.rejects(db.exec(stg),/STOP: season pass 31 days staging only/);
  await db.exec('rollback');
  await setDb(STAGE);
  await assert.rejects(db.exec(prod),/STOP: season pass 31 days production only/);
  await db.exec('rollback');

  await setDb(STAGE);
  await db.exec(stg);
  await db.exec(stg); // idempotent
  const after=await q("select sku,blurb,price_krw,(reward->>'days')::int days,reward-'days' rest,payment_sku from shop_products where sku in ('pass_1','pass_2','pass_3') order by sku");
  assert.deepEqual(after.map(r=>[r.sku,r.price_krw,r.days,r.payment_sku]),[
    ['pass_1',5500,31,null],['pass_2',22000,31,null],['pass_3',44000,31,null]]);
  for(const r of after){
    assert.match(r.blurb,/31일/);
    assert.doesNotMatch(r.blurb,/30일/);
  }
  assert.match(after[2].blurb,/소환권 30/); // ticket count must stay
  const afterDaily=await q("select sku, reward-'days' r, price_krw from shop_products where sku in ('pass_1','pass_2','pass_3','gem_100') order by sku");
  assert.deepEqual(afterDaily,beforeDaily);
  const afterPass=await q("select starts_on::text s, ends_on::text e, (ends_on-starts_on+1)::int n from shop_passes where user_id=$1",[uid]);
  assert.deepEqual(afterPass,beforePass);
  assert.equal(afterPass[0].n,30);

  const chk=(await db.query(stgCheck)).rows[0];
  assert.equal(chk.ok,true,JSON.stringify(chk));
  assert.equal(chk.pass_days_prices,'pass_1=31:5500,pass_2=31:22000,pass_3=31:44000');
  const wrong=(await db.query(prodCheck)).rows[0];
  assert.equal(wrong.ok,false);

  await setDb(PROD);
  await db.exec(prod);
  const prodOk=(await db.query(prodCheck)).rows[0];
  assert.equal(prodOk.ok,true,JSON.stringify(prodOk));
  console.log('seasonpass 31 days sql ok');
}finally{await db.close();}
