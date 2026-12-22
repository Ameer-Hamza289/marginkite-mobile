import { resolveApiUrl } from '@/shared/config';

describe('resolveApiUrl', () => {
  it('falls back to the production server', () => {
    expect(resolveApiUrl(undefined)).toBe('https://88-96-40-32.sslip.io');
    expect(resolveApiUrl('   ')).toBe('https://88-96-40-32.sslip.io');
  });

  it('removes trailing slashes, so paths can be appended', () => {
    expect(resolveApiUrl('https://x.test//')).toBe('https://x.test');
  });

  it.each(['https://', 'https:///path', 'not a url'])('refuses "%s", which has no host', (raw) => {
    expect(() => resolveApiUrl(raw)).toThrow('https://');
  });

  it('refuses plain http, which would send the password unencrypted', () => {
    expect(() => resolveApiUrl('http://x.test')).toThrow('must be https://');
  });
});
