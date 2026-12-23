import { StyleSheet, Text } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';

export function CardTitle({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { flexShrink: 1, fontSize: fontSize.body, fontWeight: '700' },
});
