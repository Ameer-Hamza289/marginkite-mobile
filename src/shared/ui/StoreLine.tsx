import { StyleSheet, View } from 'react-native';

import { fullDayIn } from '@/shared/format';
import { spacing } from '@/shared/theme';

import { Text } from './Text';

type Props = { store: { name: string; timezone: string } };

/** Which store a Home is about, and which day it is there, in the store's own time zone. */
export function StoreLine({ store }: Props) {
  return (
    <View accessible style={styles.store}>
      <Text strong>{store.name}</Text>
      <Text size="label" color="textMuted">
        {fullDayIn(store.timezone, new Date())}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  store: { gap: spacing.xs / 2 },
});
