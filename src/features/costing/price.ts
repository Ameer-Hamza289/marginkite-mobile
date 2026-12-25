import type { Category, CostItem, Rules } from './api';

/** The amounts that make up what a product costs the store. */
export type Costs = {
  purchase: number;
  packaging: number;
  shipping: number;
  extras: Record<string, number>;
  /** Null goes by the rules. */
  markup: number | null;
};

/** What each of the store's own costs comes to. A field that was added later is not in older saves. */
export const extrasOf = (saved: Pick<CostItem | Category, 'extras' | 'card'>, rules: Rules) =>
  Object.fromEntries(
    rules.costFields.map(({ key }) => [
      key,
      saved.extras?.[key] ?? (key === 'card' ? (saved.card ?? 0) : 0),
    ]),
  );

/** The lowest price that ends in 99 and is not below this. */
const atLeast99 = (least: number) => Math.max(0, Math.ceil((least - 99) / 100)) * 100 + 99;

/**
 * The store sells at prices that end in 99. Rounding down stops at `least`, such as the total cost, and goes up
 * to the next 99 instead.
 */
function endingIn99(amount: number, cutoff: number, least = 0): number {
  if (amount <= 0) return 0;
  const hundred = Math.floor(amount / 100) * 100;
  const rounded = amount >= hundred + cutoff ? hundred + 99 : Math.max(99, hundred - 1);
  return rounded >= least ? rounded : atLeast99(least);
}

const toCents = (amount: number) => Math.round(amount * 100) / 100;

/** The same sum as the server's, so that the price can be seen while the costs are typed. */
export function priceFor(costs: Costs, rules: Rules) {
  // Only what the rules still name: a cost can be taken out while a form is open.
  const extras = rules.costFields.reduce((sum, { key }) => sum + (costs.extras[key] ?? 0), 0);
  const total = toCents(costs.purchase + costs.packaging + costs.shipping + toCents(extras));
  const tier = rules.tiers.find(({ upTo }) => upTo === null || total <= upTo);
  const markup = costs.markup || tier?.markup || 1;
  const price = endingIn99(total * markup, rules.roundCutoff, total);
  const compareAt = rules.comparePct
    ? endingIn99(price * (1 + rules.comparePct / 100), rules.roundCutoff, price + 1)
    : null;
  return { total, markup, price, compareAt };
}

/** The kind of product: by how the SKU begins, or else by its type in Shopify. */
export function categoryOf(
  { sku, type }: { sku: string | null; type?: string | null },
  { categories }: Rules,
): Category | undefined {
  const code = (sku ?? '').toUpperCase();
  const longestFirst = [...categories].sort((one, two) => two.prefix.length - one.prefix.length);
  const kind = (type ?? '').toLowerCase();
  return (
    longestFirst.find(({ prefix }) => prefix && code.startsWith(prefix)) ??
    categories.find((one) => one.type && one.type.toLowerCase() === kind)
  );
}

/** The next free SKU of a kind: RSS009 is followed by RSS010. */
export function nextSku(prefix: string, taken: string[]): string {
  const numbers = taken.flatMap((sku) => {
    const digits = sku.toUpperCase().startsWith(prefix) ? sku.slice(prefix.length) : '';
    return /^\d+$/.test(digits) ? [digits] : [];
  });
  const highest = Math.max(0, ...numbers.map(Number));
  const width = Math.max(3, ...numbers.map(({ length }) => length));
  return prefix + String(highest + 1).padStart(width, '0');
}
