# Libraries

Important direct dependencies from `package.json`.

| Package | Version | Purpose | Used In | Required |
|---|---:|---|---|---|
| `expo` | `~54.0.33` | Expo SDK runtime and tooling | whole app | Yes |
| `react` | `19.1.0` | React runtime | whole app | Yes |
| `react-native` | `0.81.5` | Native UI runtime | whole app | Yes |
| `react-native-web` | `~0.21.0` | Web target for Expo | Expo Web | Optional target |
| `expo-router` | `~6.0.23` | File-based navigation | `app/` | Yes |
| `@react-navigation/native` | `^7.1.8` | Navigation theme/provider foundation | `app/_layout.tsx` | Yes |
| `@supabase/supabase-js` | `^2.108.2` | Supabase client and Edge Function calls | `src/lib/supabase.ts`, services | Yes for sync/AI |
| `@react-native-async-storage/async-storage` | `2.2.0` | Local persistence | contexts, `src/storage.ts`, streak | Yes |
| `@expo/vector-icons` | `^15.0.3` | Main functional icon library | tabs, Today, Add, FoodRow, dialogs | Yes |
| `react-native-svg` | `15.12.1` | SVG rendering for rings/decorations | Today calorie ring and visual assets | Yes |
| `expo-image-picker` | `~17.0.11` | Pick images from gallery | Scan meal, nutrition label | Yes |
| `expo-image-manipulator` | `~14.0.8` | Resize/compress images and base64 conversion | meal photo and nutrition label services | Yes |
| `expo-camera` | `~17.0.10` | Camera/barcode/photo capture | Scan product, Scan meal, nutrition label | Yes |
| `expo-audio` | `~1.1.1` | Voice recording | Build meal voice transcription | Yes for voice |
| `expo-haptics` | `~15.0.8` | Haptic feedback | Build meal voice recording UX | Optional UX |
| `react-native-gesture-handler` | `~2.28.0` | Gesture infrastructure | installed; screen gestures/sheets may rely on it | Yes for RN gesture ecosystem |
| `react-native-reanimated` | `~4.1.1` | Animations | app import, some animated UI | Yes |
| `react-native-worklets` | `0.5.1` | Reanimated/worklet dependency | animation runtime | Yes |
| `react-native-safe-area-context` | `~5.6.0` | Safe area handling | tab bar, toast, screens | Yes |
| `react-native-screens` | `~4.16.0` | Native navigation screens | Expo Router/navigation | Yes |
| `expo-text-extractor` | `^2.0.0` | Native OCR text extraction when available | `nutritionOcrService.ts` | Optional/native-build dependent |
| `expo-constants` | `~18.0.13` | Expo constants | installed, inspect usages before changing | Optional |
| `expo-font` | `~14.0.11` | Font loading | `app/_layout.tsx` | Yes |
| `expo-splash-screen` | `~31.0.13` | Splash control | `app/_layout.tsx` | Yes |
| `expo-status-bar` | `~3.0.9` | Status bar | default Expo app patterns | Optional |
| `expo-linking` | `~8.0.11` | Deep linking support | Expo Router ecosystem | Optional |
| `expo-web-browser` | `~15.0.10` | Browser utilities | installed; inspect before using | Optional |
| `tsx` | `^4.22.4` | Run TypeScript scripts | i18n and foods scripts | Dev |
| `typescript` | `~5.9.2` | Type checking | `npx tsc --noEmit` | Dev |

## Icon Libraries

Installed functional icon library:

- `@expo/vector-icons`

No `lucide-react-native` dependency is installed in `package.json`. Existing app code uses Ionicons, MaterialCommunityIcons, FontAwesome, and other sets through `@expo/vector-icons`. PNG assets are also used as decorative icons on Today. Do not install another icon library unless doing an intentional app-wide migration.

## Expo Config

`app.json` uses:

- `expo-router` plugin.
- `expo-audio` plugin with microphone permission: `Allow this app to record your meal description.`
- `newArchEnabled: true`.
- `web.bundler: metro`.
- `experiments.typedRoutes: true`.

## Development-Only Packages

- `@types/react`
- `@types/node`
- `react-test-renderer`
- `typescript`
- `tsx`
