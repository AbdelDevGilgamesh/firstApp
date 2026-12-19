# Project Context: firstApp

This folder is the onboarding packet for future Codex sessions working on the calorie tracker project.

## Project

- Name: `firstApp`
- Purpose: React Native Expo calorie tracker focused on food logging, calories/macros, hydration, streaks, barcode/nutrition scanning, AI meal/food estimation, and reusable meal/food templates.
- Path: `C:\Users\SETUP GAME\Desktop\Codex_PR\firstApp`
- Runtime: Expo SDK 54, Expo Router, React Native, TypeScript, Supabase, AsyncStorage.

## Main Features

- Today dashboard with calorie ring, macro progress, streak, water, quick add, foods today, and dynamic macro insight.
- Add flow with food search, recent/favorites, barcode scan, nutrition label scan, meal photo estimate, Build meal AI, Add custom AI, and manual entry.
- History tab with daily/weekly logged foods.
- Settings for tokens, goals, water unlock, theme, language, nutrition profile, Supabase test sync.
- Supabase Edge Functions for server-side AI and product lookup.

## Commands

Development:

```bash
npx expo start -c --tunnel
npx expo start -c --localhost
npx expo start -c --web
```

Validation:

```bash
npx tsc --noEmit
npm run check:i18n
```

Notes:

- Normal Expo LAN can have connection issues in this environment; tunnel mode is normally used.
- Read Expo SDK 54 docs at `https://docs.expo.dev/versions/v54.0.0/` before writing Expo-specific code.
- Do not expose Gemini, OpenRouter, Groq, or service-role keys in the Expo app.
- Gemini and other AI provider calls must remain server-side in Supabase Edge Functions.

## Recommended Reading Order

1. [session-summary.md](session-summary.md)
2. [development-rules.md](development-rules.md)
3. [architecture.md](architecture.md)
4. [navigation-and-screens.md](navigation-and-screens.md)
5. [data-models.md](data-models.md)
6. [services-and-logic.md](services-and-logic.md)
7. [ai-system.md](ai-system.md)
8. [token-system.md](token-system.md)
9. [known-issues.md](known-issues.md)

## File Guide

- [architecture.md](architecture.md): app architecture, folders, providers, data flow.
- [libraries.md](libraries.md): important dependencies from `package.json`.
- [navigation-and-screens.md](navigation-and-screens.md): Expo Router routes and screen responsibilities.
- [components.md](components.md): reusable components and important inline Today/Add components.
- [data-models.md](data-models.md): TypeScript, AsyncStorage, and Supabase models.
- [services-and-logic.md](services-and-logic.md): business logic and side effects.
- [ai-system.md](ai-system.md): AI providers, Edge Functions, fallback, errors, secrets.
- [token-system.md](token-system.md): token wallet and spend rules.
- [theme-and-design.md](theme-and-design.md): theme tokens, assets, icon system, design references.
- [i18n.md](i18n.md): languages, translation flow, validation.
- [supabase.md](supabase.md): schema, RLS, Edge Function deployment, secrets.
- [current-features.md](current-features.md): feature inventory and status.
- [known-issues.md](known-issues.md): current risks and recommended next actions.
- [commands.md](commands.md): command reference.
- [new-session-prompt.md](new-session-prompt.md): paste-ready prompt for a new session.
- [file-index.md](file-index.md): important file index.
