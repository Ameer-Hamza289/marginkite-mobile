import { callUrl, whatsAppUrl } from '../detail/contact';

describe('WhatsApp links', () => {
  it.each([
    ['0300 1234567', 'PK', '923001234567'],
    ['3001234567', 'PK', '923001234567'],
    ['+92 300 1234567', 'PK', '923001234567'],
    ['+92 0300 1234567', 'PK', '923001234567'],
    ['0092-300-1234567', '', '923001234567'],
    ['923001234567', undefined, '923001234567'],
    ['+44 7911 123456', 'GB', '447911123456'],
    ['+65 9123 4567', 'SG', '6591234567'],
  ])('reads %s (%s) as %s', (phone, country, number) => {
    expect(whatsAppUrl(phone, country)).toBe(`https://wa.me/${number}`);
  });

  // Guessing a country code would open a chat with a stranger.
  it.each([
    ['07911 123456', 'GB'],
    ['1234', 'PK'],
    ['', 'PK'],
  ])('offers none for %s (%s)', (phone, country) => {
    expect(whatsAppUrl(phone, country)).toBeNull();
  });

  it('dials the number as written, without spaces', () => {
    expect(callUrl('+92 (300) 123-4567')).toBe('tel:+923001234567');
  });
});
