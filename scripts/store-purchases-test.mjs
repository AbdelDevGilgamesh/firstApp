// Node 24 with @electric-sql/pglite. No payment service or real wallet is used.
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { appFor, authentic, purchaseEvent, verifyWebhook } from '../supabase/functions/store-purchases/verify.ts';
import { catalog, matchProduct, activePlan } from '../src/services/tokenCatalog.ts';

const config = { environment: 'PRODUCTION', signingKey: 'fixture', authorization: '', android: 'appAndroid', ios: 'appIos' };
const profile = randomUUID(), owner = randomUUID(), device = randomUUID();
const db = new PGlite();
await db.exec(`
  create schema cq_rewards; create schema cq_private; create schema auth;
  create role authenticated; create role anon; create role service_role;
  grant usage on schema cq_rewards to authenticated,service_role;
  create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
  create table profiles(id uuid primary key,auth_owner uuid);
  create table cq_private.pairs(device uuid,profile uuid);
  create table token_wallets(id uuid,user_id uuid,balance int check(balance>=0));
  create table token_transactions(id uuid default gen_random_uuid(),user_id uuid,wallet_id uuid,
    type text constraint token_transactions_type_check check(type='initial'),amount int,reason text);
  insert into profiles values('${profile}','${owner}');
  insert into token_wallets values(gen_random_uuid(),'${profile}',0);
  insert into cq_private.pairs values('${device}','${profile}');
`);
const dir='supabase/migrations/';
await db.exec(readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('_store_purchases.sql')),'utf8'));
await db.exec(readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('_store_receipt_status.sql')),'utf8'));
const one = async (sql,args=[]) => (await db.query('select '+sql+' as result',args)).rows[0].result;
const state = () => one('cq_store_state($1)',[profile]);
await db.exec(`set role authenticated; set test.uid='${owner}'`);
const {customer}=await state();
assert.ok(customer);
assert.equal((await state()).customer,customer);
await db.exec(`set test.uid='${device}'`);
assert.equal((await state()).customer,null);
await db.exec(`set test.uid='${randomUUID()}'`);
await assert.rejects(state(),/Profile unavailable/);

let stamp = Date.now();
const event = (changes={}) => ({
  store:'PLAY_STORE',environment:'PRODUCTION',app_id:config.android,app_user_id:customer,
  is_family_share:false,type:'NON_RENEWING_PURCHASE',product_id:'cq_pack_300',
  price:19.99,transaction_id:'pack1',id:randomUUID(),event_timestamp_ms:++stamp,...changes
});
const paid = event();
const raw = Buffer.from(JSON.stringify({ event:paid }));
const t=Math.floor(Date.now()/1000);
const sig='t='+t+',v1='+createHmac('sha256',config.signingKey).update(t+'.').update(raw).digest('hex');
assert.ok(authentic(raw,sig,config.signingKey));
assert.ok(!authentic(raw,sig+'0',config.signingKey));
assert.ok(!authentic(Buffer.concat([raw,Buffer.from(' ')]),sig,config.signingKey));
assert.ok(!authentic(raw,sig,config.signingKey,(t+301)*1000));
assert.ok(!authentic(raw,sig,''));
const authorization = 'Bearer '+randomBytes(32).toString('hex');
const headerConfig = {...config, signingKey:'', authorization};
const headers = new Headers({authorization});
assert.equal(appFor('PLAY_STORE',headerConfig),config.android);
assert.ok(verifyWebhook(raw,headers,headerConfig));
assert.deepEqual(purchaseEvent(paid,headerConfig),purchaseEvent(paid,config));
assert.equal(purchaseEvent(event({environment:'SANDBOX'}),headerConfig),null);
assert.ok(!verifyWebhook(raw,new Headers(),headerConfig));
assert.ok(!verifyWebhook(raw,new Headers({authorization:'Bearer '+randomBytes(32).toString('hex')}),headerConfig));
assert.ok(!verifyWebhook(raw,new Headers({authorization:authorization.slice(7)}),headerConfig));
for(const invalid of ['', 'Bearer short', 'Bearer '+'z'.repeat(64)]) {
  const incomplete = {...headerConfig,authorization:invalid};
  assert.equal(appFor('PLAY_STORE',incomplete),'');
  assert.ok(!verifyWebhook(raw,new Headers({authorization:invalid}),incomplete));
}
const both = {...config, authorization};
assert.ok(!verifyWebhook(raw,headers,both));
headers.set('X-RevenueCat-Webhook-Signature','invalid');
assert.ok(!verifyWebhook(raw,headers,both));
headers.set('X-RevenueCat-Webhook-Signature',sig);
assert.ok(verifyWebhook(raw,headers,both));
console.log('PASS webhook authorization, configuration checks and HMAC precedence');
for(const bad of [{store:'TEST_STORE'},{environment:'SANDBOX'},{app_id:'unknown'},{is_family_share:true},
  {product_id:'cq_pack_900'}, {type:'RENEWAL'}, {type:'TEST'}, {period_type:'TRIAL'}, {price:0}, {price:null},
  {type:'CANCELLATION',product_id:'cq_monthly_600:monthly',cancel_reason:'UNSUBSCRIBE'},
  {type:'RENEWAL',product_id:'cq_monthly_600:annual'}]) assert.equal(purchaseEvent(event(bad),config),null);
