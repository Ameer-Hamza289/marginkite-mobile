import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';
import { Card } from '@/shared/ui';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();

  return (
    <Card>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textMuted }]}>
        {title}
      </Text>
      {children}
    </Card>
  );
}

/** A line of body text; `muted` for detail, `warning` for what needs a look. */
export function Line({ children, tone }: { children: ReactNode; tone?: 'muted' | 'warning' }) {
  const colors = useColors();
  const color =
    tone === 'warning' ? colors.danger : tone === 'muted' ? colors.textMuted : colors.text;

  return <Text style={[tone ? styles.small : styles.body, { color }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.label, fontWeight: '600' },
  body: { fontSize: fontSize.body },
  small: { fontSize: fontSize.label },
});
