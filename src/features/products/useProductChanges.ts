import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { ApiError, apiError, useOneAtATime } from '@/shared/api';

import { changeProduct, type Product, type ProductChange, productsKey } from './api';
import { withChange } from './edit';

const lookFirst = 'Compare it with what this page shows now before you try again.';

/**
 * The changes to make, or a way to find them from what Shopify has right before they are sent. That way
 * gives nothing when they should not be sent after all.
 */
type Wanted = ProductChange[] | ((now: Product) => ProductChange[] | undefined);

/** The product as Shopify has it now, which can be newer than the page: a sale may have come since. */
async function productNow(readNow: () => Promise<Product | null>): Promise<Product> {
  let now: Product | null;
  try {
    now = await readNow();
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    const why = `Nothing was saved, as the product could not be checked first. ${error.message}`;
    throw apiError('refused', why);
  }
  if (!now) throw apiError('refused', 'Shopify is no longer connected. Nothing was saved.');
  return now;
}

/** Makes changes to a product one after the other, showing each once it is made. */
export function useProductChanges(
  { data, store, update, readAgain, readNow }: Page<Product>,
  onMade?: (change: ProductChange) => void,
) {
  const token = useToken();
  const queryClient = useQueryClient();

  const saving = useOneAtATime(async (wanted: Wanted) => {
    const changes = typeof wanted === 'function' ? wanted(await productNow(readNow)) : wanted;
    if (!changes) return false;
    try {
      for (const change of changes) {
        await changeProduct(token, data.numericId, change);
        update((product) => withChange(product, change));
        onMade?.(change);
      }
    } catch (error) {
      // Part of it may have been saved all the same. Nothing can be tried again before that is known.
      await readAgain();
      throw error;
    } finally {
      void queryClient.invalidateQueries({ queryKey: productsKey(store.id) });
    }
    void readAgain();
    return true;
  });
  return {
    run: saving.run,
    isBusy: saving.isBusy,
    isPending: saving.isPending,
    isSaved: saving.data === true,
    problem: savingProblem(saving.error, lookFirst),
  };
}
