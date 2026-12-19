# Important File Index

This is not a full repository listing. It indexes files future sessions are likely to need.

## Root and Config

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `package.json` | Scripts and direct dependencies. | Expo SDK 54, scripts, dependencies. | Build/dev |
| `app.json` | Expo config. | Expo Router and Expo Audio plugins; microphone permission. | Expo runtime |
| `tsconfig.json` | TypeScript config. | Strict mode; alias `@/*`; excludes Supabase functions. | TypeScript |
| `AGENTS.md` | Project agent instruction. | Read Expo SDK 54 docs before code. | Development rules |
| `README.md` | Starter/project notes. | Inspect before changing broad setup. | Project docs |

## Routes

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `app/_layout.tsx` | Root layout and providers. | `RootLayout`, `RootLayoutNav`. | Navigation/providers |
| `app/(tabs)/_layout.tsx` | Bottom tab navigation. | `TabLayout`. | Tabs |
| `app/(tabs)/index.tsx` | Today dashboard. | `HomeScreen` plus inline Today components. | Today |
| `app/(tabs)/add.tsx` | Add/search/scan/build/custom monolith. | `AddFoodScreen` plus many local components. | Add flows |
| `app/(tabs)/history.tsx` | History tab. | `HistoryScreen`. | History |
| `app/(tabs)/settings.tsx` | Settings tab. | `SettingsScreen`. | Settings/tokens/goals/profile |
| `app/daily-nutrition-detail.tsx` | Daily nutrition detail screen. | `DailyNutritionDetailScreen`. | Nutrition detail |
| `app/modal.tsx` | Modal route. | Expo template modal; verify usage. | Navigation |
| `app/+not-found.tsx` | Not-found route. | Fallback screen. | Navigation |
| `app/+html.tsx` | Expo Web HTML. | Web document customization. | Web |

## Contexts

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/context/CalorieContext.tsx` | Food/templates/meals/goals/water/streak state. | `CalorieProvider`, `useCalories`. | Core data |
| `src/context/TokenContext.tsx` | Token wallet and transactions. | `TokenProvider`, `useTokens`. | Tokens |
| `src/context/LanguageContext.tsx` | Language state and translator. | `LanguageProvider`, `useLanguage`. | i18n |
| `src/context/ToastContext.tsx` | Toast state. | `ToastProvider`, `useToast`. | Feedback |
| `src/context/AppDialogContext.tsx` | App dialog state. | `AppDialogProvider`, `useAppDialog`. | Feedback/dialogs |

## Components

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/components/AppPrimitives.tsx` | Shared cards/buttons/chips/header/inputs. | `AppCard`, `AppButton`, `TokenPill`, `AppHeader`, etc. | UI system |
| `src/components/FoodRow.tsx` | Premium food entry row. | `FoodRow`. | Today/History food rows |
| `src/components/AppToast.tsx` | Swipeable toast component. | `AppToast`. | Toasts |
| `src/components/AppDialog.tsx` | Custom dialog modal. | `AppDialog`, dialog types. | Dialogs |
| `src/components/AppConfirmSheet.tsx` | Confirmation sheet. | `AppConfirmSheet`. | Confirm flows |
| `src/components/AddQuickActionCard.tsx` | Add quick action card. | `AddQuickActionCard`. | Add screen |
| `src/components/MealPhotoEstimateCard.tsx` | Editable meal photo estimate review. | `MealPhotoEstimateCard`. | Scan Meal |
| `src/components/ProductRatingCard.tsx` | Product nutrition rating/review. | `ProductRatingCard`. | Product review |
| `src/components/FoodBrowseCard.tsx` | Browse/search card. | `FoodBrowseCard`. | Food search |
| `src/components/FoodSearchRow.tsx` | Search row. | `FoodSearchRow`. | Food search |
| `src/components/FoodActionSheet.tsx` | Food action sheet. | `FoodActionSheet`. | Edit/delete/duplicate |
| `src/components/SearchFoodBottomSheet.tsx` | Bottom sheet search UI. | `SearchFoodBottomSheet`. | Food search |
| `src/components/Screen.tsx` | Screen wrapper. | `Screen`. | UI system |
| `src/components/StatCard.tsx` | Simple stat card. | `StatCard`. | Stats |
| `src/components/EmptyState.tsx` | Empty state. | `EmptyState`. | Empty UI |
| `src/components/PressableScale.tsx` | Press feedback wrapper. | `PressableScale`. | Interactions |

