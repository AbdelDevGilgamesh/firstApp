-- Read only. Run after cutover. Expect nine rows, RLS true, zero anon grants,
-- owner_only for app data and owner_read for both token tables.
select c.relname, c.relrowsecurity as rls,
 array(select op from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) op
       where has_table_privilege('anon',c.oid,op)) as anon_privileges,
 array(select op from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) op
       where has_table_privilege('authenticated',c.oid,op)) as session_privileges,
 (select array_agg(policyname) from pg_policies where schemaname='public' and tablename=c.relname) as policies
from pg_class c where c.relnamespace='public'::regnamespace
and c.relname in ('profiles','food_entries','custom_foods','meals','meal_ingredients',
 'scanned_foods_cache','daily_logging_streaks','token_wallets','token_transactions')
order by c.relname;