const apply = e => {
  const x=purchaseEvent(e,config);
  assert.ok(x);
  return one('cq_store_apply($1,$2,$3,$4,$5,$6,$7,$8)',[x.p_customer,x.p_store,x.p_env,x.p_product,
    x.p_receipt,x.p_event,x.p_action,x.p_stamp]);
};
await assert.rejects(apply(paid),/permission denied/);
await db.exec('set role anon');
await assert.rejects(apply(paid),/permission denied/);
await db.exec('set role service_role');
assert.equal(await apply(paid),300);
assert.equal(await apply(paid),0);
const status = (receipt='pack1',product='cq_pack_300',env='PRODUCTION') =>
  one('cq_store_receipt_status($1,$2,$3,$4,$5)',[customer,'PLAY_STORE',env,product,receipt]);
await db.exec(`set role authenticated; set test.uid='${owner}'`);
assert.deepEqual(await status(), {tx:(await state()).latest,refunded:false});
assert.equal(await status('another'),null);
assert.equal(await status('pack1','cq_pack_600'),null);
assert.equal(await status('pack1','cq_pack_300','SANDBOX'),null);
await db.exec(`set test.uid='${device}'`);
assert.equal(await status(),null);
await db.exec(`set test.uid='${randomUUID()}'`);
assert.equal(await status(),null);
await db.exec('set role anon');
await assert.rejects(status(),/permission denied/);
await db.exec('set role service_role');
assert.equal(await apply(event()),0);
await assert.rejects(apply(event({product_id:'cq_pack_600'})),/Conflicting receipt/);
assert.equal(await apply(event({product_id:'cq_pack_600',transaction_id:'pack2'})),600);
const monthly={type:'INITIAL_PURCHASE',product_id:'cq_monthly_600:monthly',transaction_id:'sub1'};
assert.equal(await apply(event(monthly)),600);
assert.equal(await apply(event({...monthly,type:'RENEWAL',transaction_id:'sub2'})),600);
const apple={type:'INITIAL_PURCHASE',product_id:'cq_monthly_300',store:'APP_STORE',app_id:config.ios,transaction_id:'apple'};
assert.equal(await apply(event(apple)),300);
const refund=event({...apple,type:'CANCELLATION',price:-15});
assert.equal(await apply(refund),-300);
assert.equal(await apply(event({...apple,type:'REFUND_REVERSED'})),300);
assert.equal(await apply({...refund,id:randomUUID()}),0);
assert.equal(await apply(event({type:'CANCELLATION',transaction_id:'late'})),0);
assert.equal(await apply(event({transaction_id:'late'})),0);
await db.exec(`set role authenticated; set test.uid='${device}'`);
assert.ok((await state()).latest);
await db.exec('reset role');
assert.equal(await one('(select balance from token_wallets)'),2400);
assert.equal(await one('(select sum(amount)::int from token_transactions)'),2400);
await db.exec('update token_wallets set balance=17');
assert.equal(await apply(event({type:'CANCELLATION'})),-17);
assert.equal(await one("(select outstanding from cq_rewards.receipts where receipt='pack1')"),283);
await db.exec(`set test.uid='${owner}'`);
assert.equal((await status()).refunded,true);
assert.equal(await apply(event({type:'REFUND_REVERSED'})),17);
assert.equal((await status()).refunded,false);
console.log('PASS receipt confirmation matches the owner, store, environment, product, transaction and refund state');
assert.equal(await one('(select balance from token_wallets)'),17);
// Exercise the actual Edge Function with a local replacement for the PostgREST transport.
const env = { RC_WEBHOOK_SIGNING_KEY:config.signingKey, RC_ANDROID_APP_ID:config.android,
  RC_STORE_ENVIRONMENT:'PRODUCTION', SUPABASE_URL:'https://example.invalid', SUPABASE_SERVICE_ROLE_KEY:'fixture' };
