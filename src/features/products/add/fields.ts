import { amountIn } from '@/shared/format';

import type { NewProduct } from '../api';

export type Option = { name: string; values: string };
export type VariantFields = { stock: string; price: string; sku: string };
export type Photo = { base64: string; uri: string; type: 'jpeg' | 'png' };

/** Everything that is typed or chosen about a new product. */
export type Fields = {
  title: string;
  description: string;
  productType: string;
  tags: string;
  price: string;
  was: string;
  cost: string;
  isCounted: boolean;
  isPublished: boolean;
  options: Option[];
  /** What is typed about each variant, by its name. A product without options has one, with no name. */
  variants: Record<string, VariantFields>;
  photos: Photo[];
};
/** By field. Those of a variant are named `variant/<its name>/<field>`, those of an option `option/<index>`. */
export type Problems = Record<string, string>;

export const MOST_PHOTOS = 8;
export const MOST_OPTIONS = 3;
const MOST_VARIANTS = 100;
// The server takes 30 MB in one request, and the rest of the product needs some of it.
const MOST_LETTERS_OF_PHOTOS = 28_000_000;
const HIGHEST_PRICE = 1_000_000_000;

export const emptyVariant: VariantFields = { stock: '', price: '', sku: '' };

export const emptyFields: Fields = {
  title: '',
  description: '',
  productType: '',
  tags: '',
  price: '',
  was: '',
  cost: '',
  isCounted: true,
  isPublished: false,
  options: [],
  variants: {},
  photos: [],
};

/** Shopify takes two that differ only in capitals for the same. */
function listIn(typed: string): string[] {
  const seen = new Set<string>();
  return typed
    .split(/[,،]/)
    .map((part) => part.trim())
    .filter((part) => {
      const isNew = part !== '' && !seen.has(part.toLowerCase());
      seen.add(part.toLowerCase());
      return isNew;
    });
}

const isBlank = ({ name, values }: Option) => !name.trim() && !listIn(values).length;

/** The options that are filled in, as the server wants them. */
const optionsIn = ({ options }: Pick<Fields, 'options'>) =>
  options
    .filter((option) => !isBlank(option))
    .map(({ name, values }) => ({ name: name.trim(), values: listIn(values) }));

const nameOf = (values: string[]) => values.join(' / ');

/** Every combination of the values, in the server's order. One without a value for no options. */
function combinationsOf(fields: Pick<Fields, 'options'>): string[][] {
  return optionsIn(fields)
    .filter(({ values }) => values.length)
    .reduce<string[][]>(
      (all, { values }) => all.flatMap((start) => values.map((value) => [...start, value])),
      [[]],
    );
}

const countOf = (fields: Pick<Fields, 'options'>) =>
  optionsIn(fields).reduce((count, { values }) => count * Math.max(1, values.length), 1);

export const hasTooMany = (fields: Pick<Fields, 'options'>) => countOf(fields) > MOST_VARIANTS;

/** The variants to fill in. None while there are too many, as making them all would freeze the phone. */
export const variantNames = (fields: Pick<Fields, 'options'>): string[] =>
  hasTooMany(fields) ? [] : combinationsOf(fields).map(nameOf);

/**
 * What was typed about each variant, once the options change. A name typed letter by letter keeps its numbers,
 * and so does everything when the first choice of another option is typed.
 */
export function carriedOver(before: Fields, options: Option[]): Fields['variants'] {
  const [from, to] = [variantNames(before), variantNames({ options })];
  if (!from.length || !to.length) return before.variants;
  const typed = to.map((name, index) => {
    const place = from.length === to.length ? from[index]! : name;
    return [name, before.variants[from.includes(name) ? name : place]] as const;
  });
  return Object.fromEntries(typed.flatMap(([name, fields]) => (fields ? [[name, fields]] : [])));
}

type Check = [field: string, isRight: boolean, problem: string];

/** Shopify refuses higher ones. */
const priceIn = (typed: string) => {
  const amount = amountIn(typed);
  return amount !== undefined && amount <= HIGHEST_PRICE ? amount : undefined;
};
const isAmountOrEmpty = (typed: string) => !typed.trim() || priceIn(typed) !== undefined;
const isCountOrEmpty = (typed: string) => /^\d{0,7}$/.test(typed.trim());

