# Components

## Shared Components

| Component | File | Purpose | Key Props / Behavior | Used By |
|---|---|---|---|---|
| `Screen` | `src/components/Screen.tsx` | Basic themed SafeArea + optional ScrollView wrapper. | `children`, `scroll`. | Smaller screens/components where applicable. |
| `AppCard` | `src/components/AppPrimitives.tsx` | Theme-aware card primitive. | `muted`, `style`, children. | Shared UI. |
| `AppButton` | `src/components/AppPrimitives.tsx` | Theme-aware button primitive. | `label`, `onPress`, `variant`, `disabled`, `icon`. | Shared UI. |
| `AppChip` | `src/components/AppPrimitives.tsx` | Chip primitive. | `active`, `tone`, `style`. | Shared UI. |
| `TokenPill` | `src/components/AppPrimitives.tsx` and inline variants | Header/token display and settings shortcut. | Uses `useTokens`, route to settings tokens. | Headers and token areas. |
| `AppHeader` | `src/components/AppPrimitives.tsx` | Shared title/subtitle/back header. | `title`, `subtitle`, `onBack`, `showTokenPill`. | Add/review style screens where used. |
| `AppTextInput` | `src/components/AppPrimitives.tsx` | Labelled theme-aware TextInput. | TextInput props plus `label`, `error`. | Forms. |
| `MacroPill`, `MacroRow` | `src/components/AppPrimitives.tsx` | Macro display helpers. | `label`, `value`, `color`. | Nutrition summaries. |
| `ErrorState` | `src/components/AppPrimitives.tsx` | Error panel. | `title`, `message`, optional action. | Shared error UI. |
| `EmptyState` | `src/components/EmptyState.tsx` | Empty state card. | `title`, `message`. | Lists/screens. |
| `PressableScale` | `src/components/PressableScale.tsx` | Pressable with scale feedback. | Wraps pressable props and `wrapperStyle`. | Food rows/cards. |

## Food Components

| Component | File | Purpose | Important Behavior |
|---|---|---|---|
| `FoodRow` | `src/components/FoodRow.tsx` | Premium compact food entry row for Today/History. | Supports `deleteMode` `swipe`, `actions`, or `none`; edit press; actions menu; swipe left delete via `PanResponder`; macro chips; MaterialCommunityIcons food icons. |
| `FoodBrowseCard` | `src/components/FoodBrowseCard.tsx` | Food result/browse card. | Used in food search/list surfaces. |
| `FoodSearchRow` | `src/components/FoodSearchRow.tsx` | Search result row with favorite toggle. | Props include food, favorite state, press handlers. |
| `FoodActionSheet` | `src/components/FoodActionSheet.tsx` | Action sheet for a food entry. | Edit, duplicate, delete style actions; verify props before reuse. |
| `SearchFoodBottomSheet` | `src/components/SearchFoodBottomSheet.tsx` | Search bottom sheet. | Search/list/pick behavior for foods. |

## Feedback Components

| Component | File | Purpose | Important Behavior |
|---|---|---|---|
| `AppToast` | `src/components/AppToast.tsx` | Root toast visual. | Top/bottom overlay, auto-dismiss timer, close button, horizontal swipe dismiss via `PanResponder`, platform-safe pointerEvents styles. |
| `ToastProvider` | `src/context/ToastContext.tsx` | Toast state/API. | Provides `showToast`, renders `AppToast`. |
| `AppDialog` | `src/components/AppDialog.tsx` | Reusable custom modal dialog. | Success/info/warning/danger variants, stacked actions, pending state. |
| `AppDialogProvider` | `src/context/AppDialogContext.tsx` | Dialog state/API. | Provides `showDialog`, `dismissDialog`, handles async action pending state. |
| `AppConfirmSheet` | `src/components/AppConfirmSheet.tsx` | Confirmation sheet component. | Used where a sheet-style confirm is preferred. |

## Today Inline Components

Several Today components are currently implemented inside `app/(tabs)/index.tsx`, not in `src/components/`.

- `CompactStreakPill`: header streak pill using `headerPillColors` and a flame icon.
- `TokenPill`: Today header token pill and plus button.
- `LoggingStreakBanner`: dismissible streak card.
- `CalorieRing`: SVG calorie progress ring. Uses `react-native-svg` `Circle` strokes.
- `MacroProgressBar`: macro progress visual inside the calorie summary.
- `TodayMetricCard`: Eaten/Remaining/Net calories stat cards.
- `TodayInsightCard`: dynamic daily macro insight card using split PNG insight icons and swipe/close dismiss behavior.
- `WaterPreview`: compact water card with water PNG assets and progress.
- `WaterTracker`: water logging page state with quick add/undo.
- `QuickAction`: Today quick add 2x2 action cards.
- `DarkEmptyState`: empty state for Today sections.

If these grow further, extract them carefully without changing Today behavior.

## Add Flow Components

| Component | File | Purpose |
|---|---|---|
| `AddQuickActionCard` | `src/components/AddQuickActionCard.tsx` | Add tab scan/build/custom option cards. |
| `MealPhotoEstimateCard` | `src/components/MealPhotoEstimateCard.tsx` | Editable meal photo estimate review card. |
| `ProductRatingCard` | `src/components/ProductRatingCard.tsx` | Product/nutrition rating card and add/dismiss actions. |

`app/(tabs)/add.tsx` also contains many local components/functions such as `ScanProductScreen`, `MealPhotoChoiceGroup`, `AddModeHeader`, `NutritionFactsField`, and editable Build meal review/editor UI.

## Assets Related to Components

- `assets/images/water-drop.png`
- `assets/images/water-splash-bg.png`
- `assets/images/insight-lightbulb.png`
- `assets/images/insight-leaves.png`
- `assets/images/insight-protein-icon.png`
- `assets/images/insight-carbs-icon.png`
- `assets/images/insight-fat-icon.png`
- `assets/images/macro-insight-icons.png`
- `assets/images/calories-ring-reference.png`
- `references/today-premium-reference.png`
- `references/calorie-summary-card-reference.png`
