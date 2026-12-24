# caloris traker token store

**Settings → Tokens** has two tabs for one-time packs and monthly subscriptions. A purchase opens the platform's checkout. RevenueCat verifies store purchases. Supabase posts the token credit after receiving a signed payment event. Neither a successful client call nor a subscription restore mints tokens on the phone.

## Try checkout before Google Play verification

Use the [RevenueCat Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store) in Expo Go or a native development build. In the `tokens` offering, create four custom packages. Each package ID and its attached Test Store product ID should match the same row in the table below. Use one-month subscriptions without the Play base-plan suffix. The offering can stay separate from the default offering.

Keep the existing Supabase configuration. Expo loads the public Test Store SDK key and `EXPO_PUBLIC_RC_ENVIRONMENT=TEST_STORE` from the tracked `.env.development` file. No manual key setup is needed. Remove stale RevenueCat overrides from your shell, `.env.local` or `.env.development.local` if the Test Store notice is missing. Keep all secret API keys and webhook signing keys on the server.

Stop Metro and fully close the app before switching stores. For Expo Go, run `npx expo start --go --clear` and scan the new QR code. RevenueCat uses its JavaScript adapter in Expo Go to simulate purchases. For native Android testing, use `npx expo run:android --device` to install a build containing react-native-purchases.

1. Open Settings → Tokens on the wallet owner's device. Confirm the separate Test balance card appears. The main balance remains spendable and is never mixed with test credits.
2. Record the test balance. A successful 300-token pack should add 300 to that balance only. Cancel or fail a purchase and reopen Tokens to confirm there is no additional credit. Check the test customer under RevenueCat sandbox data. Try a monthly plan and check that the second plan is blocked while the first is active.
3. The app uses a separate customer ID prefixed with `rc-test-`. It counts unique pack transactions in RevenueCat customer history. The device also remembers distinct test subscription periods it has observed, refreshing every 30 seconds while Tokens is open. Periods missed while offline may be absent because the SDK only returns the latest subscription period. Test tokens cannot be spent. Use the staging setup below to test actual token delivery, refunds and renewals.

Production bundles skip `.env.development`. Keep test settings out of release profiles. A release build explicitly configured for TEST_STORE disables checkout.

## 1. Create the products

