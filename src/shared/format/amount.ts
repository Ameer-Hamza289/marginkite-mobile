// Digits, with commas only where they group thousands: "1,50" could mean 1.50 or 150.
const written = /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d{1,2})?$/;

/** The amount that was typed, or undefined when it is not one. */
export function amountIn(typed: string): number | undefined {
  const text = typed.trim();
  return written.test(text) ? Number(text.replaceAll(',', '')) : undefined;
}
