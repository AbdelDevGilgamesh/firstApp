-- Run alone in Supabase SQL Editor. Metadata only, no application rows.
with wanted(name) as (values ('profiles'),('food_entries'),('custom_foods'),
 ('meals'),('meal_ingredients'),('scanned_foods_cache'),('daily_logging_streaks'),
 ('token_wallets'),('token_transactions'))
select w.name as table_name, c.oid is not null as present, c.relrowsecurity as rls,
 c.reltuples::bigint as estimated_rows,
 (select string_agg(a.attname || ' ' || format_type(a.atttypid,a.atttypmod) ||
  case when a.attnotnull then ' NOT NULL' else '' end, ', ' order by a.attnum)
  from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) as columns,
 (select jsonb_agg(pg_get_constraintdef(k.oid) order by k.conname)
  from pg_constraint k where k.conrelid=c.oid) as constraints,
 (select jsonb_agg(pg_get_indexdef(i.indexrelid) order by i.indexrelid)
  from pg_index i where i.indrelid=c.oid and i.indisvalid) as indexes,
 (select jsonb_agg(jsonb_build_object('name',policyname,'roles',roles,'command',cmd,
 'mode',permissive,'using',qual,'check',with_check) order by policyname)
 from pg_policies where schemaname='public' and tablename=w.name) as policies,
 (select jsonb_object_agg(r.rolname, array(select op from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) op
 where has_table_privilege(r.oid,c.oid,op))) from pg_roles r
 where r.rolname in ('anon','authenticated')) as table_grants
from wanted w left join pg_class c on c.relnamespace='public'::regnamespace
 and c.relname=w.name and c.relkind in ('r','p') order by w.name;
