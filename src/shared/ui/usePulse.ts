import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

/** Whether the person has asked the phone for less movement; undefined until the phone has said. */
function useReduceMotion() {
  const [reduce, setReduce] = useState<boolean>();

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduce(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}

/** A slow fade in and out, so that a wait reads as work going on. Still when less movement is asked for. */
export function usePulse() {
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    // Nothing moves before the phone has said that movement is fine.
    if (reduce !== false) {
      opacity.setValue(1);
      return;
    }
    const fade = (toValue: number) =>
      Animated.timing(opacity, { toValue, duration: 750, useNativeDriver: true });
    const pulse = Animated.loop(Animated.sequence([fade(0.45), fade(1)]));
    pulse.start();
    return () => pulse.stop();
  }, [reduce, opacity]);

  return opacity;
}
