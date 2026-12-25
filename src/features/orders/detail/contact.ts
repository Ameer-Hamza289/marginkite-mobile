const digits = (phone: string) => phone.replace(/\D/g, '');

export const callUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

const isPakistan = (country: string | null | undefined) => !country || country === 'PK';

/** The number with its country code, or null when that would be a guess. */
function internationalNumber(phone: string, country: string | null | undefined): string | null {
  const written = digits(phone);
  if (phone.trim().startsWith('+') || written.startsWith('00')) {
    // "+92 0300..." carries the local 0 along with the country code.
    return written.replace(/^00/, '').replace(/^920/, '92');
  }
  // A number without a country code is only known to be local for Pakistan, as on the web.
  if (!isPakistan(country)) return null;
  const local = written.replace(/^920?|^0/, '');
  return /^3\d{9}$/.test(local) ? `92${local}` : null;
}

export function whatsAppUrl(phone: string, country?: string | null): string | null {
  const number = internationalNumber(phone, country);
  return number && number.length >= 8 ? `https://wa.me/${number}` : null;
}
