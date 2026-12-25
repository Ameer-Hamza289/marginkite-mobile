import { useRef, useState } from 'react';

import { type Page, useDraft, useStoreChange } from '@/features/business';
import { apiError } from '@/shared/api';
import { money } from '@/shared/format';
import { questions } from '@/shared/ui';

import { COSTING, type CostDetails, type Costing, type CostRow, removeCost, saveCost } from './api';
import { detailsOf, type Fields, fieldsOf, type Problems, problemsOf, skuOf } from './fields';
import { nameOf, pricesNow } from './words';

type Action = { sku: string; details: CostDetails } | 'remove';

/** One hook for all the page can send, so that leaving after one does not ask about another. */
function useSend(row: CostRow, storeId: string, isFilledIn: boolean) {
  const sentSku = useRef<string>(undefined);

  const change = async (token: string, action: Action) => {
    if (action === 'remove') return removeCost(token, row.sku ?? '');
    sentSku.current = action.sku;
    const { updatedVariants } = await saveCost(token, action.sku, action.details);
    if (row.inShopify && !updatedVariants) {
      const message =
        'The cost is saved here, but Shopify was not changed: it has no product with this SKU now.';
      throw apiError('refused', message);
    }
  };
  const sending = useStoreChange({
    storeId,
    change,
    stale: [COSTING, 'products'],
    next: '/costing',
    isFilledIn,
  });
  return { ...sending, sentSku };
}

/** The price is what customers pay, so it is said once more, with what it replaces. */
function askAboutPrice(row: CostRow, { price = 0, compareAtPrice }: CostDetails, currency: string) {
  const many = row.variants.length > 1 ? ` for all ${row.variants.length} variants` : '';
  const before = compareAtPrice ? `, shown as reduced from ${money(compareAtPrice, currency)}` : '';
  const now = pricesNow(row, currency);
  return questions.ask({
    title: `Sell ${nameOf(row)} at ${money(price, currency)}?`,
    text: `Customers pay this from now on${many}${before}.${now ? ` It replaces ${now}.` : ''}`,
    yes: 'Change the price',
  });
}

const askAboutRemoval = (row: CostRow) =>
  questions.ask({
    title: `Remove the cost of ${nameOf(row)}?`,
    text: 'Profit is then counted without what it costs. Shopify keeps its price and its cost.',
    yes: 'Remove',
    destructive: true,
  });

/** What is typed about the cost of one product, and sending it. */
export function useCostForm(row: CostRow, page: Page<Costing>) {
  const { data: costing, store } = page;
  const saved = fieldsOf(row, costing);
  // The server replaces the whole cost, and forgets nothing only while it names the same costs.
  const version = JSON.stringify([row.item, costing.rules.costFields.map(({ key }) => key)]);
  const { fields, type, isFilledIn, isOvertaken, goOnWith } = useDraft(saved, version);
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const sending = useSend(row, store.id, isFilledIn);

  const save = async () => {
    const found = problemsOf(fields, row, costing, sending.sentSku.current);
    setProblems(found);
    setNews(undefined);
    if (Object.keys(found).length) return;
    if (isOvertaken) {
      goOnWith({ ...fields, extras: { ...saved.extras, ...fields.extras } });
      return setNews('This cost was changed meanwhile. Save again to replace it with yours.');
    }
    // Worked out once, so that what is sent is what the question said.
    const details = detailsOf(fields, row, costing);
    if (!details.applyPrice || (await askAboutPrice(row, details, store.currency)))
      sending.run({ sku: skuOf(fields), details });
  };
  const remove = async () => {
    if (await askAboutRemoval(row)) sending.run('remove');
  };
  const onChange = (part: Partial<Fields>) => {
    type(part);
    setProblems({});
    setNews(undefined);
  };
  const isIncomplete = Object.keys(problems).length > 0;
  return {
    card: { row, costing, fields, problems, onChange },
    save,
    remove,
    isPending: sending.isPending,
    message: isIncomplete ? 'Not saved yet. Correct what is marked.' : (news ?? sending.problem),
  };
}
