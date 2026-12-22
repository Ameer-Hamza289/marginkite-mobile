#!/usr/bin/env bash
# Unpacks the release key from the repository's secrets.
set -euo pipefail

if [ -z "$KEYSTORE_BASE64" ] || [ -z "$KEYSTORE_PASSWORD" ]; then
  echo '::error::The release key is not set up. See docs/releasing.md.'
  exit 1
fi
base64 --decode <<< "$KEYSTORE_BASE64" > "$RUNNER_TEMP/release.keystore"

source "$(dirname "$0")/use-key.sh"
