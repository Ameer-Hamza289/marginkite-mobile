import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import type { OrderContext } from './OrderView';

/** The scrolling body the order's screens share; pulling it reads the order again. */
export function OrderScroll({ context, children }: { context: OrderContext; children: ReactNode }) {
  const colors = useColors();

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl
          refreshing={context.refreshing}
          onRefresh={context.onRefresh}
          tintColor={colors.brand}
        />
      }
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
});
