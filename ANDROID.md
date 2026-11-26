# Map of Psy: Android app

The same React site, packed into an Android app with Capacitor (`android/`, `capacitor.config.json`, `src/native.js`).
In a browser nothing changes: every app-only part checks `isNative`.

## What the app adds
- Android back button, Android share sheet, dark status and navigation bars, app icon and splash (from `assets/`).
- Offline: event pages, timetables, the events list, the galaxy and saved events open again without internet
  (`src/api/offline.js`, kept on the phone, cleared on logout). A line at the top says when it is offline.
- "+ Remind me" on an event instead of "+ Calendar": notifications the day before at noon and two hours before
  (`src/components/RemindButton.jsx`, no server needed).
- Location for "near me" on Events (Android asks the first time).
- Not yet: Google sign-in (Google blocks it inside an app's web view; needs the native plugin and an Android
  OAuth client), push notifications (Firebase), links that open in the app (App Links), the quick guide.

## The address
The app runs at `https://mapofpsy.com` inside the phone (`server.hostname`), so the backend's CORS already lets it in.
The backend address is in `.env.android` (now Render; change it there when the box takes over).

## Build the APK
```bash
bash build-apk.sh
```
Docker only: Node builds the site (`vite build --mode android`), the `mapofpsy-android-build` image (Android SDK,
see below) builds and signs the APK. Result: `map-of-psy-<version>.apk` here (not in git).
New version: raise `versionCode` (+1) and `versionName` in `android/app/build.gradle`.

The SDK image (once per computer):
```Dockerfile
FROM ghcr.io/cirruslabs/android-sdk:36
RUN yes | sdkmanager "build-tools;35.0.0" "platforms;android-36" >/dev/null && chmod -R a+rwX /opt/android-sdk-linux
```
`docker build -t mapofpsy-android-build -f Dockerfile.android .`

## The signing key
`~/.config/mapofpsy/mapofpsy-android.jks` and `android-signing.properties` (never in git). Every APK must be signed
with it, or Android won't install an update over the old version; Play Store uses it as the upload key later.
Encrypted copy on the stick: `android-kljuc/android-kljuc.tar.enc` (the box password, same tool as the box backups).
