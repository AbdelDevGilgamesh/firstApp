# Session Summary

This is an Expo SDK 54 React Native calorie tracker using Expo Router, TypeScript, AsyncStorage, Supabase, and server-side AI Edge Functions.

The app tracks foods, calories, macros, water, streaks, tokens, custom foods, meals, barcode products, nutrition labels, meal photos, and AI-generated meal/custom food estimates. It has four main tabs: Today, Add, History, Settings. A daily nutrition detail route is registered outside the tabs.

Current state:

- Today dashboard is heavily customized with premium colorful cards, calorie ring, macro rows, stat cards, dynamic macro insight, water preview/tracker, quick add, and foods today rows.
- Add tab is a large multi-mode screen with search, manual add, barcode scan, nutrition label Vision, Scan Meal photo estimate, Build meal AI/voice, editable meal review, and custom AI.
- History and Settings screens exist and are theme-aware.
- Contexts manage language, tokens, calories/foods/water/goals/streak, toasts, and dialogs.
- AsyncStorage is the local-first persistence layer.
- Supabase sync uses a locally stored `testProfileId`, not full auth.
- Supabase Edge Functions keep AI provider keys server-side.
- Gemini fallback defaults are currently Gemini 3.x models.

Recent major changes visible in code:

- Custom app dialog system and swipeable toast.
- Meal voice transcription with Expo Audio and Gemini Edge Function.
- Meal photo Vision Edge Function and client service.
- Today premium redesign with PNG assets and dynamic macro insight.
- Web compatibility fixes started for pointerEvents/shadows, but further audit remains useful.

Current important risks:

- `app/(tabs)/add.tsx` is very large and high-risk.
- Token transaction labels are incomplete for newer spend reasons.
- Product barcode Edge Function is currently placeholder/not found.
- Supabase auth is not implemented; temporary anon test policies exist.
- AI reliability depends on Supabase secrets and currently available Gemini models.
- Full RTL layout for Arabic is still TODO.

Recommended next tasks:

- Fix token transaction reason label mapping.
- Decide whether `product-barcode-lookup` should proxy Open Food Facts.
- Continue web compatibility cleanup if Expo Web remains a target.
- Consider extracting stable subcomponents from Add only in focused passes.
- Verify AI Edge Functions with real deployed secrets after code changes.

Critical constraints:

- Do not expose provider API keys in Expo.
- Do not spend tokens on failed AI calls.
- Preserve current route/tab behavior.
- Maintain i18n and Premium Dark.
- Run `npx tsc --noEmit` and `npm run check:i18n` after changes.
