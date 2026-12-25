import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';

/**
 * A short, light knock under the finger, for a press that commits something, such as confirming an order or
 * booking a courier. The phone's own settings decide whether it is felt. A phone without the motor just skips it.
 */
export function tapFeedback() {
  impactAsync(ImpactFeedbackStyle.Light).catch(() => undefined);
}
