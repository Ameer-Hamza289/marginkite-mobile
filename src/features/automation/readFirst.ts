import { ApiError, apiError } from '@/shared/api';
import type { Question } from '@/shared/ui';

import type { Automation } from './api';

/**
 * The page as the server has it right now, which can be newer than what is shown: someone may have changed
 * the settings on the web meanwhile. `nothingDone` says what was not done when it cannot be read.
 */
export async function automationNow(
  readNow: () => Promise<Automation | null>,
  nothingDone: string,
): Promise<Automation> {
  let now: Automation | null;
  try {
    now = await readNow();
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'unauthorized') throw error;
    throw apiError(
      'refused',
      `${nothingDone}, as the settings could not be checked first. ${error.message}`,
    );
  }
  if (!now) throw apiError('refused', `Shopify is no longer connected. ${nothingDone}.`);
  return now;
}

/** The question with the settings read right now, which says so when they changed since the page showed them. */
export function askedNow(shown: Question, now: Question): Question {
  if (shown.text === now.text) return now;
  return {
    ...now,
    text: `The settings were changed meanwhile. This is how they are now.\n\n${now.text}`,
  };
}
