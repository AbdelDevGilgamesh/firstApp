# Navigation and Screens

## Root Stack

Defined in `app/_layout.tsx`.

| Route | File | Type | Purpose |
|---|---|---|---|
| `/(tabs)` | `app/(tabs)/_layout.tsx` | Tabs | Main app shell with Today, Add, History, Settings. |
| `/daily-nutrition-detail` | `app/daily-nutrition-detail.tsx` | Stack screen | Detailed daily calories/macros/micronutrients/water view. |
| `/modal` | `app/modal.tsx` | Modal | Starter Expo modal route; verify current usage before modifying. |
| `+not-found` | `app/+not-found.tsx` | Fallback | Not found route. |
| `+html` | `app/+html.tsx` | Web document | Expo Web HTML customization. |

## Bottom Tabs

Defined in `app/(tabs)/_layout.tsx`.

Order:

1. Today: `app/(tabs)/index.tsx`
2. Add: `app/(tabs)/add.tsx`
3. History: `app/(tabs)/history.tsx`
4. Settings: `app/(tabs)/settings.tsx`

The tab bar uses `Ionicons` from `@expo/vector-icons`, theme tokens from `useAppTheme`, and `useSafeAreaInsets`. Do not modify `app/(tabs)/_layout.tsx` unless a task explicitly targets tab behavior/layout.

## Today

- Path: `/`
- File: `app/(tabs)/index.tsx`
- Type: tab screen.
- Purpose: daily dashboard with header, token/streak controls, calorie summary/ring, stat cards, macro insight, water preview/tracker, quick add cards, foods today list, and food row edit/delete actions.
- Main components/functions in file:
  - `HomeScreen`
  - `CompactStreakPill`
  - `TokenPill`
  - `LoggingStreakBanner`
  - `CalorieRing`
  - `TodayMetricCard`
  - `TodayInsightCard`
  - `WaterPreview`
  - `WaterTracker`
  - `QuickAction`
  - `DarkEmptyState`
- Imported components: `FoodRow`.
- Important state:
  - Streak banner dismissed date in AsyncStorage.
  - Dynamic macro insight dismissed state.
  - Water log entries for current date.
  - Undo snackbar/action sheet state for food actions.
- Important actions:
  - Edit food opens Add screen editing flow.
  - Delete food preserves undo path.
  - Duplicate food.
  - Open water page via horizontal pager/page state.
  - Quick add navigation to Add modes.

## Add

- Path: `/add`
- File: `app/(tabs)/add.tsx`
- Type: tab screen with internal modes driven by state and route params.
- Purpose: search and add food, scan products, scan meals, build meals, add custom foods, review nutrition, save entries/templates.
- Internal modes from source: `find`, `meal`, `scan`, `mealPhoto`, `mealAi`, `mealAiReview`, `customAi`.
- Important flows:
  - Search existing foods and templates.
  - Recently logged and favorites.
  - Barcode scan with local database, Open Food Facts, and Supabase function lookup.
  - Nutrition label image capture/pick and Gemini Vision extraction.
  - Scan Meal photo select/capture, AI estimate, review/edit/save to Today.
  - Build meal AI with voice transcription and editable review screen state.
  - Add custom AI and manual food entry.
  - Build meal manually and save reusable meals.
- Important state:
  - Active mode, selected food, form fields, ingredient list, scan states, nutrition facts states, meal photo states, AI autofill states, meal voice states, editable meal draft state.
- Navigation targets:
  - `/` after saving/adding in several flows.
  - `/settings?panel=tokens` for token acquisition.
- Token costs are in [token-system.md](token-system.md).

## History

- Path: `/history`
- File: `app/(tabs)/history.tsx`
- Type: tab screen.
- Purpose: weekly/history overview using logged entries.
- Important behavior:
  - Shows daily summaries.
  - Uses theme tokens and card rows.
  - Allows viewing foods by day. Verify exact edit/delete affordances in code before changing.

## Settings

- Path: `/settings`
- File: `app/(tabs)/settings.tsx`
- Type: tab screen with internal panels.
- Purpose: token wallet, goals, water unlock/goal, theme selection, language, database/sync info, nutrition profile, account/preferences/support sections.
- Route params:
  - `panel=tokens` is used by other screens to open the tokens panel.
- Important actions:
  - Add test tokens.
  - Spend tokens to unlock water intake.
  - Save daily calorie goal and water goal.
  - Set Classic/Premium Dark theme.
  - Choose language.
  - Edit nutrition profile and targets.

## Daily Nutrition Detail

- Path: `/daily-nutrition-detail`
- File: `app/daily-nutrition-detail.tsx`
- Type: stack screen.
- Purpose: detailed daily nutrition view including macros and optional nutrients. Uses existing totals/profile/water data.

## Hidden/Internal Add Views

Several review/edit screens are implemented as internal state in `app/(tabs)/add.tsx`, not separate route files:

- Build meal composer.
- Build meal editable review.
- Ingredient edit sheet/modal state.
- Scan meal preview and estimate review.
- Scan product barcode and nutrition facts capture/review.

When adding navigation, prefer the existing route/state conventions unless a task explicitly asks for a new route.
