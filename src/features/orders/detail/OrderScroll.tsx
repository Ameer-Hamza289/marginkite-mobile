import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/shared/theme';
import { PullToRefresh, WithFooter } from '@/shared/ui';

import { OutcomeNotice } from './actions/OutcomeNotice';
import { useLastOutcome } from './actions/useOutcome';
import type { OrderContext } from './OrderView';

type Props = {
  context: OrderContext;
  /** Whether to show good news too. Elsewhere it would only be in the way of what comes next. */
  showsDone?: boolean;
  /** Stays in place below what scrolls. A form inside can put its own there with `Footer`. */
  footer?: ReactNode;
  children: ReactNode;
};

/** The scrolling body the order's screens share; pulling it reads the order again. */
export function OrderScroll({ context, showsDone, footer, children }: Props) {
  const { bottom } = useSafeAreaInsets();
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  const { outcome, dismiss } = useLastOutcome(context.storeId, context.id);
  const shown = outcome?.result === 'done' && !showsDone ? null : outcome;

  // The button that led to the notice can be far down the page.
  const reportedAt = shown?.at;
  useEffect(() => {
    if (reportedAt) body.current?.scrollTo({ y: 0, animated: false });
  }, [reportedAt]);

  return (
    <WithFooter>
      <ScrollView
        ref={body}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
        keyboardShouldPersistTaps="handled"
        // An iPhone's number keyboard has no key that closes it, and covers the bar.
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <PullToRefresh refreshing={context.refreshing} onRefresh={context.onRefresh} />
        }
      >
        {/* Scrolls with the page, as a long one would cover all of it at a large font size. */}
        {shown ? <OutcomeNotice outcome={shown} onDismiss={dismiss} /> : null}
        {children}
      </ScrollView>
      {footer}
    </WithFooter>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
