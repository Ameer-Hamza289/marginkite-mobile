import { Platform, type PressableAndroidRippleConfig } from 'react-native';

import { useColors } from '@/shared/theme';

/** About 12% of the text colour, so a ripple shows on every surface, by day and by night. */
const RIPPLE_ALPHA = '1f';

/**
 * Each phone's own answer to a press: Android's ripple, and on the iPhone a dip in opacity. What is pressed
 * needs `overflow: 'hidden'` and its corner radius, so that the ripple keeps to its shape.
 */
export function usePressFeedback(dip = 0.7) {
  const colors = useColors();
  const onAndroid = Platform.OS === 'android';
  const android_ripple: PressableAndroidRippleConfig | undefined = onAndroid
    ? { color: `${colors.text}${RIPPLE_ALPHA}`, foreground: true }
    : undefined;
  const pressedStyle = (pressed: boolean) => (pressed && !onAndroid ? { opacity: dip } : null);
  return { android_ripple, pressedStyle };
}
