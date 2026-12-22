-- Only paid, server-generated plans provide replacements. The caller selects
-- a position, never meal data, a reward amount or an arbitrary date.
create or replace function cq_rewards.weekly(p_profile uuid,p_id uuid,p_action text,p_value int,p_version int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k cq_private.kitchen%rowtype;
 w public.token_wallets%rowtype;
 wk jsonb;
 meal jsonb;
 replacement jsonb;
 slot text;
 swaps int;
 start_day date;
 completed int;
 reward int;
begin
 if not exists(select 1 from public.profiles where id=p_profile and auth_owner=auth.uid()) then
   perform 1 from cq_private.pairs where device=auth.uid() and profile=p_profile for share;
   if not found then raise exception 'Profile unavailable'; end if;
 end if;
 -- Read the latest order before checking its state. Cancelling a plan
 -- must not silently reactivate an older one.
 if p_action='current' then
   select * into k from cq_private.kitchen where profile=p_profile and tool='week'
     and result ? 'week' order by created_at desc,request_id desc limit 1;
   if not found or k.result#>>'{week,cancelled}'='true' then return null; end if;
   return to_jsonb(k)-'profile';
 end if;
 if p_action='list' then
   return coalesce((select jsonb_agg(jsonb_build_object('id',request_id,'start',result#>>'{week,start}','cancelled',coalesce(result#>'{week,cancelled}','false'::jsonb)) order by created_at desc)
     from cq_private.kitchen where profile=p_profile and tool='week' and result ? 'week'),'[]');
 end if;
 if p_action='claim' then
   select * into strict w from public.token_wallets where user_id=p_profile for update;
 end if;
 select * into strict k from cq_private.kitchen where profile=p_profile and request_id=p_id
   and tool='week' and result ? 'week' for update;
 wk:=k.result->'week';
 swaps:=(wk->>'swaps')::int;
 start_day:=(wk->>'start')::date;
 if p_action='cancel' then
   wk:=jsonb_set(wk,'{cancelled}','true'::jsonb);
 elsif p_action='swap' then
   if wk->>'cancelled'='true' then raise exception 'Plan cancelled'; end if;
   if swaps is distinct from p_version or swaps>=3 or p_value is null or p_value<0 then raise exception 'Refresh plan'; end if;
   meal:=k.result->'meals'->p_value;
   slot:=meal->>'slot';
   replacement:=wk->'reserve'->slot->0;
   if replacement is null or exists(select 1 from public.food_entries
     where user_id=p_profile and entry_date=start_day+((meal->>'day')::int-1)
     and food_key='week:'||p_id||':'||(meal->>'day')||':'||slot) then raise exception 'Swap unavailable'; end if;
   wk:=jsonb_set(wk,array['reserve',slot],(wk->'reserve'->slot)-0);
   wk:=jsonb_set(wk,'{swaps}',to_jsonb(swaps+1));
   k.result:=jsonb_set(k.result,array['meals',p_value::text],replacement||jsonb_build_object('day',meal->'day'));
 elsif p_action='claim' then
   reward:=case p_value when 3 then 1 when 5 then 2 when 7 then 3 end;
   if reward is null then raise exception 'Invalid reward'; end if;
   if not ((wk->'claimed') @> jsonb_build_array(p_value)) then
     select count(*) into completed from (
       select m->>'day' from jsonb_array_elements(k.result->'meals') m
       group by m->>'day'
       having bool_and(exists(select 1 from public.food_entries e where e.user_id=p_profile
         and e.entry_date=start_day+((m->>'day')::int-1)
         and e.entry_date<=(now() at time zone 'Pacific/Kiritimati')::date
         and e.food_key='week:'||p_id||':'||(m->>'day')||':'||(m->>'slot')
         and e.name=m->>'name' and e.calories=(m->>'calories')::int))
     ) days;
     if completed<p_value then raise exception 'Incomplete'; end if;
     insert into public.token_transactions(user_id,wallet_id,type,amount,reason,request_key)
       values(p_profile,w.id,'badge_reward',reward,'Weekly quest · '||p_value||' days · '||start_day||' · '||p_id,
       'weekly:'||p_id||':'||p_value);
     update public.token_wallets set balance=balance+reward where id=w.id;
     wk:=jsonb_set(wk,'{claimed}',(wk->'claimed')||jsonb_build_array(p_value));
   end if;
 elsif p_action is distinct from 'read' then raise exception 'Invalid action';
 end if;
 if p_action in ('claim','swap','cancel') then
   update cq_private.kitchen set result=jsonb_set(k.result,'{week}',wk)
     where profile=p_profile and request_id=p_id returning * into k;
 end if;
 return to_jsonb(k)-'profile';
end $$;
