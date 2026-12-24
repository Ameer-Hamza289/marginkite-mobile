import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';

import { changeProduct, type Product, type ProductChange, productsKey } from './api';
import { withChange } from './edit';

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
      return true;
    } finally {
      // Also after a failure: part of it may have been saved all the same.
      void queryClient.invalidateQueries({ queryKey: productsKey(store.id) });
      void readAgain();
    }
  });
  return {
    run: saving.run,
    /** For when something else is typed: the last result says nothing about it. */
    forget: saving.forgetError,
    isBusy: saving.isBusy,
    isPending: saving.isPending,
    isSaved: saving.data === true,
    problem: savingProblem(saving.error),
  };
}
