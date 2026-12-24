// Digits, with commas only where they group thousands: "1,50" could mean 1.50 or 150.
const written = /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d{1,2})?$/;

/** The amount that was typed, or undefined when it is not one. */
export function amountIn(typed: string): number | undefined {
  const text = typed.trim();
  return written.test(text) ? Number(text.replaceAll(',', '')) : undefined;
}

/** What the customer paid, or what is wrong with it. */
export function readAmount(
  typed: string,
  { max, inWords }: { max: number; inWords: string },
): { amount: number } | { problem: string } {
  const amount = amountIn(typed) ?? 0;
  if (!(amount > 0)) return { problem: 'Enter the amount the customer paid' };
  // The server allows the same half unit for rounding.
  if (amount > max + 0.5) return { problem: `Only ${inWords} is unpaid` };
  return { amount };
}
