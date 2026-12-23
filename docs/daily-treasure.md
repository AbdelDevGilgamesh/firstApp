# Daily Treasure with AppLovin MAX

Open **Settings → Tokens**. Each optional completed rewarded ad earns 5 spendable tokens. The three daily slots belong to the profile, including paired devices. Subscription previews stay separate. A verified reward appears in the balance and recent transactions.

## Activate the Android app

1. In the [MAX dashboard](https://dash.applovin.com/), add the Android app `com.calorisquest.app` and create a **Rewarded** ad unit. Set the reward amount to **5** and currency to **tokens** (lowercase). Use a separate unit for iOS if you enable it.
2. Enable MAX server-to-server rewarded callbacks on that unit. Paste this exact GET URL, keeping the braces and all six parameters. Changing the macro list changes the signed input.

```text
https://thnldutpuaeaszxcejlw.supabase.co/functions/v1/max-reward?AD_UNIT_ID={AD_UNIT_ID}&AMOUNT={AMOUNT}&CURRENCY={CURRENCY}&CUSTOM_DATA={CUSTOM_DATA}&EVENT_ID={EVENT_ID}&EVENT_TOKEN_ALL={EVENT_TOKEN_ALL}
```

3. In [Supabase Edge Function secrets](https://supabase.com/dashboard/project/thnldutpuaeaszxcejlw/functions/secrets), add these two values. Keep the Event Key exclusively on the server. Never put it in Expo, Git, chat, or a screenshot.

| Server secret | Value |
| --- | --- |
| MAX_EVENT_KEY | AppLovin account Event Key |
| MAX_REWARDED_UNITS | Allowed rewarded unit ID, or comma-separated Android and iOS IDs |

4. Add these public values to the project’s local `.env` alongside the existing Supabase settings. Replace placeholders. Leave the iOS line out for Android only.

```dotenv
EXPO_PUBLIC_MAX_SDK_KEY=your_max_sdk_key
EXPO_PUBLIC_MAX_ANDROID_REWARDED_ID=your_android_rewarded_unit_id
EXPO_PUBLIC_MAX_IOS_REWARDED_ID=your_ios_rewarded_unit_id
```

5. Before enabling distribution, review the [MAX privacy instructions](https://support.applovin.com/en/max/react-native/overview/privacy), consent flow, privacy disclosures and applicable store requirements. This integration checks the saved age before loading MAX, requires 18 or older, and initializes after an explicit tap with consent set to false and do-not-sell enabled. These defaults do not implement a consent management platform. The only custom data sent to MAX is a random reward ticket. The SDK may collect its own device data.
6. Register your device for MAX test ads before testing. Rebuild the native application from the project folder. Preserve any existing Android SDK and NDK path settings.

```powershell
npm ci
npx expo run:android --device
```

Expo Go, web, older APKs and builds missing the public configuration show ads as unavailable. For iOS, configure a separate MAX unit, review iOS tracking and SKAdNetwork setup and rebuild on macOS. Additional mediated networks require their respective native adapters.

## Verification and recovery

- The client checks that the server has a key and accepts the ad unit before loading an ad. The MAX client event only switches the screen to verification. A signed [MAX callback](https://support.applovin.com/en/max/advanced-features/s2s-rewarded-callback-api) triggers the wallet credit. Test ads alone cannot prove the production callback is configured.
- Supabase uses midnight in Africa/Casablanca. A reservation lasts five minutes and is released on skip or display failure. A delayed signed completion is accepted for up to 24 hours and counts toward the date that the ad started. The wallet lock serializes writes. The database checks the cap and deduplicates both ticket and event ID.
- Verify an adult test profile can load and dismiss a test ad. Confirm the ledger stays unchanged without verification. For a legitimate confirmed reward check a single +5 entry, reopen the wallet and check a paired phone. At three completions the button changes to a countdown. Never test by clicking live ads.
- If a reward stays pending, check MAX callback delivery, the precise URL, unit ID, currency, Event Key and the max-reward function status. Avoid recording full callback URLs in logs. Reopening Tokens refreshes confirmed credits.
- To deploy to another project, run the database migrations, deploy `supabase functions deploy max-reward --no-verify-jwt` and update the URL and secrets. MAX uses EVENT_TOKEN_ALL authentication. Only the service role can call the credit RPC.

Run the isolated Node 24 tests from the project root. They use temporary in-memory PostgreSQL fixtures and a mock MAX SDK.

```sh
npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3
node scripts/daily-treasure-test.mjs
```
