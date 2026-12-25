const PRODUCTION_URL = 'https://88-96-40-32.sslip.io';

export function resolveApiUrl(raw: string | undefined): string {
  const url = raw?.trim() || PRODUCTION_URL;
  // Patterns rather than `new URL()`, which React Native only partly implements.
  const isEncrypted = /^https:\/\/[^/\s]+/.test(url);
  const staysOnDevice = /^http:\/\/localhost(:\d+)?(\/|$)/.test(url);
  if (!isEncrypted && !staysOnDevice) {
    throw new Error(`The server address must be https://<host>, got "${url}"`);
  }
  return url.replace(/\/+$/, '');
}

export const config = {
  apiUrl: resolveApiUrl(process.env.EXPO_PUBLIC_API_URL),
  /** The Expo project that notifications go through. Empty in a build that cannot get any. */
  pushProjectId: process.env.EXPO_PUBLIC_PUSH_PROJECT_ID?.trim() ?? '',
};
