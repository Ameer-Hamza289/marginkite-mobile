import { StyleSheet, View } from 'react-native';

import { iconSize, spacing, useColors } from '@/shared/theme';
import { Button, Icon, Text, useAnnounce } from '@/shared/ui';

type Props = { term: string; onSearchAll?: () => void };

export function NoOrders({ term, onSearchAll }: Props) {
  const colors = useColors();
  const searching = term.trim() !== '';
  useAnnounce(searching ? 'No matching orders' : undefined);

  return (
    <View style={styles.block}>
      <Icon
        name={searching ? 'search' : 'checkmark-done-outline'}
        size={iconSize.md}
        color={colors.textMuted}
      />
      <Text color="textMuted" style={styles.title}>
        {searching ? `No order here matches "${term.trim()}"` : 'No orders here'}
      </Text>
      {searching && onSearchAll ? (
        <Button label="Search all orders" variant="secondary" onPress={onSearchAll} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', padding: spacing.xxl, gap: spacing.md },
  title: { textAlign: 'center' },
});
