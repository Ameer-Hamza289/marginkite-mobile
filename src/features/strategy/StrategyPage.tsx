import type { ReactNode } from 'react';

import { StorePage } from '@/features/business';
import { EmptyState } from '@/shared/ui';

import { readStrategy, type Strategy } from './api';
import { problemOf } from './problem';

type Props = {
  title: string;
  parent: '/business' | '/strategy';
  days: number;
  above?: ReactNode;
  children: (strategy: Strategy, currency: string) => ReactNode;
};

/** What the pages on strategy share: the same read, and no advice without the figures it needs. */
export function StrategyPage({ title, parent, days, above, children }: Props) {
  return (
    <StorePage title={title} parent={parent} read={readStrategy(days)} above={above}>
      {({ data, store }) => {
        const problem = problemOf(data);
        return problem ? <EmptyState {...problem} /> : children(data, store.currency);
      }}
    </StorePage>
  );
}
