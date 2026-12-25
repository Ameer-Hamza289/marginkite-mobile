import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Adds the build number to app.json. Releases set it, as each store wants a higher one each time. Both stores
 * get the same number, so a build from either can be matched to the release run that made it.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const buildNumber = Number(process.env.ANDROID_BUILD_NUMBER ?? 1);
  return {
    ...(config as ExpoConfig),
    ios: { ...config.ios, buildNumber: String(buildNumber) },
    android: { ...config.android, versionCode: buildNumber },
  };
};
