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

  it.each(['http://x.test', 'http://localhost.x.test', 'http://localhost:80@x.test'])(
    'refuses "%s", which would send the password unencrypted',
    (raw) => {
      expect(() => resolveApiUrl(raw)).toThrow('must be https://');
    },
  );

  it('takes plain http for a server on the device itself, as the device tests use', () => {
    expect(resolveApiUrl('http://localhost:4010')).toBe('http://localhost:4010');
  });
});
