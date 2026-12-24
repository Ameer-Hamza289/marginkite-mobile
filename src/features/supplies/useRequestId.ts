import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';

/**
 * The id that lets the server make a change once. Trying the same again keeps the id, so that a first try
 * that did arrive is not done twice; something else gets an id of its own.
 */
export function useRequestId() {
  const last = useRef<{ id: string; text: string }>(undefined);

  return (body: object): string => {
    const text = JSON.stringify(body);
    if (last.current?.text !== text) last.current = { id: randomUUID(), text };
    return last.current.id;
  };
}
