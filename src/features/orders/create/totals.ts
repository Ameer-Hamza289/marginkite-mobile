import type { Line } from './products';
import type { Discount } from './schemas';

export type Totals = { items: number; discount: number; shipping: number; total: number };

const rounded = (amount: number) => Math.round(amount * 100) / 100;

function discountOn(items: number, shipping: number, discount: Discount | null) {
  if (!discount) return 0;
  if (discount.kind === 'shipping') return shipping;
  if (discount.kind === 'percent') return (items * Math.min(100, discount.value)) / 100;
  return Math.min(items, discount.value);
}

/** Adds up the way the server does. */
export function totalsOf(lines: Line[], shipping: number, discount: Discount | null): Totals {
  const items = rounded(
    lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0),
  );
  const off = rounded(discountOn(items, shipping, discount));
  return { items, discount: off, shipping, total: rounded(items + shipping - off) };
}
