import type { Me } from '@/features/auth';
import { useGlance } from '@/features/business';
import { courierMoneyGlance } from '@/features/courier-money';
import { expensesGlance } from '@/features/expenses';
import { productsGlance } from '@/features/products';
import { suppliesGlance } from '@/features/supplies';

export type Store = NonNullable<Me['store']>;
export type StatusName = 'courierMoney' | 'products' | 'supplies' | 'expenses';
export type Statuses = Partial<Record<StatusName, string>>;

/** What each page would say first, read the way the page reads it, and only for the pages in `shown`. */
export function useStatuses(store: Store, shown: ReadonlySet<StatusName>): Statuses {
  return {
    courierMoney: useGlance(store, courierMoneyGlance, shown.has('courierMoney')),
    products: useGlance(store, productsGlance, shown.has('products')),
    supplies: useGlance(store, suppliesGlance, shown.has('supplies')),
    expenses: useGlance(store, expensesGlance, shown.has('expenses')),
  };
}
