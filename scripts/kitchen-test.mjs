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
let recent=[];
let likes='';
let avoid='';
const dish = {name:'Rice',portion:'100 g',calories:130,protein:3,carbs:28,fat:1};
globalThis.fetch = async (url,options) => {
  if(url.endsWith('/auth/v1/user')) return Response.json({id:'owner'});
  const data=JSON.parse(options.body);
  if(url.endsWith('/rpc/cq_kitchen_history')){
    assert.equal(options.headers.Authorization,'Bearer fixture');
    assert.equal(data.p_profile,'profile');
    return Response.json({items:recent});
  }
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
    result.meals=result.meals.map(m=>({...m,ingredients:[{name:m.name,english:m.name,grams:100}],preparation:'Serve.'}));
    if(mode==='bread' || mode==='recover'){
      result.meals=['Banana','Egg','Avocado'].map(topping=>({...dish,name:topping+' toast',
        ingredients:[{name:'Whole wheat bread',english:'Whole wheat bread',grams:30},
          {name:topping,english:topping,grams:35}],preparation:'Toast and top.'}));
    }
    if(mode.startsWith('creamy')){
      const context=JSON.parse(data.contents[0].parts[0].text);
      assert.equal(context.preferences.avoid,'Gluten');
      assert.deepEqual(context.preferences.tastes,['creamy']);
      const snack=(name,...foods)=>({...dish,name,preparation:'Blend until creamy.',
        ingredients:foods.map(english=>({english,name:english,grams:50}))});
      const yogurt=snack('Gluten-free berry bowl','Greek yogurt','Strawberries');
      const dip=snack('Herbed dip','Cottage cheese','Dill');
      const shake=snack('Banana shake','Banana','Milk');
      const unsafe=snack('Creamy toast','Whole wheat bread','Ricotta');
      if(mode==='creamyPool')result.meals=[unsafe,yogurt,{...dish},dip,shake];
      if(mode==='creamySplit'){
        const retry=data.systemInstruction.parts[0].text.includes('Previous set');
        result.meals=retry?[unsafe,dip,shake]:[yogurt,dip,unsafe];
      }
      if(mode==='creamyBlocked')result.meals=[dip,yogurt,{...unsafe,name:'Gluten-free sandwich'}];
    }
    if(mode==='hidden')result.meals[0].ingredients[0].english='Whole wheat bread';
    if(mode==='invented')result.meals[0].ingredients=[{name:'Moon crystals',english:'Moon crystals',grams:100}];
    if(mode==='recover' && !data.systemInstruction.parts[0].text.includes('Previous set'))result.meals[1].ingredients=[{name:'Peanut butter',english:'Peanut butter',grams:20}];
    if(mode==='sameFoods')result.meals[2].ingredients=result.meals[1].ingredients;
    if(mode==='nonsense')result.meals[0].ingredients=[{name:'Gluten',english:'Gluten',grams:40}];
    if(mode==='dairy')result.meals[2].ingredients=[{name:'Yaourt',english:'Greek yogurt',grams:120}];
    if(mode==='badMacros')result.meals[1].protein=200;
    if(mode==='recent')assert.equal(JSON.parse(data.contents[0].parts[0].text).recentSnacks[0].name,'Another title');
    if(target===600){
      attempts++;
      assert.match(data.systemInstruction.parts[0].text,/each close to 600 kcal/);
      result.meals=result.meals.map((m,i)=>({...m,calories:[500,750,600][i],protein:20,carbs:30,fat:[30,60,45][i],
        ingredients:[{name:m.name,english:m.name,grams:100},{name:'Seeds',english:'Seeds',grams:10}],preparation:'Mix.'}));
      if(mode==='retry' && attempts===1) delete result.meals[0].ingredients;
      if(mode==='broken') result.meals[1].ingredients[0].grams=-10;
    }
    if(mode==='duplicate')result.meals[2].name=' RICE! ';
    if(mode==='offTarget')result.meals[2].calories=350;
  }
  if(data.systemInstruction.parts[0].text.includes('Improve the specific meal')){
    const input=JSON.parse(data.contents[0].parts[0].text);
    assert.ok(Array.isArray(input.recentMeals));
    result.meals=['Chicken','Egg','Tofu'].map(name=>({...dish,name:name+' rice bowl',calories:500,protein:32,carbs:60,fat:14,
      ingredients:[{name:'Rice',english:'Rice',grams:150},{name,english:name,grams:110}],
      change:'Add '+name+' for more protein.',preparation:'Serve warm.'}));
    if(mode==='noChange')delete result.meals[0].change;
    if(mode==='unrelated')result.meals[0].ingredients.shift();
  }
  if(mode==='bad')result.meals=[{...dish,calories:-1}];
  if(data.contents[0].parts[1]?.inlineData){
    assert.deepEqual(data.contents[0].parts[1].inlineData,{mimeType:'image/jpeg',data:'/9j/fixture'});
    assert.deepEqual(JSON.parse(data.contents[0].parts[0].text),{language:'en'});
    assert.match(data.systemInstruction.parts[0].text,/prepared dish/);
    const recipe={...dish,summary:'Fluff the rice with a fork.',clearDish:true,
      ingredients:[{name:'Rice',amount:'35 g',visible:true},{name:'Water',amount:'70 ml',visible:false}],
      steps:[{instruction:'Rinse.',phase:'prep',minutes:2},{instruction:'Cook.',phase:'cook',minutes:14}]};
    if(mode==='unclear')recipe.clearDish=false;
    if(mode==='noVisible')recipe.ingredients[0].visible=false;
    if(mode==='noTime')delete recipe.steps[0].minutes;
    if(mode==='noAmount')delete recipe.ingredients[0].amount;
    if(mode==='negativeTime')recipe.steps[1].minutes=-2;
    if(mode==='duplicateStep')recipe.steps[1]=recipe.steps[0];
    if(mode==='badMacros')recipe.fat=99;
    if(mode==='unsafe')recipe.unusable=true;
    if(mode==='short')recipe.steps.pop();
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(recipe)}]}}]});
  }
  const text=JSON.stringify(result);
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
};
async function request(tool){
  return serve(new Request('https://fixture.invalid/',{method:'POST',headers:{authorization:'Bearer fixture'},
    body:JSON.stringify({tool,profile:'profile',id:'id',today:'2026-12-22',
      input:{language:'en',preferences:{mealKcal:tool==='optimize'?600:undefined,tastes:mode.startsWith('creamy')?['creamy']:[],likes,avoid:mode==='excluded'?'fruit':avoid,snackKcal:target},notes:'Rice',days:Array.from({length:7},(_,i)=>({date:'2026-12-'+(16+i),count:i<2?1:0,calories:i<2?150:0}))},photo:tool==='recipe'&&mode!=='noPhoto'?'/9j/fixture':undefined})}));
}
for (const [key,n] of Object.entries({snack:3,optimize:1,day:3,week:21,report:0,recipe:1,freeze:0})){
  count=n;
  const res=await request(key);
  assert.equal(res.status,200,key);
  if(key==='recipe'){
    const result=(await res.json()).item.result;
    assert.equal(result.meals.length,1);
    assert.equal(result.recipe.steps[1].minutes,14);
    assert.equal(result.recipe.ingredients[1].visible,false);
    assert.ok(!JSON.stringify(result).includes('/9j/'));
  }
  if(key==='snack')assert.equal((await res.json()).item.result.meals.length,3);
  if(key==='week')assert.equal((await res.json()).item.result.meals.at(-1).day,7);
}
assert.equal(commits,7);
assert.equal(providerCalls,6);
for (mode of ['low','bad','down','incomplete']){
  count=1;
  assert.equal((await request('week')).status,422);
  assert.equal(commits,7);
}
assert.equal(providerCalls,9);
for(mode of ['excluded','offTarget','duplicate','incomplete']){
  count=mode==='incomplete'?2:3;
  assert.equal((await request('snack')).status,422);
  assert.equal(commits,7);
}
assert.equal((await request('unknown')).status,400);
target=600;
count=3;
mode='retry';
const sized=await request('snack');
assert.equal(sized.status,200);
const choices=(await sized.json()).item.result.meals;
assert.deepEqual(choices.map(m=>m.name),['Toast','Fruit','Rice']); // valid first-pass dishes retained
const order=['Rice','Toast','Fruit'];
choices.sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name));
assert.deepEqual(choices.map(m=>m.calories),[600,600,600]);
assert.deepEqual(choices.map(m=>m.protein),[24,16,20]);
assert.deepEqual(choices.map(m=>m.fat),[36,48,45]);
assert.deepEqual(choices.map(m=>m.carbs),[36,24,30]);
assert.equal(choices[0].portion,'120 g Rice, 12 g Seeds. Mix.');
assert.equal(choices[1].portion,'80 g Toast, 8 g Seeds. Mix.');
assert.equal(attempts,2);
assert.equal(commits,8);
mode='broken';
const invalid=await request('snack');
assert.equal(invalid.status,422);
assert.equal((await invalid.json()).error,'snack_target');
assert.equal(attempts,4);
assert.equal(commits,8);
target=undefined;
mode='ok';
assert.equal((await request('snack')).status,200);
assert.equal(commits,9);
likes='Bread';
// The default fixture has toast only in the middle. The whole set must be refused.
assert.equal((await request('snack')).status,422);
assert.equal(commits,9);
mode='bread';
const bread=await request('snack');
assert.equal(bread.status,200);
assert.ok((await bread.json()).item.result.meals.every(m=>m.portion.includes('Whole wheat bread')));
mode='ok';
likes='Strawberries';
assert.equal((await request('snack')).status,422);
likes='';
for (mode of ['invented','sameFoods','nonsense','badMacros','dairy','recent']){
  avoid=mode==='dairy'?'Peanuts, dairy':'';
  recent=mode==='recent'?[{tool:'snack',result:{meals:[{name:'Another title',foods:['Rice']}]}}]:[];
  const res=await request('snack');
  assert.equal(res.status,422,mode);
  assert.equal((await res.json()).error,'snack_choices');
}
assert.equal(commits,10);
recent=[];
mode='bread';
likes='Bread';
avoid='gluten';
assert.equal((await request('snack')).status,422);
assert.equal(commits,10);
avoid='Peanuts, dairy';
mode='recover';
const before=providerCalls;
assert.equal((await request('snack')).status,200);
assert.equal(providerCalls,before+2);
assert.equal(commits,11);
mode='ok';
likes='Rice, bread, fruit';
assert.equal((await request('snack')).status,200);
likes='Bread, fruit';
mode='hidden';
assert.equal((await request('snack')).status,422);
assert.equal(commits,12);
likes='';
avoid='Gluten';
for (mode of ['creamySplit','creamyPool','creamyBlocked']) {
  const start=commits, calls=providerCalls;
  const response=await request('snack');
  if(mode==='creamyBlocked'){
    assert.equal(response.status,422);
    assert.equal(commits,start);
  } else {
    assert.equal(response.status,200,mode);
    const meals=(await response.json()).item.result.meals;
    assert.deepEqual(meals.map(m=>m.name),['Gluten-free berry bowl','Herbed dip','Banana shake']);
    assert.equal(commits,start+1);
    assert.equal(providerCalls-calls,mode==='creamyPool'?1:2);
  }
}
target=undefined;
mode='ok';
likes='Rice';
avoid='Gluten';
const optimized=await request('optimize');
assert.equal(optimized.status,200);
const meals=(await optimized.json()).item.result.meals;
assert.equal(meals.length,3);
assert.ok(meals.every(m=>m.change && m.calories===600 && m.portion.includes('180 g Rice')));
const charged=commits;
for(mode of ['noChange','unrelated','excludeEgg','recentMeal','missingLike']){
  likes=mode==='unrelated'?'':mode==='missingLike'?'Salmon':'Rice';
  avoid=mode==='excludeEgg'?'Eggs':'';
  recent=mode==='recentMeal'?[{tool:'optimize',result:{meals:[meals[0]]}}]:[];
  const failed=await request('optimize');
  assert.equal(failed.status,422,mode);
  assert.equal((await failed.json()).error,'meal_choices');
  assert.equal(commits,charged);
}
const callsBefore=providerCalls;
mode='noPhoto';
for(const key of ['swap','fridge','recipe'])assert.equal((await request(key)).status,400);
assert.equal(providerCalls,callsBefore);
for(mode of ['down','unclear','unsafe','noTime','negativeTime','duplicateStep','short','noAmount','badMacros','noVisible']){
  const response=await request('recipe');
  assert.equal(response.status,422,mode);
  assert.equal((await response.json()).error,['unclear','unsafe'].includes(mode)?'unclear_dish':'recipe_incomplete');
  assert.equal(commits,charged);
}
assert.match(source('supabase/migrations/20261222120500_photo_recipe.sql'),/\('recipe',5,'Photo to recipe'\)/);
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
console.log('PASS: photo recipes, retired tools, snack filtering, partial retries, billing, provider errors and freezes');