let handler, rpcCalls=0;
const originalFetch=globalThis.fetch;
globalThis.Deno={serve:fn=>{handler=fn;},env:{get:key=>env[key]}};
globalThis.fetch=async (url,opts)=>{
  assert.equal(url,env.SUPABASE_URL+'/rest/v1/rpc/cq_store_apply');
  assert.equal(opts.headers.Authorization,'Bearer fixture');
  if (++rpcCalls===1) return new Response(null,{status:503});
  const args=JSON.parse(opts.body);
  await one('cq_store_apply($1,$2,$3,$4,$5,$6,$7,$8)',[args.p_customer,args.p_store,args.p_env,
    args.p_product,args.p_receipt,args.p_event,args.p_action,args.p_stamp]);
  return new Response('OK');
};
try {
  await import('../supabase/functions/store-purchases/index.ts');
  const url='https://example.invalid/store-purchases?store=PLAY_STORE';
  assert.equal((await (await handler(new Request(url))).json()).ready,true);
  const deliver=async (payload, signed=true)=>{
    const body=JSON.stringify({event:payload});
    const stamp=Math.floor(Date.now()/1000);
    const digest=createHmac('sha256',config.signingKey).update(stamp+'.'+body).digest('hex');
    const headers=signed?{'X-RevenueCat-Webhook-Signature':'t='+stamp+',v1='+digest}:{};
    return (await handler(new Request(url,{method:'POST',body,headers}))).status;
  };
  const receipt=event({transaction_id:'retry'});
  await db.exec('set role service_role');
  assert.equal(await deliver(receipt,false),401);
  assert.equal(await deliver({...receipt,store:'TEST_STORE',environment:'SANDBOX'}),200);
  assert.equal(rpcCalls,0);
  assert.equal(await deliver(receipt),503);
  assert.equal(await deliver(receipt),200);
  assert.equal(await deliver(receipt),200);
  await db.exec('reset role');
  assert.equal(await one('(select balance from token_wallets)'),317);
  assert.equal((await status('retry')).tx,(await state()).latest);
  console.log('PASS webhook through receipt status, retry after delivery failure, single 300-token credit');
  delete env.RC_WEBHOOK_SIGNING_KEY;
  assert.equal((await (await handler(new Request(url))).json()).ready,false);
  env.RC_WEBHOOK_AUTHORIZATION=authorization;
  assert.equal((await (await handler(new Request(url))).json()).ready,true);
  const viaHeader=async (payload,value=authorization)=>(await handler(new Request(url,{
    method:'POST',headers:{Authorization:value},body:JSON.stringify({event:payload}),
  }))).status;
  const next=event({transaction_id:'header-receipt'});
  await db.exec('set role service_role');
  const before=rpcCalls;
  assert.equal(await viaHeader(next,'Bearer invalid'),401);
  assert.equal(await deliver(next),401);
  assert.equal(await viaHeader({...next,environment:'SANDBOX'}),200);
  assert.equal(await viaHeader({...next,app_id:'wrong'}),200);
  assert.equal(rpcCalls,before);
  assert.equal(await viaHeader(next),200);
  assert.equal(await viaHeader(next),200);
  await db.exec('reset role');
  assert.equal(await one('(select balance from token_wallets)'),617);
  assert.equal((await status('header-receipt')).tx,(await state()).latest);
  console.log('PASS header webhook through wallet, rejects wrong credentials, ignores unrelated events and deduplicates delivery');
} finally {
  globalThis.fetch=originalFetch;
  delete globalThis.Deno;
}
await db.close();
console.log('PASS signed payments, role isolation, renewals, duplicate receipts, partial and out-of-order refunds');
for (const item of catalog) for (const android of [true,false]) {
  const product={identifier:item.id+(item.monthly&&android?':monthly':''),price:15,priceString:'€15',
    productCategory:item.monthly?'SUBSCRIPTION':'NON_SUBSCRIPTION',subscriptionPeriod:item.monthly?'P1M':null};
  assert.equal(matchProduct(item,product,android),true);
  assert.equal(matchProduct(item,{...product,identifier:'other'},android),false);
  assert.equal(matchProduct(item,{...product,price:0},android),false);
  if(item.monthly) assert.equal(matchProduct(item,{...product,subscriptionPeriod:'P1Y'},android),false);
}
assert.equal(activePlan(['cq_monthly_600:monthly']),'cq_monthly_600');
assert.equal(activePlan(['cq_pack_300']),undefined);
console.log('PASS Android and iOS catalog and plan recognition');