Use the application ID and iOS bundle ID `com.calorisquest.app`. Create these products in [Google Play Console](https://play.google.com/console/) and [App Store Connect](https://appstoreconnect.apple.com/) for each platform being launched.

| Store product ID | Store type | Target US price | Wallet credit |
| --- | --- | --- | --- |
| cq_pack_300 | Consumable one-time product | $19.99 | 300 once |
| cq_pack_600 | Consumable one-time product | $34.99 | 600 once |
| cq_monthly_300 | Monthly auto-renewing subscription | $15.00 | 300 per paid month |
| cq_monthly_600 | Monthly auto-renewing subscription | $25.00 | 600 per paid month |

- Create a single base plan named `monthly` under each Google subscription. In RevenueCat the resulting IDs are `cq_monthly_300:monthly` and `cq_monthly_600:monthly`. On iOS use the table IDs and put both plans in one subscription group. No free trials, introductory offers, family sharing or multi-quantity purchases in this version.
- Choose the approved price points in each storefront. If a requested price point is missing, agree on the alternative before publishing. Checkout uses the store's localized price. Unconfigured builds display the requested US prices and disable payment.
- Tokens carry over. Canceling stops future renewal credits. The app blocks starting another plan while a plan is active. It links to store subscription management for cancellation. Review recurring benefits and disclosures against [Play subscription requirements](https://support.google.com/googleplay/android-developer/answer/9900533) and [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) before submission.
- Paid access follows the wallet profile. Paired devices can view the updated wallet. Buy from the profile owner. A device-only guest can lose the wallet on reinstall. Test with a recoverable login and establish a support and recovery process before accepting real payments. Restore reconciles eligible subscriptions. It cannot recover a lost device-only wallet or replay consumables.

## 2. Connect RevenueCat

1. Create a project in [RevenueCat](https://app.revenuecat.com/). Connect the store credentials, import the four products and configure store server notifications for renewals and refunds. No RevenueCat offering or paywall is needed. Use the restore setting that keeps purchases with their original App User ID. The app supplies a server-issued opaque customer ID.
2. First create an isolated staging Supabase project and deploy the migrations. Use a separate test build and webhook. Never send sandbox events to a production wallet. This repository's existing production project blocks sandbox checkout.
3. Deploy the Edge Function with `supabase functions deploy store-purchases --no-verify-jwt` to the staging project. RevenueCat authenticates using its [HMAC webhook signature](https://www.revenuecat.com/docs/integrations/webhooks). The production migration and function are already deployed.
4. Under RevenueCat integrations, create a webhook for the matching environment and apps. Include non-renewing purchases, initial purchases, renewals, cancellations and refund reversals. Enable **HMAC signing**. Copy the signing secret directly to Edge Function secrets. Keep private keys out of the app and Git. A generic TEST event returns 200 without a wallet credit.

Staging endpoint, replacing the placeholder with the staging project reference

```text
https://YOUR_STAGING_PROJECT.supabase.co/functions/v1/store-purchases
```

Production endpoint

```text
https://thnldutpuaeaszxcejlw.supabase.co/functions/v1/store-purchases
```

Configure these **server-only** settings for each environment under Supabase → Edge Functions → Secrets.

| Name | Value |
| --- | --- |
| RC_WEBHOOK_SIGNING_KEY | Signing secret generated by that RevenueCat webhook |
| RC_STORE_ENVIRONMENT | SANDBOX on staging or PRODUCTION on the live project |
| RC_ANDROID_APP_ID | RevenueCat Android app ID from its app settings |
| RC_IOS_APP_ID | RevenueCat iOS app ID from its app settings |

Omit the app ID for a platform that is not enabled. The public readiness check verifies configuration presence. Only a sandbox purchase can verify the complete delivery path.

## 3. Build the app

Set the matching Supabase URL and public client key. Add these public variables to the local build environment, replacing all placeholders. Use your actual published privacy policy and terms URLs. Missing legal links disable checkout.

```dotenv
EXPO_PUBLIC_RC_ANDROID_KEY=goog_REPLACE_ME
EXPO_PUBLIC_RC_IOS_KEY=appl_REPLACE_ME
EXPO_PUBLIC_RC_ENVIRONMENT=SANDBOX
EXPO_PUBLIC_TERMS_URL=https://example.org/terms
EXPO_PUBLIC_PRIVACY_URL=https://example.org/privacy
```

Use the platform-specific **public SDK key**. Omit the unused platform's key. Google Play and Apple checkout require a native build. Expo Go supports only the development Test Store. Keep existing local Android SDK paths intact.

```powershell
npm ci
npx expo run:android --device
```

Use a Play internal testing build and a license tester for Android billing. Use a sandbox account or TestFlight on iOS. For production use the live Supabase URL, public client key and PRODUCTION environment. Review store agreements, tax, payout settings and subscription disclosures before release.

## 4. Acceptance checks

- Check that the Android application ID in the installed build, RevenueCat and Play Console matches exactly before creating live products.
- Apply the store receipt status migration before testing platform checkout. Pending orders with a transaction ID are saved on the device, scoped by customer, platform and environment. A repeat tap while pending returns the same order. Check that reopening Tokens finds the pending purchase and that unrelated credits never confirm it.
- A successful platform checkout is confirmed only after the owner's signed receipt matches the product, platform, environment and transaction ID and the corresponding wallet entry syncs. A deferred payment without a receipt has no immediate confirmation. Check transaction history after the store resolves it. Closing a pending notice never cancels or repeats a purchase.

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
