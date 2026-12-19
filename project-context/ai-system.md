# AI System

## Architecture

The Expo app does not call Gemini, OpenRouter, or Groq directly. Client services call Supabase Edge Functions with prepared text/image/audio. Edge Functions read secrets, call providers, normalize JSON, and return structured responses.

## Providers

Supported provider switch in `supabase/functions/_shared/aiProvider.ts`:

- `gemini`
- `openrouter`
- `groq`
- `demo`

Vision and voice functions primarily use Gemini. Meal photo can also use `MEAL_PHOTO_PROVIDER=demo`.

## Secret Names

Do not expose values in the Expo app.

- `AI_PROVIDER`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GEMINI_FALLBACK_MODEL`
- `GEMINI_TEXT_MODELS`
- `GEMINI_VISION_MODEL`
- `GEMINI_VISION_FALLBACK_MODEL`
- `GEMINI_VISION_MODELS`
- `GEMINI_VOICE_MODELS`
- `MEAL_VOICE_TRANSCRIPTION_MODEL`
- `MEAL_PHOTO_PROVIDER`
- `AI_FOOD_AUTOFILL_MODEL`
- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL`
- `GROQ_API_KEY`
- `GROQ_MODEL`
- `PRODUCT_LOOKUP_PROVIDER`
- `DEBUG_AI`

## Gemini Model Fallback

Shared file: `supabase/functions/_shared/gemini.ts`.

Current default text models:

1. `gemini-3.1-flash-lite`
2. `gemini-3.5-flash`

Current default vision models:

1. `gemini-3.5-flash`
2. `gemini-3.1-flash-lite`

Fallback behavior:

- Logs resolved model list.
- Tries models in order.
- Retries the same model once for temporary unavailable/timeout in `callGeminiWithFallback`.
- Falls back for busy/unavailable/timeout/model unavailable/invalid AI response.
- Does not retry forever.
- Includes `triedModels` and `failures` in debug when `DEBUG_AI=true`.

Note: `getGeminiTextModels` and `getGeminiVisionModels` append defaults after configured env models. If old env values include deprecated models, those can still be tried before/with defaults.

## Structured JSON Handling

- Gemini JSON responses are parsed by `parseGeminiJsonText` or function-local repair/extraction helpers.
- Meal photo strips markdown fences and extracts first JSON object.
- Nutrition label Vision strips fences, extracts JSON, detects truncation, and can keep best usable model result.
- Debug previews are gated by `DEBUG_AI=true` in Edge Functions or `__DEV__` in the client.

## Edge Functions

### ai-meal-estimate

- Folder: `supabase/functions/ai-meal-estimate`
- Request: `{ description: string }`
- Response success: meal estimate from `_shared/aiProvider.generateMealEstimate`.
- Response failure:
  ```json
  { "status": "failed", "code": "...", "error": "...", "debug": {} }
  ```
- Provider behavior: text provider switch through `_shared/aiProvider.ts`.
- Gemini text fallback: through `callGeminiJson`.
- Token cost: 1 token, spent client-side after valid success in Build meal.
- Deploy:
  ```bash
  npx supabase functions deploy ai-meal-estimate
  ```

### ai-food-autofill

- Folder: `supabase/functions/ai-food-autofill`
- Request: `{ description: string }`; also supports model probe/clear cache style debug requests per code.
- Response success: custom food estimate.
- Provider behavior: uses `_shared/aiProvider.generateFoodAutofill`.
- Model behavior: includes AI food model discovery/cache path and Gemini fallback.
- Token cost: 1 token, spent client-side after valid success in Add custom.
- Deploy:
  ```bash
  npx supabase functions deploy ai-food-autofill
  ```

### meal-photo-estimate

- Folder: `supabase/functions/meal-photo-estimate`
- Request:
  ```json
  {
    "imageBase64": "string",
    "mimeType": "image/jpeg",
    "languageHint": "optional string"
  }
  ```
- Response success:
  ```json
  {
    "success": true,
    "data": {
      "status": "estimated",
      "mealName": "string",
      "items": [],
      "totals": {},
      "confidence": "low|medium|high",
      "notes": [],
      "provider": "gemini|demo",
      "model": "string|null",
      "isDemo": false
    }
  }
  ```
