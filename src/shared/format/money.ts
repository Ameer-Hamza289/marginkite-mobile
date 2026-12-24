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

/** With its cents in every currency, for the price of something small such as a bag. */
export function exactMoney(amount: number, currency: string): string {
  if (currency !== 'PKR' || Number.isInteger(amount)) return money(amount, currency);
  return `Rs ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(amount)}`;
}

/** For an amount that can be below zero, such as a profit. */
export const signedMoney = (amount: number, currency: string): string =>
  `${amount < 0 ? '−' : ''}${money(Math.abs(amount), currency)}`;
