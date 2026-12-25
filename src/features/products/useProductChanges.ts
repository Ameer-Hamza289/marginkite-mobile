import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';

import { changeProduct, type Product, type ProductChange, productsKey } from './api';
import { withChange } from './edit';

const lookFirst = 'Compare it with what this page shows now before you try again.';

/** Makes changes to a product one after the other, showing each once it is made. */
export function useProductChanges(
  { data, store, update, readAgain }: Page<Product>,
  onMade?: (change: ProductChange) => void,
) {
  const token = useToken();
  const queryClient = useQueryClient();

  const saving = useOneAtATime(async (changes: ProductChange[]) => {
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
