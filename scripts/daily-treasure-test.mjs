// Node 24, with @electric-sql/pglite installed for the isolated wallet fixture.
import { PGlite } from '@electric-sql/pglite';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { verify } from '../supabase/functions/max-reward/verify.ts';
import { presentRewardedAd } from '../src/services/rewardedAd.ts';

const profile = randomUUID(), owner = randomUUID(), device = randomUUID();
const db = new PGlite();
await db.exec(`
  create schema cq_rewards; create schema cq_private; create schema auth;
  create role authenticated; create role anon; create role service_role;
  grant usage on schema cq_rewards to authenticated;
  create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
  create table profiles(id uuid primary key, auth_owner uuid, age integer);
  create table cq_private.pairs(device uuid,profile uuid);
  create table token_wallets(id uuid,user_id uuid,balance int);
  create table token_transactions(id uuid default gen_random_uuid(),user_id uuid,wallet_id uuid,
    type text constraint token_transactions_type_check check (type='initial'),amount int,reason text);
  insert into profiles values('${profile}','${owner}',17);
  insert into token_wallets values(gen_random_uuid(),'${profile}',100);
  insert into cq_private.pairs values('${device}','${profile}');
`);
await db.exec(readFileSync('supabase/migrations/20261223151747_daily_treasure.sql','utf8'));
const one = async (sql, args = []) => (await db.query('select ' + sql + ' as result',args)).rows[0].result;
const state = (action='status',ticket=null) => one('cq_ad_state($1,$2,$3)',[profile,action,ticket]);
const credit = (ticket,event=randomUUID()) => one('cq_ad_credit($1,$2)',[ticket,event]);
await db.exec(`set role authenticated; set test.uid='${owner}'`);
assert.equal((await state('start')).eligible,false);
await assert.rejects(credit(randomUUID()), /permission denied/);
await db.exec(`reset role; update profiles set age=30; set role authenticated; set test.uid='${randomUUID()}'`);
await assert.rejects(state('start'),/Profile unavailable/);
await db.exec(`set test.uid='${owner}'`);
const skipped = (await state('start')).ticket;
assert.ok(skipped);
await db.exec(`set test.uid='${device}'`);
assert.equal((await state('start')).ticket,null);
assert.equal((await state('cancel',skipped)).count,0);
const ticket = (await state('start')).ticket;
const event = randomUUID(), unit = 'a123456789abcdef', key = 'fixture-key';
const signature = createHash('sha256').update(unit+'5tokens'+ticket+event+key).digest('hex');
const params = new URLSearchParams({EVENT_ID:event,AD_UNIT_ID:unit,CURRENCY:'tokens',AMOUNT:'5',
  EVENT_TOKEN_ALL:signature,CUSTOM_DATA:ticket});
assert.deepEqual(await verify(params,unit,key),{p_ticket:ticket,p_event:event});
for (const [name,value] of [['CUSTOM_DATA',randomUUID()],['EVENT_ID',randomUUID()],['AMOUNT','55'],
  ['CURRENCY','other'],['EVENT_TOKEN_ALL','0'.repeat(64)]]) {
  const invalid=new URLSearchParams(params);
  invalid.set(name,value);
  assert.equal(await verify(invalid,unit,key),null);
}
assert.equal(await verify(params,'',key),null);
assert.equal(await verify(params,unit,''),null);
params.append('AMOUNT','5');
assert.equal(await verify(params,unit,key),null);
await db.exec('set role service_role');
assert.equal(await credit(ticket,event),true);
assert.equal(await credit(ticket,event),false);
assert.equal(await credit(ticket),false);
assert.equal(await credit(skipped,event),false);
assert.equal(await credit(randomUUID()),false);
await db.exec('set role authenticated');
assert.equal((await state()).count,1);
for (let i=2; i<=3; i++) {
  const ad = await state('start');
  await db.exec('set role service_role');
  assert.equal(await credit(ad.ticket),true);
  await db.exec('set role authenticated');
  assert.equal((await state()).count,i);
}
assert.equal((await state('start')).ticket,null);
await db.exec('reset role');
assert.equal(await credit(skipped),false);
assert.equal(await one('(select balance from token_wallets)'),115);
assert.equal(await one('(select count(*)::int from token_transactions where amount=5)'),3);
await db.exec('update cq_rewards.ad_sessions set reward_day=reward_day-1');
assert.equal((await state()).count,0);
const late=(await state('start')).ticket;
await db.exec('update cq_rewards.ad_sessions set started_at=now()-interval \'6 minutes\', reward_day=reward_day-1');
assert.equal(await credit(late),true);
assert.equal((await state()).count,0);
assert.ok((await state('start')).ticket);
await db.close();
console.log('PASS signed callback, permissions, owner/paired cap, duplicate events, wallet and rollover');

for (const mode of ['complete','skip','blocked','displayFail','noFill','timeout']) {
  const handlers = new Map();
  const info={adUnitId:unit};
  let ready=false, shown=false;
  const ads=new Proxy({
    isAdReady:async()=>ready,
    loadAd:()=>{
      if (mode==='timeout') return;
      ready=mode!=='noFill';
      handlers.get(ready?'AdLoaded':'AdLoadFailed')(info);
    },
    showAd:(id,placement,data)=>{
      assert.deepEqual([id,placement,data],[unit,'daily_treasure',ticket]);
      shown=true;
      if (mode==='displayFail') return handlers.get('AdFailedToDisplay')(info);
      handlers.get('AdReceivedReward')({adUnitId:'other'});
      if (mode==='complete') handlers.get('AdReceivedReward')(info);
      handlers.get('AdHidden')(info);
    },
  },{get(target,name) {
    if (name in target) return target[name];
    const eventName=name.replace(/^(add|remove)|EventListener$/g,'');
    return name.startsWith('add') ? fn=>handlers.set(eventName,fn) : ()=>handlers.delete(eventName);
  }});
  const result=presentRewardedAd(ads,unit,async()=>mode==='blocked'?null:ticket,()=>true,20);
  await assert.rejects(presentRewardedAd(ads,unit,async()=>ticket,()=>true),/in progress/);
  if (['complete','skip','blocked'].includes(mode)) {
    assert.equal(await result,{complete:'pending',skip:'skipped',blocked:'blocked'}[mode]);
  } else await assert.rejects(result,/timeout|No ad|failed to display/);
  assert.equal(shown,['complete','skip','displayFail'].includes(mode));
  assert.equal(handlers.size,0);
}
console.log('PASS mock MAX completion, skip, cap, load/display failure, timeout, double tap and cleanup');
