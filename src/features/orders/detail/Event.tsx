import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Line } from './Section';

/** One thing that happened, in a list of them. */
export function Event({ text, when }: { text: string; when: string }) {
  return (
    <View style={styles.event}>
      <Line>{text}</Line>
      <Line tone="muted">{when}</Line>
    </View>
  );
}

const styles = StyleSheet.create({ event: { paddingVertical: spacing.xs } });
