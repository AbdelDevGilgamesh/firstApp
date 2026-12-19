-- Coordinated cutover. Requires Supabase Auth and the matching client.
set local lock_timeout = '2s';
alter table public.profiles add column auth_owner uuid unique references auth.users(id) on delete set null;
alter table public.token_transactions add column request_key text;
create unique index firstapp_token_retry on public.token_transactions(user_id,request_key)
 where request_key is not null;

-- No caller-provided profile ID. Unlinked test rows remain inaccessible.
create function public.firstapp_profile() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 profile uuid;
 wallet uuid;
begin
 if actor is null then raise exception 'Session required'; end if;
 insert into public.profiles(auth_owner) values(actor)
   on conflict(auth_owner) do nothing;
 select id into strict profile from public.profiles where auth_owner=actor for update;
 insert into public.token_wallets(user_id,balance) values(profile,50)
   on conflict(user_id) do nothing returning id into wallet;
 if wallet is not null then
   insert into public.token_transactions(user_id,wallet_id,type,amount,reason)
   values(profile,wallet,'initial',50,'Free starter tokens');
 end if;
 return profile;
end $$;
revoke all on function public.firstapp_profile() from public,anon;
grant execute on function public.firstapp_profile() to authenticated;

do $security$
declare
 t text;
 p record;
 predicate text;
begin
 foreach t in array array['profiles','food_entries','custom_foods','meals','meal_ingredients',
 'scanned_foods_cache','daily_logging_streaks','token_wallets','token_transactions'] loop
   execute format('alter table public.%I enable row level security',t);
   for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
     if p.policyname not like 'Users can manage own %' and p.policyname not like 'Temporary anon can manage test %'
        and p.policyname not like 'Allow anon % daily logging streaks' then
       raise exception 'Unexpected policy on %: %. Review before cutover',t,p.policyname;
     end if;
     execute format('drop policy %I on public.%I',p.policyname,t);
   end loop;
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select on public.%I to authenticated',t);
   predicate := case when t='profiles' then 'auth_owner = (select auth.uid())'
    else 'user_id = (select id from public.profiles where auth_owner = (select auth.uid()))' end;
   if t in ('token_transactions','token_wallets') then
     execute format('create policy owner_read on public.%I for select to authenticated using (%s)',t,predicate);
   else
     if t <> 'profiles' then
       execute format('grant insert,update,delete on public.%I to authenticated',t);
     end if;
     execute format('create policy owner_only on public.%I for all to authenticated using (%s) with check (%s)',t,predicate,predicate);
   end if;
 end loop;
end $security$;
grant update(display_name,nutrition_goal,nutrition_style,age,sex,height_cm,weight_kg,
 activity_level,target_calories,target_protein,target_carbs,target_fat,nutrition_profile_updated_at,updated_at)
 on public.profiles to authenticated;

create function public.firstapp_token(p_action text,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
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
  when 'test_100' then 100 when 'test_200' then 200 end;
 if delta is null then raise exception 'Unknown action'; end if;
 if delta>0 and (auth.jwt()->'app_metadata'->'firstapp_tester') is distinct from 'true'::jsonb then
   raise exception 'Test account required';
 end if;
 select * into strict wallet from public.token_wallets where user_id=profile for update;
 select * into item from public.token_transactions where user_id=profile and request_key=p_key;
 if found then
   if item.reason<>p_action or item.amount<>delta then raise exception 'Conflicting request key'; end if;
 else
   if wallet.balance+delta<0 then raise exception 'Insufficient tokens'; end if;
   update public.token_wallets set balance=balance+delta where id=wallet.id returning * into wallet;
   insert into public.token_transactions(user_id,wallet_id,type,amount,reason,request_key)
    values(profile,wallet.id,case when delta<0 then 'spend' else 'purchase_test' end,delta,p_action,p_key)
    returning * into item;
 end if;
 return jsonb_build_object('balance',wallet.balance,'transaction',to_jsonb(item));
end $$;
revoke all on function public.firstapp_token(text,text) from public,anon;
grant execute on function public.firstapp_token(text,text) to authenticated;
notify pgrst,'reload schema';
