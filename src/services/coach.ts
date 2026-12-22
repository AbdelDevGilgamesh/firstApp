import {supabase} from '@/src/lib/supabase';
import {getDateKey} from '@/src/date';
import {loadWaterLog} from '@/src/storage';
import type {FoodEntry} from '@/src/types';
import {loadProfileId} from './sessionProfile';
import storage from './accountStorage';
import type {Order} from './kitchen';
import {shift} from './weekly';

type Kind='log'|'protein'|'water';
export type Coaching={
  kind:Kind;goal:number;protein:number;calories:number;
  highlight?:{name:string;protein:number;date:string};
  previous?:{kind:Kind;progress:number};
  run?:{start:string;progress:number;claimed:boolean};
};
export const needed=(kind:Kind)=>kind==='log'?7:5;

async function waterWeek(first:string){
  const amounts:Record<string,number>={};
  await Promise.all(Array.from({length:7},async(_,i)=>{
    const date=shift(first,i);
    if(date>getDateKey())return;
    const log=await loadWaterLog(date);
    if(log.entries.length||log.recorded)amounts[date]=Math.round(log.entries.reduce((n,e)=>n+e.amountMl,0));
  }));
  return amounts;
}
async function rpc(action:'list'|'read'|'start'|'claim',item?:Order){
  const profile=await loadProfileId();
  if(!profile||!supabase)throw Error('profile');
  const c=item?.result.coach;
  const water=c?.kind==='water'?await waterWeek(c.run?.start??getDateKey()):{};
  const {data,error}=await supabase.rpc('cq_coach',{p_profile:profile,p_today:getDateKey(),p_id:item?.request_id??null,p_action:action,p_water:water});
  if(error||!data)throw Error('coach');
  return data;
}
export async function reports():Promise<Order[]>{
  const list=await rpc('list');
  if(!Array.isArray(list))throw Error('reports');
  return list;
}
export async function updateQuest(item:Order,action:'read'|'start'|'claim'):Promise<Coaching>{
  return rpc(action,item);
}
export async function coachInput(entries:FoodEntry[],start:string,waterGoal:number){
  const list=await reports();
  const last=list.find(o=>o.result.coach);
  const prior=list.find(o=>o.result.coach?.run);
  const quest=prior?await updateQuest(prior,'read'):undefined;
  const foods=entries.filter(e=>e.date>=start&&e.date<=shift(start,6)&&(e.protein??0)>0)
    .sort((a,b)=>(b.protein??0)-(a.protein??0))
    .map(e=>({date:e.date,name:e.name.slice(0,90),protein:Math.round(e.protein!)}))
    .filter((e,i,all)=>all.findIndex(o=>o.name===e.name)===i).slice(0,4);
  const waterDays=waterGoal?Object.values(await waterWeek(start)).filter(n=>n>=waterGoal).length:undefined;
  const exclusions=await Promise.all(['weekly-choices-v1','snack-preferences-v1'].map(async key=>{
    try{return JSON.parse(await storage.getItem(key)||'{}').avoid||'';}catch{return '';}
  }));
  return {foods,waterGoal,waterDays,avoid:exclusions.filter(Boolean).join(', ').slice(0,300),
    previousAdvice:last?.result.summary,prior:quest?.run?{kind:quest.kind,progress:quest.run.progress}:undefined};
}
