# caloris traker token store

**Settings → Tokens** has two tabs for one-time packs and monthly subscriptions. A purchase opens the platform's checkout. RevenueCat verifies store purchases. Supabase posts the token credit after receiving an authenticated payment event. Neither a successful client call nor a subscription restore mints tokens on the phone.

This app accepts production purchases only. Expo Go and web show a billing explanation without checkout controls. Use the native store build with the registered package. Remove old local overrides for `EXPO_PUBLIC_RC_TEST_KEY` and `EXPO_PUBLIC_RC_ENVIRONMENT`. An explicit non-production environment disables purchases.

## 1. Create the products

Use the application ID and iOS bundle ID `com.calorisquest.app`. Create these products in [Google Play Console](https://play.google.com/console/) and [App Store Connect](https://appstoreconnect.apple.com/) for each platform being launched.

| Store product ID | Store type | Target US price | Wallet credit |
| --- | --- | --- | --- |
| cq_pack_300 | Consumable one-time product | $19.99 | 300 once |
| cq_pack_600 | Consumable one-time product | $34.99 | 600 once |
| cq_monthly_300 | Monthly auto-renewing subscription | $15.00 | 300 per paid month |
| cq_monthly_600 | Monthly auto-renewing subscription | $25.00 | 600 per paid month |

- Create a single base plan named `monthly` under each Google subscription. In RevenueCat the resulting IDs are `cq_monthly_300:monthly` and `cq_monthly_600:monthly`. On iOS use the table IDs and put both plans in one subscription group. No free trials, introductory offers, family sharing or multi-quantity purchases in this version.
- Choose the approved price points in each storefront. If a requested price point is missing, agree on the alternative before publishing. Checkout uses the store's localized price. Products without store prices cannot be purchased.
- Tokens carry over. Canceling stops future renewal credits. The app blocks starting another plan while a plan is active. It links to store subscription management for cancellation. Review recurring benefits and disclosures against [Play subscription requirements](https://support.google.com/googleplay/android-developer/answer/9900533) and [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) before submission.
- Paid access follows the wallet profile. Paired devices can view the updated wallet. Buy from the profile owner. A device-only guest can lose the wallet on reinstall. Test with a recoverable login and establish a support and recovery process before accepting real payments. Restore reconciles eligible subscriptions. It cannot recover a lost device-only wallet or replay consumables.

## 2. Connect RevenueCat

1. Create a project in [RevenueCat](https://app.revenuecat.com/). Connect the store credentials, import the four products and configure store server notifications for renewals and refunds. No RevenueCat offering or paywall is needed. Use the restore setting that keeps purchases with their original App User ID. The app supplies a server-issued opaque customer ID.
2. Deploy the wallet and receipt migrations and the `store-purchases` Edge Function. This project's live database and function are already deployed. The function authenticates RevenueCat directly using [webhook authorization](https://www.revenuecat.com/docs/integrations/webhooks).
3. In RevenueCat integrations, configure a production-only webhook for the live apps. Include non-renewing purchases, initial purchases, renewals, cancellations and refund reversals. Keep private keys out of the app and Git.
4. For **Authorization header value**, generate 32 random bytes locally, encoded as 64 hex characters with the prefix `Bearer ` (including one space). Paste the full value into both the RevenueCat field and the Supabase secret `RC_WEBHOOK_AUTHORIZATION`. Use a dedicated random value. Never use a store key or Supabase API key. The following PowerShell commands put the value on the clipboard without printing it. Clear the clipboard after pasting it in both places.

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
Set-Clipboard -Value ('Bearer ' + [BitConverter]::ToString($bytes).Replace('-', ''))
```

If your dashboard provides HMAC signing, prefer it for signed requests. Set only `RC_WEBHOOK_SIGNING_KEY` for that mode. Whenever this signing key is present, the server requires a valid HMAC signature and ignores the Authorization header.

Production endpoint

```text
https://thnldutpuaeaszxcejlw.supabase.co/functions/v1/store-purchases
```

Configure these **server-only** settings for each environment under Supabase → Edge Functions → Secrets.

| Name | Value |
| --- | --- |
| RC_WEBHOOK_AUTHORIZATION | Header mode only. Full Bearer value from step 4 |
| RC_WEBHOOK_SIGNING_KEY | HMAC mode only. Signing secret generated by that RevenueCat webhook |
| RC_STORE_ENVIRONMENT | PRODUCTION |
| RC_ANDROID_APP_ID | RevenueCat Android app ID from its app settings |
| RC_IOS_APP_ID | RevenueCat iOS app ID from its app settings |

Omit the app ID for a platform that is not enabled. The public readiness check verifies configuration presence. A ready response alone does not confirm delivery. Verify authenticated receipt processing and the matching wallet entry before general release.

## 3. Build the app

Set the matching Supabase URL and public client key. Add these public variables to the local build environment, replacing all placeholders. Use your actual published privacy policy and terms URLs. Missing legal links disable checkout.

```dotenv
EXPO_PUBLIC_RC_IOS_KEY=appl_REPLACE_ME
EXPO_PUBLIC_RC_ENVIRONMENT=PRODUCTION
EXPO_PUBLIC_TERMS_URL=https://example.org/terms
EXPO_PUBLIC_PRIVACY_URL=https://example.org/privacy
```

Android uses the RevenueCat public SDK key for `com.calorisquest.app` by default. Remove any old `EXPO_PUBLIC_RC_ANDROID_KEY` placeholder to use it. Set that variable only to override the public key, or leave it explicitly empty to disable Android billing. For Android alone, omit the iOS key. Never include a secret key in the app. Google Play and Apple checkout require a native build. Expo Go cannot charge a customer.

```powershell
npm ci
npx expo run:android --device
```

Distribute the signed production build via the registered store. Keep the release signing key private. Review store agreements, tax, payout settings and subscription disclosures before enabling sales.

## 4. Acceptance checks

- Check that the Android application ID in the installed build, RevenueCat and Play Console matches exactly before creating live products.
- Apply the store receipt status migration before testing platform checkout. Pending orders with a transaction ID are saved on the device, scoped by customer, platform and environment. A repeat tap while pending returns the same order. Check that reopening Tokens finds the pending purchase and that unrelated credits never confirm it.
- A successful platform checkout is confirmed only after the owner's verified receipt matches the product, platform, environment and transaction ID and the corresponding wallet entry syncs. A deferred payment without a receipt has no immediate confirmation. Check transaction history after the store resolves it. Closing a pending notice never cancels or repeats a purchase.

- Verify localized pricing, store confirmation, cancellation, payment pending, a repeat purchase of the same consumable, and app closure before webhook delivery.
- Confirm each paid month creates just one credit. Retrying a webhook and restoring a plan must leave the balance unchanged. Check that turning off auto-renewal preserves the current balance.
- Verify an unrelated profile cannot see credits. Check paired-device balance refresh after opening Tokens.
- A token refund deducts at most the available balance. Review any shortfall in the private receipts table. An Apple refund reversal restores only the amount actually deducted. For subscriptions only negative-price cancellation events trigger automatic refunds. Investigate ambiguous refunds, disputed store transactions and missing or zero prices in RevenueCat before resolving manually.
- If a real payment appears pending, check webhook delivery before asking anyone to purchase again. Retry the original event after fixing the configuration. Never add funds via the app client.

Run these isolated tests with Node 24 from the project root.

```sh
npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3
node scripts/store-purchases-test.mjs
node scripts/store-client-test.mjs
npx tsc --noEmit
```
