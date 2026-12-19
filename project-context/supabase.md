# Supabase

## Client Setup

File: `src/lib/supabase.ts`.

Environment variables exposed to Expo:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

The app creates a Supabase client only when both are present. It must never include service-role keys or provider API keys in Expo.

## Auth State

The schema is prepared for Supabase Auth, but current app code uses a local `testProfileId` for MVP/test sync. The schema comment says app data should remain in AsyncStorage until app auth is added, and DB tests use a controlled local test user.

Local profile keys:

- `testProfileId`
- `calorie-tracker.test-profile-id`

## Tables

From `supabase/schema.sql` and `src/lib/supabase.ts`:

- `profiles`
- `token_wallets`
- `token_transactions`
- `food_entries`
- `custom_foods`
- `meals`
- `meal_ingredients`
- `scanned_foods_cache`
- `daily_logging_streaks`

## RLS

RLS is enabled on all major tables.

Policy categories:

- Future real-auth policies: users manage rows where `auth.uid()` matches owner id.
- Temporary anon MVP policies: allow anon test profile/wallet/entries/custom foods/meals/meal ingredients/scanned foods/streaks for development.

Known assumption:

- RLS is intentionally permissive for the test-user path. Remove temporary anon policies when real Supabase Auth is added.

## Sync Behavior

Local-first sync:

- Food entries: `foodEntriesDbService`.
- Custom foods: `customFoodsDbService`.
- Meals/ingredients: `mealsDbService`.
- Scanned foods cache: `scannedFoodsDbService`.
- Tokens: `tokenDbService`.
- Nutrition profile: `nutritionProfileDbService`.
- Streaks: `streakService`.

Supabase sync failures generally log warnings/errors and keep local AsyncStorage state.

## Edge Functions

Current folders:

- `ai-food-autofill`
- `ai-meal-estimate`
- `meal-photo-estimate`
- `nutrition-label-vision`
- `product-barcode-lookup`
- `transcribe-meal-voice`

Shared files:

- `_shared/aiProvider.ts`
- `_shared/cors.ts`
- `_shared/gemini.ts`

## Deployment Commands

```bash
npx supabase functions deploy ai-meal-estimate
npx supabase functions deploy ai-food-autofill
npx supabase functions deploy meal-photo-estimate
npx supabase functions deploy nutrition-label-vision
npx supabase functions deploy product-barcode-lookup
npx supabase functions deploy transcribe-meal-voice
```

Serve locally if linked/configured:

```bash
npx supabase functions serve ai-meal-estimate
npx supabase functions serve ai-food-autofill
npx supabase functions serve meal-photo-estimate
npx supabase functions serve nutrition-label-vision
npx supabase functions serve product-barcode-lookup
npx supabase functions serve transcribe-meal-voice
```

## Secrets

Set secrets without exposing values:

```bash
npx supabase secrets set AI_PROVIDER=gemini
npx supabase secrets set GEMINI_API_KEY=...
npx supabase secrets set GEMINI_TEXT_MODELS=...
npx supabase secrets set GEMINI_VISION_MODELS=...
```

Relevant secret names are listed in [ai-system.md](ai-system.md).

## Schema Files

- `supabase/schema.sql`: only schema/migration file found in current repo.

No separate `supabase/migrations/` folder was found in the inspected file list.
