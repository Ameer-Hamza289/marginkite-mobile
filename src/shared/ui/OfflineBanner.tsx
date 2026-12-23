import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { Text } from './Text';
import { useAnnounce } from './useAnnounce';

export function OfflineBanner({ lastUpdated }: { lastUpdated?: string }) {
  const colors = useColors();
  const age = lastUpdated ? ` Showing data from ${lastUpdated}.` : '';
  const text = `Offline.${age}`;
  useAnnounce(text);

  return (
    <View style={[styles.banner, { backgroundColor: colors.warning }]}>
      <Icon name="cloud-offline-outline" size={iconSize.sm} color={colors.onWarning} />
      <Text accessibilityRole="alert" size="label" color="onWarning" strong style={styles.words}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  words: { flex: 1 },
});
