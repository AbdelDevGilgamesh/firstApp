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
  ingredients: {name:string; amount:string; visible:boolean}[];
  steps: {instruction:string; minutes:number; phase:'prep'|'cook'|'rest'}[];
};
export type Order = {
  request_id:string; tool:Tool; created_at:string; frozen?:string;
  result:{coach?:import('./coach').Coaching;week?:import('./weekly').WeekData; recipe?:Recipe; stats?:{start:string;end:string;count:number;average:number};summary:string; inventory:string[]; meals:Dish[]};
};
export type KitchenHistory = {items:Order[]; frozen:string[]};
export type Request = {tool:Tool; input:object; photo?:string};

export async function kitchenHistory():Promise<KitchenHistory | null> {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const {data,error} = await supabase.rpc('cq_kitchen_history',{p_profile:profile});
  return !error && Array.isArray(data?.items) && Array.isArray(data?.frozen) ? data : null;
}

export class KitchenError extends Error {
  constructor(readonly key:'sn.targetError'|'sn.choicesError'|'opt.error'|'recipe.unclear'|'recipe.failed'|'dp.failed'|'wp.failed',readonly missing?:Record<string,number>) { super(key); }
}

export async function kitchenOrder(request:Request) {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const body = {...request, id:randomUUID(), profile, today:getDateKey()};
  for (let attempt=0; attempt<2; attempt++) {
    const {data,error} = await supabase.functions.invoke('quest-kitchen',{body});
    if (!error && data?.item?.request_id===body.id && Number.isInteger(data.balance)
        && data.transaction?.amount===-prices[request.tool]) return data;
    if ((request.tool==='snack'||request.tool==='optimize'||request.tool==='recipe'||request.tool==='day'||request.tool==='week') && error?.context?.status===422) {
      const detail = await error.context.json().catch(()=>null);
      if (detail?.error==='week_plan') throw new KitchenError('wp.failed',detail.missing);
      if (detail?.error==='day_plan') throw new KitchenError('dp.failed');
      if (detail?.error==='unclear_dish') throw new KitchenError('recipe.unclear');
      if (detail?.error==='recipe_incomplete') throw new KitchenError('recipe.failed');
      if (detail?.error==='meal_choices') throw new KitchenError('opt.error');
      if (detail?.error==='snack_target') throw new KitchenError('sn.targetError');
      if (detail?.error==='snack_choices') throw new KitchenError('sn.choicesError');
    }
    if (error?.context?.status && error.context.status<500) break;
  }
  return null;
}
