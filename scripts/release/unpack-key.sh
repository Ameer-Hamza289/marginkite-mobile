#!/usr/bin/env bash
# Unpacks the release key from the repository's secrets.
set -euo pipefail

if [ -z "$KEYSTORE_BASE64" ] || [ -z "$KEYSTORE_PASSWORD" ]; then
  echo '::error::The release key is not set up. See docs/releasing.md.'
  exit 1
fi
# Gradle reads some other characters differently, and would fail only at the end of the build.
if [[ ! $KEYSTORE_PASSWORD =~ ^[A-Za-z0-9]+$ ]]; then
  echo '::error::The password of the release key may have only letters and digits.'
  exit 1
fi
base64 --decode <<< "$KEYSTORE_BASE64" > "$RUNNER_TEMP/release.keystore"

source "$(dirname "$0")/use-key.sh"

# Phones refuse an update signed with another key, so a changed secret must not go unnoticed.
fingerprint=$(cat "$RUNNER_TEMP/key-fingerprint")
expected=$(cat "$(dirname "$0")/release-key.sha256" 2> /dev/null || true)
if [ -z "$fingerprint" ] || [ "$fingerprint" != "$expected" ]; then
  echo "::error::This is not the key in scripts/release/release-key.sha256. Its fingerprint is: $fingerprint"
  exit 1
fi