## Services

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/services/aiAutofillService.ts` | Client for text AI food/meal estimates. | `generateMealFromDescription`, `generateFoodFromDescription`. | Build meal/Add custom |
| `src/services/mealPhotoVisionService.ts` | Client image prep and meal photo Edge Function call. | `estimateMealPhoto`. | Scan Meal |
| `src/services/nutritionLabelVisionService.ts` | Client image prep and nutrition label Vision call. | `parseNutritionLabelImage`. | Nutrition label scan |
| `src/services/mealVoiceTranscriptionService.ts` | Client audio prep and voice transcription call. | `transcribeMealVoiceRecording`. | Build meal voice |
| `src/services/productLookupService.ts` | Client product lookup Edge Function call. | `lookupBarcodeOnline`, `lookupBarcodeFromDatabases`. | Barcode lookup |
| `src/services/nutritionOcrService.ts` | Optional native OCR wrapper. | `extractNutritionTextFromImage`. | Nutrition label OCR |
| `src/services/foodEntriesDbService.ts` | Supabase food entries CRUD. | `listByUserId`, `create`, `update`, `remove`. | Sync |
| `src/services/customFoodsDbService.ts` | Supabase custom foods CRUD. | `listByUserId`, `create`, `update`, `remove`. | Sync |
| `src/services/mealsDbService.ts` | Supabase meals/ingredients CRUD. | `listByUserId`, `create`, `createIngredient`, `update`, `remove`. | Sync |
| `src/services/scannedFoodsDbService.ts` | Supabase scanned cache CRUD. | `listByUserId`, `create`, `update`, `remove`. | Barcode cache |
| `src/services/tokenDbService.ts` | Supabase token wallet sync. | wallet/profile/transaction helpers. | Tokens |
| `src/services/nutritionProfileDbService.ts` | Nutrition profile sync. | `updateProfileNutrition`, mapper. | Nutrition profile |
| `src/services/streakService.ts` | Streak calculation/storage/sync. | `calculateLoggingStreak`, `refreshLoggingStreak`. | Streak |
| `src/services/supabaseHealthCheck.ts` | Supabase health check. | Verify configured client. | Diagnostics |

## Utilities and Types

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/types.ts` | Core app types. | `FoodEntry`, `FoodTemplate`, `MealTemplate`, `MealIngredient`, water types. | Data models |
| `src/storage.ts` | AsyncStorage persistence. | load/save helpers. | Local storage |
| `src/foods.ts` | Local foods access. | Food definitions/search data. | Food search |
| `src/date.ts` | Date helpers. | Verify exports before use. | Dates |
| `src/utils/dailyMacroInsight.ts` | Dynamic macro insight logic. | `getDailyMacroInsight`. | Today insight |
| `src/utils/nutritionTargets.ts` | Nutrition target estimation. | `estimateNutritionTargets`, types. | Profile/goals |
| `src/utils/nutritionScaling.ts` | Serving/nutrition scaling. | `scaleNutrition`, `parseServingSize`. | Editing |
| `src/utils/nutritionFactsParser.ts` | Nutrition facts text parsing. | `ParsedNutritionFacts` and parsers. | Label scan |
| `src/utils/mealPhotoEstimate.ts` | Meal photo estimate types/local estimator. | `MealPhotoEstimate`, `estimateMealFromPhoto`. | Scan Meal |
| `src/utils/foodSearch.ts` | Food search helpers. | Search/filter helpers. | Search |
| `src/utils/productHealthRating.ts` | Product rating logic. | Health scoring helpers. | Product review |
| `src/utils/validation.ts` | Validation helpers. | Form/numeric validation. | Forms |
| `src/utils/cropCameraImageToFrame.ts` | Camera crop helper. | Crop image to frame. | Nutrition label scan |

