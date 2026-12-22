const digits = (phone: string) => phone.replace(/\D/g, '');

export const callUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** WhatsApp wants the country code; a local 0 is Pakistan's, as on the web. Null if too short. */
export function whatsAppUrl(phone: string): string | null {
  const number = digits(phone).replace(/^00/, '').replace(/^0/, '92');
  return number.length >= 11 ? `https://wa.me/${number}` : null;
}
