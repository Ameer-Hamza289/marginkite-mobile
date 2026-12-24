import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { spacing, useColors } from '@/shared/theme';

import { BackButton } from './BackButton';
import { KeyboardSpace } from './KeyboardSpace';
import { Text } from './Text';

type Props = {
  title: string;
  /** Shows a way back, for a screen opened over another. */
  onBack?: () => void;
  /** Something to do from here, at the end of the title's line. */
  action?: ReactNode;
  children?: ReactNode;
};

export function Screen({ title, onBack, action, children }: Props) {
  const colors = useColors();

  return (
    <KeyboardSpace>
      <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
        <View style={styles.top}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          <Text
            accessibilityRole="header"
            testID={`screen-title-${title.toLowerCase()}`}
            // Smaller when opened, as what is opened matters more than what the screen is called.
            size={onBack ? 'heading' : 'title'}
          >
            {title}
          </Text>
          {action ? <View style={styles.action}>{action}</View> : null}
        </View>
        <View style={styles.fill}>{children}</View>
      </SafeAreaView>
    </KeyboardSpace>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Wraps, so a long title at a large font size moves below the way back.
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  action: { marginLeft: 'auto' },
});
