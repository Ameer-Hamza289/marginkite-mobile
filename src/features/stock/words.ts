import { quantity } from '@/shared/format';

import type { StockedProduct } from './api';

/** Few enough to buy more, as on the web. */
const LOW_FROM = 3;
const LOW_DAYS = 7;

type Left = Pick<StockedProduct, 'tracked' | 'inStock' | 'daysLeft'>;

export const isOut = ({ tracked, inStock }: Left) => tracked && (inStock ?? 0) <= 0;

/** For a product, and for one size of it. */
export const needsRestock = (product: Left) =>
  isOut(product) ||
  (product.tracked &&
    ((product.inStock ?? 0) <= LOW_FROM ||
      (product.daysLeft !== null && product.daysLeft <= LOW_DAYS)));

const NEVER = Number.MAX_SAFE_INTEGER;

/** What is out first, then what runs out soonest. What nobody bought lately comes after those. */
export const toRestock = (products: StockedProduct[]) =>
  products
    .filter(needsRestock)
    .sort(
      (one, other) =>
        Number(isOut(other)) - Number(isOut(one)) ||
        (one.daysLeft ?? NEVER) - (other.daysLeft ?? NEVER) ||
        (one.inStock ?? 0) - (other.inStock ?? 0),
    );

/** The fewest first, and what Shopify does not count at the end. */
export const byStock = (products: StockedProduct[]) =>
  [...products].sort((one, other) => (one.inStock ?? NEVER) - (other.inStock ?? NEVER));

export const bestSellers = (products: StockedProduct[]) =>
  products.filter(({ sold30 }) => sold30 > 0).sort((one, other) => other.sold30 - one.sold30);

export function leftOf({ tracked, inStock }: Pick<StockedProduct, 'tracked' | 'inStock'>): string {
  if (!tracked) return 'Not counted';
  const left = inStock ?? 0;
  if (left < 0) return `Oversold by ${quantity(-left)}`;
  return left ? `${quantity(left)} left` : 'Out of stock';
}

/** Undefined when there is nothing to say: it is out or not counted, or nothing was sold. */
export function lasts({ tracked, inStock, daysLeft }: Left) {
  if (!tracked || daysLeft === null || (inStock ?? 0) <= 0) return undefined;
  if (daysLeft < 1) return 'Lasts less than a day';
  return `Lasts about ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
}

/** How long it lasts, or that it runs low when that is not known; its colour alone would not say so. */
export function restockNote(left: Left) {
  const lasting = lasts(left);
  if (lasting || isOut(left) || !needsRestock(left)) return lasting;
  return 'Running low';
}

const MOST_VARIANTS = 3;

/** The sizes and colours of a product that run low, when it has any. */
export function lowVariants({ variants }: StockedProduct): string[] {
  const low = variants
    .filter(({ title, tracked, qty }) => title && tracked && (qty ?? 0) <= LOW_FROM)
    .map(({ title, qty }) => `${title}: ${quantity(qty ?? 0)}`);
  const more = low.length - MOST_VARIANTS;
  return more > 0 ? [...low.slice(0, MOST_VARIANTS), `${more} more`] : low;
}

export const filters = [
  { id: 'all', label: 'All', takes: () => true },
  { id: 'restock', label: 'Restock soon', takes: needsRestock },
  { id: 'out', label: 'Out of stock', takes: isOut },
] as const;

/** What a search looks in: the names and every SKU. */
export const searchedIn = ({ title, variants }: StockedProduct) =>
  [title, ...variants.flatMap((one) => [one.title, one.sku])].join(' ');
