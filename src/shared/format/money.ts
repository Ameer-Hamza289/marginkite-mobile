// Matches the web dashboard, so the same order reads the same in both places.
const locales: Record<string, string> = { PKR: 'en-PK', INR: 'en-IN' };

/** An amount in the store's currency. */
export function money(amount: number, currency: string): string {
  const locale = locales[currency] ?? 'en-US';
  if (currency === 'PKR') return `Rs ${new Intl.NumberFormat(locale).format(Math.round(amount))}`;

  const cents = Math.round(amount * 100) % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: cents,
    maximumFractionDigits: cents,
  }).format(amount);
}
