# Current Feature Inventory

Status is based on code presence and local inspection, not a fresh manual QA pass.

| Feature | Status | Evidence / Notes |
|---|---|---|
| Today dashboard | Complete, needs visual QA | `app/(tabs)/index.tsx` has calorie ring, metrics, water, quick add, foods list, streak/token pills, dynamic insight. |
| Food logging | Complete | `CalorieContext.addFood/updateFood/deleteFood`, FoodRow, Add flow. |
| Food search | Complete | Local `assets/data/foods.json`, `src/foods.ts`, Add search UI. |
| Favorites/pinned foods | Complete | Pinned food keys and usage counts in AsyncStorage/CalorieContext. |
| Recently logged | Complete | Add and Today use entries/usage. |
| Barcode scanning | Complete, needs device QA | Expo Camera barcode flow in Add. |
| Open Food Facts lookup | Partial/needs testing | Add has direct Open Food Facts fetch/validation. Supabase product lookup function is placeholder/not found. |
| Product internet lookup | Partial | Client service and function exist, but Edge Function currently returns product not found. |
| Nutrition label Vision | Complete, needs real-model QA | Client service and Edge Function exist with Gemini Vision and fallback. |
| Meal photo Vision | Complete, needs real-model QA | Client service and `meal-photo-estimate` function exist; review/edit/save UI exists. |
| Build meal AI | Complete, needs real-model QA | Text AI flow, voice input, editable review, save/add to today exist. |
| Add custom AI | Complete, needs real-model QA | Text AI food estimate flow exists. |
| Voice transcription | Complete, needs timeout/device QA | `expo-audio`, client service, Edge Function, haptics/meter UI in Add. |
| Manual add food | Complete | Add manual details/save flows. |
| Build meal manually | Complete | Ingredient builder and meal template save paths. |
| Editable meal review | Complete | Inline/sheet ingredient editing logic in Add. |
| Custom app dialog | Complete | `AppDialog` and provider exist; used in save flows. |
| Toast system | Complete | Swipeable AppToast with provider. |
| Token system | Complete, has known label issue | 50 starter tokens, local/Supabase wallet, spend flows. |
| Water intake | Complete/locked feature | Today water log, Settings unlock and goal. |
| Streak | Complete | Local and Supabase streak service, Today streak UI. |
| Dynamic macro insight | Complete | `dailyMacroInsight` and Today insight card with dismiss. |
| History | Complete, needs visual QA | `app/(tabs)/history.tsx` route exists. |
| Settings | Complete | Tokens, goals, theme, language, nutrition profile, sync/about panels. |
| Themes | Complete | Classic and Premium Dark. |
| Languages | Complete with caveat | 7 language maps; RTL still TODO. |
| Nutrition profile | Complete/needs UX QA | Target estimation and settings flow. |
| Supabase sync | Partial/MVP | Uses local test profile, not full auth. |
| Web support | Partial/needs testing | Web compatibility work exists, but multiple files still contain native shadow props. |
| Nutrition score/insight Edge Function | Not present | No `supabase/functions/nutrition-score-insight` folder found. |
