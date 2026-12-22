import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';

type Props = {
  title: string;
  message: string;
  /** Have screen readers read the message out as soon as it appears. */
  announce?: boolean;
  children?: ReactNode;
};

/** The centred block shared by the empty and error states. */
export function Message({ title, message, announce, children }: Props) {
  const colors = useColors();

  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {title}
      </Text>
      <Text
        accessibilityRole={announce ? 'alert' : undefined}
        style={[styles.message, { color: colors.textMuted }]}
      >
        {message}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: { fontSize: fontSize.heading, fontWeight: '600', textAlign: 'center' },
  message: { fontSize: fontSize.body, textAlign: 'center' },
});
