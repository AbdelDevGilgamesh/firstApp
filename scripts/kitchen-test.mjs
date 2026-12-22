// Run with Node 24. No network or customer credentials required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const source = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
let serve;
const environment = { SUPABASE_URL:'https://fixture.invalid', SUPABASE_SERVICE_ROLE_KEY:'test', GEMINI_API_KEY:'fixture' };
globalThis.Deno = {serve(fn){serve=fn},env:{get:key=>environment[key]}};
await import('../supabase/functions/quest-kitchen/index.ts');
let commits = 0;
let providerCalls = 0;
let mode = 'ok';
let count;
let target = 130;
let attempts = 0;
const dish = {name:'Rice',portion:'100 g',calories:130,protein:3,carbs:28,fat:1};
globalThis.fetch = async (url,options) => {
  if(url.endsWith('/auth/v1/user')) return Response.json({id:'owner'});
  const data=JSON.parse(options.body);
  if(url.endsWith('/rpc/cq_kitchen_order')){
    assert.equal(data.p_actor,'owner');
    if(mode==='low')return Response.json({message:'Insufficient tokens'},{status:400});
    if(!data.p_result && data.p_tool!=='freeze')return Response.json({ready:true});
    if(data.p_tool==='report')assert.equal(data.p_result.stats.average,150);
    commits++;
    return Response.json({item:{result:data.p_result}});
  }
  assert.match(url,/generativelanguage/);
  providerCalls++;
  if(mode==='down')return new Response(null,{status:503});
  const result = {summary:'Example',inventory:['Rice'],meals:Array(count).fill(dish)};
  if(count===3){
    result.meals=[dish,{...dish,name:'Toast'},{...dish,name:'Fruit'}];
    if(target===600){
      attempts++;
      assert.match(data.systemInstruction.parts[0].text,/each close to 600 kcal/);
      result.meals=result.meals.map((m,i)=>({...m,calories:[500,750,600][i],protein:20,carbs:30,fat:25,
        ingredients:[{name:m.name,grams:100},{name:'Seeds',grams:10}],preparation:'Mix.'}));
      if(mode==='retry' && attempts===1) delete result.meals[0].ingredients;
      if(mode==='broken') result.meals[1].ingredients[0].grams=-10;
    }
    if(mode==='duplicate')result.meals[2].name=' RICE! ';
    if(mode==='offTarget')result.meals[2].calories=350;
  }
  if(mode==='bad')result.meals=[{...dish,calories:-1}];
  const text=JSON.stringify(result);
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
};
async function request(tool){
  return serve(new Request('https://fixture.invalid/',{method:'POST',headers:{authorization:'Bearer fixture'},
    body:JSON.stringify({tool,profile:'profile',id:'id',today:'2026-12-22',
      input:{preferences:{avoid:mode==='excluded'?'fruit':'',snackKcal:target},notes:'Rice',days:Array.from({length:7},(_,i)=>({date:'2026-12-'+(16+i),count:i<2?1:0,calories:i<2?150:0}))},photo:tool==='fridge'?'/9j/fixture':undefined})}));
}
for (const [key,n] of Object.entries({snack:3,swap:2,optimize:1,day:3,week:21,report:0,fridge:2,freeze:0})){
  count=n;
  const res=await request(key);
  assert.equal(res.status,200,key);
  if(key==='snack')assert.equal((await res.json()).item.result.meals.length,3);
  if(key==='week')assert.equal((await res.json()).item.result.meals.at(-1).day,7);
}
assert.equal(commits,8);
assert.equal(providerCalls,7);
for (mode of ['low','bad','down','incomplete']){
  count=1;
  assert.equal((await request('week')).status,422);
  assert.equal(commits,8);
}
assert.equal(providerCalls,10);
for(mode of ['excluded','offTarget','duplicate','incomplete']){
  count=mode==='incomplete'?2:3;
  assert.equal((await request('snack')).status,422);
  assert.equal(commits,8);
}
assert.equal((await request('unknown')).status,400);
target=600;
count=3;
mode='retry';
const sized=await request('snack');
assert.equal(sized.status,200);
const choices=(await sized.json()).item.result.meals;
assert.deepEqual(choices.map(m=>m.calories),[600,600,600]);
assert.deepEqual(choices.map(m=>m.protein),[24,16,20]);
assert.deepEqual(choices.map(m=>m.fat),[30,20,25]);
assert.deepEqual(choices.map(m=>m.carbs),[36,24,30]);
assert.equal(choices[0].portion,'120 g Rice, 12 g Seeds. Mix.');
assert.equal(choices[1].portion,'80 g Toast, 8 g Seeds. Mix.');
assert.equal(attempts,2);
assert.equal(commits,9);
mode='broken';
const invalid=await request('snack');
assert.equal(invalid.status,422);
assert.equal((await invalid.json()).error,'snack_target');
assert.equal(attempts,4);
assert.equal(commits,9);
target=undefined;
mode='ok';
assert.equal((await request('snack')).status,200);
assert.equal(commits,10);
const streak=source('src/services/streakService.ts').split('export async function loadLoggingStreak')[0].replace(/^import .*$/gm,'');
const calculate=Function(stripTypeScriptTypes(streak).replaceAll('export ','')+';return [calculateLoggingStreak,getLocalDateKey,addDays]')();
const [calc,today,shift]=calculate;
const date = n=>shift(today(),n);
const entries=[0,-2,-3].map(n=>({date:date(n)}));
assert.equal(calc(entries).currentStreak,1);
assert.equal(calc(entries,[date(-1)]).currentStreak,3);
assert.equal(calc(entries.slice(1),[date(-1)]).currentStreak,2);
assert.equal(calc(entries,[date(-1)]).longestStreak,3);
assert.equal(calc(entries,[date(-1)]).lastLoggedDate,today());
console.log('PASS: orders, invalid output, provider failures, low balance and freeze behavior');
