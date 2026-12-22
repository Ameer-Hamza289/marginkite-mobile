# Tells Gradle to sign with the key in $RUNNER_TEMP/release.keystore. Needs KEYSTORE_PASSWORD.
# In a file rather than on the command line, where the password would show in the list of processes.
mkdir -p ~/.gradle
cat >> ~/.gradle/gradle.properties <<PROPERTIES
android.injected.signing.store.file=$RUNNER_TEMP/release.keystore
android.injected.signing.store.password=$KEYSTORE_PASSWORD
android.injected.signing.key.alias=marginkite
android.injected.signing.key.password=$KEYSTORE_PASSWORD
PROPERTIES

# The fingerprint is public. The check afterwards compares it with the key the app was signed with.
KEYSTORE_PASSWORD="$KEYSTORE_PASSWORD" keytool -list -v -keystore "$RUNNER_TEMP/release.keystore" \
  -alias marginkite -storepass:env KEYSTORE_PASSWORD |
  sed -n 's/.*SHA256: //p' | tr -d ':' | tr 'A-F' 'a-f' > "$RUNNER_TEMP/key-fingerprint"
