# Known Issues and Risks

## Token Transaction Reason Labels

- Affected file: `src/context/TokenContext.tsx`
- Symptom: `spendTokens` maps only `scan_food`, `add_meal`, and `meal_photo_estimate`. Other spend reasons may display as "Unlock water intake".
- Workaround: The numeric balance and transaction type still work.
- Recommended next action: Add explicit labels for `ai_meal_autofill`, `ai_food_autofill`, and `internet_product_lookup`.

## Supabase Auth Is Not Fully Implemented

- Affected files: `supabase/schema.sql`, `src/context/TokenContext.tsx`, `src/context/CalorieContext.tsx`.
- Symptom: App uses local `testProfileId` and temporary anon policies for MVP sync.
- Workaround: Continue local-first test sync.
- Recommended next action: Add real Supabase Auth and remove temporary anon policies.

## Nutrition Score Edge Function Missing

- Affected area: AI docs/user history.
- Symptom: User history referenced `nutrition-score-insight`, but no folder exists under `supabase/functions/`.
- Workaround: Treat as absent.
- Recommended next action: Add function only if product scope requires it.

## Gemini Model Availability

- Affected files: `supabase/functions/_shared/gemini.ts`, AI Edge Functions.
- Symptom: Previous work involved invalid/deprecated Gemini models. Current defaults are Gemini 3.x, but env overrides can still include old model IDs.
- Workaround: Use `DEBUG_AI=true` and inspect `triedModels/failures`.
- Recommended next action: Clean Supabase secrets if any deprecated models are configured.

## AI JSON Truncation/Invalid Responses

- Affected files: `supabase/functions/meal-photo-estimate/index.ts`, `nutrition-label-vision/index.ts`, `_shared/aiProvider.ts`.
- Symptom: Gemini may return prose/markdown/truncated or slightly different JSON.
- Workaround: Repair/extract helpers and loose normalization are implemented in several functions.
- Recommended next action: Keep debug previews safe and expand normalization only with real failure samples.

## Meal Text Client May Still Reject Non-Ingredients

- Affected file: `src/services/aiAutofillService.ts`.
- Symptom: Client `normalizeMealEstimate` requires `ingredients`; server accepts `items` in `_shared/aiProvider.ts`, but client-side validation still expects `ingredients`.
- Workaround: Edge Function normalizes response to `ingredients` on success.
- Recommended next action: If client ever consumes raw alternate shapes, update client normalization too.

## Product Barcode Lookup Function Is Placeholder

- Affected files: `supabase/functions/product-barcode-lookup/index.ts`, `src/services/productLookupService.ts`.
- Symptom: Function validates barcode but returns `PRODUCT_NOT_FOUND`; comment says not to infer nutrition from barcode alone.
- Workaround: Add screen also has direct Open Food Facts fetch logic.
- Recommended next action: Decide whether the Edge Function should proxy Open Food Facts or remain placeholder.

## OCR Native Module Availability

- Affected file: `src/services/nutritionOcrService.ts`.
- Symptom: Dynamic import of `expo-text-extractor`; may be unavailable in Expo Go/web.
- Workaround: Nutrition label Vision image flow can still use Gemini Vision when OCR is unavailable.
- Recommended next action: Verify in the target native build profile.

## Web Compatibility Warnings

- Affected files: `app/(tabs)/index.tsx`, `app/(tabs)/add.tsx`, `settings.tsx`, shared components.
- Symptom: React Native Web warns for native shadow props; `pointerEvents` and text shadow need platform-safe handling.
- Workaround: Some helpers exist (`platformShadow`, `nativeShadowColor`) and AppToast uses style pointerEvents.
- Recommended next action: Continue replacing shadow/textShadow/pointerEvents in a focused web compatibility pass.

## Translation Encoding Display

- Affected file: `src/i18n/index.ts`.
- Symptom: Some accented/Arabic/Chinese strings display as mojibake in terminal output.
- Workaround: The checker can still validate keys.
- Recommended next action: Verify file encoding in an editor before bulk translation edits.

## RTL Support

- Affected files: `src/i18n/index.ts`, UI screens generally.
- Symptom: `settings.rtlTodo` explicitly says full RTL support for Arabic is TODO.
- Workaround: Arabic strings exist but layout may remain LTR.
- Recommended next action: Plan RTL as a dedicated design/engineering task.

## Add Screen Is Large and High-Risk

- Affected file: `app/(tabs)/add.tsx`.
- Symptom: The file is over 300 KB and contains many flows/modes. Small unrelated edits can regress distant flows.
- Workaround: Make focused changes and run TypeScript/i18n; manually test touched flows.
- Recommended next action: Extract stable subcomponents only when a task benefits from it.

## Supabase Meal Ingredient Insert Is Not Transactional

- Affected file: `src/services/mealsDbService.ts`.
- Symptom: Meal insert can succeed while ingredient insert logs an error.
- Workaround: Local meal template remains saved.
- Recommended next action: Use an RPC/Edge Function transaction if strict remote consistency becomes necessary.
