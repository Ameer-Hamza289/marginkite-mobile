import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Has TalkBack or VoiceOver read a message out when it appears or changes. */
export function useAnnounce(message: string | undefined) {
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
