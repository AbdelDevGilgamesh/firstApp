-- Only names tagged by this migration. Use a new timestamp for a deployed reversal.
set local lock_timeout = '2s';
do $undo$
declare t text; idx text;
begin
 foreach t in array array['custom_foods','meals','scanned_foods_cache'] loop
  idx := 'firstapp_' || t || '_recent_v1';
  if obj_description(to_regclass(format('public.%I',idx)), 'pg_class')='firstapp:20261219120000' then
    execute format('drop index public.%I',idx);
  end if;
 end loop;
end $undo$;
