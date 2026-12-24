import { Platform, type PressableAndroidRippleConfig } from 'react-native';

import { useColors } from '@/shared/theme';

/** About 12% of the ink, so that a ripple shows on every surface, by day and by night. */
const RIPPLE_ALPHA = '1f';
/** A filled control needs more to show against its own colour. */
const FILLED_RIPPLE_ALPHA = '40';

/**
 * Each phone's own answer to a press: Android's ripple, and on the iPhone a dip in opacity. What is pressed
 * needs `overflow: 'hidden'` and its corner radius, so that the ripple keeps to its shape. `ink` is the colour
 * of the words on a filled control: the ripple is drawn in it, as the text colour would not show there.
 */
export function usePressFeedback(dip = 0.7, ink?: string) {
  const colors = useColors();
  const onAndroid = Platform.OS === 'android';
  const android_ripple: PressableAndroidRippleConfig | undefined = onAndroid
    ? {
        color: ink ? `${ink}${FILLED_RIPPLE_ALPHA}` : `${colors.text}${RIPPLE_ALPHA}`,
        foreground: true,
      }
    : undefined;
  const pressedStyle = (pressed: boolean) => (pressed && !onAndroid ? { opacity: dip } : null);
  return { android_ripple, pressedStyle };
}
