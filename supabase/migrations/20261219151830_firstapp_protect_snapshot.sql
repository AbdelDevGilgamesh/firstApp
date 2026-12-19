-- One protected snapshot before the test project upgrade. No data is exported.
create schema firstapp_pre_upgrade;
revoke all on schema firstapp_pre_upgrade from public, anon, authenticated;
do $snapshot$
declare t text;
begin
 foreach t in array array['profiles','food_entries','custom_foods','meals','meal_ingredients',
 'scanned_foods_cache','daily_logging_streaks','token_wallets','token_transactions'] loop
   execute format('create table firstapp_pre_upgrade.%I as table public.%I',t,t);
   execute format('revoke all on firstapp_pre_upgrade.%I from public,anon,authenticated',t);
   execute format('alter table firstapp_pre_upgrade.%I enable row level security',t);
   execute format('revoke truncate on public.%I from public,anon,authenticated',t);
 end loop;
end $snapshot$;
