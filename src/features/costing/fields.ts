import { amountIn } from '@/shared/format';

import type { Category, CostDetails, CostItem, Costing, CostRow } from './api';
import { categoryOf, type Costs, extrasOf, nextSku, priceFor } from './price';

/** Everything that is typed or chosen about the cost of a product. */
export type Fields = {
  /** Only asked for a product that has none. */
  sku: string;
  category?: string;
  purchase: string;
  packaging: string;
  shipping: string;
  extras: Record<string, string>;
  markup: string;
  note: string;
  setsPrice: boolean;
  /** Undefined goes along with the suggested price. */
  price?: string;
  compareAt?: string;
};
export type Problems = Record<string, string>;

/** A zero means that it was left empty. */
const written = (amount: number) => (amount ? String(amount) : '');

type Saved = Parameters<typeof extrasOf>[0] & { packaging: number; shipping: number };

const usualCosts = (saved: Saved | undefined, { rules }: Costing) => ({
  packaging: written(saved?.packaging ?? 0),
  shipping: written(saved?.shipping ?? 0),
  extras: Object.fromEntries(
    Object.entries(extrasOf(saved ?? {}, rules)).map(([key, amount]) => [key, written(amount)]),
  ),
});

/** Another kind of product fills in its usual costs and, for a product without an SKU, the next free one. */
export const withCategory = (
  fields: Fields,
  category: Category,
  row: CostRow,
  costing: Costing,
): Fields => ({
  ...fields,
  ...usualCosts(category, costing),
  category: category.prefix,
  sku: row.sku ?? nextSku(category.prefix, costing.skus),
});

/** The cost that is kept of a product. */
const savedFields = (item: CostItem, costing: Costing) => ({
  ...usualCosts(item, costing),
  purchase: String(item.purchase),
  markup: written(item.markup ?? 0),
  note: item.note ?? '',
});

export function fieldsOf(row: CostRow, costing: Costing): Fields {
  const category = categoryOf(row, costing.rules);
  const empty: Fields = {
    ...usualCosts(undefined, costing),
    sku: row.sku ?? '',
    category: category?.prefix,
    purchase: '',
    markup: '',
    note: '',
    setsPrice: false,
  };
  if (row.item) return { ...empty, ...savedFields(row.item, costing) };
  return category ? withCategory(empty, category, row, costing) : empty;
}

/** What was typed, with nothing for what is empty or not a number yet. */
export const costsOf = (fields: Fields, { rules }: Costing): Costs => ({
  purchase: amountIn(fields.purchase) ?? 0,
  packaging: amountIn(fields.packaging) ?? 0,
  shipping: amountIn(fields.shipping) ?? 0,
  extras: Object.fromEntries(
    rules.costFields.map(({ key }) => [key, amountIn(fields.extras[key] ?? '') ?? 0]),
  ),
  markup: amountIn(fields.markup) || null,
});

/** Something can cost nothing to buy, such as what is made at home. */
export const hasPurchase = ({ purchase }: Fields) => amountIn(purchase) !== undefined;

/** The prices for Shopify as they stand in the form: typed, or else the suggested ones. */
export function pricesOf(fields: Fields, costing: Costing) {
  const { price, compareAt } = priceFor(costsOf(fields, costing), costing.rules);
  return {
    price: fields.price ?? written(price),
    compareAt: fields.compareAt ?? written(compareAt ?? 0),
  };
}

/** The price that saving sends to Shopify, when it sends one. */
export function newPriceOf(fields: Fields, costing: Costing): number | undefined {
  if (!fields.setsPrice) return undefined;
  return amountIn(pricesOf(fields, costing).price) || undefined;
}

/** How far the new price is below what the product costs, when it is. */
export function shortfallOf(fields: Fields, costing: Costing): number | undefined {
  const price = newPriceOf(fields, costing);
  if (price === undefined) return undefined;
  const { total } = priceFor(costsOf(fields, costing), costing.rules);
  return price < total ? Math.round((total - price) * 100) / 100 : undefined;
}

const isAmountOrEmpty = (typed: string) => !typed.trim() || amountIn(typed) !== undefined;

/** What the server takes as an SKU, as a cost is kept by it. */
export const isUsableSku = (sku: string) => /^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku);

export const skuOf = (fields: Fields) => fields.sku.trim().toUpperCase();

function skuProblem(sku: string, taken: string[]): string | undefined {
  if (!isUsableSku(sku)) return 'Enter letters and numbers, such as RNG010';
  // Shopify keeps an SKU as it was typed, but a label shows rng010 and RNG010 alike.
  const isTaken = taken.some((one) => one.toUpperCase() === sku);
  return isTaken ? `${sku} is already used. Enter another one` : undefined;
}

function priceProblems(fields: Fields, costing: Costing): (string | undefined)[][] {
  const { price, compareAt } = pricesOf(fields, costing);
  const before = amountIn(compareAt);
  const isLower = before !== undefined && before > 0 && before <= (amountIn(price) ?? 0);
  return [
    ['price', amountIn(price) ? undefined : 'Enter a price, such as 1999'],
    [
      'compareAt',
      isAmountOrEmpty(compareAt) && !isLower ? undefined : 'Enter more than the price, or nothing',
    ],
  ];
}

/**
 * What is wrong with what was typed, by field. An SKU that this form sent before may be taken by then, by that
 * very try.
 */
export function problemsOf(
  fields: Fields,
  row: CostRow,
  costing: Costing,
  sentSku?: string,
): Problems {
  const taken = costing.skus.filter((sku) => sku !== sentSku);
  const markup = amountIn(fields.markup);
  const isMarkup = !fields.markup.trim() || (markup !== undefined && markup >= 1 && markup <= 20);
  const optional = { packaging: fields.packaging, shipping: fields.shipping, ...fields.extras };
  const found = [
    ['sku', row.sku ? undefined : skuProblem(skuOf(fields), taken)],
    ['purchase', hasPurchase(fields) ? undefined : 'Enter what you pay for it'],
    ...Object.entries(optional).map(([name, typed]) => [
      name,
      isAmountOrEmpty(typed) ? undefined : 'Enter an amount, or nothing',
    ]),
    ['markup', isMarkup ? undefined : 'Enter 1 to 20, such as 2.5, or nothing'],
    ...(fields.setsPrice ? priceProblems(fields, costing) : []),
  ];
  return Object.fromEntries(found.filter(([, problem]) => problem));
}

/** What to send, once nothing is wrong. */
export function detailsOf(fields: Fields, row: CostRow, costing: Costing): CostDetails {
  const { price, compareAt } = pricesOf(fields, costing);
  return {
    ...costsOf(fields, costing),
    note: fields.note.trim(),
    productId: row.sku ? undefined : row.products[0]?.numericId,
    applyPrice: fields.setsPrice,
    ...(fields.setsPrice
      ? { price: amountIn(price), compareAtPrice: amountIn(compareAt) || null }
      : {}),
  };
}
