import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';

import { useAnnounce } from './useAnnounce';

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
  useAnnounce(announce ? message : undefined);

  return (
    <ScrollView contentContainerStyle={styles.block}>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  block: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: { fontSize: fontSize.heading, fontWeight: '600', textAlign: 'center' },
  message: { fontSize: fontSize.body, textAlign: 'center' },
});
