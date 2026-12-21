# Caloris Quest sign-in

The app requires a permanent Supabase session. New profiles open the four-step nutrition setup. The app saves targets against the signed-in profile before opening Today. Existing profiles with saved targets skip setup. Sign out from Settings.

## Local setup

1. Run `npm ci` after pulling the branch. The native build includes `expo-crypto` for the PKCE challenge.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the project URL and public client key. Keep provider secrets and server keys out of the app.
3. In Supabase Authentication, enable Email sign-ups and email confirmation. Configure an accessible Site URL for email confirmations and allow `firstapp://auth-callback` in URL Configuration. For web, also allow the exact deployed origin with its trailing slash. Add `http://localhost:8081/` for local web testing only if that is the origin used.
4. Use a development or standalone build for native browser callbacks. Expo Go can exercise email and password login. If an email confirmation opens the site, return to the app and sign in after confirming.

## Social providers

Use `https://thnldutpuaeaszxcejlw.supabase.co/auth/v1/callback` as the provider callback for the existing calorie-tracker project.

- In Google Cloud, create a web OAuth client with the callback as its authorized redirect URI. Set up consent and test users. Enter the client ID and secret in Supabase Authentication under Google and enable it.
- In Meta for Developers, add Facebook Login, set the valid OAuth redirect URI to that same callback, and enable email access. Enter the app ID and secret under Facebook in Supabase Authentication. Use an app tester until the app is live.

The provider callback belongs to Supabase. The mobile redirect belongs in Supabase's redirect allowlist. For a different environment use its own Supabase callback and credentials.

## Existing guests

Choose Verify email on the original device, confirm the email address, return and tap Continue if needed, then set a password. This upgrades the existing identity. Signing into another account can end access to the original anonymous session. Its private meals and wallet are never copied into an unrelated account.

## Release checks

- Run `node scripts/firstapp-client-test.mjs`, `npx tsc --noEmit`, and `npm run check:i18n`.
- Test real email delivery, cold and warm social redirects, cancellation, and returning login on each supported platform. Confirm that opening a protected link while signed out requests sign-in.
- Use separate test accounts to verify isolated meals and balances. Check the first goal save, sign out, and verify the same profile opens Today on a second device.
