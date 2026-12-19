# Architecture

## Overview

The app is an Expo SDK 54 React Native application using Expo Router for navigation, React Context for app state, AsyncStorage as the local-first persistence layer, and Supabase for optional test-profile sync plus Edge Functions. AI provider secrets and Gemini/OpenRouter/Groq calls live only in Supabase Edge Functions.

The app is mostly local-first:

1. Contexts hydrate from AsyncStorage.
2. UI renders and mutates local state immediately.
3. If a local test profile id exists and Supabase is configured, services sync entries, custom foods, meals, tokens, nutrition profile, and streak state.
4. AI and product lookup flows call Supabase Edge Functions through the anon client.

## Router and Providers

`app/_layout.tsx` loads fonts, hides the splash screen, and wraps the route tree with:

- `ThemeProvider` from React Navigation.
- `LanguageProvider`.
- `TokenProvider`.
- `CalorieProvider`.
- `ToastProvider`.
- `AppDialogProvider`.

The root `Stack` registers:

- `(tabs)` with `headerShown: false`.
- `daily-nutrition-detail` with `headerShown: false`.
- `modal` as a modal presentation.

`app/(tabs)/_layout.tsx` defines the bottom tabs: Today, Add, History, Settings.

## Important Folder Tree

```text
app/
  _layout.tsx
  +html.tsx
  +not-found.tsx
  daily-nutrition-detail.tsx
  modal.tsx
  (tabs)/
    _layout.tsx
    index.tsx
    add.tsx
    history.tsx
    settings.tsx

src/
  components/
  context/
  i18n/
  lib/
  services/
  theme/
  utils/
  date.ts
  foods.ts
  storage.ts
  types.ts

assets/
  data/foods.json
  fonts/SpaceMono-Regular.ttf
  images/

supabase/
  schema.sql
  functions/
    _shared/
    ai-food-autofill/
    ai-meal-estimate/
    meal-photo-estimate/
    nutrition-label-vision/
    product-barcode-lookup/
    transcribe-meal-voice/

scripts/
  checkMissingTranslations.ts
  generateFoodDatabase.ts
  importOpenFoodFacts.ts
  importOpenFoodFactsApi.ts

outputs/
references/
project-context/
```

## Folder Responsibilities

- `app/`: Expo Router route files and large screen implementations. The Add tab is a large multi-mode screen.
- `src/components/`: reusable UI pieces such as FoodRow, AppToast, AppDialog, primitive cards/buttons/inputs, food cards, sheets, and nutrition cards.
- `src/context/`: app-wide state providers for calories/foods/water/goals, tokens, language, toasts, and dialogs.
- `src/services/`: Supabase table services, AI client services, image/audio preparation, product lookup, OCR, nutrition profile sync, streak sync.
- `src/utils/`: pure helpers for nutrition math, validation, food search, parsing nutrition facts, daily macro insight, product health rating, and meal photo estimate types.
- `src/theme/`: classic and Premium Dark theme tokens plus Today-specific design tokens.
- `src/i18n/`: in-code translation dictionaries and translator.
- `supabase/functions/`: server-side Edge Functions for AI and barcode/product lookup.
- `supabase/schema.sql`: tables, indexes, RLS, and temporary anon test policies.
- `assets/`: static foods data, fonts, app icons, and Today premium PNG references/assets.
- `scripts/`: development utilities for foods import/generation and i18n checking.

## Data Flow

Food logging:

1. User adds/edits/deletes a food in UI.
2. `CalorieContext` updates React state and AsyncStorage.
3. Streak recalculates after entry changes.
4. If `testProfileId` exists and Supabase is configured, a service writes to Supabase and stores remote ids on local entries.

Tokens:

1. `TokenProvider` hydrates local balance and transactions.
2. If no wallet exists, it creates or reuses a local test profile and initial wallet.
3. Spending updates local state first, then attempts Supabase sync.

AI:

1. Expo client prepares text/image/audio.
2. Expo invokes a Supabase Edge Function.
3. Edge Function selects provider/model, calls AI, normalizes JSON, and returns structured success/error.
4. Client spends tokens only after successful results in the relevant flows.

## Local Storage

AsyncStorage is the primary offline persistence layer. Keys are documented in [data-models.md](data-models.md).

## Supabase Integration

The app uses `@supabase/supabase-js` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. It does not currently use full Supabase Auth in app code; instead it uses a locally stored `testProfileId` for MVP/test sync.

## Theme System

`src/theme/designSystem.ts` defines base colors, header pill colors, Today light/dark color maps, radii, spacing, and typography. `src/theme/appTheme.ts` maps those tokens to `classicTheme` and `premiumDarkTheme`, selected by `todayDashboardStyle` from `CalorieContext`.

## i18n System

`src/i18n/index.ts` contains translations for `en`, `fr`, `es`, `ar`, `zh`, `pt`, and `de`. `LanguageContext` stores selected language in AsyncStorage under `app.language`. Run `npm run check:i18n` after adding strings.
