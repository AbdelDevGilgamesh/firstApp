# New Session Prompt

Use this prompt to start a new Codex session:

```text
Project path:
C:\Users\SETUP GAME\Desktop\Codex_PR\firstApp

Before making changes, read every file inside project-context/.

If documentation and code conflict, inspect the actual code and trust the code.

Preserve existing functionality unless explicitly asked to change behavior:
- navigation
- Supabase integration
- token spending timing
- food logging
- water tracking
- AI Edge Function boundaries
- barcode/photo/voice flows
- edit/delete/swipe/undo behavior
- themes and i18n

Use project-context/current-features.md and project-context/known-issues.md to orient.
Ask only when essential and not discoverable from local context.

For Expo-specific code changes, read the exact SDK 54 docs at:
https://docs.expo.dev/versions/v54.0.0/

Common commands:
npx expo start -c --tunnel
npx tsc --noEmit
npm run check:i18n

After changes:
- summarize changed files
- report validation results
- mention anything not tested
```
