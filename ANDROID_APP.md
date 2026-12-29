# Amman Studios Gifts — Android app

The Android app (`com.amman.gifts`) is built with Capacitor. It opens the live website
(`https://www.ammanstudiosgifts.com`) inside the app, so products, orders, payments, the gallery
and tracking all stay in step with the website. When you deploy the website, the app updates too.

Google sign-in uses the phone's own Google account picker (Google doesn't allow its web sign-in
popup inside apps) and signs in to the same Firebase accounts as the website.

## One-time setup

1. **Install Android Studio** from https://developer.android.com/studio (it includes Java and the Android SDK).
2. **Deploy the website first.** The app loads the live site, so the live site must include the
   native sign-in code added with the app. Deploy as you normally do (Vercel).
3. **Register the app's SHA-1 fingerprint** (needed for Google sign-in in the app):
   1. Open the project in Android Studio (`npm run android:open`).
   2. Open the Gradle panel → `app` → `Tasks` → `android` → run **signingReport**
      (or in a terminal inside `android/`: `gradlew signingReport`).
   3. Copy the **SHA1** line for the `debug` variant (and later your release/upload key).
   4. Firebase Console → Project settings → Your apps → Android app `com.amman.gifts`
      → **Add fingerprint** → paste the SHA-1.
   5. Download the new **google-services.json** and replace `android/app/google-services.json`.
   6. If you publish on Google Play with Play App Signing, also add the **App signing key SHA-1**
      from Play Console → Setup → App signing.

   Without this step the app opens fine, but Google sign-in shows
   "Google sign-in isn't set up for this app build yet."

## Build and run

```bash
npm run android:sync   # builds the website and copies it into the Android project
npm run android:open   # opens Android Studio
```

In Android Studio:
- **Run on a phone:** connect the phone with USB debugging on, then press ▶ Run.
- **Make an APK to share:** Build → Build App Bundle(s) / APK(s) → **Build APK(s)**.
- **Play Store:** see "Play Store bundle (.aab)" below.

## Privacy policy (Play Console)

The policy and cookie choice are part of the website (`src/pages/Privacy.jsx`), so the app shows them
after a website deploy, with no new APK. In Play Console → App content, use:
- **Privacy policy:** `https://www.ammanstudiosgifts.com/privacy`
- **Data safety → account deletion link:** `https://www.ammanstudiosgifts.com/privacy#delete`

If you start collecting something new or add analytics, update the policy and its date too.

## Play Store bundle (.aab)

1. For every update, raise `versionCode` by 1 in `android/app/build.gradle` (and change `versionName`).
2. Build the signed customer app (Java 21, as in "Two apps" below):
   ```bash
   npm run android:sync
   cd android
   gradlew bundleCustomerRelease
   ```
3. Upload `android/app/build/outputs/bundle/customerRelease/app-customer-release.aab` to Play Console.

The upload key and its password are in `amman-studios-keys` in the Windows user folder, and
`android/keystore.properties` points to it. Neither is in git: keep a private backup of that folder.
Google sign-in needs the SHA-1 of both the upload key and Play's **App signing key** in Firebase.

## Good to know

- **Offline:** with no internet the app shows a "You're offline" screen with a Try again button
  (`public/offline.html`).
- **App icon and splash:** generated from `assets/logo.png`. To change them, replace that file and run
  `npx @capacitor/assets generate --android --iconBackgroundColor "#FFFFFF" --splashBackgroundColor "#FBF3EE"`.
- **Version number** for Play Store updates: `versionCode` and `versionName` in `android/app/build.gradle`
  (increase `versionCode` by 1 for every upload).
- **Website address:** set in `capacitor.config.json` (`server.url`). Run `npm run android:sync` after changing it.

## Two apps: customer and admin

The Android project builds two apps:

| App | Package | Opens | APK after building |
|---|---|---|---|
| Amman Studios Gifts | `com.amman.gifts` | the shop | `android/app/build/outputs/apk/customer/debug/app-customer-debug.apk` |
| Amman Admin | `com.amman.gifts.admin` | `/admin` (admin login) | `android/app/build/outputs/apk/admin/debug/app-admin-debug.apk` |

Both can be installed on the same phone. `android/app/google-services.json` must contain both
packages (download it from Firebase after both Android apps are registered). For Google sign-in in
each app, add the SHA-1 to **each** Android app in Firebase.

Build from a terminal (Java 21 is needed; Android Studio's bundled Java 25 is too new for this Gradle):

```bash
npm run android:sync
cd android
set JAVA_HOME=D:\android-tools\jdk\jdk-21.0.13.1+2
gradlew assembleCustomerDebug assembleAdminDebug
```

In Android Studio, choose the app with **Build → Select Build Variant** (`customerDebug` / `adminDebug`).

## Booking and order notifications

- When anyone signs in inside an app, Android asks **"Allow … to send you notifications?"**. After
  **Allow**, the phone is registered for notifications (saved under `users/{uid}/deviceTokens`).
- The admin's phone gets **New booking request**, **New order received**, **New customer enquiry** and
  cancellation alerts. They use the high-importance "Orders & bookings" channel (sound + pop-up) and
  open the admin panel when tapped. Customers get order-status and new-product alerts.
- Sent by the Cloud Functions in `functions/index.js`. These need the Firebase **Blaze** plan and must be
  deployed: `firebase deploy --only firestore:rules,functions`.
- The notification code runs in the website, so deploy the website after changing it.
