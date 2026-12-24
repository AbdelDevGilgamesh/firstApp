# caloris traker player identity

## Device players

Enable anonymous sign-ins in Supabase Authentication. Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` with the project URL and public client key. Do not put server keys or provider secrets in the app.

A new player chooses a display name and taps Start quest. The app creates a Supabase anonymous session only on that action. Existing device sessions reuse their original user ID. All profile and wallet lookups use the authenticated ID. Display names may repeat and can be changed under Settings.

Players without saved targets complete the four-step setup. Returning players resume on Today. No password, email address or email verification is required for device play.

**Recovery limit.** Clearing app data, reinstalling, or losing the session may permanently lose access to a device profile. A display name cannot recover it. Device players have a rename action instead of destructive sign-out. A new sign-in on another device creates a separate identity. Existing signed-in accounts remain valid. Previously signed-out email-only accounts cannot sign back in with a name.

## Optional Google and Facebook sign-in

Buttons appear for a new visitor only when the provider is enabled in the Supabase Auth settings response and the client supports the callback. Expo Go uses the player-name path. Use an installed development or release build to test social sign-in on mobile.

1. Add `firstapp://auth-callback` in Supabase Authentication under URL Configuration. For web, allow the exact web origin with the trailing slash.
2. For the existing project, use `https://thnldutpuaeaszxcejlw.supabase.co/auth/v1/callback` as the redirect URI in Google Cloud and Meta. Substitute the corresponding project reference in other environments.
3. Configure a web OAuth client in Google Cloud. Enter the client ID and secret under Google in Supabase Authentication and enable it.
4. Configure Facebook Login in Meta for Developers. Set the valid redirect URI and enable email access. Enter the app ID and secret under Facebook in Supabase Authentication and enable it. Until published, use authorized tester accounts.

A provider login is a separate identity and does not claim another player's data. Test provider consent, cancellation, redirects, sign-out and return on each target platform.

## Checks

Run `node scripts/firstapp-client-test.mjs`, `npx tsc --noEmit` and `npm run check:i18n`. Confirm two isolated device sessions can choose the same display name without sharing meals or tokens. Check renaming, restarting and completion of goals.
