import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { PlaceholderCard, PulsingLines } from './Placeholder';
import { usePulse } from './usePulse';

/**
 * `list` and `page` show the outline of what is coming, so that the screen does not jump when it comes.
 * `spinner` is for a wait whose result has no fixed shape.
 */
type Shape = 'spinner' | 'list' | 'page';

const listLength = 4;

function Outline({ shape }: { shape: Exclude<Shape, 'spinner'> }) {
  const opacity = usePulse();
  if (shape === 'list') {
    return Array.from({ length: listLength }, (_, index) => (
      <PlaceholderCard key={index} opacity={opacity} />
    ));
  }
  return (
    <>
      <PulsingLines figure lines={2} opacity={opacity} />
      <PlaceholderCard opacity={opacity} />
      <PulsingLines lines={4} opacity={opacity} />
    </>
  );
}

export function LoadingState({ label, shape = 'spinner' }: { label: string; shape?: Shape }) {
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
      <Outline shape={shape} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Clipped, so that a short phone shows as many cards as fit and no more.
  outline: { flex: 1, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' },
});
