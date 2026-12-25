import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

// From Firebase, for notifications on Android. docs/releasing.md says how to get it.
const googleServices = './google-services.json';

/** Adds the build number to app.json. Releases set it, as the store wants a higher one each time. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    versionCode: Number(process.env.ANDROID_BUILD_NUMBER ?? 1),
    googleServicesFile: existsSync(googleServices) ? googleServices : undefined,
  },
});