function mainChecks({ title, price, was, cost }: Fields): Check[] {
  const asked = priceIn(price);
  const before = priceIn(was);
  const isWasRight = !was.trim() || (before !== undefined && before > (asked ?? 0));
  return [
    ['title', Boolean(title.trim()), 'Enter a name, such as Pearl Ring'],
    ['price', Boolean(asked), 'Enter a price, such as 2500'],
    ['was', isWasRight, 'Enter more than the price, or leave it empty'],
    ['cost', isAmountOrEmpty(cost), 'Enter an amount, such as 900, or nothing'],
  ];
}

function optionChecks({ options }: Fields): Check[] {
  const names = options.map(({ name }) => name.trim().toLowerCase());
  return options.flatMap((option, index): Check[] => {
    if (isBlank(option)) return [];
    const isNamedOnce = names[index] !== '' && names.indexOf(names[index]!) === index;
    return [
      [`option/${index}/name`, isNamedOnce, 'Enter a name of its own, such as Size'],
      [`option/${index}/values`, listIn(option.values).length > 0, 'Enter at least one'],
    ];
  });
}

type Taken = (sku: string) => string | undefined;

function variantChecks(fields: Fields, isTaken: Taken): Check[] {
  const names = variantNames(fields);
  const all = names.map((name) => ({ name, ...emptyVariant, ...fields.variants[name] }));
  const skus = all.map(({ sku }) => sku.trim().toUpperCase());
  return all.flatMap(({ name, stock, price, sku }, index): Check[] => {
    const owner = sku.trim() ? isTaken(sku) : undefined;
    const isRepeated = skus[index] !== '' && skus.indexOf(skus[index]!) !== index;
    return [
      [
        `variant/${name}/stock`,
        !fields.isCounted || isCountOrEmpty(stock),
        'Enter a whole number, such as 12',
      ],
      [
        `variant/${name}/price`,
        !price.trim() || Boolean(priceIn(price)),
        'Enter a price, or nothing',
      ],
      [`variant/${name}/sku`, !owner, `${owner} has this SKU already`],
      [`variant/${name}/sku`, !isRepeated, 'Another variant has this SKU'],
    ];
  });
}

/** What is wrong with what was typed. `isTaken` gives the product that has an SKU already. */
export function problemsOf(fields: Fields, isTaken: Taken): Problems {
  const names = variantNames(fields);
  const isEachOnce = new Set(names.map((name) => name.toLowerCase())).size === names.length;
  const letters = fields.photos.reduce((sum, { base64 }) => sum + base64.length, 0);
  const checks: Check[] = [
    ...mainChecks(fields),
    ...optionChecks(fields),
    ...variantChecks(fields, isTaken),
    ['options', !hasTooMany(fields), 'That makes more than 100 variants. Leave some out.'],
    ['options', isEachOnce, 'Two kinds get the same name. Write the choices without " / ".'],
    [
      'photos',
      letters <= MOST_LETTERS_OF_PHOTOS,
      'These photos are too large together. Remove one.',
    ],
  ];
  return Object.fromEntries(
    checks.filter(([, isRight]) => !isRight).map(([field, , problem]) => [field, problem]),
  );
}

// The server takes "only = 500" for code, as it does each word that starts with "on" before an "=".
const escaped: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '=': '&#61;' };

/** Shopify keeps a description as a page of text. An empty line starts a new paragraph. */
export const asHtml = (typed: string) =>
  typed
    .trim()
    .replace(/[&<>=]/g, (sign) => escaped[sign]!)
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph.trim().replaceAll('\n', '<br>')}</p>`)
    .join('');

/** What to send, once nothing is wrong. */
export function productOf(fields: Fields): NewProduct {
  const options = optionsIn(fields);
  return {
    title: fields.title.trim(),
    descriptionHtml: asHtml(fields.description),
    productType: fields.productType.trim(),
    tags: listIn(fields.tags),
    status: fields.isPublished ? 'ACTIVE' : 'DRAFT',
    tracked: fields.isCounted,
    options,
    variants: combinationsOf(fields).map((values) => {
      const typed = { ...emptyVariant, ...fields.variants[nameOf(values)] };
      const price = amountIn(typed.price) ?? amountIn(fields.price) ?? 0;
      const was = amountIn(fields.was);
      return {
        values,
        price,
        // A variant that costs more than the price before the sale is not on sale.
        compareAtPrice: was && was > price ? was : null,
        cost: amountIn(fields.cost) ?? null,
        stock: fields.isCounted ? Number(typed.stock.trim() || 0) : null,
        sku: typed.sku.trim(),
      };
    }),
    media: fields.photos.map(({ base64, type }, index) => ({
      base64,
      mimeType: `image/${type}`,
      filename: `photo-${index + 1}.${type === 'png' ? 'png' : 'jpg'}`,
    })),
  };
}
