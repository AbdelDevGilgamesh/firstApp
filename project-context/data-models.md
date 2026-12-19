# Data Models

Source files: `src/types.ts`, `src/lib/supabase.ts`, `src/storage.ts`, `supabase/schema.sql`, AI service types.

## FoodEntry

Type: `FoodEntry` in `src/types.ts`.

Fields:

- `id: string`
- `localId?: string`
- `supabaseId?: string`
- `remoteId?: string`
- `foodKey?: string`
- `name: string`
- `calories: number`
- `quantity?: string`
- `quantityValue?: number`
- `unit?: string`
- `protein?: number`
- `carbs?: number`
- `fat?: number`
- `baseQuantity?: number`
- `baseCalories?: number`
- `baseProtein?: number`
- `baseCarbs?: number`
- `baseFat?: number`
- `mealLabel?: string`
- `source?: string`
- `date: string`
- `createdAt: string`

Supabase table: `food_entries`.

AsyncStorage key: `calorie-tracker.food-entries`.

ID behavior:

- Local entries start with timestamp/random ids.
- Supabase rows use UUIDs.
- `CalorieContext` stores `remoteId`/`supabaseId` after successful sync and can treat UUID-shaped `id` as remote id.

## FoodTemplate / Custom Food

Type: `FoodTemplate` in `src/types.ts`.

Fields:

- `id`, optional local/remote ids.
- `foodKey?`, `barcode?`, `name`, `category?`.
- `baseQuantity`, `unit`, `baseCalories`.
- `protein`, `carbs`, `fat`.
- optional `sugar`, `salt`, `saturatedFat`.
- `keywords?`, `servingPresets?`.
- `source?: 'custom' | 'barcode'`.
- `createdAt`.

Supabase table:

- Custom foods: `custom_foods`.
- Scanned barcode foods: `scanned_foods_cache`.

AsyncStorage key: `calorie-tracker.food-templates`.

## ServingPreset

Type: `ServingPreset` in `src/types.ts`.

Fields:

- `label`
- `quantity`
- `unit`
- optional calories/macros.

Used for common serving shortcuts.

## MealIngredient

Type: `MealIngredient` in `src/types.ts`.

Fields:

- optional `id`, `localId`, `supabaseId`.
- `foodId`
- `name`
- `quantity`
- `unit`
- `calories`
- `protein`
- `carbs`
- `fat`
- optional base quantity/nutrition fields.

Supabase table: `meal_ingredients`.

Relationship: `meal_ingredients.meal_id` references `meals.id`.

## MealTemplate

Type: `MealTemplate` in `src/types.ts`.

Fields:

- `id`, optional local/remote ids.
- `name`
- `category: 'Meals'`
- `ingredients: MealIngredient[]`
- totals: `calories`, `protein`, `carbs`, `fat`
- `baseQuantity: 1`
- `unit: 'meal'`
- `keywords`
- `createdAt`

Supabase table: `meals`.

AsyncStorage key: `calorie-tracker.meal-templates`.

## Token Wallet and Transactions

Client type: `TokenTransaction` in `src/context/TokenContext.tsx`.

Fields:

- `id`
- `type: 'initial' | 'spend' | 'purchase_test'`
- `amount`
- `reason`
- `createdAt`

Supabase tables:

- `token_wallets`: `id`, `user_id`, `balance`, timestamps.
- `token_transactions`: `id`, `user_id`, `wallet_id`, `type`, `amount`, `reason`, timestamps.

AsyncStorage keys:

- `calorie-tracker.token-balance`
- `calorie-tracker.token-transactions`

Initial balance: 50.

## Nutrition Profile

Type: `NutritionProfile` in `src/utils/nutritionTargets.ts`.

Fields:

- `goal`: maintain, build_muscle, cut, performance, eat_healthier, custom.
- `style`: balanced, high_protein, low_carb, keto, mediterranean, vegetarian, bulking, cutting, custom.
- optional body data: `age`, `sex`, `heightCm`, `weightKg`, `activityLevel`, `targetPace`.
- optional `targets`: calories/protein/carbs/fat plus explanation/warnings.
- `updatedAt`.

AsyncStorage key: `nutritionProfile`.

Supabase table: stored on `profiles` nutrition columns.

## Macro Goals and Daily Goal

AsyncStorage:

- `calorie-tracker.daily-goal`
- `calorie-tracker.macro-goals`

Defaults:

- Daily calories: 2000.
- Protein: 120g.
- Carbs: 250g.
- Fat: 70g.

## Streak

Type: `LoggingStreak` in `src/services/streakService.ts`.

Fields:

- `currentStreak`
- `longestStreak`
- `lastLoggedDate`
- `isActiveToday`
- `isAtRiskToday`
- `updatedAt`

AsyncStorage keys:

- `loggingStreak.current`
- `loggingStreak.longest`
- `loggingStreak.lastLoggedDate`
- `loggingStreak.updatedAt`
- Today streak banner dismissal: `streakBanner.dismissedDate`.

Supabase table: `daily_logging_streaks`.

## Water

Types: `WaterLogEntry`, `WaterLog` in `src/types.ts`.

Fields:

- `WaterLogEntry`: `id`, `amountMl`, `createdAt`.
- `WaterLog`: `date`, `entries`.

AsyncStorage:

- Legacy: `calorie-tracker.water-intake.${date}`
- Current: `calorie-tracker.water-log.${date}`
- Unlock: `calorie-tracker.water-intake-unlocked`
- Goal: `calorie-tracker.water-goal-glasses`

Default water goal: 8 glasses.

## Scanned Product Cache

Supabase table: `scanned_foods_cache`.

Important fields:

- `user_id`
- `barcode`
- `name`
- base quantity/unit/calories/macros
- optional sugar/salt/saturated fat
- keywords
- source fixed to `barcode`

Unique constraint: `(user_id, barcode)`.

## AI Response Models

Meal text estimate:

- Client type: `AiMealEstimate` in `src/services/aiAutofillService.ts`.
- Shape includes `mealName`, `ingredients`, total calories/protein/carbs/fat, confidence, notes, provider/model/isDemo.

Food text estimate:

- Client type: `AiFoodEstimate`.
- Shape includes `name`, `servingSize`, calories/macros, optional sugar/salt, confidence, notes, provider/model/isDemo.

Meal photo estimate:

- Client type: `MealPhotoVisionEstimate` in `src/services/mealPhotoVisionService.ts`.
- UI type: `MealPhotoEstimate` in `src/utils/mealPhotoEstimate.ts`.
- Shape: status estimated, mealName/name, items, totals, confidence, notes, provider/model/isDemo.

Nutrition label result:

- Client normalizes function data into `ParsedNutritionFacts` from `src/utils/nutritionFactsParser.ts`.

Voice transcription:

- Client response includes `transcript`, optional `description`, `mealName`, `confidence`, detected language, provider, model.
