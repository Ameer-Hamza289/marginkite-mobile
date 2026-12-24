import { Pressable, StyleSheet } from 'react-native';

import { iconSize, radius, touchTarget, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { usePressFeedback } from './usePressFeedback';

export function BackButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback(0.6);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      testID="back"
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressedStyle(pressed),
      ]}
    >
      <Icon name="chevron-back" size={iconSize.md} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
