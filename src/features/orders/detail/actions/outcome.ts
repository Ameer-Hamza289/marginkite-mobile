import { ApiError } from '@/shared/api';

/**
 * What became of a change:
 * - `done`: the server said so.
 * - `check`: it may have happened, or happened only partly; the person has to look.
 * - `not-done`: it certainly did not happen.
 */
export type Outcome = {
  result: 'done' | 'check' | 'not-done';
  text: string;
  /** Whether it is about booking a parcel. The server remembers a booking that ended unclearly. */
  isBooking?: boolean;
};

export const done = (text: string): Outcome => ({ result: 'done', text });
export const check = (text: string): Outcome => ({ result: 'check', text });
export const notDone = (text: string): Outcome => ({ result: 'not-done', text });

// The server gives these only when it is certain that nothing changed. Everything else, such as a 500,
// can mean that it stopped halfway, so it leaves the outcome open.
const nothingHappened = new Set(['refused', 'forbidden', 'rate-limited']);

/** The server's messages often come without a full stop. */
export const asSentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

const checkTheOrder = 'It may still have gone through, so check the order before you try again.';

/**
 * Reads a failed change. `ifUnclear` says what to do when it may have gone through all the same. An ended
 * session is passed on, as it sends the person to the login.
 */
export function outcomeOfFailure(error: unknown, ifUnclear = checkTheOrder): Outcome {
  if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
  if (nothingHappened.has(error.kind)) return notDone(error.message);
  // "Try again shortly" would contradict the advice to check the order first.
  const said = error.message.replace(/ Try again shortly\.$/, '');
  return check(`${asSentence(said)} ${ifUnclear}`);
}
