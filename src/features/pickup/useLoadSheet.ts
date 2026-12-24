import { useNavigation } from 'expo-router';

import { useToken } from '@/features/auth';
import { ApiError, useOneAtATime } from '@/shared/api';
import { sharePdf } from '@/shared/files';
import { dayIn } from '@/shared/format';

import { pickupApi } from './api';

export type Sheet = { count: number; share: () => Promise<void> };

// The server gives these only when it is certain that nothing was made.
const nothingMade = new Set(['refused', 'forbidden', 'rate-limited', 'unauthorized']);

function failureText(error: Error | null, courier: string) {
  if (!error) return undefined;
  if (error instanceof ApiError && nothingMade.has(error.kind)) return error.message;
  const reason = error.message.replace(/[.\s]*$/, '.');
  return `${reason} The load sheet may still have been made, so ask ${courier} before you make another.`;
}

/** Makes the load sheet with the courier. It opens by itself, and stays at hand to open again. */
export function useLoadSheet(
  store: { timezone: string },
  courier: { id: string; name: string },
  onMade: () => unknown,
) {
  const token = useToken();
  const navigation = useNavigation();

  const { run, isPending, error, data } = useOneAtATime(async (tracking: string[]) => {
    const pdf = await pickupApi.makeSheet(token, courier.id, tracking);
    const name = `load-sheet-${courier.id}-${dayIn(store.timezone, new Date())}`;
    // The courier can now say something else about these parcels.
    void onMade();
    return {
      count: tracking.length,
      share: () => sharePdf(name, pdf, () => navigation.isFocused()),
    };
  });

  return { make: run, making: isPending, sheet: data, failure: failureText(error, courier.name) };
}
