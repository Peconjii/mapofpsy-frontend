#!/usr/bin/env bash
# Map of Psy Android app: builds the signed APK (release) with Docker only; result in android/app/build/outputs/apk/release.
# Needs ~/.config/mapofpsy/android-signing.properties + mapofpsy-android.jks (the key, never in git) and the
# mapofpsy-android-build image (Android SDK, see ANDROID.md).
set -euo pipefail
cd "$(dirname "$0")"
K="$HOME/.config/mapofpsy"
[ -f "$K/android-signing.properties" ] || { echo "No signing key in $K"; exit 1; }
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/app -w /app node:24 \
  sh -c 'npx vite build --mode android >/dev/null && npx cap sync android >/dev/null'
mkdir -p "$HOME/.cache/mapofpsy-gradle"
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e GRADLE_USER_HOME=/gradle -e MAPOFPSY_SIGNING=/k/android-signing.properties \
  -v "$HOME/.cache/mapofpsy-gradle":/gradle -v "$K":/k:ro -v "$PWD":/app -w /app/android mapofpsy-android-build \
  sh -c 'sh ./gradlew --no-daemon -q assembleRelease 2>&1 | grep -iE "error|fail|wrong" || true'
APK=android/app/build/outputs/apk/release/app-release.apk
[ -f "$APK" ] || { echo "APK not built"; exit 1; }
V=$(grep -o 'versionName "[^"]*"' android/app/build.gradle | cut -d'"' -f2)
cp "$APK" "map-of-psy-$V.apk"
echo "map-of-psy-$V.apk ($(du -h "map-of-psy-$V.apk" | cut -f1))"
