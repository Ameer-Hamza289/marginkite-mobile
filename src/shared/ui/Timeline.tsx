import { StyleSheet, View } from 'react-native';

import { fontSize, lineHeight, spacing, useColors } from '@/shared/theme';

import { Text } from './Text';

const DOT = 10;
/** Moves the dot down to the middle of the first line of words beside it. */
const DOT_TOP = ((lineHeight.body ?? fontSize.body) - DOT) / 2;

type Entry = { text: string; when: string };

/** What happened, newest first. The newest is marked, as it is where things stand. */
export function Timeline({ entries }: { entries: Entry[] }) {
  const colors = useColors();

  return (
    <View>
      {entries.map(({ text, when }, index) => {
        const isLast = index === entries.length - 1;
        return (
          // Entries can be alike and the list never reorders.
          <View key={index} style={styles.entry}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: index === 0 ? colors.brand : colors.inputBorder },
                ]}
              />
              {isLast ? null : <View style={[styles.line, { backgroundColor: colors.border }]} />}
            </View>
            <View style={[styles.words, !isLast && styles.spaced]}>
              <Text strong={index === 0}>{text}</Text>
              <Text size="label" color="textMuted">
                {when}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center', paddingTop: DOT_TOP },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  line: { flex: 1, width: 2, marginTop: spacing.xs },
  words: { flex: 1 },
  spaced: { paddingBottom: spacing.lg },
});
