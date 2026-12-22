const PRODUCTION_URL = 'https://88-96-40-32.sslip.io';

export function resolveApiUrl(raw: string | undefined): string {
  const url = raw?.trim() || PRODUCTION_URL;
  if (!url.startsWith('https://')) {
    throw new Error(`The server address must start with https://, got "${url}"`);
  }
  return url.replace(/\/+$/, '');
}

export const config = {
  apiUrl: resolveApiUrl(process.env.EXPO_PUBLIC_API_URL),
};
