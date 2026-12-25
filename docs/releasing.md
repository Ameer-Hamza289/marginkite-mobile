# Releasing

## Android

### Once: make the key

Android only installs an update that is signed with the same key as the app already on the phone. **Without this
key and its password, everyone has to uninstall the app to get the next version**, so keep a copy of both
somewhere safe, such as a password manager. Never put them in this repository.

The commands are for PowerShell, in an empty folder outside this repository.

1. On GitHub, open **Settings → Environments → New environment** and name it `release`. Under **Deployment
   branches**, choose **Selected branches** and add `main`. Code on any other branch then cannot read the key.

2. Make the key. This needs Docker running, and asks for a new password: use only letters and digits.

   ```powershell
   docker run --rm -it -v "${PWD}:/work" -w /work eclipse-temurin:17 keytool -genkeypair -keystore marginkite.keystore -storetype PKCS12 -alias marginkite -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=MarginKite"
   ```

3. Give the key and its password to the `release` environment. The second command asks for the password.

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\marginkite.keystore")) | gh secret set ANDROID_KEYSTORE_BASE64 --env release -R Ameer-Hamza289/marginkite-mobile
   gh secret set ANDROID_KEYSTORE_PASSWORD --env release -R Ameer-Hamza289/marginkite-mobile
   ```

4. Move `marginkite.keystore` to the safe place.

5. Run **Actions → Release** once. It stops and shows the key's fingerprint, which is public. Put that in
   `scripts/release/release-key.sha256` through a pull request. From then on, no other key is accepted.

When you first create the app in Google Play, choose to use your own signing key and upload this one. If Google
makes its own, Play cannot update the phones that installed the APK.

### Once: notifications

Until this is done the app is built without them, and does not offer them.

1. On [expo.dev](https://expo.dev), make a free account and a project named `marginkite`. Copy its **project ID**.
2. On [console.firebase.google.com](https://console.firebase.google.com), make a project and add an Android app with
   the package name `com.marginkite.app`. Download its `google-services.json`.
3. In the same Firebase project, open **Project settings → Service accounts → Generate new private key**. In the Expo
   project, open **Credentials → Android → com.marginkite.app** and upload that file as the **FCM V1 service account
   key**. Keep the file private: whoever has it can send notifications in MarginKite's name.
4. Give the first two to the release build. Both end up in the app itself, so they are not secret.

   ```powershell
   gh variable set PUSH_PROJECT_ID -R Ameer-Hamza289/marginkite-mobile
   Get-Content google-services.json -Raw | gh variable set GOOGLE_SERVICES_JSON -R Ameer-Hamza289/marginkite-mobile
   ```

The first time, make sure on a real phone that a new order is told about while the app is closed. iPhones also need
a push key from a paid Apple Developer account.

### Every release

1. Raise `version` in `app.json` through a pull request. The build number goes up by itself.
2. Check that the latest CI run on `main` is green, and that someone tried the new actions on a real order.
3. On GitHub, open **Actions → Release → Run workflow** on `main`.
4. Download the zip from the run's page, within 14 days. In its `apk` and `bundle` folders:
   - `app-release.apk` installs directly on a phone.
   - `app-release.aab` is what Google Play wants.

The build stops when the key is missing, the app is signed with another key, it can be debugged, it allows
unencrypted calls, or it does not call the real server.

As this repository is public, anyone with a GitHub account can download the result. It holds no secrets, and the
app shows nothing without a MarginKite login.

## iOS

Not set up yet. Installing on any iPhone, through TestFlight or the App Store, needs a paid Apple Developer
account. The app itself is built and tested in `ios.yml`.
