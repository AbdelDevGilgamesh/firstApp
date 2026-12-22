import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const uid='00111111-0000-4000-8000-000000000001',id='00111111-0000-4000-8000-000000000002';
await db.exec(`create schema cq_rewards;create schema cq_private;create schema auth;
create role authenticated;create role anon;
create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;
create table profiles(id uuid,auth_owner uuid);create table cq_private.pairs(device uuid,profile uuid);
create table token_wallets(id uuid,user_id uuid,balance int);
create table token_transactions(user_id uuid,wallet_id uuid,type text,amount int,reason text,request_key text,unique(user_id,reason),unique(user_id,request_key));
create table food_entries(user_id uuid,entry_date date,food_key text,name text,calories numeric,protein numeric);
create table cq_private.kitchen(profile uuid,request_id uuid,result jsonb,tool text,created_at date default current_date);
insert into profiles values('${uid}','${uid}');insert into token_wallets values('${uid}','${uid}',0)`);
import {coachReport} from '../supabase/functions/quest-kitchen/coach.ts';
await db.exec(readFileSync(new URL('../supabase/migrations/20261222200000_weekly_coach.sql',import.meta.url),'utf8'));
const today=(await db.query('select current_date::text as d')).rows[0].d;
const act=async(action,key=id,water={},user=uid)=>(await db.query('select cq_coach($1,$2,$3,$4,$5) r',[user,action,today,key,water])).rows[0].r;
const input={targets:{protein:120,calories:2100},coach:{waterGoal:2000,waterDays:3,foods:[{name:'Rice',date:today,protein:5}]},days:Array.from({length:7},(_,i)=>({
  date:new Date(Date.parse(today)-(6-i)*86400000).toISOString().slice(0,10),count:i===6?1:0,calories:2100,protein:90,carbs:100,fat:50}))};
const generate=async()=>({summary:'Log your lunch as soon as you finish eating.'});
const make=()=>coachReport(input,today,generate);
const sparse=await make();
assert.equal(sparse.coach.kind,'log');
assert.equal(sparse.coach.calories,1);
assert.equal(sparse.coach.highlight.name,'Rice');
await assert.rejects(coachReport(input,today,async()=>({summary:'You consistently exceed your target.'})),/quality/);
input.days.forEach(d=>d.count=1);
const protein=await make();
assert.equal(protein.coach.kind,'protein');
input.days.forEach(d=>d.protein=120);
const water=await make();
assert.equal(water.coach.kind,'water');
const ids=[id,id.replace(/2$/,'3'),id.replace(/2$/,'4')];
for(const [i,result] of [sparse,protein,water].entries()){
  await db.query("insert into cq_private.kitchen(profile,request_id,result,tool)values($1,$2,$3,'report')",[uid,ids[i],result]);
}
assert.equal((await act('list')).length,3);
await assert.rejects(act('start',id,{},id),/unavailable/);
assert.equal((await act('start')).run.progress,0);
await assert.rejects(act('start',ids[1]),/already active/);
await assert.rejects(act('claim'),/Incomplete/);
await db.exec("insert into food_entries select '"+uid+"',current_date-i,'x','Food',350,case when i<5 then 120 else 90 end from generate_series(0,6)i");
for(const [i,key] of ids.entries()){
  await act('start',key);
  await db.query("update cq_private.kitchen set result=jsonb_set(result,'{coach,run,start}',to_jsonb((current_date-6)::text)) where request_id=$1",[key]);
  if(i===2)await assert.rejects(act('claim',key,{[today]:9999}),/Incomplete/);
  const totals=Object.fromEntries(input.days.slice(2).map(d=>[d.date,2000]));
  assert.equal((await act('read',key,totals)).run.progress,i===0?7:5);
  assert.equal((await act('claim',key)).run.claimed,true);
  await act('claim',key);
  await db.query("update cq_private.kitchen set result=jsonb_set(result,'{coach,run,start}',to_jsonb((current_date-7)::text)) where request_id=$1",[key]);
}
assert.equal((await db.query('select balance from token_wallets')).rows[0].balance,11);
console.log('PASS coach, sparse data, three quests, ownership, overlap, incomplete claims and replay');
await db.close();

globalThis.Deno={serve(){},env:{get:()=> 'fixture'}};
const {handle}=await import('../supabase/functions/quest-kitchen/index.ts');
let charges=0,valid=false;
globalThis.fetch=async(url,{body})=>{
  if(url.endsWith('/user'))return Response.json({id:'user'});
  const data=JSON.parse(body);
  if(url.endsWith('/cq_kitchen_order')){
    if(!data.p_result)return Response.json({ready:true});
    charges++;
    return Response.json(data.p_result);
  }
  const text=JSON.stringify(valid?await generate():{summary:'Protein shake after 3 workouts.'});
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
};
const order=async()=>handle(new Request('https://test.invalid',{method:'POST',headers:{authorization:'test'},
  body:JSON.stringify({id:'one',profile:'p',tool:'report',today,input})}));
assert.equal((await order()).status,422);
assert.equal(charges,0);
valid=true;
input.coach.prior={kind:'log',progress:5};
const report=await (await order()).json();
assert.equal(report.stats.count,7);
assert.equal(report.coach.previous.progress,5);
assert.equal(report.coach.kind,'water');
assert.equal(charges,1);
console.log('PASS report endpoint, previous quest, invalid advice and billing');
