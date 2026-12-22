import { supabase } from '@/src/lib/supabase';
import { loadProfileId } from './sessionProfile';
import type { Order } from './kitchen';
import { getDateKey } from '@/src/date';

export type WeekSetup={start:string;count:number;leftovers:boolean;options:string[];likes:string;avoid:string;notes:string};
export type WeekData={start:string;cancelled?:boolean;swaps:number;reserve?:Record<string,unknown[]>;claimed:number[]};
export function shift(date:string,n:number){
  const d=new Date(date+'T12:00:00');
  d.setDate(d.getDate()+n);
  return getDateKey(d);
}
export function weeklyKey(id:string,day:number,slot:string){
  return 'week:'+id+':'+day+':'+slot;
}
export async function weekly(action:'current'|'cancel'|'read'|'swap'|'claim'|'list',id?:string,value=0,version=0){
  const profile=await loadProfileId();
  if(!profile||!supabase)throw Error('profile');
  const {data,error}=await supabase.rpc('cq_weekly',{p_profile:profile,p_id:id??null,p_action:action,p_value:value,p_version:version});
  if(action==='current'&&!error&&data===null)return null;
  if(error||(action==='list'?!Array.isArray(data):!data?.result?.week))throw Error('weekly');
  return data;
}
export type WeeklyOrder=Order & {result:{week:WeekData}};
