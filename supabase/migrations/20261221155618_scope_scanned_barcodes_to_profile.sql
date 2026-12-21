-- The app upserts on (user_id, barcode). A global barcode index blocks other profiles.
do $$
begin
  if not exists (
    select 1 from pg_constraint c
    join pg_index i on i.indexrelid = c.conindid
    where c.conrelid = 'public.scanned_foods_cache'::regclass
      and c.contype = 'u' and i.indisvalid
      and pg_get_constraintdef(c.oid) = 'UNIQUE (user_id, barcode)'
  ) then
    raise exception 'Expected a unique barcode per profile before removing the legacy index';
  end if;
end $$;

drop index if exists public.scanned_foods_cache_barcode_key;
