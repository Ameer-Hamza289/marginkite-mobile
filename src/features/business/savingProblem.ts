import { ApiError } from '@/shared/api';

// The server gives these only when nothing was changed. Anything else can mean that it was.
const nothingChanged = new Set(['refused', 'forbidden', 'rate-limited', 'unauthorized']);

/** Fits changes that say what a value becomes, so making one twice does no harm. */
const saveAgain = 'Once this page is up to date, save it again to be sure.';

/** Whether a change that failed this way may have been made all the same. */
export const mayHaveChanged = (error: unknown) =>
  !(error instanceof ApiError && nothingChanged.has(error.kind));

/** Why something was not saved, and what to do when it may have been. */
export function savingProblem(error: Error | null, ifUnclear = saveAgain): string | undefined {
  if (!error) return undefined;
  if (!mayHaveChanged(error)) return error.message;
  return `${error.message} It may still have been saved. ${ifUnclear}`;
}
