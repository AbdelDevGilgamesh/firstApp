-- Run after confirming the columns in the metadata audit. Both counts must be 0.
select 'ingredient' as link, count(*) as unexpected_rows
from public.meal_ingredients i left join public.meals m on m.id=i.meal_id
where m.id is null or i.user_id is distinct from m.user_id
union all
select 'wallet', count(*) from public.token_transactions t
left join public.token_wallets w on w.id=t.wallet_id
where t.wallet_id is not null and (w.id is null or t.user_id is distinct from w.user_id);
