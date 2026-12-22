import { StyleSheet, Text } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';

export function OfflineBanner({ lastUpdated }: { lastUpdated?: string }) {
  const colors = useColors();
  const age = lastUpdated ? ` Showing data from ${lastUpdated}.` : '';

  return (
    <Text
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: colors.warning, color: colors.onWarning }]}
    >
      {`Offline.${age}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, fontSize: fontSize.label },
});
