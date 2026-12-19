# Commands

## Development

```bash
npx expo start -c --tunnel
npx expo start -c --localhost
npx expo start -c --web
```

Package scripts:

```bash
npm start
npm run android
npm run ios
npm run web
```

## Validation

```bash
npx tsc --noEmit
npm run check:i18n
```

## Data Scripts

```bash
npm run generate:foods
npm run import:foods
npm run import:foods:api
```

## Supabase

Link status/config is not documented in repo files. Verify locally before running destructive or project-mutating commands.

Deploy functions:

```bash
npx supabase functions deploy ai-meal-estimate
npx supabase functions deploy ai-food-autofill
npx supabase functions deploy meal-photo-estimate
npx supabase functions deploy nutrition-label-vision
npx supabase functions deploy product-barcode-lookup
npx supabase functions deploy transcribe-meal-voice
```

Serve functions locally:

```bash
npx supabase functions serve ai-meal-estimate
npx supabase functions serve ai-food-autofill
npx supabase functions serve meal-photo-estimate
npx supabase functions serve nutrition-label-vision
npx supabase functions serve product-barcode-lookup
npx supabase functions serve transcribe-meal-voice
```

Set secrets without exposing values:

```bash
npx supabase secrets set AI_PROVIDER=gemini
npx supabase secrets set GEMINI_API_KEY=...
npx supabase secrets set GEMINI_TEXT_MODELS=gemini-3.1-flash-lite,gemini-3.5-flash
npx supabase secrets set GEMINI_VISION_MODELS=gemini-3.5-flash,gemini-3.1-flash-lite
```

Demo mode:

```bash
npx supabase secrets set AI_PROVIDER=demo
```

## Git

```bash
git status --short
git diff --stat
git diff -- <path>
git add <path>
git commit -m "message"
```

Do not use destructive commands such as `git reset --hard` or `git checkout --` unless the user explicitly requests them.
