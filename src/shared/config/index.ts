const PRODUCTION_URL = 'https://88-96-40-32.sslip.io';

export function resolveApiUrl(raw: string | undefined): string {
  const url = raw?.trim() || PRODUCTION_URL;
  // A pattern rather than `new URL()`, which React Native only partly implements.
  if (!/^https:\/\/[^/\s]+/.test(url)) {
    throw new Error(`The server address must be https://<host>, got "${url}"`);
  }
  return url.replace(/\/+$/, '');
}

export const config = {
  apiUrl: resolveApiUrl(process.env.EXPO_PUBLIC_API_URL),
};
