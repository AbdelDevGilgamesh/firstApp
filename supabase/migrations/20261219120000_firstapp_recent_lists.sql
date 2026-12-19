-- Delta after the existing nine-table schema. Use a transactional runner.
-- Small tables only. Abort on contention instead of queuing app writes.
set local lock_timeout = '2s';
set local statement_timeout = '30s';
do $migration$
declare
  t text;
  idx text;
  rel regclass;
begin
  foreach t in array array['custom_foods','meals','scanned_foods_cache'] loop
    rel := format('public.%I',t)::regclass;
    idx := 'firstapp_' || t || '_recent_v1';
    -- A plain ascending second key can also be scanned backwards for a fixed user.
    if exists (
      select 1 from pg_index i join pg_class x on x.oid=i.indexrelid
      join pg_am m on m.oid=x.relam
      join pg_attribute a on a.attrelid=i.indrelid and a.attnum=i.indkey[0]
      join pg_attribute b on b.attrelid=i.indrelid and b.attnum=i.indkey[1]
      where i.indrelid=rel and i.indisvalid and i.indisready and i.indpred is null
      and m.amname='btree' and i.indnkeyatts>=2 and a.attname='user_id'
      and b.attname='created_at' and (b.attnotnull or i.indoption[1] in (0,3))
    ) then continue; end if;
    execute format('create index %I on public.%I (user_id,created_at desc)',idx,t);
    execute format('comment on index public.%I is %L',idx,'firstapp:20261219120000');
  end loop;
end $migration$;
