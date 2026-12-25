import type { Glance } from '@/features/business';
import { money } from '@/shared/format';
import type { PillTone } from '@/shared/ui';

import { type ListedProduct, readProducts } from './api';

const LOW_FROM = 3;

/** Few enough left to think about buying more, as on the web. */
export const isLow = ({ tracksInventory, totalInventory }: ListedProduct) =>
  tracksInventory && (totalInventory ?? 0) <= LOW_FROM;

/** On the way to the page: how many products are low on stock. */
export const productsGlance: Glance<{ products: ListedProduct[] }> = {
  read: readProducts,
  status: ({ products }) => {
    const low = products.filter(isLow).length;
    return low ? `${low} low on stock` : undefined;
  },
};

export const filters = [
  { id: 'all', label: 'All', takes: () => true },
  { id: 'active', label: 'Active', takes: ({ status }: ListedProduct) => status === 'ACTIVE' },
  { id: 'low', label: 'Low stock', takes: isLow },
  { id: 'draft', label: 'Draft', takes: ({ status }: ListedProduct) => status === 'DRAFT' },
  {
    id: 'archived',
    label: 'Archived',
    takes: ({ status }: ListedProduct) => status === 'ARCHIVED',
  },
] as const;
export type Filter = (typeof filters)[number]['id'];

const known: Record<string, { text: string; tone: PillTone }> = {
  ACTIVE: { text: 'Active', tone: 'brand' },
  DRAFT: { text: 'Draft', tone: 'neutral' },
  ARCHIVED: { text: 'Archived', tone: 'neutral' },
  UNLISTED: { text: 'Unlisted', tone: 'neutral' },
};
export const statusOf = (status: string) => known[status] ?? { text: status, tone: 'neutral' };

/** Every word typed has to be in the name or in one of the SKUs. */
export function isFound({ title, variants }: ListedProduct, typed: string): boolean {
  const text = [title, ...variants.map(({ sku }) => sku ?? '')].join(' ').toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function priceOf({ variants }: ListedProduct, currency: string): string {
  const prices = variants.map(({ price }) => price);
  if (!prices.length) return 'No price';
  const lowest = Math.min(...prices);
  const from = Math.max(...prices) > lowest ? 'From ' : '';
  return `${from}${money(lowest, currency)}`;
}

export function stockOf({ tracksInventory, totalInventory }: ListedProduct): string {
  if (!tracksInventory) return 'Stock not counted';
  const left = totalInventory ?? 0;
  return left > 0 ? `${left} in stock` : 'Out of stock';
}
