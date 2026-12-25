import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { type Page, StorePage } from '@/features/business';
import { EmptyState } from '@/shared/ui';

import { readSupply, type Supply, type SupplyAndMoves } from './api';

type SupplyPageProps = {
  title: string;
  /** Forms lead back to the supply itself. */
  isForm?: boolean;
  children: (supply: Supply, page: Page<SupplyAndMoves>) => ReactNode;
};

export const supplyRoute = (id: string) =>
  ({ pathname: '/supplies/[id]', params: { id } }) as const;

/** A page about the supply in the route. */
export function SupplyPage({ title, isForm, children }: SupplyPageProps) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StorePage
      title={title}
      parent={isForm ? supplyRoute(id) : '/supplies'}
      read={readSupply(id)}
      area={isForm ? 'stockChanges' : 'stock'}
    >
      {(page) =>
        page.data.supply ? (
          children(page.data.supply, page)
        ) : (
          <EmptyState title="Supply not found" message="It may have been removed." />
        )
      }
    </StorePage>
  );
}
