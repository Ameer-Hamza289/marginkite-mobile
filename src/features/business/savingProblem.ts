import { ApiError } from '@/shared/api';

// The server gives these only when nothing was changed. Anything else can mean that it was.
const nothingChanged = new Set(['refused', 'forbidden', 'rate-limited', 'unauthorized']);

/** Why something was not saved. For changes that say what a value becomes, so making one twice does no harm. */
export function savingProblem(error: Error | null): string | undefined {
  if (!error) return undefined;
  if (error instanceof ApiError && nothingChanged.has(error.kind)) return error.message;
  return `${error.message} It may still have been saved. Once this page is up to date, save it again to be sure.`;
}
