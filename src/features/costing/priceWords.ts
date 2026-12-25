import { money } from '@/shared/format';
import type { Question } from '@/shared/ui';

import type { CostDetails, CostRow, CostVariant } from './api';
import { nameOf, pricesNow } from './words';

/** Every variant with what it costs now and after, when the server said what each costs. */
function eachVariant(variants: CostVariant[], after: string, currency: string) {
  const lines = variants.map(({ title, price }, index) => {
    if (price == null) return undefined;
    return `${title || `Variant ${index + 1}`}: ${money(price, currency)} now, ${after} after`;
  });
  return lines.every(Boolean) ? lines.join('\n') : undefined;
}

/** One price for several variants flattens what each costs now, so the question says so. */
function whatItReplaces(row: CostRow, after: string, before: string, currency: string) {
  const now = pricesNow(row, currency);
  const replaces = now ? ` It replaces ${now}.` : '';
  const count = row.variants.length;
  if (count < 2) return `Customers pay this from now on${before}.${replaces}`;
  const all = count === 2 ? 'Both variants' : `All ${count} variants`;
  const each = eachVariant(row.variants, after, currency);
  if (each) return `${all} get this one price${before}:\n${each}`;
  return `${all} get this one price${before}, whatever each costs now.${replaces}`;
}

/** The price is what customers pay, so it is said once more, with what it replaces. */
export function priceQuestion(
  row: CostRow,
  { price = 0, compareAtPrice }: CostDetails,
  currency: string,
): Question {
  const after = money(price, currency);
  const before = compareAtPrice ? `, shown as reduced from ${money(compareAtPrice, currency)}` : '';
  return {
    title: `Sell ${nameOf(row)} at ${after}?`,
    text: whatItReplaces(row, after, before, currency),
    yes: 'Change the price',
  };
}
