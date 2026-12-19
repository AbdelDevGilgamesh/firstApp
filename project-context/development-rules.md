# Development Rules

## Critical Rules

- Read `AGENTS.md`: Expo SDK 54 docs must be checked before Expo-specific code changes.
- Never expose Gemini, OpenRouter, Groq, or service-role keys in Expo.
- AI provider calls stay in Supabase Edge Functions.
- Preserve current functionality unless the user explicitly requests a behavior change.
- Do not install packages unnecessarily.
- Use existing `@expo/vector-icons` unless an app-wide icon migration is requested.
- Use existing theme tokens and support Premium Dark.
- Maintain i18n for all user-facing strings.
- Preserve token-spend timing.
- Do not spend tokens on failed AI calls.
- Do not spend tokens on permission denied, transcription failure, image pick/cancel, or AI timeout.
- Avoid changing multiple unrelated screens in one task.
- Test small phone layouts.
- Use `npx expo start -c --tunnel` when normal LAN connection is unreliable.
- Run `npx tsc --noEmit` and `npm run check:i18n` after changes.

## Navigation Rules

- Preserve tab routes and order.
- Do not modify `app/(tabs)/_layout.tsx` unless the task explicitly targets bottom tabs/navigation.
- Preserve bottom tab behavior, accessibility labels/state, and safe area handling.
- Prefer existing Add internal mode patterns unless a route is explicitly requested.

## Data and Business Logic Rules

Protect:

- Supabase integration.
- Authentication/test-profile behavior.
- Database structures.
- Meal calculations.
- Calorie calculations.
- Macro calculations.
- Water tracking.
- AI meal estimation.
- Photo scanning.
- Barcode scanning.
- Voice transcription.
- Persistence.
- Edit/delete behavior.
- Swipe gestures.
- Undo behavior.
- Translations.

## Design Rules

- Keep UI compact, premium, and information-dense.
- Use theme tokens rather than inline random colors.
- Do not use red for missed nutrition targets.
- Coral is an accent/protein/warm color, not a generic error color.
- Preserve loading, empty, error, and populated states.
- Preserve safe-area handling.
- Preserve accessibility and 44x44 touch targets where applicable.
- Avoid large arbitrary bottom padding; prove layout cause first.

## Web Compatibility Rules

- Use platform-safe shadow helpers for web.
- Use `boxShadow` on web, native `shadow*`/`elevation` only on native.
- Use `style.pointerEvents`, not deprecated `pointerEvents` prop.
- Do not pass `collapsable={false}` on web.
- Use platform-safe text shadow styles.

## Documentation Rule

If project docs conflict with code, inspect actual code and update docs.
