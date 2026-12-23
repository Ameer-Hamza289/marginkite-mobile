import { useEffect } from 'react';
import { AppState } from 'react-native';

import { finishLogouts } from './endSession';

/** Finishes earlier logouts when the app starts and each time it comes back to the front. */
export function useFinishLogouts() {
  useEffect(() => {
    void finishLogouts();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void finishLogouts();
    });
    return () => subscription.remove();
  }, []);
}
