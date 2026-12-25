import type { ReactNode } from 'react';

import { StorePage } from '@/features/business';
import { EmptyState, ErrorText } from '@/shared/ui';

import { readStrategy, type Strategy } from './api';
import { gapsOf, problemOf } from './problem';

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
        const problem = problemOf(data, store.currency);
        if (problem) return <EmptyState {...problem} />;
        return (
          <>
            {gapsOf(data).map((gap) => (
              <ErrorText key={gap} message={gap} />
            ))}
            {children(data, store.currency)}
          </>
        );
      }}
    </StorePage>
  );
}