- Demo behavior: `MEAL_PHOTO_PROVIDER=demo` or `AI_PROVIDER=demo` returns demo chicken rice plate and costs 0 client-side.
- Validation behavior: accepts itemized estimates; if useful totals exist without items, normalizes to one fallback item.
- Error codes include invalid input, no food detected, invalid AI response, quota, temporary unavailable, timeout, missing key.
- Token cost: 5 tokens after successful real AI result; 0 for demo/failure/cancel.
- Deploy:
  ```bash
  npx supabase functions deploy meal-photo-estimate
  ```

### nutrition-label-vision

- Folder: `supabase/functions/nutrition-label-vision`
- Request:
  ```json
  {
    "imageBase64": "string",
    "mimeType": "image/jpeg",
    "productName": "optional string",
    "barcode": "optional string"
  }
  ```
- Response success: extracted product/nutrition fields and model.
- Provider/model behavior: Gemini Vision with `GEMINI_VISION_MODELS`, `GEMINI_VISION_MODEL`, `GEMINI_MODEL`, and function-level primary/fallback constants.
- Validation: requires usable nutrition data; returns label/readability specific errors for unreadable labels.
- Token cost: scan/save product flows spend 2 tokens for scanned product save paths in Add screen, not in the Edge Function.
- Deploy:
  ```bash
  npx supabase functions deploy nutrition-label-vision
  ```

### transcribe-meal-voice

- Folder: `supabase/functions/transcribe-meal-voice`
- Request:
  ```json
  {
    "audioBase64": "string",
    "mimeType": "string",
    "languageHint": "optional string"
  }
  ```
- Response success:
  ```json
  {
    "success": true,
    "transcript": "string",
    "description": "string",
    "mealName": "string|null",
    "confidence": "low|medium|high",
    "provider": "gemini",
    "model": "string"
  }
  ```
- Model behavior: `GEMINI_VOICE_MODELS`, `GEMINI_TEXT_MODELS`, `MEAL_VOICE_TRANSCRIPTION_MODEL`, then Gemini 3 defaults.
- Timeout: client 30s; Edge Gemini timeout configured in function.
- Token cost: 0. Voice only transcribes text; user must press Generate ingredients to spend the Build meal token.
- Deploy:
  ```bash
  npx supabase functions deploy transcribe-meal-voice
  ```

### product-barcode-lookup

- Folder: `supabase/functions/product-barcode-lookup`
- Request: `{ barcode: string }`
- Current behavior: validates barcode and returns `PRODUCT_NOT_FOUND`; code comment says not to ask AI to infer nutrition from barcode alone.
- Token cost: client internet lookup path spends 1 token before/for lookup.
- Deploy:
  ```bash
  npx supabase functions deploy product-barcode-lookup
  ```

## Functions Not Present

The user history mentions `nutrition-score-insight`, but no `supabase/functions/nutrition-score-insight/` folder was found in the current repository file list. Treat it as absent unless added later.

## Client Services

- `src/services/aiAutofillService.ts`
- `src/services/mealPhotoVisionService.ts`
- `src/services/nutritionLabelVisionService.ts`
- `src/services/mealVoiceTranscriptionService.ts`
- `src/services/productLookupService.ts`

## Error Codes

Common AI error codes:

- `INVALID_INPUT`
- `MISSING_AI_PROVIDER_KEY`
- `MISSING_GEMINI_KEY`
- `AI_QUOTA_EXCEEDED`
- `AI_TEMPORARILY_UNAVAILABLE`
- `AI_MODEL_UNAVAILABLE`
- `AI_TIMEOUT`
- `INVALID_AI_RESPONSE`
- `NO_FOOD_DETECTED`
- `LABEL_NOT_READABLE`
- `NO_NUTRITION_VALUES_FOUND`
- `UNKNOWN_ERROR`

## Token Spend Rule

The Edge Functions do not spend tokens. Client flows spend tokens only after successful results, except specific lookup/save paths that spend before/around non-AI actions as implemented in Add. See [token-system.md](token-system.md).
