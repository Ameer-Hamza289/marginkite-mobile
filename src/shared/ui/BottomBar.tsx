import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useColors } from '@/shared/theme';

import { LARGEST_IN_BAR, TextScaleCap } from './textScale';

/**
 * Keeps a screen's next step under the thumb while the rest scrolls. Its words grow with the person's
 * text size only so far, so that with large text it does not cover the page.
 */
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
      <TextScaleCap value={LARGEST_IN_BAR}>{children}</TextScaleCap>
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
