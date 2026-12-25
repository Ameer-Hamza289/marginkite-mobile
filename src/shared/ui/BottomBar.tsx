import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useColors } from '@/shared/theme';

import { LARGEST_IN_BAR, TextScaleCap } from './textScale';

/**
 * Keeps a screen's next step under the thumb while the rest scrolls. On an iPhone it rises above the
 * keyboard, as a number pad has no key to close it. Android makes room for the keyboard itself. Its
 * words grow with the person's text size only so far, so that with large text it does not cover the page.
 */
export function BottomBar({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      testID="bottom-bar-rise"
      behavior="padding"
      enabled={Platform.OS === 'ios'}
    >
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
    </KeyboardAvoidingView>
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
