import { StyleSheet, Text } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';

import { useAnnounce } from './useAnnounce';

export function OfflineBanner({ lastUpdated }: { lastUpdated?: string }) {
  const colors = useColors();
  const age = lastUpdated ? ` Showing data from ${lastUpdated}.` : '';
  const text = `Offline.${age}`;
  useAnnounce(text);

  return (
    <Text
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: colors.warning, color: colors.onWarning }]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, fontSize: fontSize.label },
});
