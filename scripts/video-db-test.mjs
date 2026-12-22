import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const uid='00111111-0000-4000-8000-000000000001',id='00111111-0000-4000-8000-000000000002';
await db.exec(`create schema cq_rewards;create schema cq_private;create schema auth;
create role service_role;create role authenticated;create role anon;
create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;
create table profiles(id uuid,auth_owner uuid);create table cq_private.pairs(device uuid,profile uuid);
create table token_wallets(id uuid,user_id uuid,balance int);
create table token_transactions(user_id uuid,wallet_id uuid,type text,amount int,reason text,request_key text,unique(user_id,request_key));
create table food_entries(user_id uuid,entry_date date,food_key text,name text,calories numeric);
create table cq_private.kitchen(profile uuid,request_id uuid,result jsonb,tool text,frozen date,created_at date default current_date);
insert into profiles values('${uid}','${uid}');insert into token_wallets values('${uid}','${uid}',100)`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261222220000_video_recipe.sql',import.meta.url),'utf8'));
let balance=100;
for(const [i,[tool,price]] of Object.entries({recipe:5,recipe_short:8,recipe_long:12,recipe_youtube:15}).entries()){
  const key=id.slice(0,-1)+String(4+i);
  const order=async result=>(await db.query('select cq_kitchen_order($1,$1,$2,$3,$4,current_date) r',[uid,key,tool,result])).rows[0].r;
  assert.equal((await order(null)).ready,true);
  balance-=price;
  assert.equal((await order({recipe:{}})).balance,balance);
  assert.equal((await order(null)).balance,balance);
}
assert.equal((await db.query('select cq_recipes($1) r',[uid])).rows[0].r.length,4);
await assert.rejects(db.query('select cq_recipes($1)',[id]),/Profile unavailable/);
console.log('PASS paid recipe pricing, retry, private library');
await db.close();
