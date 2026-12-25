import { amountIn } from '@/shared/format';

import type { Product, ProductChange, Variant } from './api';

export type FieldName = 'price' | 'was' | 'stock';
/** What a person typed, and what Shopify had when they started. */
type TypedField = { text: string; known: string };
type TypedFields = Partial<Record<FieldName, TypedField>>;
/** By variant. A field that is not in it shows what Shopify has. */
export type Typed = Record<string, TypedFields>;
export type Problems = Partial<Record<FieldName, string>>;

const written = (amount: number | null | undefined) => String(amount ?? '');

const savedText: Record<FieldName, (variant: Variant) => string> = {
  price: ({ price }) => written(price),
  // Shopify writes "no price before the sale" as nothing or as zero.
  was: ({ compareAtPrice }) => written(compareAtPrice || null),
  stock: ({ stock }) => written(stock),
};

export const textOf = (variant: Variant, name: FieldName, typed?: TypedFields): string =>
  typed?.[name]?.text ?? savedText[name](variant);

/** Shopify keeps a count only for some products, and only where they are stocked. */
export const isCounted = (product: Product, { stock, inventoryItemId }: Variant) =>
  product.tracked && typeof stock === 'number' && Boolean(inventoryItemId);

const wholeNumber = /^\d{1,7}$/;

/** The number that was typed; null for a field left empty, undefined when it is not one. */
function numberIn(name: FieldName, text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (name !== 'stock') return amountIn(trimmed);
  return wholeNumber.test(trimmed) ? Number(trimmed) : undefined;
}

/** Also when it is written another way, such as with commas. */
const isSame = (name: FieldName, text: string, saved: string) =>
  text.trim() === saved || String(numberIn(name, text)) === saved;

export const withTyped = (typed: Typed, variant: Variant, name: FieldName, text: string): Typed => {
  const fields = typed[variant.id];
  const known = fields?.[name]?.known ?? savedText[name](variant);
  return { ...typed, [variant.id]: { ...fields, [name]: { text, known } } };
};

const names: FieldName[] = ['stock', 'price', 'was'];

type Entry = TypedField & { variant: Variant; name: FieldName; saved: string };

const entriesOf = (variants: Variant[], typed: Typed): Entry[] =>
  variants.flatMap((variant) =>
    names.flatMap((name) => {
      const field = typed[variant.id]?.[name];
      return field ? [{ ...field, variant, name, saved: savedText[name](variant) }] : [];
    }),
  );

const collect = (entries: Entry[]): Typed => {
  const all: Typed = {};
  for (const { variant, name, text, known } of entries)
    all[variant.id] = { ...all[variant.id], [name]: { text, known } };
  return all;
};

/**
 * What is typed and not in Shopify yet. The rest is forgotten for good: kept, an old stock would later
 * count as a change again, and undo what was sold since.
 */
export function stillTyped(typed: Typed, { variants }: Product): Typed {
  const entries = entriesOf(variants, typed);
  const open = entries.filter(({ name, text, saved }) => !isSame(name, text, saved));
  return open.length === entries.length ? typed : collect(open);
}

const isAbout = (change: ProductChange, { id, inventoryItemId }: Variant) =>
  !('status' in change) &&
  (change.variantId === id || (inventoryItemId && change.inventoryItemId === inventoryItemId));

/** What is typed about the other variants, once a change to one of them is made. */
export const withoutMade = (typed: Typed, { variants }: Product, change: ProductChange): Typed =>
  collect(entriesOf(variants, typed).filter(({ variant }) => !isAbout(change, variant)));

/** The same, but from now on what Shopify has at this moment is known. */
export const withNews = (typed: Typed, { variants }: Product): Typed =>
  collect(entriesOf(variants, typed).map((entry) => ({ ...entry, known: entry.saved })));

/** What is wrong with a number, given the price it goes with. */
const checks: Record<
  FieldName,
  (value: number | null | undefined, price: number) => string | null
> = {
  stock: (value) => (typeof value === 'number' ? null : 'Enter a whole number, such as 12'),
  price: (value) => (value ? null : 'Enter a price, such as 2500'),
  was: (value, price) =>
    value === null || (value && value > price)
      ? null
      : 'Enter more than the price, or leave it empty',
};

function problemOf({ variant, name, text, known, saved }: Entry, typed: Typed) {
  // First, as saving once more is taken for a yes to replacing it.
  if (known !== saved) return `Shopify now has ${saved || 'none'}. Save again to replace that.`;
  const price = numberIn('price', textOf(variant, 'price', typed[variant.id]));
  return checks[name](numberIn(name, text), price ?? 0);
}

/** A price before the sale that Shopify has, which a newly typed price would leave below it. */
function savedWasProblem(variant: Variant, fields: TypedFields | undefined) {
  if (!fields?.price || fields.was) return null;
  const price = numberIn('price', fields.price.text);
  const was = variant.compareAtPrice;
  if (!price || !was || was > price) return null;
  return 'Now less than the price: raise it or leave it empty';
}

export function problemsOf({ variants }: Product, typed: Typed): Record<string, Problems> {
  const all: Record<string, Problems> = {};
  const add = (variant: Variant, name: FieldName, problem: string | null) => {
    if (problem) all[variant.id] = { ...all[variant.id], [name]: problem };
  };
  for (const entry of entriesOf(variants, typed))
    add(entry.variant, entry.name, problemOf(entry, typed));
  for (const variant of variants) add(variant, 'was', savedWasProblem(variant, typed[variant.id]));
  return all;
}

/** What to send for each variant. Fields that were not typed are not in it, as they may have moved. */
export function changesOf({ variants }: Product, typed: Typed): ProductChange[] {
  return variants.flatMap((variant) => {
    const fields = typed[variant.id];
    if (!fields) return [];
    const { stock, price, was } = fields;
    const isPriced = price || was;
    return [
      {
        ...(isPriced ? { variantId: variant.id } : {}),
        ...(price ? { price: numberIn('price', price.text)! } : {}),
        ...(was ? { compareAtPrice: numberIn('was', was.text) } : {}),
        ...(stock
          ? { inventoryItemId: variant.inventoryItemId!, stock: numberIn('stock', stock.text)! }
          : {}),
      },
    ];
  });
}

/** The product once a change to it is made. */
export function withChange(product: Product, change: ProductChange): Product {
  if ('status' in change) return { ...product, status: change.status };
  const { variantId, inventoryItemId, stock, ...prices } = change;
  const changed = (variant: Variant): Variant => ({
    ...variant,
    ...(variant.id === variantId ? prices : {}),
    ...(inventoryItemId && variant.inventoryItemId === inventoryItemId ? { stock } : {}),
  });
  return { ...product, variants: product.variants.map(changed) };
}
