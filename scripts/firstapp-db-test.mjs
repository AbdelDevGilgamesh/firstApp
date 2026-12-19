// Offline only. No connection string, Expo secrets or linked project needed.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const path = p=>new URL('../supabase/'+p,import.meta.url);
const read = p=>readFileSync(path(p),'utf8');
const db = new PGlite();
const rows = async sql=>(await db.query(sql)).rows;
const apply = sql=>db.transaction(tx=>tx.exec(sql));
const migration=read('migrations/20261219120000_firstapp_recent_lists.sql');
const undo=read('rollback/recent-lists.sql');
const audit=()=>rows(read('checks/firstapp-audit.sql'));
const count=async()=> (await rows("select indexname from pg_indexes where indexname like 'firstapp%recent_v1'")).length;
try {
 await db.exec(`create role anon; create role authenticated; create schema auth;
 create function auth.uid() returns uuid language sql stable as 'select null::uuid';`);
 assert.equal((await audit()).filter(r=>r.present).length,0);
 const baseline=read('migrations/20261219110000_firstapp_baseline.sql');
 const ownership=read('migrations/20261219130000_firstapp_ownership.sql');
 await apply(baseline);
 assert((await audit()).every(r=>r.rls && !r.policies.some(p=>p.roles.includes('anon'))));
 await apply(migration); await apply(ownership);
 await db.exec('drop schema public cascade; create schema public; create table profiles(id uuid)');
 await assert.rejects(apply(baseline),/Partial/);
 await db.exec('drop table profiles');
 // Core Postgres provides gen_random_uuid. No other pgcrypto functions are used.
 await db.exec(read('schema.sql').replace(/create extension if not exists "pgcrypto";/i,''));
 const before=await audit();
 assert.equal(before.filter(r=>r.present).length,9);
 const seed=`insert into profiles(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
 insert into custom_foods(user_id,name,base_quantity,unit) select id,'Rice',100,'g' from profiles;
 insert into meals(user_id,name,calories) select id,'Lunch',120 from profiles;
 insert into meal_ingredients(user_id,meal_id,food_id,name,quantity,unit,calories) select user_id,id,'rice','Rice',100,'g',120 from meals;
 insert into scanned_foods_cache(user_id,barcode,name,base_quantity,unit,base_calories)
 select id,'001','Rice',100,'g',120 from profiles;
 insert into food_entries(user_id,name,calories,entry_date) select id,'Rice',120,current_date from profiles;
 insert into token_wallets(user_id) select id from profiles;
 insert into token_transactions(user_id,wallet_id,type,amount,reason) select user_id,id,'initial',50,'test' from token_wallets;
 insert into daily_logging_streaks(user_id,current_streak,longest_streak) select id,1,1 from profiles;`;
 await db.exec(seed);
 await apply(baseline);
 const wrongMeal="update meal_ingredients set meal_id=(select id from meals where user_id<>meal_ingredients.user_id limit 1)";
 const wrongWallet="update token_transactions set wallet_id=(select id from token_wallets where user_id<>token_transactions.user_id limit 1)";
 await db.exec(wrongMeal);
 assert.equal(Number((await rows(read("checks/firstapp-owners.sql"))).find(r=>r.link==="ingredient").unexpected_rows),2);
 await assert.rejects(apply(ownership),/Ownership mismatch/);
 await db.exec('update meal_ingredients set meal_id=(select id from meals where user_id=meal_ingredients.user_id)');
 await apply(ownership); await apply(ownership);
 await assert.rejects(db.exec(wrongMeal),/foreign key/);
 await assert.rejects(db.exec(wrongWallet),/foreign key/);
 await db.exec('begin; delete from meals; delete from token_wallets;');
 assert.equal((await rows('select * from meal_ingredients')).length,0);
 assert.equal((await rows('select * from token_transactions where wallet_id is null and user_id is not null')).length,2);
 await db.exec('rollback');
 await apply(read('rollback/ownership.sql'));
 const snapshot=async()=>Promise.all(before.map(r=>rows('select * from public.'+r.table_name+' order by id')));
 const data=await snapshot();
 await db.exec('alter table meal_ingredients rename constraint meal_ingredients_meal_id_fkey to different_key');
 await assert.rejects(apply(ownership),/Unexpected meal key/);
 await db.exec('alter table meal_ingredients rename constraint different_key to meal_ingredients_meal_id_fkey');
 const initialData=await snapshot();
 await apply(migration);
 await apply(ownership);
 assert.deepEqual(await snapshot(),initialData);
 await apply(read('rollback/ownership.sql'));
 await apply(undo);
 assert.deepEqual(await snapshot(),initialData);
 await apply(migration); await apply(migration);
 assert.equal(await count(),3);
 assert.deepEqual(await snapshot(),data);
 const access=list=>list.map(({indexes,estimated_rows,...rest})=>rest);
 assert.deepEqual(access(await audit()),access(before));
 await db.exec(`insert into scanned_foods_cache(user_id,barcode,name,base_quantity,unit,base_calories)
 select id,'001','Rice',100,'g',125 from profiles on conflict(user_id,barcode) do update set base_calories=excluded.base_calories;
 insert into daily_logging_streaks(user_id,current_streak,longest_streak) select id,2,2 from profiles on conflict(user_id) do update set current_streak=2,longest_streak=2;`);
 assert.equal((await rows('select * from daily_logging_streaks where current_streak=2')).length,2);
 assert.equal((await rows('select * from scanned_foods_cache where base_calories=125')).length,2);
 // Compare current full-list plans with a possible future paginated query.
 await db.exec(`insert into profiles(id) select gen_random_uuid() from generate_series(1,98);
 insert into custom_foods(user_id,name,base_quantity,unit,created_at) select id,'Test '||n,100,'g',now()-n*interval '1 minute' from profiles cross join generate_series(1,200) n;
 insert into meals(user_id,name,calories,created_at) select id,'Test '||n,120,now()-n*interval '1 minute' from profiles cross join generate_series(1,200) n;
 insert into scanned_foods_cache(user_id,barcode,name,base_quantity,unit,base_calories,created_at)
 select id,'test'||n,'Test',100,'g',120,now()-n*interval '1 minute' from profiles cross join generate_series(1,200) n;
 analyze custom_foods; analyze meals; analyze scanned_foods_cache;`);
 for (const t of ['custom_foods','meals','scanned_foods_cache']) {
  for (const limit of ['',' limit 30']) {
   const plan=await rows("explain select * from "+t+" where user_id='00000000-0000-4000-8000-000000000001' order by created_at desc"+limit);
   console.log(t,limit||'full list',plan.map(p=>p['QUERY PLAN'].split('  (cost')[0]).slice(0,2));
  }
 }
 const sizes=async()=>Promise.all(before.map(r=>rows("select count(*) from public."+r.table_name)));
 const after=await sizes();
 await apply(undo); assert.equal(await count(),0); assert.deepEqual(await sizes(),after);
 await db.exec('create index existing_meal_order on meals(user_id,created_at)');
 await apply(migration); assert.equal(await count(),2); await apply(undo);
 assert.equal((await rows("select indexname from pg_indexes where indexname='existing_meal_order'")).length,1);
 await db.exec('alter table scanned_foods_cache rename to missing_cache');
 await assert.rejects(apply(migration),/does not exist/);
 assert.equal(await count(),0);
 console.log('PASS: audit, 9 tables, 2 profiles, replay, access metadata, upserts, rollback, existing index, atomic failure');
} finally {await db.close()}
