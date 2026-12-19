-- For the original dev schema only. Apply as one transaction after checking FK definitions.
set local lock_timeout = '2s';
alter table public.meal_ingredients drop constraint meal_ingredients_meal_id_fkey,
 add constraint meal_ingredients_meal_id_fkey foreign key (meal_id) references public.meals(id) on delete cascade;
alter table public.meals drop constraint firstapp_meal_owner_key;
alter table public.token_transactions drop constraint token_transactions_wallet_id_fkey,
 add constraint token_transactions_wallet_id_fkey foreign key (wallet_id) references public.token_wallets(id) on delete set null;
alter table public.token_wallets drop constraint firstapp_wallet_owner_key;
notify pgrst, 'reload schema';
