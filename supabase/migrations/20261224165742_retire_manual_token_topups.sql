CREATE OR REPLACE FUNCTION cq_rewards.spend_tokens(p_action text, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 profile uuid;
 wallet public.token_wallets%rowtype;
 item public.token_transactions%rowtype;
 delta integer;
begin
 select id into strict profile from public.profiles where auth_owner=auth.uid();
 if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid request key'; end if;
 delta := case p_action
  when 'scan_food' then -2 when 'add_meal' then -1 when 'unlock_water_intake' then -20
  when 'meal_photo_estimate' then -5 when 'ai_meal_autofill' then -1
  when 'ai_food_autofill' then -1 when 'internet_product_lookup' then -1
 end;
 if delta is null or delta >= 0 then raise exception 'Unknown action'; end if;
 select * into strict wallet from public.token_wallets where user_id=profile for update;
 select * into item from public.token_transactions where user_id=profile and request_key=p_key;
 if found then
   if item.reason<>p_action or item.amount<>delta then raise exception 'Conflicting request key'; end if;
 else
   if wallet.balance+delta<0 then raise exception 'Insufficient tokens'; end if;
   update public.token_wallets set balance=balance+delta where id=wallet.id returning * into wallet;
   insert into public.token_transactions(user_id,wallet_id,type,amount,reason,request_key)
    values(profile,wallet.id,'spend',delta,p_action,p_key)
    returning * into item;
 end if;
 return jsonb_build_object('balance',wallet.balance,'transaction',to_jsonb(item));
end; $function$;

create or replace function public.firstapp_token(p_action text, p_key text)
returns jsonb language sql security invoker set search_path = '' as $$
  select cq_rewards.spend_tokens(p_action, p_key)
$$;
revoke all on function public.firstapp_token(text,text), cq_rewards.spend_tokens(text,text) from public,anon;
grant execute on function public.firstapp_token(text,text), cq_rewards.spend_tokens(text,text) to authenticated,service_role;

