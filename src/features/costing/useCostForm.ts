import { useRef, useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { money } from '@/shared/format';
import { questions } from '@/shared/ui';

import { COSTING, type Costing, type CostRow, removeCost, saveCost } from './api';
import { detailsOf, type Fields, fieldsOf, type Problems, problemsOf, skuOf } from './fields';
import { nameOf } from './words';

const stale = [COSTING, 'products'];
const next = '/costing';

/** The price is what customers pay, so it is said once more before it changes. */
function askAboutPrice(fields: Fields, row: CostRow, { data, store }: Page<Costing>) {
  const { price = 0, compareAtPrice } = detailsOf(fields, row, data);
  const many = row.variants.length > 1 ? ` for all ${row.variants.length} variants` : '';
  const before = compareAtPrice
    ? ` It is shown as reduced from ${money(compareAtPrice, store.currency)}.`
    : '';
  return questions.ask({
    title: `Sell ${nameOf(row)} at ${money(price, store.currency)}?`,
    text: `Customers pay this from now on${many}.${before}`,
    yes: 'Change the price',
  });
}

/** What is typed about the cost of one product, and saving it. */
export function useCostForm(row: CostRow, page: Page<Costing>) {
  const { data: costing, store } = page;
  const [before] = useState(() => fieldsOf(row, costing));
  const [fields, setFields] = useState(before);
  const [problems, setProblems] = useState<Problems>({});
  const sentSku = useRef<string>(undefined);

  const saving = useStoreChange({
    storeId: store.id,
    stale,
    next,
    isFilledIn: JSON.stringify(fields) !== JSON.stringify(before),
    change: (token) => {
      sentSku.current = skuOf(fields);
      return saveCost(token, skuOf(fields), detailsOf(fields, row, costing));
    },
  });
  const save = async () => {
    const found = problemsOf(fields, row, costing, sentSku.current);
    setProblems(found);
    if (Object.keys(found).length) return;
    if (!fields.setsPrice || (await askAboutPrice(fields, row, page))) saving.run(undefined);
  };
  const onChange = (part: Partial<Fields>) => {
    setFields((now) => ({ ...now, ...part }));
    setProblems({});
  };
  return { fields, problems, onChange, save, saving };
}

/** Forgets the cost that is kept here. Shopify keeps what it has. */
export function useCostRemoval(row: CostRow, storeId: string) {
  const removal = useStoreChange({
    storeId,
    stale,
    next,
    change: (token) => removeCost(token, row.sku ?? ''),
    ifUnclear: 'Go back to the list to see whether it is still there.',
  });
  const remove = async () => {
    const isSure = await questions.ask({
      title: `Remove the cost of ${nameOf(row)}?`,
      text: 'Profit is then counted without what it costs. Shopify keeps its price and its cost.',
      yes: 'Remove',
      destructive: true,
    });
    if (isSure) removal.run(undefined);
  };
  return { ...removal, remove };
}
