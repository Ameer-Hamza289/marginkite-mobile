import type { ReactNode } from 'react';

import { StoreFrame, StoreScroll } from '@/features/business';
import { BottomBar, EmptyState, ErrorState, Text } from '@/shared/ui';

import { readStrategy, type Strategy } from './api';
import { gapsOf, problemOf } from './problem';

type Props = {
  title: string;
  parent: '/business' | '/strategy';
  days: number;
  above?: ReactNode;
  /** The page's next step, kept under the thumb. None while there is no advice. */
  next?: (strategy: Strategy) => ReactNode;
  children: (strategy: Strategy, currency: string) => ReactNode;
};

type Problem = NonNullable<ReturnType<typeof problemOf>>;

function ProblemState({ problem, onRetry }: { problem: Problem; onRetry: () => void }) {
  const { title, message, icon } = problem;
  if (problem.isFailure) return <ErrorState title={title} message={message} onRetry={onRetry} />;
  return <EmptyState title={title} message={message} icon={icon} />;
}

type FiguresProps = { strategy: Strategy; currency: string; show: Props['children'] };

function Figures({ strategy, currency, show }: FiguresProps) {
  return (
    <>
      {/* Facts about the figures, not failures: a store without ads sees one every visit. */}
      {gapsOf(strategy).map((gap) => (
        <Text key={gap} size="label" color="textMuted">
          {gap}
        </Text>
      ))}
      {show(strategy, currency)}
    </>
  );
}

/** What the pages on strategy share: the same read, and no advice without the figures it needs. */
export function StrategyPage({ title, parent, days, above, next, children }: Props) {
  return (
    <StoreFrame title={title} parent={parent} read={readStrategy(days)} above={above}>
      {(page) => {
        const { data, store, readAgain } = page;
        const problem = problemOf(data, store.currency);
        const step = problem ? null : next?.(data);
        return (
          <StoreScroll page={page} above={above} bar={step ? <BottomBar>{step}</BottomBar> : null}>
            {problem ? (
              <ProblemState problem={problem} onRetry={() => void readAgain()} />
            ) : (
              <Figures strategy={data} currency={store.currency} show={children} />
            )}
          </StoreScroll>
        );
      }}
    </StoreFrame>
  );
}
