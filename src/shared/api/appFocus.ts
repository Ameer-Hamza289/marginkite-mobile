import { focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

/** Reads again when the app comes back to the front: TanStack Query only knows about browser tabs. */
export function refetchWhenAppReturns() {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (next) =>
      setFocused(next === 'active'),
    );
    return () => subscription.remove();
  });
}
