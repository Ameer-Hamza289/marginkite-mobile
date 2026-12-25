import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { PlaceholderCard, PlaceholderLines } from './Placeholder';
import { Text } from './Text';

/**
 * `list` and `page` show the outline of what is coming, so that the screen does not jump when it comes.
 * `spinner` is for a wait whose result has no fixed shape.
 */
type Shape = 'spinner' | 'list' | 'page';

const listLength = 4;

function Outline({ shape }: { shape: Exclude<Shape, 'spinner'> }) {
  if (shape === 'list') {
    return Array.from({ length: listLength }, (_, index) => <PlaceholderCard key={index} />);
  }
  return (
    <>
      <PlaceholderLines figure lines={2} />
      <PlaceholderCard />
      <PlaceholderLines lines={4} />
    </>
  );
}

type Props = {
  /** What screen readers hear. */
  label: string;
  shape?: Shape;
  /** Shown above an outline, for a wait long enough that the owner could think the app froze. */
  note?: string;
};

export function LoadingState({ label, shape = 'spinner', note }: Props) {
  const colors = useColors();
  const progress = {
    accessible: true,
    accessibilityRole: 'progressbar',
    accessibilityLabel: label,
  } as const;

  if (shape === 'spinner') {
    return (
      <View {...progress} style={styles.fill}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }
  return (
    <View {...progress} style={styles.outline}>
      {note ? <Text color="textMuted">{note}</Text> : null}
      <Outline shape={shape} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Clipped, so that a short phone shows as many cards as fit and no more.
  outline: { flex: 1, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' },
});
