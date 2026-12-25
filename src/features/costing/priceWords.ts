import { exactMoney, money } from '@/shared/format';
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

type Said = { after: string; before: string; removed?: string };

/** What the price in Shopify now is, and the crossed-out one, if that is taken away. */
function replacedOf(row: CostRow, removed: string | undefined, currency: string) {
  const now = pricesNow(removed ? { ...row, compareAt: null } : row, currency);
  const done = [now ? `replaces ${now}` : '', removed ? `removes the crossed-out ${removed}` : ''];
  const said = done.filter(Boolean).join(' and ');
  return said ? `It ${said}.` : '';
}

/** One price for several variants flattens what each costs now, so the question says so. */
function whatItReplaces(row: CostRow, { after, before, removed }: Said, currency: string) {
  const replaces = replacedOf(row, removed, currency);
  const count = row.variants.length;
  const sentences = (...all: string[]) => all.filter(Boolean).join(' ');
  if (count < 2) return sentences(`Customers pay this from now on${before}.`, replaces);
  const all = count === 2 ? 'Both variants' : `All ${count} variants`;
  const each = eachVariant(row.variants, after, currency);
  if (!each)
    return sentences(`${all} get this one price${before}, whatever each costs now.`, replaces);
  const gone = removed ? `\nIt removes the crossed-out ${removed}.` : '';
  return `${all} get this one price${before}:\n${each}${gone}`;
}

/** A price below the cost loses money on every order, which on cash on delivery can go unseen for long. */
export const belowCost = (shortfall: number, currency: string) =>
  `This is ${exactMoney(shortfall, currency)} below what it costs you.`;

/** The price is what customers pay, so it is said once more, with what it replaces. */
export function priceQuestion(
  row: CostRow,
  { price = 0, compareAtPrice }: CostDetails,
  currency: string,
  shortfall?: number,
): Question {
  const after = money(price, currency);
  const before = compareAtPrice ? `, shown as reduced from ${money(compareAtPrice, currency)}` : '';
  // Without a price before the sale, Shopify stops showing the one customers saw crossed out.
  const removed = row.compareAt && !compareAtPrice ? money(row.compareAt, currency) : undefined;
  return {
    title: `Sell ${nameOf(row)} at ${after}?`,
    text: [
      whatItReplaces(row, { after, before, removed }, currency),
      shortfall && belowCost(shortfall, currency),
    ]
      .filter(Boolean)
      .join('\n'),
    yes: 'Change the price',
  };
}
