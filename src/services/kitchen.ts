import { File as ExpoFile } from 'expo-file-system';
import {videoPrice,type Clip} from './recipeVideo';
import { randomUUID } from 'expo-crypto';
import { getDateKey } from '@/src/date';
import { supabase } from '@/src/lib/supabase';
import { loadProfileId } from './sessionProfile';

export const prices = {snack:1, optimize:2, recipe:5, day:5, report:5, week:20, freeze:10} as const;
export type Tool = keyof typeof prices;
export type Dish = {
  slot?:string; minutes?:number; change?:string; name:string; portion:string; day:number; calories:number; protein:number; carbs:number; fat:number;
};
export type Recipe = {
  source?:'clip'|'youtube'; servings?:number;
  ingredients: {estimated?:boolean;name:string; amount:string; visible:boolean}[];
  steps: {seconds?:number;instruction:string; minutes:number; phase:'prep'|'cook'|'rest'}[];
};
export type Order = {
  request_id:string; tool:Tool; created_at:string; frozen?:string;
  result:{coach?:import('./coach').Coaching;week?:import('./weekly').WeekData; recipe?:Recipe; stats?:{start:string;end:string;count:number;average:number};summary:string; inventory:string[]; meals:Dish[]};
};
export type KitchenHistory = {items:Order[]; frozen:string[]};
export type Request = {tool:Tool; input:{youtube?:string;[key:string]:unknown}; photo?:string; clip?:Clip};

export async function kitchenHistory():Promise<KitchenHistory | null> {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const {data,error} = await supabase.rpc('cq_kitchen_history',{p_profile:profile});
  return !error && Array.isArray(data?.items) && Array.isArray(data?.frozen) ? data : null;
}

export async function recipeHistory():Promise<Order[]>{
  const profile=await loadProfileId();
  if(!profile||!supabase)throw Error('profile');
  const {data,error}=await supabase.rpc('cq_recipes',{p_profile:profile});
  if(error||!Array.isArray(data))throw Error('recipes');
  return data;
}

export class KitchenError extends Error {
  constructor(readonly key:'video.failed'|'video.size'|'video.unclear'|'sn.targetError'|'sn.choicesError'|'opt.error'|'recipe.unclear'|'recipe.failed'|'dp.failed'|'wp.failed',readonly missing?:Record<string,number>) { super(key); }
}

export async function kitchenOrder(request:Request) {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const {clip,...fields}=request;
  const body={...fields,id:randomUUID(),profile,today:getDateKey()};
  const expected=clip?videoPrice(clip.seconds):request.input.youtube?15:prices[request.tool];
  let options:{body:object;headers?:Record<string,string>}={body};
  if(clip){
    const buffer=await (clip.file??new ExpoFile(clip.uri)).arrayBuffer();
    if(buffer.byteLength>50000000||!buffer.byteLength)throw new KitchenError('video.size');
    options={body:buffer,headers:{
      'Content-Type':clip.mime,'x-clip-profile':profile,'x-clip-id':body.id,'x-clip-today':body.today,
      'x-clip-seconds':String(clip.seconds),'x-clip-bytes':String(buffer.byteLength),
    }};
  }
  for (let attempt=0; attempt<2; attempt++) {
    const {data,error} = await supabase.functions.invoke('quest-kitchen',options);
    if (!error && data?.item?.request_id===body.id && Number.isInteger(data.balance)
        && data.transaction?.amount===-expected) return {...data,item:{...data.item,tool:request.tool}};
    if ((request.tool==='snack'||request.tool==='optimize'||request.tool==='recipe'||request.tool==='day'||request.tool==='week') && error?.context?.status===422) {
      const detail = await error.context.json().catch(()=>null);
      if(detail?.error==='video_size')throw new KitchenError('video.size');
      if(detail?.error==='unclear_video')throw new KitchenError('video.unclear');
      if(detail?.error==='video_failed')throw new KitchenError('video.failed');
      if (detail?.error==='week_plan') throw new KitchenError('wp.failed',detail.missing);
      if (detail?.error==='day_plan') throw new KitchenError('dp.failed');
      if (detail?.error==='unclear_dish') throw new KitchenError('recipe.unclear');
      if (detail?.error==='recipe_incomplete') throw new KitchenError('recipe.failed');
      if (detail?.error==='meal_choices') throw new KitchenError('opt.error');
      if (detail?.error==='snack_target') throw new KitchenError('sn.targetError');
      if (detail?.error==='snack_choices') throw new KitchenError('sn.choicesError');
    }
    if(clip&&error?.context?.status===413)throw new KitchenError('video.size');
    if (error?.context?.status && error.context.status<500) break;
  }
  return null;
}
