-- PG 15+. Keep one PostgREST relationship per pair and the existing FK names.
-- Refuse inconsistent legacy rows. Never guess the owner or remove data.
set local lock_timeout = '2s';
set local statement_timeout = '30s';
do $ownership$
begin
 if current_setting('server_version_num')::integer < 150000 then
   raise exception 'Requires PostgreSQL 15 or newer';
 end if;
 -- Only replace the exact validated, single-column legacy relationships.
 if not exists (select 1 from pg_constraint where conrelid='public.meals'::regclass and conname='firstapp_meal_owner_key')
 and not exists (select 1 from pg_constraint where conrelid='public.meal_ingredients'::regclass
   and conname='meal_ingredients_meal_id_fkey' and convalidated and confrelid='public.meals'::regclass
   and pg_get_constraintdef(oid) in ('FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE',
   'FOREIGN KEY (meal_id) REFERENCES public.meals(id) ON DELETE CASCADE')) then
   raise exception 'Unexpected meal key. Compare the hosted schema to dev.';
 end if;
 if not exists (select 1 from pg_constraint where conrelid='public.token_wallets'::regclass and conname='firstapp_wallet_owner_key')
 and not exists (select 1 from pg_constraint where conrelid='public.token_transactions'::regclass
   and conname='token_transactions_wallet_id_fkey' and convalidated and confrelid='public.token_wallets'::regclass
   and pg_get_constraintdef(oid) in ('FOREIGN KEY (wallet_id) REFERENCES token_wallets(id) ON DELETE SET NULL',
   'FOREIGN KEY (wallet_id) REFERENCES public.token_wallets(id) ON DELETE SET NULL')) then
   raise exception 'Unexpected wallet key. Compare the hosted schema to dev.';
 end if;
 if exists (select 1 from public.meal_ingredients i join public.meals m on m.id=i.meal_id
            where m.user_id is distinct from i.user_id)
 or exists (select 1 from public.token_transactions t join public.token_wallets w on w.id=t.wallet_id
            where t.user_id is distinct from w.user_id) then
   raise exception 'Ownership mismatch. Review the audit before proceeding.';
 end if;
 if not exists (select 1 from pg_constraint where conrelid='public.meals'::regclass and conname='firstapp_meal_owner_key') then
   alter table public.meals add constraint firstapp_meal_owner_key unique (id,user_id);
   alter table public.meal_ingredients drop constraint meal_ingredients_meal_id_fkey,
    add constraint meal_ingredients_meal_id_fkey foreign key (meal_id,user_id)
     references public.meals(id,user_id) on delete cascade;
 end if;
 if not exists (select 1 from pg_constraint where conrelid='public.token_wallets'::regclass and conname='firstapp_wallet_owner_key') then
   alter table public.token_wallets add constraint firstapp_wallet_owner_key unique (id,user_id);
   alter table public.token_transactions drop constraint token_transactions_wallet_id_fkey,
    add constraint token_transactions_wallet_id_fkey foreign key (wallet_id,user_id)
     references public.token_wallets(id,user_id) on delete set null (wallet_id);
 end if;
end $ownership$;
notify pgrst, 'reload schema';
