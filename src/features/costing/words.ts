import { money, percent } from '@/shared/format';
import type { PillTone } from '@/shared/ui';

import type { CostRow } from './api';

type State = CostRow['state'];

const states: Record<State, { text: string; tone: PillTone }> = {
  loss: { text: 'Below cost', tone: 'danger' },
  below: { text: 'Below your rule', tone: 'warning' },
  no_cost: { text: 'No cost yet', tone: 'neutral' },
  no_sku: { text: 'No SKU', tone: 'neutral' },
  ok: { text: 'Good', tone: 'brand' },
  not_in_shopify: { text: 'Not in Shopify', tone: 'neutral' },
};
export const stateOf = ({ state }: CostRow) => states[state];

const isOneOf =
  (...wanted: State[]) =>
  ({ state }: CostRow) =>
    wanted.includes(state);

export const filters = [
  { id: 'all', label: 'All', takes: () => true },
  { id: 'attention', label: 'Priced too low', takes: isOneOf('loss', 'below') },
  { id: 'no-cost', label: 'No cost', takes: isOneOf('no_cost', 'no_sku') },
  { id: 'ok', label: 'Good', takes: isOneOf('ok') },
] as const;

export const nameOf = ({ title, sku }: CostRow) => title ?? sku ?? 'Product';

export const searchedIn = ({ title, sku, type }: CostRow) => [title, sku, type].join(' ');

export function pricesOf({ price, priceMax }: CostRow, currency: string) {
  if (price === null) return 'No price';
  return `${(priceMax ?? price) > price ? 'From ' : ''}${money(price, currency)}`;
}

/** What Shopify asks now, with every price that one for all variants would replace. */
export function pricesNow({ price, priceMax, compareAt }: CostRow, currency: string) {
  if (price === null) return undefined;
  const highest = priceMax !== null && priceMax > price ? ` to ${money(priceMax, currency)}` : '';
  const before = compareAt ? `, reduced from ${money(compareAt, currency)}` : '';
  return `${money(price, currency)}${highest}${before}`;
}

/** What a product costs and leaves, in one line. */
export function costLine({ calc, margin }: CostRow, currency: string): string | undefined {
  if (!calc) return undefined;
  const cost = `Costs ${money(calc.total, currency)}`;
  return margin?.pct == null ? cost : `${cost} · ${percent(margin.pct)} margin`;
}

/** The whole store at a glance. */
export function summaryOf(rows: CostRow[]) {
  const sold = rows.filter(({ inShopify }) => inShopify);
  const costed = sold.flatMap(({ calc, stock, margin }) =>
    calc ? [{ inStock: (stock ?? 0) * calc.purchase, margin: margin?.pct ?? null }] : [],
  );
  const margins = costed.flatMap(({ margin }) => (margin === null ? [] : [margin]));
  return {
    sold: sold.length,
    costed: costed.length,
    inStock: costed.reduce((sum, { inStock }) => sum + inStock, 0),
    margin: margins.length
      ? margins.reduce((sum, margin) => sum + margin, 0) / margins.length
      : null,
  };
}

/** How many Shopify has another cost of than is saved here. */
export const countUnsent = (rows: CostRow[]) =>
  rows.filter(
    ({ calc, variants, shopifyCost }) => calc && variants.length && shopifyCost !== calc.total,
  ).length;
