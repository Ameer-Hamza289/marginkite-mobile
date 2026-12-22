import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayIn } from '@/shared/format';

/** The store's calendar day, moving on at its midnight even while the screen stays open. */
export function useStoreDay(timezone: string): string {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 60_000);
    // Timers sleep while the app is in the background.
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return dayIn(timezone, now);
}
