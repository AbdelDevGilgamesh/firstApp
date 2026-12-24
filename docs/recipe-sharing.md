# Share a cooking video with caloris traker

In YouTube or Instagram, tap **Share** and open the system share sheet (sometimes under **More**). Select **caloris traker** on Android or **caloris traker Recipes** on iOS. Finish sign-in and setup if prompted. Check the source and price in **Photo & Video to Recipe**. Only **Create recipe** starts the paid scan.

- YouTube videos and Shorts open with a clean link. The scanner uses the first ten minutes of a public video.
- For a pasted Reel, open **Quest kitchen → Photo & Video to Recipe → Instagram**. Sharing a Reel directly opens the same tab. The app checks for a public video on the device without signing in to Instagram. If the page requires login or has no usable video, select **Choose video** and pick a copy you have permission to use.
- Single MP4, MOV or WebM clips can also come from the phone's gallery. The limit is five minutes and 50 MB.

## Build

Install dependencies with `npm ci`. Configure the normal Supabase environment. The share sheet requires a new native install. Expo Go and web retain the in-app picker and both link fields. Browser restrictions can block direct Instagram downloads.

- Android — run `npx expo run:android --device`. The application ID is `com.calorisquest.app`.
- iOS — on a Mac, run `npx expo prebuild --platform ios` and open the generated workspace in Xcode. Assign your team to both `com.calorisquest.app` and `com.calorisquest.app.share-extension`. Enable the shared App Group `group.com.calorisquest.app` for both targets, then build and install on your phone.

If you already have a generated Android project, run `npx expo prebuild --platform android` to apply the new intent filters before building. Keep any manual native edits under version control.

## Check an installation

Run `node --import tsx scripts/recipe-share-test.ts` for the offline parsing tests. On each device, share a YouTube Short with the app closed, then share another clip with the app in the background. Check that each share opens the correct source once. Try an unavailable Reel and a video over the size limit. Dismiss each preview and confirm the token balance stays unchanged. Check that opening the app again does not replay the previous share.
