create or replace function public.cq_kitchen_order(p_actor uuid,p_profile uuid,p_id uuid,p_tool text,p_result jsonb,p_today date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 w public.token_wallets%rowtype;
 k cq_private.kitchen%rowtype;
 tx public.token_transactions%rowtype;
 price int;
 reason_text text;
 day_off date;
begin
 select cost,label into strict price,reason_text from (values
 ('snack',1,'AI snack suggestion'),('optimize',2,'Meal optimization'),
 ('recipe',5,'Photo to recipe'),('recipe_short',8,'Video recipe · up to 1 min'),
 ('recipe_long',12,'Video recipe · up to 5 min'),('recipe_youtube',15,'YouTube recipe'),
 ('day',5,'Personalized daily meal plan'),('report',5,'Weekly AI report'),
 ('week',20,'Weekly meal plan'),('freeze',10,'Streak freeze')) prices(code,cost,label)
 where code=p_tool;
 if not exists(select 1 from public.profiles where id=p_profile and auth_owner=p_actor) then
   perform 1 from cq_private.pairs where device=p_actor and profile=p_profile for share;
   if not found then raise exception 'Profile unavailable'; end if;
 end if;
 select * into strict w from public.token_wallets where user_id=p_profile for update;
 select * into k from cq_private.kitchen where profile=p_profile and request_id=p_id;
 if found then
   if k.tool<>p_tool then raise exception 'Request conflict'; end if;
   if k.result is not null then
     select * into strict tx from public.token_transactions where user_id=p_profile and request_key='kitchen:'||p_id;
     return jsonb_build_object('balance',w.balance,'transaction',tx,'item',to_jsonb(k)-'profile');
   end if;
   if p_result is null then raise exception 'Pending'; end if;
 elsif p_result is not null then raise exception 'Missing order';
 end if;
 if w.balance<price then raise exception 'Insufficient tokens'; end if;
 if p_tool='freeze' then
   if p_today is null or p_today not between (now() at time zone 'Etc/GMT+12')::date
    and (now() at time zone 'Pacific/Kiritimati')::date then raise exception 'Check device date'; end if;
   day_off:=p_today-1;
   if not exists(select 1 from public.food_entries where user_id=p_profile and entry_date=day_off-1)
     or exists(select 1 from public.food_entries where user_id=p_profile and entry_date=day_off)
     or exists(select 1 from cq_private.kitchen where profile=p_profile and frozen=day_off)
     then raise exception 'Freeze unavailable'; end if;
   insert into cq_private.kitchen(profile,request_id,tool,frozen,result)
    values(p_profile,p_id,p_tool,day_off,'{}') returning * into k;
 elsif p_result is null then
   delete from cq_private.kitchen where profile=p_profile and result is null and created_at<now()-interval '10 minutes';
   if (select count(*) from cq_private.kitchen where profile=p_profile and created_at>now()-interval '1 minute')>=8
    then raise exception 'Slow down'; end if;
   insert into cq_private.kitchen(profile,request_id,tool) values(p_profile,p_id,p_tool);
   return jsonb_build_object('ready',true);
 else
   update cq_private.kitchen set result=p_result where profile=p_profile and request_id=p_id returning * into k;
 end if;
 update public.token_wallets set balance=balance-price where id=w.id returning * into w;
 insert into public.token_transactions(user_id,wallet_id,type,amount,reason,request_key)
 values(p_profile,w.id,'spend',-price,reason_text,'kitchen:'||p_id) returning * into tx;
 return jsonb_build_object('balance',w.balance,'transaction',tx,'item',to_jsonb(k)-'profile');
end $$;
revoke all on function public.cq_kitchen_order(uuid,uuid,uuid,text,jsonb,date) from public,anon,authenticated;
grant execute on function public.cq_kitchen_order(uuid,uuid,uuid,text,jsonb,date) to service_role;

-- Recipe history is independent of the mixed 30-item activity feed.
create function cq_rewards.recipes(p_profile uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=p_profile and auth_owner=auth.uid())
   and not exists(select 1 from cq_private.pairs where device=auth.uid() and profile=p_profile)
 then raise exception 'Profile unavailable'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('request_id',request_id,'created_at',created_at,
   'result',result,'tool','recipe') order by created_at desc)
   from cq_private.kitchen where profile=p_profile and result ? 'recipe'),'[]');
end $$;
create function public.cq_recipes(p_profile uuid) returns jsonb language sql security invoker set search_path=''
as $$select cq_rewards.recipes(p_profile)$$;
revoke all on function public.cq_recipes(uuid),cq_rewards.recipes(uuid) from public,anon;
grant execute on function public.cq_recipes(uuid),cq_rewards.recipes(uuid) to authenticated;
