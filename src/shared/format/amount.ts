// Digits, with commas only where they group thousands: "1,50" could mean 1.50 or 150.
const written = /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d{1,2})?$/;

// Where a comma starts the cents, it cannot also group thousands.
const writtenWithComma = /^\d+([.,]\d{1,2})?$/;

/** Some phones offer only a comma on the number keyboard, because their language writes 12,50. */
const phoneWritesComma = () => (1.5).toLocaleString().includes(',');

/** The amount that was typed, or undefined when it is not one. */
export function amountIn(typed: string, hasDecimalComma = phoneWritesComma()): number | undefined {
  const text = typed.trim();
  if (hasDecimalComma)
    return writtenWithComma.test(text) ? Number(text.replace(',', '.')) : undefined;
  return written.test(text) ? Number(text.replaceAll(',', '')) : undefined;
}
