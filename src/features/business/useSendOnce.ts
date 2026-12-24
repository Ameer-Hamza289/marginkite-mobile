import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';

import { ApiError } from '@/shared/api';

/**
 * Sends something with an id that lets the server do it once. Trying the same again keeps the id, so that a
 * first try that did arrive is not done twice; something else gets an id of its own.
 */
export function useSendOnce() {
  const last = useRef<{ id: string; text: string }>(undefined);

  return async <T>(body: object, send: (requestId: string) => Promise<T>): Promise<T> => {
    const text = JSON.stringify(body);
    if (last.current?.text !== text) last.current = { id: randomUUID(), text };
    try {
      return await send(last.current.id);
    } catch (error) {
      // Nothing was done, and with the same id the server would only repeat its refusal.
      if (error instanceof ApiError && error.kind === 'refused') last.current = undefined;
      throw error;
    }
  };
}
