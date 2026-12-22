import assert from 'node:assert/strict';
globalThis.Deno={serve(){},env:{get:()=> 'fixture'}};
const {handle}=await import('../supabase/functions/quest-kitchen/index.ts');
let charges=0, mode='', context;
globalThis.fetch=async(url,{body})=>{
  if(url.endsWith('/user'))return Response.json({id:'user'});
  const data=JSON.parse(body);
  if(url.endsWith('/cq_kitchen_order')){
    if(!data.p_result)return Response.json({ready:true});
    charges++;
    return Response.json(data.p_result);
  }
  context=JSON.parse(data.contents[0].parts[0].text);
  const meals=context.portions.map(({slot,calories},i)=>{
    const food=['Rice','Chicken','Apple','Toast'][i];
    return {slot,name:food,calories,minutes:mode==='slow'?40:15,protein:calories/8,carbs:calories/8,fat:0,
      ingredients:[{name:'Κινόα',english:mode==='badLabel'?'Κινόα':food,grams:100}],preparation:mode==='badMethod'?'Ζέστανε το ρύζι.':'Serve.'};
  });
  const text=JSON.stringify({summary:mode==='badSummary'?'Sample γεύμα':'Sample plan',meals});
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
};
const plan={remainingOnly:true,slots:['Lunch','Dinner','Snack'],style:'',options:['quick'],likes:'Rice',avoid:'Milk',notes:''};
const input={plan,language:'el',loggedFoods:['Omelet'],targets:{calories:3350,protein:167,carbs:437,fat:104},
  consumedToday:{calories:830,protein:40,carbs:100,fat:30}};
async function request(){
  const res=await handle(new Request('https://test.invalid',{method:'POST',headers:{authorization:'test'},
    body:JSON.stringify({id:'one',profile:'p',tool:'day',input})}));
  return res.json();
}
const left=await request();
assert.equal(context.language,'en');
assert.equal(left.meals[0].portion,'100 g Rice. Serve.');
assert.deepEqual(context.budget,{calories:2520,protein:127,carbs:337,fat:74});
assert.deepEqual(left.meals.map(m=>m.slot),plan.slots);
assert.equal(left.meals.reduce((n,m)=>n+m.calories,0),2520);
plan.remainingOnly=false;
assert.equal((await request()).meals.reduce((n,m)=>n+m.calories,0),3350);
plan.remainingOnly=true;
for(const change of [{avoid:'Rice'},{likes:'Banana'},{slots:[]},{slots:['Lunch','Lunch']}]){
  input.plan={...plan,...change};
  assert.equal((await request()).error,'day_plan');
}
input.plan=plan;
for(mode of ['slow','badLabel','badSummary','badMethod'])assert.equal((await request()).error,'day_plan');
const {readPortion}=await import('../src/components/dayPortion.ts');
const saved=readPortion('150 g Στήθος κοτόπουλου, 100 g Κινόα, 50 g Αγγούρι, 50 g Ντομάτα, 10 g Ελαιόλαδο, 5 g Λεμόνι. Cook quinoa. Toss with lemon juice.');
assert.deepEqual(saved.parts.map(p=>p.name),['Chicken breast','Quinoa','Cucumber','Tomato','Olive oil','Lemon']);
assert.equal(saved.method,'Cook quinoa. Toss with lemon juice.');
assert.equal(readPortion('1.5 g Salt. Mix.').parts[0].grams,1.5);
mode='';
input.loggedFoods=['Rice'];
assert.equal((await request()).error,'day_plan');
input.loggedFoods=[];
input.consumedToday.calories=3400;
assert.equal((await request()).error,'day_plan');
assert.equal(charges,2);
console.log('PASS: day budgets, slots, time, preferences, repeats and charges');
