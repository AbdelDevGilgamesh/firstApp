# firstApp database upgrades

Use PostgreSQL 15+ and the Supabase CLI. Treat schema.sql as a legacy test fixture only. Running it against a hosted project reinstalls broad anonymous policies. New changes belong in supabase/migrations with unique UTC timestamps. Do not edit a migration after deployment.

## Existing dev project

1. Back up the database and verify a restore in a disposable project. Run checks/firstapp-audit.sql in the Supabase SQL editor. Confirm the nine tables, column types, indexes, foreign key names, and owner IDs match the dev model. Then run checks/firstapp-owners.sql. Investigate any nonzero result without deleting data. Check for nulls in required columns if the live schema allows them.
2. Verify the linked project and run supabase migration list. If there are unknown remote versions, reconcile the history before proceeding. Never reset the linked project. The baseline skips all nine existing tables and stops on a partial installation. It cannot repair schema drift.
3. Test the restore first. Run supabase db push --dry-run and inspect pending versions. Apply with supabase db push only on the intended test target. Use a quiet window. The index builds and validated keys take locks. The SQL expects a transaction per migration. For large tables plan concurrent indexes and staged validation separately.
4. Re-run both checks. Confirm row counts, policies and grants are unchanged. Test meal creation with ingredients, embedded meals?select=*,meal_ingredients(*), meal removal, barcode rescan, streak upsert, food history, offline restart and token spending. Exercise the previous app build as well. Verify no sync errors and no data loss. The offline test does not run PostgREST or Expo.
5. To undo an applied change, copy rollback/ownership.sql and then rollback/recent-lists.sql into separate newer timestamped migrations as appropriate. Verify the original FK definitions before reversal. Never roll back the baseline by dropping tables.

## Access boundary

An existing project retains its current permissions. The test profile ID is not proof of identity. If anon has table access and permissive policies or RLS is disabled, do not store real user data. The composite keys enforce relationships only. They cannot authorize the caller.

Fresh installs omit the legacy temporary anon policies. The current no-auth test sync will not work on a fresh private project. Keep local storage enabled. Before using hosted sync with real people, add authenticated sessions, migrate ownership from a verified mapping, deny anonymous access, and move wallet mutations to trusted atomic operations with idempotency keys. Test two accounts and the anonymous role over the API. Never embed privileged keys in Expo.

## Repeatable checks

From the repository root in a disposable checkout run

    npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3
    node scripts/firstapp-db-test.mjs

The test uses in-memory PostgreSQL, mock roles and an auth.uid stub. It reads the original schema fixture, tests fresh and legacy upgrades, and never connects to the linked project. For the next migration use supabase migration new short_name, add upgrade assertions to this script and test a clean local rebuild and a restored copy. Do not assume the mock validates RLS.

## Query scope

The new indexes serve recent rows by user and creation time. Full sync still fetches every row and may sort. Do not add a global limit to those services. A future recent-only view can page separately using a stable ordering with an ID tie-breaker. Measure the actual plan first.
