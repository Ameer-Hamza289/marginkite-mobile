import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { Line } from './Section';

/** One thing that happened, in a list of them. */
export function TimelineEntry({ text, when }: { text: string; when: string }) {
  return (
    <View style={styles.entry}>
      <Line>{text}</Line>
      <Line tone="muted">{when}</Line>
    </View>
  );
}

const styles = StyleSheet.create({ entry: { paddingVertical: spacing.xs } });
