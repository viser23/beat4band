#!/usr/bin/env bash
# Builds the Android APK from the current PWA build (dist/).
# Usage: scripts/build-apk.sh <tag, e.g. v1.2.3> <output dir>
# Release-signed when ANDROID_KEYSTORE_BASE64 (+ passwords and alias) is set,
# otherwise debug-signed with a "-debug" suffix.
set -euo pipefail
tag="$1"
out="$(realpath -m "$2")"
version="${tag#v}"

npx cap sync android
cd android
chmod +x gradlew
if [[ -n "${ANDROID_KEYSTORE_BASE64:-}" ]]; then
  export ANDROID_KEYSTORE_PATH="${RUNNER_TEMP:-/tmp}/beat4band-release.keystore"
  echo "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$ANDROID_KEYSTORE_PATH"
  ./gradlew --no-daemon assembleRelease -PappVersion="$version"
  src=app/build/outputs/apk/release/app-release.apk
  name="beat4band-$tag.apk"
else
  ./gradlew --no-daemon assembleDebug -PappVersion="$version"
  src=app/build/outputs/apk/debug/app-debug.apk
  name="beat4band-$tag-debug.apk"
fi
mkdir -p "$out"
cp "$src" "$out/$name"
aapt="$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)aapt"
"$aapt" dump badging "$out/$name" | grep -E "^package:|uses-permission|sdkVersion"
echo "APK: $out/$name"
