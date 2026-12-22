import { StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useColors } from '@/shared/theme';
import { Button, useAnnounce } from '@/shared/ui';

type Props = { term: string; onSearchAll?: () => void };

export function NoOrders({ term, onSearchAll }: Props) {
  const colors = useColors();
  const searching = term.trim() !== '';
  useAnnounce(searching ? 'No matching orders' : undefined);

  return (
    <View style={styles.block}>
      <Text style={[styles.title, { color: colors.text }]}>
        {searching ? `No order here matches "${term.trim()}"` : 'No orders here'}
      </Text>
      {searching && onSearchAll ? (
        <Button label="Search all orders" variant="secondary" onPress={onSearchAll} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', padding: spacing.xl, gap: spacing.md },
  title: { fontSize: fontSize.body, textAlign: 'center' },
});
