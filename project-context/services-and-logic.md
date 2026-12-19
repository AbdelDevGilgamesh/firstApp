# Services and Business Logic

## Calorie/Food State

File: `src/context/CalorieContext.tsx`.

Responsibilities:

- Hydrate food entries, templates, meals, goals, dashboard style, water settings, and streak.
- Provide add/update/delete food operations.
- Provide add/delete custom food templates and add meal templates.
- Maintain pinned foods and usage counts.
- Calculate date summaries and totals.
- Sync with Supabase when `testProfileId` exists.

Side effects:

- Writes AsyncStorage.
- Calls Supabase services.
- Refreshes local and remote streak.

## Food Entries DB

File: `src/services/foodEntriesDbService.ts`.

Inputs/outputs:

- `listByUserId(userId)` returns Supabase rows or null.
- `create(entry)` inserts and returns `{ data, error }`.
- `update(id, changes)` returns updated row or null.
- `remove(id)` returns boolean.

Errors are logged with safe Supabase error metadata.

## Custom Foods DB

File: `src/services/customFoodsDbService.ts`.

CRUD over `custom_foods`. Used only when Supabase is configured; otherwise logs and returns null-ish results.

## Meals DB

File: `src/services/mealsDbService.ts`.

CRUD over `meals` and `meal_ingredients`.

Important behavior:

- `create(meal, ingredients)` inserts the meal, then inserts ingredients with the returned meal id.
- Ingredient insertion errors are logged but do not roll back the meal.

## Scanned Foods DB

File: `src/services/scannedFoodsDbService.ts`.

CRUD over `scanned_foods_cache`.

Important behavior:

- `create(food)` uses upsert with `onConflict: 'user_id,barcode'`.

## Token Service

Files:

- `src/context/TokenContext.tsx`
- `src/services/tokenDbService.ts`

Responsibilities:

- Initial free tokens.
- Local token wallet and transaction history.
- Optional Supabase wallet and transaction sync.
- Token spend checks and mutations.

See [token-system.md](token-system.md).

## Streak Service

File: `src/services/streakService.ts`.

Inputs:

- Food entries.

Outputs:

- `LoggingStreak`: current, longest, last logged date, active/risk flags.

Side effects:

- Saves AsyncStorage keys.
- Upserts `daily_logging_streaks` when user id exists.

## Water Logic

Files:

- `src/storage.ts`
- `app/(tabs)/index.tsx`
- `app/(tabs)/settings.tsx`

Responsibilities:

- Local per-date water log.
- Legacy water count migration to 250ml entries.
- Water unlock flag.
- Water goal glasses.
- Today water preview/tracker UI and Settings unlock/goal.

Water unlock costs tokens; see [token-system.md](token-system.md).

## AI Autofill Service

File: `src/services/aiAutofillService.ts`.

Functions:

- `generateMealFromDescription(description)`
- `generateFoodFromDescription(description)`

Inputs:

- Text description.

Outputs:

- Normalized meal/food estimate with provider metadata.

Errors:

- Throws `AiAutofillError` for quota, busy, model unavailable.
- Logs full safe response body/debug for meal estimate failures in dev.

Token rules:

- Client spends 1 token after a successful result for Build meal AI or Add custom AI.
- Demo mode currently bypasses spending in the Add flow for AI autofill.

## Meal Photo Vision Service

File: `src/services/mealPhotoVisionService.ts`.

Function:

- `estimateMealPhoto(imageUri)`

Behavior:

- Reads image dimensions.
- Resizes to max width 1280 when needed.
- Converts to JPEG base64 at quality 0.85.
- Rejects base64 over 2,500,000 chars.
- Invokes `meal-photo-estimate`.
- Client timeout: 30 seconds.
- Logs safe image dimensions/base64 length in dev.

Token rules:

- Real Gemini success costs 5 tokens after valid result.
- Demo provider costs 0 in current Add flow.
- Failure/cancel/photo pick costs 0.

## Nutrition Label Vision Service

File: `src/services/nutritionLabelVisionService.ts`.

Function:

- `parseNutritionLabelImage({ imageUri, productName, barcode })`

Behavior:

- Resizes image to max width 1280.
- Converts to JPEG base64 at quality 0.82.
- Invokes `nutrition-label-vision`.
- Normalizes returned data into `ParsedNutritionFacts`.
- Logs safe debug previews in dev.

## OCR Service

File: `src/services/nutritionOcrService.ts`.

Behavior:

- Dynamically imports `expo-text-extractor`.
- Returns text lines when supported.
- Throws controlled errors when OCR is unavailable or no text is detected.

Known constraint:

- `expo-text-extractor` may not be available in Expo Go or web. Native build behavior needs verification.

## Product/Barcode Lookup

Files:

- `src/services/productLookupService.ts`
- `supabase/functions/product-barcode-lookup/index.ts`
- Open Food Facts fetch logic inside `app/(tabs)/add.tsx`

Behavior:

- Local food database lookup first in UI.
- Open Food Facts direct fetch is implemented in Add screen.
- Supabase `product-barcode-lookup` currently returns not found/placeholder and explicitly does not infer nutrition from barcode alone.
- Internet lookup costs 1 token before the Open Food Facts/network lookup path in the Add screen.

## Nutrition Targets

File: `src/utils/nutritionTargets.ts`.

Behavior:

- Estimates calories/macros from goal/style/body info/activity/pace.
- Uses Mifflin-style BMR calculation and activity multipliers.
- Applies goal/style adjustments.
- Adds warnings for under-18 calorie restriction and low calorie targets.

## Food Search

Files:

- `src/foods.ts`
- `assets/data/foods.json`
- `src/utils/foodSearch.ts`
- scripts for generation/import.

Purpose:

- Local food database search, category and keyword support.

## Image Preparation Helpers

- `src/utils/cropCameraImageToFrame.ts`: crop camera image to overlay/frame.
- `expo-image-manipulator` in Vision services: resize/compress/base64.

## Theme and Language Services

- `LanguageContext` stores language and exposes `t`.
- `useAppTheme` maps selected Today dashboard style to classic or Premium Dark app theme.
