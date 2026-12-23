import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fontSize, spacing, useColors } from '@/shared/theme';

import { BackButton } from './BackButton';

type Props = {
  title: string;
  /** Shows a way back, for a screen opened over another. */
  onBack?: () => void;
  children?: ReactNode;
};

export function Screen({ title, onBack, children }: Props) {
  const colors = useColors();

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        {onBack ? <BackButton onPress={onBack} /> : null}
        <Text
          accessibilityRole="header"
          testID={`screen-title-${title.toLowerCase()}`}
          style={[styles.title, onBack && styles.opened, { color: colors.text }]}
        >
          {title}
        </Text>
      </View>
      <View style={styles.fill}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Wraps, so a long title at a large font size moves below the way back.
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  // Smaller, as what is opened matters more than what the screen is called.
  opened: { fontSize: fontSize.heading },
});
