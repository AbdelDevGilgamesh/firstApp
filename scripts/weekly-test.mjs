import assert from 'node:assert/strict';
globalThis.Deno={serve(){},env:{get:()=> 'fixture'}};
const {handle}=await import('../supabase/functions/quest-kitchen/index.ts');
const repairs=[];
let charges=0, mode='ok', tries=0;
globalThis.fetch=async(url,{body})=>{
  if(url.endsWith('/user'))return Response.json({id:'user'});
  const data=JSON.parse(body);
  if(url.endsWith('/cq_kitchen_order')){
    if(!data.p_result)return Response.json({ready:true});
    charges++;
    return Response.json(data.p_result);
  }
  tries++;
  if(mode==='down')return new Response(null,{status:503});
  const payload=JSON.parse(data.contents[0].parts[0].text);
  const {alternatives,budget}=payload;
  const portions=alternatives?Array(mode==='short'?2:alternatives).fill(payload.portions[0]):payload.portions;
  if(alternatives && (payload.portions.length!==1 || budget.calories!==portions[0].calories))throw Error('budget');
  const meals=portions.map(({slot,calories},i)=>{
    const label=slot==='Lunch'?'Chicken':'Rice';
    return {slot,name:slot+' '+label+' '+i,calories,minutes:15,protein:calories/8,carbs:calories/8,fat:0,
      ingredients:[{english:label,grams:100}],preparation:'Serve.'};
  });
  if(mode==='repair'||mode==='stuck'){
    const {slot}=portions[0];
    if(payload.missing){
      repairs.push([slot,payload.missing,payload.avoid,payload.alreadyUsed.length]);
      for(const m of meals)m.name+=' alternative';
      if(mode==='stuck')for(const m of meals)m.ingredients=[{english:'Milk',grams:100}];
    }else{
      meals.splice(({Breakfast:7,Lunch:6,Dinner:6,Snack:10})[slot]);
      meals.push({...meals[0],name:'Milk',ingredients:[{english:'Milk',grams:100}]},
        {...meals[0],name:'No weight',ingredients:[]},{...meals[0],name:'Bad macros',protein:0,carbs:0});
    }
  }
  if(mode==='partial')meals[tries===1?0:1].minutes=0;
  if(mode==='logged' || mode==='missing'){
    const limit=mode==='missing'?6:({Breakfast:7,Lunch:7,Dinner:7,Snack:9})[portions[0].slot];
    meals.splice(limit);
    meals.push({...meals[0],name:'Milk',ingredients:[{english:'Milk',grams:100}]});
  }
  const text=JSON.stringify({summary:'Sample plan',meals:meals.reverse()});
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
};
const plan={start:'2026-12-22',count:3,leftovers:false,remainingOnly:true,slots:['Breakfast','Lunch','Dinner','Snack'],style:'',options:['budget'],likes:'',avoid:'',notes:'Chicken'};
async function request(tool){
  const input={[tool==='week'?'week':'plan']:plan,style:mode==='short'?'high_protein':'balanced',loggedFoods:[],targets:{calories:3350,protein:167,carbs:437,fat:104},
    consumedToday:{calories:830,protein:40,carbs:100,fat:30}};
  const res=await handle(new Request('https://test.invalid',{method:'POST',headers:{authorization:'test'},
    body:JSON.stringify({id:'one',profile:'p',tool,today:plan.start,input})}));
  return res.json();
}
mode='partial';
const day=await request('day');
assert.equal(tries,2);
assert.equal(day.meals.length,4);
assert.equal(day.meals[0].name,'Breakfast Rice 0');
mode='down';
const backup=await request('day');
assert.equal(backup.meals.reduce((n,m)=>n+m.calories,0),2520);
assert.ok(backup.meals[1].portion.includes('chicken'));
plan.avoid='Chicken';
assert.equal((await request('day')).error,'day_plan');
mode='ok';
assert.equal((await request('week')).error,'week_plan');
assert.equal(charges,2);
plan.avoid='Dairy';
plan.likes='Chicken';
for(const count of [1,2,3,4,5,6]){
  plan.likes=count===1?'Rice':'Chicken';plan.count=count;plan.leftovers=count===4;
  const {meals,week}=await request('week');
  assert.equal(meals.length,7*count);
  assert.equal(new Set(meals.map(m=>m.day+'-'+m.slot)).size,7*count);
  for(let n=1;n<=7;n++)assert.equal(meals.filter(m=>m.day===n).reduce((v,m)=>v+m.calories,0),3350);
  assert.equal(meals[0].name===meals[count].name,plan.leftovers);
  for(const m of meals)assert.ok(week.reserve[m.slot].length===3 && week.reserve[m.slot].every(r=>r.calories===m.calories));
}
assert.equal(charges,8);
console.log('PASS daily chicken, partial retry, exclusions, weekly budgets, leftovers and swaps');

mode='short';
Object.assign(plan,{count:3,leftovers:false,notes:'',likes:'',avoid:'',options:[]});
const recovered=await request('week');
assert.equal(recovered.meals.length,21);
assert.ok(recovered.meals.every(m=>m.portion.includes(' g ')));
for(const slot of ['Breakfast','Lunch','Dinner']){
  const choices=[...recovered.meals.filter(m=>m.slot===slot),...recovered.week.reserve[slot]];
  assert.equal(new Set(choices.map(m=>m.name)).size,10);
}
mode='down';
assert.equal((await request('week')).error,'week_plan');
assert.equal(charges,9);
console.log('PASS: partial weekly responses, 21 meals, swaps, provider outage');
mode='logged';
Object.assign(plan,{count:4,notes:'Simple meals',avoid:'Milk'});
const full=await request('week');
assert.equal(full.meals.length,28);
assert.deepEqual(Object.values(full.week.reserve).map(a=>a.length),[0,0,0,2]);
assert.ok(full.meals.every(m=>!m.portion.includes('Milk')));
assert.equal(charges,10);
mode='missing';
for(const count of [4,0,7,2.5]){
  plan.count=count;
  assert.equal((await request('week')).error,'week_plan');
}
assert.equal(charges,10);
console.log('PASS 1–6 slots, complete week with missing swaps, no charge on incomplete or invalid requests');
mode='repair';
plan.count=4;
const repaired=await request('week');
assert.deepEqual(repairs.sort(),[['Dinner',1,'Milk',6],['Lunch',1,'Milk',6]]);
assert.equal(repaired.meals.length,28);
assert.equal(new Set(repaired.meals.map(m=>m.name)).size,28);
assert.ok(repaired.meals.every(m=>!m.portion.includes('Milk')));
assert.equal(charges,11);
mode='stuck';
assert.deepEqual(await request('week'),{error:'week_plan',missing:{Lunch:1,Dinner:1}});
assert.equal(charges,11);
console.log('PASS 7/6/6/10 recovery, per-slot diagnostics and rejected repairs cost nothing');
