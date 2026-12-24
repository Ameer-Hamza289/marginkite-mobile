import { amountIn } from '@/shared/format';

import type { Product, ProductChange, Variant } from './api';

/** What can be typed about one variant. */
export type Fields = { price: string; was: string; stock: string };
/** Only what was typed; the rest follows Shopify. */
export type Typed = Record<string, Partial<Fields>>;
export type Problems = Partial<Fields>;

const written = (amount: number | null | undefined) => String(amount ?? '');

const savedFields = ({ price, compareAtPrice, stock }: Variant): Fields => ({
  price: written(price),
  was: written(compareAtPrice),
  stock: written(stock),
});

export const fieldsOf = (variant: Variant, typed: Typed): Fields => ({
  ...savedFields(variant),
  ...typed[variant.id],
});

/** Shopify keeps a count only for some products, and only where they are stocked. */
export const isCounted = (product: Product, { stock, inventoryItemId }: Variant) =>
  product.tracked && typeof stock === 'number' && Boolean(inventoryItemId);

const wholeNumber = /^\d{1,7}$/;

type Edit = { change?: ProductChange; problems: Problems };

function priceEdit(variant: Variant, fields: Fields): Edit {
  const price = amountIn(fields.price);
  const was = amountIn(fields.was);
  const { price: savedPrice, was: savedWas } = savedFields(variant);
  // Written another way, such as with commas, it is still the same amount.
  const isSame = (typed: string, amount: number | undefined, saved: string) =>
    typed.trim() === saved || (amount !== undefined && String(amount) === saved);
  if (isSame(fields.price, price, savedPrice) && isSame(fields.was, was, savedWas))
    return { problems: {} };

  if (!price) return { problems: { price: 'Enter a price, such as 2500' } };
  if (fields.was.trim() && !(was && was > price))
    return { problems: { was: 'Enter more than the price, or leave it empty' } };
  return {
    problems: {},
    change: { variantId: variant.id, price, compareAtPrice: was ?? null },
  };
}

function stockEdit(variant: Variant, fields: Fields): Edit {
  const stock = fields.stock.trim();
  if (stock === savedFields(variant).stock) return { problems: {} };
  if (wholeNumber.test(stock) && Number(stock) === variant.stock) return { problems: {} };
  if (!wholeNumber.test(stock)) return { problems: { stock: 'Enter a whole number, such as 12' } };
  return {
    problems: {},
    change: { inventoryItemId: variant.inventoryItemId!, stock: Number(stock) },
  };
}

/** What has to be sent for one variant. Untouched fields are not in it, as they may have moved since. */
function editOf(variant: Variant, typed: Typed): Edit {
  const fields = fieldsOf(variant, typed);
  const price = priceEdit(variant, fields);
  const stock = stockEdit(variant, fields);
  const isChanged = price.change || stock.change;
  return {
    problems: { ...price.problems, ...stock.problems },
    change: isChanged ? { ...price.change, ...stock.change } : undefined,
  };
}

/** Everything typed about a product: what to send, and what is wrong with it by variant. */
export function editsOf({ variants }: Product, typed: Typed) {
  const edits = variants.map((variant) => ({ id: variant.id, ...editOf(variant, typed) }));
  const wrong = edits.filter(({ problems }) => Object.keys(problems).length > 0);
  return {
    changes: edits.flatMap(({ change }) => (change ? [change] : [])),
    problems: Object.fromEntries(wrong.map(({ id, problems }) => [id, problems])),
    isChanged: wrong.length > 0 || edits.some(({ change }) => change),
  };
}

const isAbout = (change: ProductChange, { id, inventoryItemId }: Variant) =>
  !('status' in change) &&
  (change.variantId === id ||
    (change.inventoryItemId !== undefined && change.inventoryItemId === inventoryItemId));

/** Once saved, a field follows Shopify again: sent later, an old stock would undo what was sold since. */
export function withoutSaved(typed: Typed, { variants }: Product, change: ProductChange): Typed {
  const saved = variants.filter((variant) => isAbout(change, variant)).map(({ id }) => id);
  return Object.fromEntries(Object.entries(typed).filter(([id]) => !saved.includes(id)));
}

/** The product once a change to it is made. */
export function withChange(product: Product, change: ProductChange): Product {
  if ('status' in change) return { ...product, status: change.status };
  const { variantId, price, compareAtPrice, inventoryItemId, stock } = change;
  const changed = (variant: Variant): Variant => ({
    ...variant,
    ...(variant.id === variantId ? { price: price ?? variant.price, compareAtPrice } : {}),
    ...(inventoryItemId && variant.inventoryItemId === inventoryItemId ? { stock } : {}),
  });
  return { ...product, variants: product.variants.map(changed) };
}
