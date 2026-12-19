// Offline role and upgrade checks. No hosted connection.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = new URL('../supabase/',import.meta.url);
const read = file => readFileSync(new URL(file,base),'utf8');
const a='00000000-0000-4000-8000-000000000001';
const b='00000000-0000-4000-8000-000000000002';
for (const legacy of [false,true]) {
 const db=new PGlite();
 const exec=sql=>db.exec(sql);
 const one=async sql=>(await db.query(sql)).rows[0];
 try {
 await exec(`create role anon; create role authenticated; create schema auth;
 grant usage on schema auth,public to authenticated,anon;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid',true)::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select current_setting('app.claims',true)::jsonb$$;`);
 if(legacy){
   await exec(read('schema.sql').replace(/create extension if not exists "pgcrypto";/i,''));
   await exec(`alter table meal_ingredients add column quantity_value numeric,add column food_key text;
   alter table custom_foods alter column calories drop not null,drop constraint custom_foods_calories_check;
   alter table meals alter column category drop not null,alter column source drop not null,
     alter column unit drop not null,alter column base_quantity drop not null;
   alter table scanned_foods_cache alter column base_protein drop not null,
     alter column base_carbs drop not null,alter column base_fat drop not null;
   insert into profiles(id) values('${a}');
   insert into custom_foods(user_id,name,unit,base_quantity,calories) values('${a}','Rice','g',100,null);
   grant all on all tables in schema public to anon,authenticated;
   create policy "Allow anon insert daily logging streaks" on daily_logging_streaks for insert to anon with check(true);`);
   for(const row of (await db.query(read('checks/firstapp-audit.sql'))).rows){
     if(row.table_name!=='daily_logging_streaks') await exec('alter table '+row.table_name+' disable row level security');
   }
 }
 for(const f of readdirSync(new URL('migrations/',base)).filter(f=>f.endsWith('.sql')).sort()){
   await db.transaction(tx=>tx.exec(read('migrations/'+f)));
 }
 const audit=(await db.query(read('checks/firstapp-audit.sql'))).rows;
 assert.equal(audit.length,9);
 for(const r of audit){
   assert(r.rls && !r.table_grants.anon.length && !r.table_grants.authenticated.includes('TRUNCATE'));
 }
 if(legacy) assert.equal((await one('select calories from custom_foods')).calories,null);
 await exec('set role anon');
 await assert.rejects(exec('select * from profiles'),/permission denied/);
 await assert.rejects(exec('select firstapp_profile()'),/permission denied/);
 await exec(`reset role; set role authenticated; set app.uid='${a}'`);
 const profile=(await one('select firstapp_profile() as id')).id;
 assert.notEqual(profile,a);
 assert.equal((await one('select firstapp_profile() as id')).id,profile);
 assert.equal((await one('select count(*)::int n from profiles')).n,1);
 assert.equal((await one('select count(*)::int n from token_transactions')).n,1);
 await exec(`insert into food_entries(user_id,name,entry_date,calories) values('${profile}','A',current_date,40);
 update profiles set display_name='A';
 insert into daily_logging_streaks(user_id) values('${profile}') on conflict(user_id) do update set current_streak=1;`);
 await assert.rejects(exec("update token_wallets set balance=999"),/permission denied/);
 await assert.rejects(exec("delete from token_transactions"),/permission denied/);
 await assert.rejects(exec("update profiles set auth_owner=null"),/permission denied/);
 const pay=(op,key)=>one(`select firstapp_token('${op}','request-${key}') as result`);
 assert.equal((await pay('unlock_water_intake',1)).result.balance,30);
 assert.equal((await pay('unlock_water_intake',1)).result.balance,30);
 await assert.rejects(pay('scan_food',1),/Conflicting/);
 await assert.rejects(pay('test_100',2),/Test account/);
 await assert.rejects(pay('unknown',3),/Unknown/);
 await pay('unlock_water_intake',4);
 await assert.rejects(pay('unlock_water_intake',5),/Insufficient/);
 assert.equal((await one('select balance from token_wallets')).balance,10);
 assert.equal((await one('select count(*)::int n from token_transactions')).n,3);
 await exec(`set app.claims='{"app_metadata":{"firstapp_tester":true}}'`);
 assert.equal((await pay('test_100',6)).result.balance,110);
 await exec(`set app.uid='${b}'; select firstapp_profile()`);
 assert.equal((await one('select count(*)::int n from food_entries')).n,0);
 await assert.rejects(exec(`insert into food_entries(user_id,name,entry_date,calories) values('${profile}','B',current_date,40)`),/row-level/);
 assert.equal((await pay('scan_food',1)).result.balance,48);
 console.log(legacy?'Hosted-shape upgrade PASS':'Fresh install PASS');
 }finally{await db.close()}
}
