#!/usr/bin/env bash
# Makes a key that signs one trial build and is then gone.
set -euo pipefail

KEYSTORE_PASSWORD=$(openssl rand -hex 16)
export KEYSTORE_PASSWORD
keytool -genkeypair -keystore "$RUNNER_TEMP/release.keystore" -alias marginkite -keyalg RSA -keysize 2048 \
  -validity 1 -dname 'CN=Throwaway' -storepass:env KEYSTORE_PASSWORD -keypass:env KEYSTORE_PASSWORD

source "$(dirname "$0")/use-key.sh"
