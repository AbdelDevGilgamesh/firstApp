-- Adopt existing optional ingredient fields. Do not rewrite historical nutrition.
set local lock_timeout = '2s';
alter table public.meal_ingredients add column if not exists food_key text,
 add column if not exists quantity_value numeric;
do $$
begin
 if exists(select 1 from public.custom_foods where calories < 0) then
  raise exception 'Review negative custom food calories before upgrading';
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.custom_foods'::regclass
   and conname='custom_foods_calories_check') then
  alter table public.custom_foods add constraint custom_foods_calories_check check (calories >= 0);
 end if;
end $$;
-- Defaults affect future inserts only. Legacy NULL values keep their original meaning.
alter table public.meals alter column category set default 'Meals', alter column source set default 'meal',
 alter column base_quantity set default 1, alter column unit set default 'meal';
alter table public.custom_foods alter column calories set default 0;
alter table public.scanned_foods_cache alter column base_protein set default 0,
 alter column base_carbs set default 0, alter column base_fat set default 0;
