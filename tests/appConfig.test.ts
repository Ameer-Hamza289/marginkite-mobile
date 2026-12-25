/** @jest-environment node */
import type { ConfigContext, ExpoConfig } from 'expo/config';

import { expo } from '../app.json';
import appConfig from '../app.config';
import { allowedPermissions } from '../scripts/release/permissions';

const context = {
  config: expo,
  projectRoot: '.',
  staticConfigPath: './app.json',
  packageJsonPath: './package.json',
} as unknown as ConfigContext;

function configWithBuildNumber(buildNumber: string | undefined): ExpoConfig {
  const saved = process.env.ANDROID_BUILD_NUMBER;
  if (buildNumber === undefined) delete process.env.ANDROID_BUILD_NUMBER;
  else process.env.ANDROID_BUILD_NUMBER = buildNumber;
  try {
    return appConfig(context);
  } finally {
    if (saved === undefined) delete process.env.ANDROID_BUILD_NUMBER;
    else process.env.ANDROID_BUILD_NUMBER = saved;
  }
}

describe('app config', () => {
  it('gives both stores the build number of the release', () => {
    const config = configWithBuildNumber('42');

    expect(config.android?.versionCode).toBe(42);
    expect(config.ios?.buildNumber).toBe('42');
  });

  it('starts both stores at build number 1 outside a release', () => {
    const config = configWithBuildNumber(undefined);

    expect(config.android?.versionCode).toBe(1);
    expect(config.ios?.buildNumber).toBe('1');
  });

  it('is offered for phones only, as no screen is laid out for an iPad', () => {
    expect(configWithBuildNumber(undefined).ios?.supportsTablet).toBe(false);
  });

  it('tells the App Store it uses no encryption beyond HTTPS', () => {
    const { infoPlist } = configWithBuildNumber(undefined).ios ?? {};

    expect(infoPlist?.ITSAppUsesNonExemptEncryption).toBe(false);
  });

  it('takes out the Android permissions Expo adds that no feature uses', () => {
    const blocked = configWithBuildNumber(undefined).android?.blockedPermissions;

    expect(blocked).toEqual(
      expect.arrayContaining([
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        // expo-secure-store's biometric library adds these; the app never asks for a fingerprint.
        'android.permission.USE_BIOMETRIC',
        'android.permission.USE_FINGERPRINT',
      ]),
    );
    for (const allowed of allowedPermissions) expect(blocked).not.toContain(allowed);
  });

  it('keeps the rest of app.json', () => {
    const config = configWithBuildNumber(undefined);

    expect(config.name).toBe('MarginKite');
    expect(config.ios?.bundleIdentifier).toBe('com.marginkite.app');
    expect(config.android?.package).toBe('com.marginkite.app');
  });
});
