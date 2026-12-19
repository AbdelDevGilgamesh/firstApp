# Token System

Source files:

- `src/context/TokenContext.tsx`
- `src/services/tokenDbService.ts`
- `app/(tabs)/add.tsx`
- `app/(tabs)/settings.tsx`

## Wallet

- Initial free tokens: 50.
- Local balance key: `calorie-tracker.token-balance`.
- Local transaction key: `calorie-tracker.token-transactions`.
- Supabase tables: `token_wallets`, `token_transactions`.
- Test profile key: `testProfileId`, fallback `calorie-tracker.test-profile-id`.

## Transaction Types

- `initial`
- `spend`
- `purchase_test`

Spend reasons in TypeScript:

- `scan_food`
- `add_meal`
- `unlock_water_intake`
- `meal_photo_estimate`
- `ai_meal_autofill`
- `ai_food_autofill`
- `internet_product_lookup`

## Costs Verified From Code

| Action | Cost | Spend Timing | Failure Behavior |
|---|---:|---|---|
| Initial wallet | +50 | On first hydration when no local transactions exist | N/A |
| Add test tokens | +selected amount | Settings token panel button | Local save still happens if Supabase sync fails |
| Build meal AI | 1 | After successful `generateMealFromDescription`, except demo mode bypasses spend in current Add code | No spend on generation failure |
| Add custom AI | 1 | After successful `generateFoodFromDescription`, except demo mode bypasses spend in current Add code | No spend on generation failure |
| Meal photo estimate | 5 | After successful `estimateMealPhoto`; demo estimate does not spend | No spend on pick/cancel/failure |
| Internet product lookup | 1 | In `handleInternetProductLookup` before/for online lookup path | If spend fails, lookup does not continue; network failure after spend may still consume token |
| Save scanned barcode/nutrition product | 2 | In reviewed product/nutrition label/manual barcode save paths | If insufficient, save is blocked |
| Add/save meal template | 1 | In meal template save paths | If insufficient, save is blocked |
| Add saved meal to Today | 1 | In `handleAddMealToToday` after saved meal dialog action | If insufficient, action is blocked |
| Unlock water intake | Settings `WATER_UNLOCK_COST` (verify constant before changing) | Settings water panel, after user action | If insufficient, unlock is blocked |
| Voice transcription | 0 | Never spends tokens | User can type manually |

## Important Behavior

- `spendTokens` returns `false` when balance is insufficient.
- Local state is mutated first, then Supabase wallet/transaction sync is attempted.
- Supabase sync failures do not roll back local spend/purchase.
- Demo AI mode is treated as free for AI autofill/meal photo flows in current Add code.

## Known Issue

`TokenContext.spendTokens` maps only some reason labels:

- `scan_food` -> "Scan food"
- `add_meal` -> "Add meal"
- `meal_photo_estimate` -> "Meal photo estimate"
- all other reasons currently fall through to "Unlock water intake"

That means transactions for `ai_meal_autofill`, `ai_food_autofill`, and `internet_product_lookup` may display the wrong reason label even though the spend reason value is typed. Fix this label mapping in a focused task.

## Rules

- Do not spend tokens on failed AI calls.
- Do not spend tokens when microphone permission is denied or transcription fails.
- Do not move AI token spending into Supabase functions unless the whole wallet model is redesigned.
- Keep token logic in client flows synchronized with user-facing button copy.
