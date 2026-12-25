import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useColors } from '@/shared/theme';

/** Keeps a screen's next step under the thumb while the rest scrolls. */
export function BottomBar({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();

  return (
    <View
      testID="bottom-bar"
      style={[
        styles.bar,
        {
          paddingBottom: spacing.md + bottom,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
});