## Theme and i18n

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/theme/designSystem.ts` | Design tokens. | `designColors`, `headerPillColors`, Today tokens, spacing/radii. | Theme |
| `src/theme/appTheme.ts` | Theme objects and hook. | `classicTheme`, `premiumDarkTheme`, `useAppTheme`. | Theme |
| `src/i18n/index.ts` | Translation dictionaries. | `APP_LANGUAGES`, `translations`, `translate`. | i18n |
| `scripts/checkMissingTranslations.ts` | Translation checker. | Run through `npm run check:i18n`. | i18n |

## Supabase

| Path | Purpose | Main Exports / Notes | Related Feature |
|---|---|---|---|
| `src/lib/supabase.ts` | Client and typed Database shape. | `supabase`, `isSupabaseConfigured`, `Database`. | Supabase |
| `supabase/schema.sql` | DB schema/RLS/policies. | Tables and temporary anon policies. | Supabase |
| `supabase/functions/_shared/gemini.ts` | Gemini helper/fallback. | `callGeminiWithFallback`, `callGeminiJson`, model helpers. | AI |
| `supabase/functions/_shared/aiProvider.ts` | Text AI provider switch. | `generateMealEstimate`, `generateFoodAutofill`. | AI |
| `supabase/functions/_shared/cors.ts` | Edge Function response helpers. | `corsHeaders`, `jsonResponse`, `handleOptions`. | Edge Functions |
| `supabase/functions/ai-meal-estimate/index.ts` | Build meal Edge Function. | Deno serve handler. | AI meal |
| `supabase/functions/ai-food-autofill/index.ts` | Custom food Edge Function. | Deno serve handler/model discovery. | AI food |
| `supabase/functions/meal-photo-estimate/index.ts` | Meal photo Vision Edge Function. | Deno serve handler. | Scan Meal |
| `supabase/functions/nutrition-label-vision/index.ts` | Nutrition label Vision Edge Function. | Deno serve handler. | Label scan |
| `supabase/functions/transcribe-meal-voice/index.ts` | Voice transcription Edge Function. | Deno serve handler. | Voice |
| `supabase/functions/product-barcode-lookup/index.ts` | Barcode lookup Edge Function. | Deno serve handler, currently placeholder/not found. | Barcode |
| `supabase/functions/README_AI_PROVIDERS.md` | Provider setup notes. | Provider secret docs, partially historical. | AI |

## Assets

| Path | Purpose | Related Feature |
|---|---|---|
| `assets/data/foods.json` | Local food database. | Food search |
| `assets/fonts/SpaceMono-Regular.ttf` | Loaded font. | App shell |
| `assets/images/water-drop.png` | Water icon. | Today water |
| `assets/images/water-splash-bg.png` | Water card decoration. | Today water |
| `assets/images/insight-lightbulb.png` | Insight fallback icon. | Today insight |
| `assets/images/insight-leaves.png` | Insight decoration. | Today insight |
| `assets/images/insight-protein-icon.png` | Protein macro insight icon. | Today insight |
| `assets/images/insight-carbs-icon.png` | Carbs macro insight icon. | Today insight |
| `assets/images/insight-fat-icon.png` | Fat macro insight icon. | Today insight |
| `assets/images/macro-insight-icons.png` | Source/sprite for macro insight icons. | Today insight |
| `assets/images/calories-ring-reference.png` | Calorie ring reference. | Design |
| `references/today-premium-reference.png` | Today dashboard reference. | Design |
| `references/calorie-summary-card-reference.png` | Calorie summary reference. | Design |
