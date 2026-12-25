import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { type Page, StoreFrame } from '@/features/business';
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

function NotFound() {
  const router = useRouter();
  return (
    <EmptyState
      title="Supply not found"
      message="It may have been removed."
      icon="cube-outline"
      action={{ label: 'Back to supplies', onPress: () => router.dismissTo('/supplies') }}
    />
  );
}

/** A page about the supply in the route. It lays out its own `StoreScroll`, so that a step can stay below it. */
export function SupplyPage({ title, isForm, children }: SupplyPageProps) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StoreFrame
      title={title}
      parent={isForm ? supplyRoute(id) : '/supplies'}
      read={readSupply(id)}
      area={isForm ? 'stockChanges' : 'stock'}
    >
      {(page) => (page.data.supply ? children(page.data.supply, page) : <NotFound />)}
    </StoreFrame>
  );
}
