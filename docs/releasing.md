# Releasing

## Android

### Once: make the key

Android only installs an update that is signed with the same key as the app already on the phone. **Without this
key and its password, everyone has to uninstall the app to get the next version**, so keep a copy of both
somewhere safe, such as a password manager. Never put them in this repository.

1. Make the key. It asks for a password and a name. `keytool` comes with Java.

   ```bash
   keytool -genkeypair -keystore marginkite.keystore -storetype PKCS12 -alias marginkite -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Put it in the repository's secrets. The second command asks for the password.

   ```bash
   base64 -w0 marginkite.keystore | gh secret set ANDROID_KEYSTORE_BASE64 -R Ameer-Hamza289/marginkite-mobile
   gh secret set ANDROID_KEYSTORE_PASSWORD -R Ameer-Hamza289/marginkite-mobile
   ```

3. Move `marginkite.keystore` out of this folder, to the safe place.

### Every release

1. Raise `version` in `app.json` through a pull request. The build number goes up by itself.
2. Check that the latest CI run on `main` is green, and that someone tried the new actions on a real order.
3. On GitHub, open **Actions → Release → Run workflow** on `main`.
4. Download the result from the run's page, within 14 days:
   - `app-release.apk` installs directly on a phone.
   - `app-release.aab` is what Google Play wants.

The build stops when the key is missing, the app is signed with another key, it can be debugged, it allows
unencrypted calls, or it does not call the real server.

As this repository is public, anyone with a GitHub account can download the result. It holds no secrets, and the
app shows nothing without a MarginKite login.

## iOS

Not set up yet. Installing on any iPhone, through TestFlight or the App Store, needs a paid Apple Developer
account. The app itself is built and tested in `ios.yml`.
