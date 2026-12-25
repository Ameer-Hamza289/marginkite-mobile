import type { Me } from '@/features/auth';
import { useGlance } from '@/features/business';
import { courierMoneyGlance } from '@/features/courier-money';
import { expensesGlance } from '@/features/expenses';
import { productsGlance } from '@/features/products';
import { suppliesGlance } from '@/features/supplies';

export type Store = NonNullable<Me['store']>;

/** What each page would say first, read the way the page reads it. */
export function useStatuses(store: Store) {
  return {
    courierMoney: useGlance(store, courierMoneyGlance),
    products: useGlance(store, productsGlance),
    supplies: useGlance(store, suppliesGlance),
    expenses: useGlance(store, expensesGlance),
  };
}

export type Statuses = ReturnType<typeof useStatuses>;
