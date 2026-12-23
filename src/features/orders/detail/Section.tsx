import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { fontSize, lineHeight, useColors } from '@/shared/theme';
import { Card, type CardTone } from '@/shared/ui';

type SectionProps = { title: string; tone?: CardTone; children: ReactNode };

export function Section(props: SectionProps) {
  return <Card {...props} />;
}

/** A line of body text; `muted` for detail, `warning` for what needs a look. */
export function Line({ children, tone }: { children: ReactNode; tone?: 'muted' | 'warning' }) {
  const colors = useColors();
  const color =
    tone === 'warning' ? colors.danger : tone === 'muted' ? colors.textMuted : colors.text;

  return <Text style={[tone ? styles.small : styles.body, { color }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, lineHeight: lineHeight.body },
  small: { fontSize: fontSize.label, lineHeight: lineHeight.label },
});
