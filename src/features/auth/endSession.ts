import { unfinishedLogouts } from '@/shared/session';

import { authApi } from './api';

async function askServer(token: string) {
  try {
    await authApi.logOut(token);
    await unfinishedLogouts.remove(token);
  } catch {
    // It stays on the list for the next time.
  }
}

/**
 * Ends a session on the server. Until the server confirms it, the token is kept on the phone so that
 * `finishLogouts` can ask again.
 */
export function endSession(token: string) {
  // Not waited for: a phone that cannot save should still tell the server.
  void unfinishedLogouts.add(token).catch(() => {});
  void askServer(token);
}

/**
 * Asks again for every logout the server has not confirmed. This is the one change that is repeated by
 * itself: ending a session twice does no harm, and the server also confirms one that is already over.
 */
export async function finishLogouts() {
  const tokens = await unfinishedLogouts.read();
  await Promise.all(tokens.map(askServer));
}
