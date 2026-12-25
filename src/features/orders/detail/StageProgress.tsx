import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/shared/theme';
import { Text } from '@/shared/ui';

const steps = ['Confirmed', 'Booked', 'On the way', 'Delivered'];

/** How many of the steps are behind the order. A stage that is not here has left this path. */
const stepsDone: Partial<Record<string, number>> = {
  to_confirm: 0,
  to_book: 1,
  to_fulfill: 2,
  in_transit: 3,
  delivered: 4,
};

/** The order's way to the customer at a glance. Screen readers hear the stage instead. */
export function StageProgress({ stage }: { stage: string }) {
  const colors = useColors();
  const done = stepsDone[stage];
  if (done === undefined) return null;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.steps}
    >
      {steps.map((step, index) => {
        const isDone = index < done;
        return (
          <View key={step} style={styles.step}>
            <View
              style={[styles.bar, { backgroundColor: isDone ? colors.brand : colors.border }]}
            />
            <Text
              size="caption"
              color={isDone ? 'text' : 'textMuted'}
              strong={isDone}
              // Four words share the width of the phone.
              maxFontSizeMultiplier={1.1}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {step}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: spacing.xs },
  // As wide as its word needs, so that all four words keep the same size on a narrow phone.
  step: { flexGrow: 1, flexShrink: 1, gap: spacing.xs },
  bar: { height: spacing.xs, borderRadius: radius.round },
});
