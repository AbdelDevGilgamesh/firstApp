# firstApp database upgrades

These migrations target PostgreSQL 15+ with Supabase Auth. Use the CLI or a migration runner that records each SQL file in order in its own transaction. The original schema.sql is a historical test fixture. Never rerun it on a hosted project because it reinstalls permissive test policies.

## Snapshot and rollback scope

The second migration stores a restricted table copy in firstapp_pre_upgrade before changing relationships. Compare the nine source tables to the copy immediately. This snapshot is in the same database, so it cannot replace a separate backup. It omits grants, policies, constraints and later writes. Remove it with a reviewed follow-up migration once retention is no longer needed. The application roles cannot access the copy. TRUNCATE is revoked on app tables.

## Deployment order

1. Check the linked project and its migration history with supabase migration list. Resolve unknown remote versions first. Take a restorable backup and test in a disposable copy. Never reset a linked project.
2. Run checks/firstapp-audit.sql and checks/firstapp-owners.sql. Expect nine existing tables and no owner mismatches or a completely empty app schema. Investigate unknown keys, policies, negative calories or partial installs. Do not delete mismatched rows. The first migration skips a complete existing installation.
3. Enable anonymous sign-ins under Supabase Auth in the test environment. These create an authenticated guest identity. Protect signup with rate limits. Do not ship public guest signup without reviewing abuse controls. Guest sessions are device-bound. Clearing app data loses access unless an account recovery method was linked separately.
4. Prepare the matching app build and stop older clients writing during rollout. Run supabase db push --dry-run and inspect the target and seven versions. Apply with supabase db push to the verified test target. The first five changes are compatible with the previous client. The sixth migration revokes direct anonymous access and requires the matching client. Do not deploy that migration on its own to old clients. The seventh pins the timestamp trigger to pg_catalog.
5. Run checks/firstapp-cutover.sql. Confirm nine protected tables, empty anon grants and read-only token access. Check counts against the backup. Verify PostgREST meal embedding, editing and deleting food, offline restart, profile updates, barcode and streak upserts, wallet history and two separate guest sessions. Never put a service-role key in Expo.
6. For recovery, pause writes. Rehearse restore in an isolated project. Keep the restrictive access boundary. Prefer a forward fix over enabling anonymous access. The rollback files only reverse indexes and composite keys from the recent_lists and ownership migrations on the matching legacy schema. Do not drop the baseline or auth ownership columns.

## Test profiles and access

Legacy profiles and balances are retained with a null auth_owner. A local test ID is not proof of ownership. The first authenticated launch creates an isolated profile with 50 starter tokens. To keep an old test wallet, an administrator must first verify the association and bind its unclaimed profile to a known auth.users ID before its first bootstrap. Never accept a device-provided ID for automatic linking. If a new profile already exists, reconcile it offline before moving any data. The app retains cached food entries on the device and does not bulk upload another profile's history.

New guest profiles cannot issue credits. The original test buttons require firstapp_tester set to boolean true in trusted Auth app_metadata and a refreshed session. Do not grant this to real customers. Token prices are fixed in firstapp_token. The database serializes each wallet change and records its transaction together. A transport retry reuses the same key. Food saves, provider usage and wallet changes are separate operations. Do not rely on a client-side call as payment enforcement for an AI service.

## Future changes and testing

Create new files with supabase migration new short_name. Never edit applied migrations. Add tests that exercise clean installs and upgrades. For local checks in a disposable checkout with dependencies installed run

    npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3
    node scripts/firstapp-db-test.mjs
    node scripts/firstapp-auth-test.mjs
    node scripts/firstapp-client-test.mjs
    npx tsc --noEmit
    node --import tsx scripts/checkMissingTranslations.ts

The tests use in-memory PostgreSQL and simulated session claims. They never access the linked project. The indexes serve recent-item queries. Existing full sync may still sort. Do not cap the full sync query without a separate paging strategy.
