import { useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import type { Page } from '@/features/business';
import { ApiError, useOneAtATime } from '@/shared/api';

import { changeProduct, type Product, type ProductChange, productsKey } from './api';

const certain = new Set(['refused', 'forbidden', 'rate-limited']);

/** A change that ended unclearly can be made again: it says what the value becomes, not by how much. */
function inWords(error: Error): string {
  const isCertain = error instanceof ApiError && certain.has(error.kind);
  return isCertain ? error.message : `${error.message} It may be saved in part, so save it again.`;
}

/** Makes changes to a product one after the other, and then reads it again, also after a failure. */
export function useProductChanges({ data, store, reload }: Page<Product>) {
  const token = useToken();
  const queryClient = useQueryClient();

  const {
    run,
    forgetError,
    isBusy,
    isPending,
    error,
    data: isSaved,
  } = useOneAtATime(async (changes: ProductChange[]) => {
    try {
      for (const change of changes) await changeProduct(token, data.numericId, change);
      return true;
    } finally {
      void queryClient.invalidateQueries({ queryKey: productsKey(store.id) });
      await reload();
    }
  });
  return {
    run,
    /** For when something else is typed: the last result says nothing about it. */
    forget: forgetError,
    isBusy,
    isPending,
    isSaved: isSaved === true,
    problem: error ? inWords(error) : undefined,
  };
}
