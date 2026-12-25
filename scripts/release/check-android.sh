#!/usr/bin/env bash
# Checks that the built app is the one to give to people. Usage: check-android.sh <build number>
set -euo pipefail

build_number=$1
outputs=android/app/build/outputs
apk=$outputs/apk/release/app-release.apk
aab=$outputs/bundle/release/app-release.aab
tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
fingerprint=$(cat "$RUNNER_TEMP/key-fingerprint")

fail() {
  echo "::error::$1"
  exit 1
}

signed_by=$("$tools/apksigner" verify --print-certs "$apk")
[[ -n $fingerprint && $signed_by == *"$fingerprint"* ]] || fail 'The APK is not signed with the release key.'

bundle_signed_by=$(keytool -printcert -jarfile "$aab" | tr -d ':' | tr 'A-F' 'a-f')
[[ $bundle_signed_by == *"$fingerprint"* ]] || fail 'The AAB is not signed with the release key.'

about=$("$tools/aapt2" dump badging "$apk")
[[ $about == *"name='com.marginkite.app' versionCode='$build_number'"* ]] ||
  fail "The app does not have build number $build_number."
[[ $about != *application-debuggable* ]] || fail 'The app can be debugged.'

manifest=$("$tools/aapt2" dump xmltree --file AndroidManifest.xml "$apk")
[[ $manifest != *usesCleartextTraffic* ]] || fail 'The app allows unencrypted calls.'

"$tools/aapt2" dump permissions "$apk" | node "$(dirname "$0")/check-permissions.ts"

unzip -p "$apk" assets/index.android.bundle > "$RUNNER_TEMP/bundle"
! grep -q 'localhost:4010' "$RUNNER_TEMP/bundle" || fail 'The app calls the fake server of the device tests.'
grep -q 'https://88-96-40-32.sslip.io' "$RUNNER_TEMP/bundle" || fail 'The app does not call the real server.'

echo "${about%%$'\n'*}"
echo 'The app is signed, numbered, asks only for the permissions it needs and calls the real server.'
