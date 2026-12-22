import {dailyContext,dailyPrompt,englishMeal,englishText} from './day.ts';
import {checkChoices} from './snacks.ts';

type Context=ReturnType<typeof dailyContext>;
type Portion=Context['portions'][number];
type Generate=(data:unknown,prompt:string)=>Promise<any>;
type Validate=(tool:'day',m:any,i:number,kcal:number)=>{name:string;portion:string;calories:number;protein:number;carbs:number;fat:number};
function prepare(m:any,p:Portion,c:Context,validate:Validate){
  const meal=englishMeal(m);
  if(!Number.isInteger(meal.minutes)||meal.minutes<1||meal.minutes>1440||
    (c.options.includes('quick')&&meal.minutes>30))throw Error('duration');
  const dish=validate('day',meal,0,p.calories);
  if(c.loggedFoods.some((v:string)=>v.trim().toLowerCase()===dish.name.trim().toLowerCase()))throw Error('repeat');
  const avoid=[c.avoid,c.style==='vegetarian'?'meat, beef, pork, chicken, turkey, lamb, fish, seafood, shrimp, bacon, ham, duck, prawns':''].filter(Boolean).join(',');
  const candidate={...dish,slot:p.slot,minutes:meal.minutes,ingredients:meal.ingredients};
  checkChoices([candidate],{avoid},[],'en');
  return candidate;
}
type Candidate=ReturnType<typeof prepare>;
function display({ingredients,...dish}:Candidate){return dish;}
function likes(meals:Candidate[],c:Context){
  if(!c.likes.trim())return true;
  try{
    checkChoices([{...meals[0],ingredients:meals.flatMap(m=>m.ingredients)}],{likes:c.likes},[],'en');
    return true;
  }catch{return false;}
}
function slotOf(m:any){return String(m?.slot??'').trim().toLowerCase();}
function reason(e:unknown){
  const code=e instanceof Error?e.message:'';
  return ['provider','incomplete','language','duration','meal','quality','target','excluded','repeat'].includes(code)?code:'format';
}

// Weighed, single-serving alternatives for simple chicken requests only.
// They pass the same portion scaling, exclusions and nutrition checks as AI meals.
function chicken(p:Portion,c:Context){
  if(!/^(chicken|chicken breast)$/i.test(c.notes.trim())||
    !['balanced','high_protein','bulking','cutting','mediterranean',undefined].includes(c.style))return;
  const recipe=(name:string,calories:number,protein:number,carbs:number,fat:number,ingredients:Record<string,number>,preparation:string)=>({
    slot:p.slot,name,calories,protein,carbs,fat,minutes:15,preparation,
    ingredients:Object.entries(ingredients).map(([english,grams])=>({english,grams})),
  });
  switch(p.slot){
    case 'Breakfast':return recipe('Chicken and egg toast',510,42,46,16,{'Whole wheat bread':100,'Cooked chicken breast':75,Egg:50,'Olive oil':5,Tomato:80},'Toast the bread. Scramble the egg in oil until set. Top with hot cooked chicken and sliced tomato.');
    case 'Lunch':return recipe('Chicken and rice bowl',640,52,76,13,{'Cooked chicken breast':145,'Cooked rice':250,Carrot:70,'Olive oil':6},'Heat the cooked rice and chicken until steaming hot. Toss with grated carrot and olive oil.');
    case 'Dinner':return recipe('Chicken and potato skillet',650,57,69,17,{'Cooked chicken breast':150,'Boiled potatoes':320,Broccoli:100,'Olive oil':11},'Dice the potatoes. Brown in oil with broccoli until tender. Stir in cooked chicken and heat through.');
    case 'Snack':return recipe('Chicken cucumber sandwich',245,23,28,5,{'Whole wheat bread':60,'Cooked chicken breast':55,Cucumber:50},'Slice the cucumber and cooked chicken. Layer on the bread and cut in half.');
  }
}
export async function makeDay(c:Context,generate:Generate,validate:Validate){
  const accepted=new Map<string,Candidate>(),errors=new Set<string>();
  for(let attempt=0;attempt<2;attempt++){
    let raw;
    try{
      raw=await generate({...c,corrections:[...errors]},dailyPrompt);
      if(raw?.unusable)return null;
      if(!englishText(raw?.summary)||raw.summary.length>500||!Array.isArray(raw.meals))throw Error('format');
    }catch(e){errors.add(reason(e));continue;}
    for(const p of c.portions){
      if(accepted.has(p.slot))continue;
      for(const m of raw.meals.filter((x:any)=>slotOf(x)===p.slot.toLowerCase())){
        try{
          const dish=prepare(m,p,c,validate);
          if([...accepted.values()].some(v=>v.name.toLowerCase()===dish.name.toLowerCase()))throw Error('repeat');
          accepted.set(p.slot,dish);
          break;
        }catch(e){errors.add(reason(e));}
      }
    }
    if(accepted.size===c.portions.length){
      const meals=c.portions.map(p=>accepted.get(p.slot)!);
      if(likes(meals,c)&&(!/^chicken( breast)?$/i.test(c.notes.trim())||meals.some(m=>/\bchicken\b/i.test(m.portion)))){
        return {summary:attempt?'Your meals for today.':raw.summary,inventory:[],meals:meals.map(display)};
      }
      errors.add('include requested food');accepted.clear();
    }
  }
  try{
    const meals=c.portions.map(p=>prepare(chicken(p,c),p,c,validate));
    if(likes(meals,c))return {summary:'Simple meals using cooked chicken.',inventory:[],meals:meals.map(display)};
  }catch{/* No compatible complete plan. */}
  console.warn('Daily plan rejected',[...errors]);
  return null;
}

