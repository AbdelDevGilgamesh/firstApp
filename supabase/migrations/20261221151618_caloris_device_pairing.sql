-- One secondary identity per owner. No transfer of auth credentials.
create schema if not exists cq_private;
revoke all on schema cq_private from public, anon, authenticated;
create table cq_private.pairs (
 profile uuid primary key references public.profiles(id) on delete cascade,
 device uuid unique references auth.users(id) on delete cascade,
 digest bytea unique,
 expires timestamptz
);
create table cq_private.attempts (
 requester uuid primary key references auth.users(id) on delete cascade,
 since timestamptz not null, tries int not null
);
alter table cq_private.pairs enable row level security;
alter table cq_private.attempts enable row level security;
revoke all on cq_private.pairs,cq_private.attempts from public, anon, authenticated;

create function public.cq_linked_profile() returns uuid
language sql stable security definer set search_path='' as $$
 select profile from cq_private.pairs where device=auth.uid()
$$;

create function public.cq_pair(action text, player text default '', code text default '') returns text
language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 own uuid;
 target uuid;
 token text;
 attempts int;
begin
 if actor is null then raise exception 'Sign in required'; end if;
 -- Serialize pairing transitions to prevent cycles or concurrent reuse.
 if action <> 'status' then lock table cq_private.pairs in share row exclusive mode; end if;
 select id into own from public.profiles where auth_owner=actor;
 if action='disconnect' then
   delete from cq_private.pairs where device=actor or profile=own;
   return 'ok';
 end if;
 if public.cq_linked_profile() is not null then return 'linked'; end if;
 if exists(select from cq_private.pairs where profile=own and device is not null) then return 'owner'; end if;
 if action='status' then return 'single'; end if;
 if action='generate' then
   if not exists(select from public.profiles where id=own and nullif(trim(display_name),'') is not null
     and nutrition_profile_updated_at is not null) then return 'incomplete'; end if;
   token := upper(left(replace(gen_random_uuid()::text,'-',''),12));
   insert into cq_private.pairs(profile,digest,expires)
     values(own,sha256(convert_to(token,'UTF8')),now()+interval '5 minutes')
     on conflict(profile) do update set digest=excluded.digest, expires=excluded.expires;
   return token;
 end if;
 if action='join' then
   insert into cq_private.attempts as a values(actor,now(),1)
   on conflict(requester) do update set
     tries=case when a.since<now()-interval '5 minutes' then 1 else a.tries+1 end,
     since=case when a.since<now()-interval '5 minutes' then now() else a.since end
   returning tries into attempts;
   if attempts>8 then return 'limited'; end if;
   if code is null or code !~ '^[0-9A-F]{12}$' then return 'invalid'; end if;
   select p.id into target from cq_private.pairs l join public.profiles p on p.id=l.profile
     where l.digest=sha256(convert_to(code,'UTF8')) and l.expires>clock_timestamp()
       and l.device is null and p.auth_owner<>actor and lower(p.display_name)=lower(trim(player));
   if target is null then return 'invalid'; end if;
   delete from cq_private.pairs where profile=own;
   update cq_private.pairs set device=actor,digest=null,expires=null where profile=target;
   return 'ok';
 end if;
 return 'invalid';
end $$;

-- Keep original owner access and restrict linked access to this one profile.
create policy device_read on public.profiles for select to authenticated
 using(id=(select public.cq_linked_profile()));
create policy device_edit on public.profiles for update to authenticated
 using(id=(select public.cq_linked_profile())) with check(id=(select public.cq_linked_profile()));
do $$
declare t text;
begin
 foreach t in array array['food_entries','custom_foods','meals','meal_ingredients','daily_logging_streaks','scanned_foods_cache'] loop
   execute format('create policy device_data on public.%I for all to authenticated using (user_id=(select public.cq_linked_profile())) with check (user_id=(select public.cq_linked_profile()))', t);
 end loop;
 foreach t in array array['token_wallets','token_transactions'] loop
   execute format('create policy device_read on public.%I for select to authenticated using (user_id=(select public.cq_linked_profile()))',t);
 end loop;
end $$;

-- Require an explicit expected wallet for linked devices. Preserve the existing RPC for older clients.
CREATE FUNCTION public.cq_linked_token(p_action text, p_key text, p_profile uuid)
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
 select l.profile into strict profile from cq_private.pairs l
   where l.device=auth.uid() and l.profile=p_profile for share;
 if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid request key'; end if;
 delta := case p_action
  when 'scan_food' then -2 when 'add_meal' then -1 when 'unlock_water_intake' then -20
  when 'meal_photo_estimate' then -5 when 'ai_meal_autofill' then -1
  when 'ai_food_autofill' then -1 when 'internet_product_lookup' then -1
  end;
 if delta is null then raise exception 'Unknown action'; end if;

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
end $function$;
revoke all on function public.cq_linked_profile(), public.cq_pair(text,text,text), public.cq_linked_token(text,text,uuid) from public,anon;
grant execute on function public.cq_linked_profile(), public.cq_pair(text,text,text), public.cq_linked_token(text,text,uuid) to authenticated;