export function weekContext(input:any,today:string){
  const w=input.week;
  const slots=({2:['Lunch','Dinner'],3:['Breakfast','Lunch','Dinner'],4:['Breakfast','Lunch','Dinner','Snack']} as Record<number,string[]>)[w.count];
  const offset=(Date.parse(w.start)-Date.parse(today))/86400000;
  if(![2,3,4].includes(w.count)||!slots||!Number.isInteger(offset)||offset<0||offset>28||!/^\d{4}-\d\d-\d\d$/.test(w.start)||new Date(w.start).toISOString().slice(0,10)!==w.start||typeof w.leftovers!=='boolean')throw Error('date');
  const context=dailyContext({...input,loggedFoods:[],consumedToday:{calories:0,protein:0,carbs:0,fat:0},
    plan:{...w,style:'',slots,remainingOnly:false}});
  return {context,start:w.start as string,leftovers:w.leftovers as boolean};
}

export async function makeWeek(config:ReturnType<typeof weekContext>,generate:Generate,validate:Validate){
  const {context:c,start,leftovers}=config;
  const count=leftovers?4:7;
  const pools=await Promise.all(c.portions.map(async p=>{
    const items:Candidate[]=[];
    const errors=new Set<string>();
    for(let attempt=0;attempt<2&&items.length<count+3;attempt++){
      const needed=count+3-items.length;
      const data={...c,portions:Array(needed+2).fill(p),alreadyUsed:items.map(m=>m.name),corrections:[...errors]};
      let raw;
      try{raw=await generate(data,dailyPrompt+' Each entry is a different alternative for the SAME meal slot. Return '+(needed+2)+' distinct recipes. Avoid alreadyUsed. '+(leftovers?'Choose dishes suitable for batch preparation.':'Vary ingredients and preparations.'));}
      catch(e){errors.add(reason(e));continue;}
      if(raw?.unusable||!Array.isArray(raw?.meals))throw Error('incomplete');
      for(const m of raw.meals.slice(0,needed+2)){
        if(slotOf(m)!==p.slot.toLowerCase())continue;
        try{
          const item=prepare(m,p,c,validate);
          if(!items.some(v=>v.name.toLowerCase()===item.name.toLowerCase()))items.push(item);
        }catch(e){errors.add(reason(e));}
        if(items.length===count+3)break;
      }
    }
    if(items.length<count+3)throw Error('incomplete');
    if(c.likes.trim())items.sort((a,b)=>Number(likes([b],c))-Number(likes([a],c)));
    return items;
  }));
  // Rotate each slot to minimize repeated dishes within a day.
  for(let i=1;i<pools.length;i++){
    const pool=pools[i];
    const first=pool.slice(0,count);
    const score=(offset:number)=>first.filter((_,d)=>pools.slice(0,i).some(prev=>
      prev[d].name.toLowerCase()===first[(d+offset)%count].name.toLowerCase())).length;
    const shift=first.map((_,n)=>n).sort((a,b)=>score(a)-score(b))[0];
    pool.splice(0,count,...first.slice(shift),...first.slice(0,shift));
  }
  const meals=Array.from({length:7},(_,d)=>pools.map(pool=>({...pool[leftovers?Math.floor(d/2):d],day:d+1}))).flat();
  if(!likes(meals,c))throw Error('likes');
  const reserve=Object.fromEntries(pools.map(pool=>[pool[0].slot,pool.slice(count).map(display)]));
  return {summary:'Seven days of meals',inventory:[],meals:meals.map(display),week:{start,reserve,swaps:0,claimed:[]}};
}
